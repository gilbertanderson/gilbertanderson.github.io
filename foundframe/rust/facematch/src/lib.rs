//! FoundFrame's face-matching math, compiled to WebAssembly.
//!
//! Every face the matcher sees is a 1024-number description. Deciding who is in
//! a photo means comparing each face with every reference face of every guest
//! (their selfie plus up to six views learned from strong matches), by cosine
//! similarity. This crate does that as one batch: the rows are L2-normalised
//! once (`normalize`, mirrored in JavaScript at pack time), and a score
//! matrix is then plain dot products, four columns at a time
//! with 128-bit SIMD (`f32x4`) when built for `wasm32` with `+simd128`.
//!
//! The exports are a tiny C ABI (no wasm-bindgen, no imports): the module is
//! under 20 KB and loads under the page's `script-src 'self' 'wasm-unsafe-eval'`.
//! `src/lib/faceMath.ts` has the matching JavaScript fallback.

#[cfg(target_arch = "wasm32")]
mod mem {
    //! A bump allocator over the module's linear memory. The page asks for a
    //! block per matrix and releases them, newest first, when it's done.
    use core::arch::wasm32::{memory_grow, memory_size};

    const PAGE: usize = 65536;
    static mut TOP: usize = 0;

    extern "C" {
        static __heap_base: u8;
    }

    fn base() -> usize {
        // Safety: the linker provides __heap_base; only its address is read.
        unsafe { (&__heap_base as *const u8 as usize + 15) & !15 }
    }

    /// Room for `n` f32s, 16-byte aligned. Returns 0 if memory can't grow.
    #[no_mangle]
    pub extern "C" fn alloc_f32(n: usize) -> usize {
        // Safety: single-threaded module; TOP is only touched here and in reset.
        unsafe {
            if TOP == 0 {
                TOP = base();
            }
            let start = (TOP + 15) & !15;
            let end = match n.checked_mul(4).and_then(|b| start.checked_add(b)) {
                Some(e) => e,
                None => return 0,
            };
            let have = memory_size(0) * PAGE;
            if end > have {
                let pages = (end - have).div_ceil(PAGE);
                if memory_grow(0, pages) == usize::MAX {
                    return 0;
                }
            }
            TOP = end;
            start
        }
    }

    /// Where the next block would start. Pass it to `release` to free every block allocated after this point.
    #[no_mangle]
    pub extern "C" fn mark() -> usize {
        // Safety: as above.
        unsafe {
            if TOP == 0 {
                base()
            } else {
                TOP
            }
        }
    }

    /// Frees every block from `to` (a value from `mark`) onwards. 0 frees everything.
    #[no_mangle]
    pub extern "C" fn release(to: usize) {
        // Safety: as above. Values below the heap base are clamped to it.
        unsafe { TOP = to.max(base()) }
    }
}

/// Scales each row to length 1, so a dot product is a cosine similarity. All-zero rows stay zero.
pub fn normalize(data: &mut [f32], dim: usize) {
    if dim == 0 {
        return;
    }
    for row in data.chunks_exact_mut(dim) {
        let n = dot(row, row);
        if n > 0.0 {
            let k = 1.0 / n.sqrt();
            for v in row.iter_mut() {
                *v *= k;
            }
        }
    }
}

/// `out[i * nb + j] = a_i · b_j` for row-major `a` (na × dim) and `b` (nb × dim).
pub fn scores(a: &[f32], b: &[f32], dim: usize, out: &mut [f32]) {
    if dim == 0 {
        out.fill(0.0);
        return;
    }
    let nb = b.len() / dim;
    for (i, ar) in a.chunks_exact(dim).enumerate() {
        let row = &mut out[i * nb..(i + 1) * nb];
        let mut j = 0;
        // Four columns per pass: each loaded chunk of `ar` is used four times.
        while j + 4 <= nb {
            let s = dot4(ar, &b[j * dim..(j + 4) * dim], dim);
            row[j..j + 4].copy_from_slice(&s);
            j += 4;
        }
        while j < nb {
            row[j] = dot(ar, &b[j * dim..(j + 1) * dim]);
            j += 1;
        }
    }
}

#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
mod kernel {
    use core::arch::wasm32::*;

    #[inline(always)]
    unsafe fn load(s: &[f32], i: usize) -> v128 {
        v128_load(s.as_ptr().add(i) as *const v128)
    }

    #[inline(always)]
    fn hsum(v: v128) -> f32 {
        f32x4_extract_lane::<0>(v)
            + f32x4_extract_lane::<1>(v)
            + f32x4_extract_lane::<2>(v)
            + f32x4_extract_lane::<3>(v)
    }

    pub fn dot(a: &[f32], b: &[f32]) -> f32 {
        let n = a.len().min(b.len());
        let (mut s0, mut s1) = (f32x4_splat(0.0), f32x4_splat(0.0));
        let mut i = 0;
        // Safety: every load reads 4 lanes at i + 4 <= n (or i + 8 <= n).
        unsafe {
            while i + 8 <= n {
                s0 = f32x4_add(s0, f32x4_mul(load(a, i), load(b, i)));
                s1 = f32x4_add(s1, f32x4_mul(load(a, i + 4), load(b, i + 4)));
                i += 8;
            }
            while i + 4 <= n {
                s0 = f32x4_add(s0, f32x4_mul(load(a, i), load(b, i)));
                i += 4;
            }
        }
        let mut s = hsum(f32x4_add(s0, s1));
        while i < n {
            s += a[i] * b[i];
            i += 1;
        }
        s
    }

    pub fn dot4(a: &[f32], b: &[f32], dim: usize) -> [f32; 4] {
        let (b0, b1, b2, b3) = (
            &b[..dim],
            &b[dim..2 * dim],
            &b[2 * dim..3 * dim],
            &b[3 * dim..4 * dim],
        );
        let mut s = [f32x4_splat(0.0); 4];
        let mut i = 0;
        // Safety: a and each b row hold dim floats; loads stop at i + 4 <= dim.
        unsafe {
            while i + 4 <= dim {
                let x = load(a, i);
                s[0] = f32x4_add(s[0], f32x4_mul(x, load(b0, i)));
                s[1] = f32x4_add(s[1], f32x4_mul(x, load(b1, i)));
                s[2] = f32x4_add(s[2], f32x4_mul(x, load(b2, i)));
                s[3] = f32x4_add(s[3], f32x4_mul(x, load(b3, i)));
                i += 4;
            }
        }
        let mut out = [hsum(s[0]), hsum(s[1]), hsum(s[2]), hsum(s[3])];
        while i < dim {
            out[0] += a[i] * b0[i];
            out[1] += a[i] * b1[i];
            out[2] += a[i] * b2[i];
            out[3] += a[i] * b3[i];
            i += 1;
        }
        out
    }
}

#[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
mod kernel {
    //! Plain Rust, for native tests and builds without SIMD. Four lanes are
    //! summed the same way as the SIMD kernel, so results agree closely.
    pub fn dot(a: &[f32], b: &[f32]) -> f32 {
        let n = a.len().min(b.len());
        let mut s = [0.0f32; 4];
        let mut i = 0;
        while i + 4 <= n {
            for k in 0..4 {
                s[k] += a[i + k] * b[i + k];
            }
            i += 4;
        }
        let mut t = s[0] + s[1] + s[2] + s[3];
        while i < n {
            t += a[i] * b[i];
            i += 1;
        }
        t
    }

    pub fn dot4(a: &[f32], b: &[f32], dim: usize) -> [f32; 4] {
        [0, 1, 2, 3].map(|k| dot(a, &b[k * dim..(k + 1) * dim]))
    }
}

use kernel::{dot, dot4};

/// Writes the `na × nb` score matrix of `a` against `b` to `out`.
///
/// # Safety
/// The pointers must hold `na * dim`, `nb * dim` and `na * nb` f32s, and `out` must not overlap the inputs.
#[no_mangle]
pub unsafe extern "C" fn score_matrix(
    a: *const f32,
    na: usize,
    b: *const f32,
    nb: usize,
    dim: usize,
    out: *mut f32,
) {
    scores(
        core::slice::from_raw_parts(a, na * dim),
        core::slice::from_raw_parts(b, nb * dim),
        dim,
        core::slice::from_raw_parts_mut(out, na * nb),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cosine(a: &[f32], b: &[f32]) -> f64 {
        let (mut d, mut na, mut nb) = (0f64, 0f64, 0f64);
        for (x, y) in a.iter().zip(b) {
            d += (*x as f64) * (*y as f64);
            na += (*x as f64).powi(2);
            nb += (*y as f64).powi(2);
        }
        if na == 0.0 || nb == 0.0 {
            0.0
        } else {
            d / (na * nb).sqrt()
        }
    }

    fn rows(n: usize, dim: usize, seed: u32) -> Vec<f32> {
        let mut s = seed;
        (0..n * dim)
            .map(|_| {
                s ^= s << 13;
                s ^= s >> 17;
                s ^= s << 5;
                (s as f32 / u32::MAX as f32) * 2.0 - 1.0
            })
            .collect()
    }

    #[test]
    fn normalised_dot_is_cosine() {
        for &(na, nb, dim) in &[(7, 9, 1024), (1, 1, 3), (5, 4, 13), (3, 6, 8)] {
            let (a0, b0) = (rows(na, dim, 1), rows(nb, dim, 2));
            let (mut a, mut b) = (a0.clone(), b0.clone());
            normalize(&mut a, dim);
            normalize(&mut b, dim);
            let mut out = vec![0.0; na * nb];
            scores(&a, &b, dim, &mut out);
            for i in 0..na {
                for j in 0..nb {
                    let want = cosine(&a0[i * dim..(i + 1) * dim], &b0[j * dim..(j + 1) * dim]);
                    assert!(
                        (out[i * nb + j] as f64 - want).abs() < 1e-5,
                        "{na}x{nb}x{dim} at {i},{j}"
                    );
                }
            }
        }
    }

    #[test]
    fn zero_rows_score_zero() {
        let mut a = vec![0.0; 8];
        normalize(&mut a, 8);
        assert!(a.iter().all(|v| *v == 0.0));
        let b = rows(2, 8, 3);
        let mut out = vec![1.0; 2];
        scores(&a, &b, 8, &mut out);
        assert_eq!(out, vec![0.0, 0.0]);
    }

    #[test]
    fn same_face_scores_one() {
        let mut a = rows(1, 1024, 9);
        normalize(&mut a, 1024);
        let mut out = [0.0];
        scores(&a, &a, 1024, &mut out);
        assert!((out[0] - 1.0).abs() < 1e-5);
    }
}
