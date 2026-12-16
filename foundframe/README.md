# FoundFrame (static demo)

Live at https://gilbertanderson.com/foundframe/

Event photos that find the people in them. A photographer shoots the event, guests opt in, and each guest gets a private gallery of only the photos they're in, plus highlights the photographer shares with everyone.

- **Studio:** the night as a contact sheet. Circle a frame in grease pencil to make it a highlight for every guest, open any frame to see who's in it, and add photos (only real JPEG, PNG or WebP files, re-encoded so location data never gets stored).
- **Guest galleries:** private links with a 160-bit secret. A gallery shows only that guest's photos and the highlights, never anyone else's name. Open a photo to see where you are in it, then save or share the branded full-size file. Galleries open in another tab update as soon as the studio changes something.
- **Branding:** event name, date, color, a light or dark gallery, and a band or round mark printed on every delivered photo, with a live preview. Every color goes through `src/lib/color.ts`, so text stays at WCAG AA whatever color is picked.
- **Face matching:** `src/lib/faces.worker.ts` runs [Human](https://github.com/vladmandic/human) (TensorFlow.js, WebGL with a CPU fallback) with only its face detector and face description models, served from `public/models/`. Each guest's opt-in selfie and each real photo become 1024-number face descriptions; `src/lib/faceMatch.ts` matches them by cosine similarity (threshold 0.5) and gives each face to at most one guest. `src/lib/matching.ts` checks new photos in the background and updates galleries one photo at a time. Nothing leaves the browser, and the CSP stays `script-src 'self'`.
- **Rust/WebAssembly face math:** comparing every face in every photo with every guest's selfie and learned views is the busiest loop on the page (a full re-match of 200 guests and 500 photos is about 2 billion multiply-adds, run on the main thread when someone signs up). `rust/facematch` does it in Rust compiled to WebAssembly with 128-bit SIMD: the guests' faces are normalized once into one matrix that stays in WebAssembly memory, and each photo's faces are scored against all of them in one call, four at a time. The module is 18 KB with no imports and no wasm-bindgen, so it loads under the same CSP. `src/lib/faces.ts` loads it before matching starts, and `src/lib/faceMath.ts` falls back to batched JavaScript if it can't load (no SIMD, blocked download), and the tests check that both pick exactly the same people with the same scores as the old one-pair-at-a-time code. Measured with `npm run bench:facematch` (Node 22, the V8 engine Chrome uses, median of 7):

  | Full re-match, 200 guests × 7 faces vs 500 photos × 3 faces | Time | Speed-up |
  | --- | --- | --- |
  | Before: one pair at a time in JavaScript | 3,565 ms | 1x |
  | After, JavaScript fallback (batched) | 2,766 ms | 1.3x |
  | After, Rust/WebAssembly SIMD | 330 ms | 10.8x |

  `npm run wasm` rebuilds `src/wasm/facematch.wasm` (needs `rustup target add wasm32-unknown-unknown`). The built file is committed so the site's build doesn't need Rust; CI runs the crate's tests, rustfmt and clippy and checks that it still builds.
- **Diffusion upscaling:** small photos the studio adds (under 1,600 px on the long edge) are upscaled 4x before face matching. `src/lib/upscale.worker.ts` runs [ResShift](https://github.com/zsyOAOA/ResShift) (v3, a 4-step residual-shifting diffusion model, with its VQGAN autoencoder) as one fp16 ONNX graph in [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/): WebGPU where the browser has it, otherwise WebAssembly on one thread. The photo is cut into 64 px tiles that overlap by 8 px; each tile is encoded, denoised in 4 steps and decoded at 256 px, and the tiles are feathered back together. With WebGPU the model works on up to a 600 px copy (output kept to 2,400 px); without it, a minute or so per tile means only photos under 614 px are upscaled, from a 192 px copy, and the model isn't downloaded otherwise. The 376 MB model is fetched once, in parts, and kept in Cache Storage. The file as added is kept, so the studio lightbox can show before and after. The model lives on the `foundframe-models` branch and the deploy workflow copies it to `/foundframe/models/resshift/`; tests serve a stand-in with the same inputs and output. ResShift's license (S-Lab 1.0) is non-commercial. The CSP allows `'wasm-unsafe-eval'` for ONNX Runtime and nothing else new.
- **Image pipeline:** images are requested the way the AWS Serverless Image Handler takes them, as base64 JSON naming a bucket, a key and Sharp-style edits (resize, fit, face-aware crop, overlay). A Web Worker draws them with OffscreenCanvas and caches them under the request path in Cache Storage, like a CDN. Pointing `img()` at a real CloudFront distribution is the only change a hosted version needs.

| Folder | What's in it |
| --- | --- |
| `src/lib/imgRequest.ts`, `render.ts`, `imageHandler.worker.ts` | The image request format, the renderer and the worker that serves it |
| `rust/facematch/`, `src/lib/faceMath.ts`, `faceMatch.ts` | The Rust/WebAssembly similarity module, its loader and JavaScript fallback, and the matcher that uses it |
| `src/lib/store.ts`, `idb.ts` | The in-browser database (IndexedDB), seeding, cross-tab updates and reset |
| `src/screens/` | Landing, Studio (contact sheet, guests, branding) and the guest gallery |
| `public/seed/` | The demo event: 36 placeholder illustrations with hand tags, plus real photos of Gilbert (used with his permission, metadata stripped) that are matched in the browser |
| `public/models/` | Human's face detector and face description models |
| `scripts/make-placeholders.py` | Draws the placeholder photos (illustrations, not real people) |
| `tests/` | Playwright + axe-core feature, Section 508 and security tests against the production build, plus Node unit tests for the face math |
| `bench/` | `npm run bench:facematch`: face matching before and after the WebAssembly module |

```bash
npm install
npm run dev            # http://localhost:5173/foundframe/
npm run build          # type-check + build to dist/
cd tests && npm install && npx playwright install chromium && npm test
```

- **Guest sign-up:** `#/join/<event>` from the studio's QR code. Consent comes first and the camera stays off until asked. The selfie must contain exactly one clear, large face (`src/lib/selfie.ts`), and the guest then sees the message that would be sent with their private link. Galleries can delete the guest's selfie and matches.

This is stage 3 of 5. Matching learns extra views of a guest from their strongest matches (similarity 0.75 or more, at most 6, never scoring a photo against a view taken from it), and camera sign-ups take three frames. Next: Manual Select and a review queue.
