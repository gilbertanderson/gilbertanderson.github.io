"""Draw the placeholder photos for FoundFrame's demo event.

These are illustrations, not photographs: stylized guests at an evening market,
so the demo has people to deliver photos to without using anyone's likeness.
They stand in until stage 2, when real (AI-generated or licensed) photos and
in-browser face matching replace them.

Writes public/seed/*.jpg and public/seed/manifest.json. Run from foundframe/:
    python3 scripts/make-placeholders.py
Deterministic: the same seed draws the same pictures every time.
"""

import json
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "public" / "seed"
SS = 2  # supersampling factor

EVENT = {
    "id": "ev-moonlight",
    "name": "Moonlight Market",
    "date": "2026-11-14",
    "venue": "Eastside, Austin",
}

GUESTS = {
    "g-maya":   dict(name="Maya Reyes",   contact="maya.reyes@example.com", skin="#C68B62", hair="#1B1411", style="long",  outfit="#D9A22E", neck="scoop"),
    "g-jordan": dict(name="Jordan Ellis", contact="+1 512 555 0142",        skin="#E8C3A1", hair="#3A2A1E", style="short", outfit="#1F7A7A", neck="tee",  inner="#F2EFE8"),
    "g-priya":  dict(name="Priya Shah",   contact="priya@example.com",      skin="#A86B45", hair="#0F0C0B", style="bun",   outfit="#B8336A", neck="scoop"),
    "g-marcus": dict(name="Marcus Bell",  contact="+1 512 555 0187",        skin="#6B4430", hair="#121010", style="buzz",  outfit="#22335C", neck="suit", inner="#F4F2EE"),
    "g-lena":   dict(name="Lena Park",    contact="lena.park@example.com",  skin="#EBC9A8", hair="#0B0B0D", style="bob",   outfit="#E9E4DA", neck="tee",  inner="#1A1A1C"),
    "g-theo":   dict(name="Theo Grant",   contact="+1 737 555 0119",        skin="#D9A27C", hair="#5A3B22", style="curly", outfit="#B5532B", neck="crew", stripes="#EAD9C0"),
}

# frame: (scene, orientation, guests in the foreground, background extras, highlight)
FRAMES = [
    ("dusk", "L", ["g-maya", "g-priya"], 4, False),
    ("lantern", "P", ["g-jordan"], 2, False),
    ("truck", "L", ["g-marcus", "g-lena"], 3, False),
    ("dusk", "L", [], 8, True),
    ("dance", "P", ["g-theo"], 3, False),
    ("lantern", "L", ["g-maya"], 3, False),
    ("truck", "P", ["g-priya"], 2, False),
    ("dusk", "L", ["g-jordan", "g-marcus", "g-theo"], 2, False),
    ("dance", "L", ["g-lena"], 4, False),
    ("lantern", "P", [], 6, True),
    ("truck", "L", ["g-theo", "g-priya"], 2, False),
    ("dusk", "P", ["g-lena"], 3, False),
    ("dance", "L", ["g-jordan", "g-maya"], 4, False),
    ("lantern", "L", ["g-marcus"], 3, False),
    ("dusk", "L", ["g-priya", "g-lena", "g-theo"], 2, False),
    ("truck", "P", ["g-maya"], 1, False),
    ("dance", "L", [], 9, True),
    ("lantern", "L", ["g-jordan", "g-lena"], 3, False),
    ("dusk", "P", ["g-marcus"], 2, False),
    ("truck", "L", ["g-maya", "g-theo"], 3, False),
    ("dance", "P", ["g-priya"], 3, False),
    ("lantern", "L", ["g-theo", "g-marcus"], 2, False),
    ("dusk", "L", ["g-jordan"], 4, False),
    ("truck", "L", ["g-lena", "g-priya"], 2, False),
    ("dance", "L", ["g-marcus", "g-jordan"], 5, False),
    ("lantern", "P", ["g-maya"], 2, False),
    ("dusk", "L", [], 7, True),
    ("truck", "P", ["g-theo"], 2, False),
    ("dance", "L", ["g-lena"], 4, False),
    ("lantern", "L", ["g-priya", "g-jordan"], 3, False),
    ("dusk", "P", ["g-theo"], 3, False),
    ("truck", "L", ["g-marcus"], 3, False),
    ("dance", "L", ["g-maya", "g-lena", "g-priya"], 2, False),
    ("lantern", "L", [], 5, False),
    ("dusk", "L", ["g-jordan", "g-theo"], 3, False),
    ("truck", "P", ["g-marcus", "g-lena"], 1, False),
]

SCENES = {
    "dusk":    dict(sky=["#151D3D", "#3E3270", "#B8685A", "#E59A62"], glow="#FFD58A", bokeh=["#FFD58A", "#FFB36B", "#FFE7B8"]),
    "lantern": dict(sky=["#1E120D", "#4A2816", "#9A5424", "#D48A3A"], glow="#FFB05A", bokeh=["#FF8A4C", "#FFC46B", "#E8503A"]),
    "truck":   dict(sky=["#0B1F27", "#123D46", "#1D5F5E", "#2E7C70"], glow="#FFE2A8", bokeh=["#FF5FA2", "#5FE4E8", "#FFE2A8"]),
    "dance":   dict(sky=["#140B26", "#2E1650", "#5C2363", "#8E3A6E"], glow="#F7C4FF", bokeh=["#C77DFF", "#FF7BAC", "#7BD3FF"]),
}

EXTRA_PALETTE = [
    dict(skin="#B37A55", hair="#21160F", outfit="#3E4A5C"), dict(skin="#E3B896", hair="#6B4A2E", outfit="#5A4636"),
    dict(skin="#7A4E36", hair="#0E0C0B", outfit="#2F3A2C"), dict(skin="#D29C78", hair="#2A1C14", outfit="#5B2F3A"),
    dict(skin="#F0CFB2", hair="#B58A5A", outfit="#46506B"), dict(skin="#8E5B3E", hair="#120F0E", outfit="#3B3355"),
]


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def shade(h, f):
    r, g, b = hex_rgb(h)
    return tuple(max(0, min(255, int(c * f))) for c in (r, g, b))


def mix(a, b, t):
    A, B = hex_rgb(a), hex_rgb(b)
    return tuple(int(A[i] + (B[i] - A[i]) * t) for i in range(3))


def gradient(w, h, stops):
    ys = np.linspace(0, 1, h)
    cols = [np.array(hex_rgb(s), dtype=float) for s in stops]
    seg = len(cols) - 1
    out = np.zeros((h, w, 3))
    for i, y in enumerate(ys):
        k = min(int(y * seg), seg - 1)
        t = y * seg - k
        out[i, :, :] = cols[k] * (1 - t) + cols[k + 1] * t
    return Image.fromarray(out.astype(np.uint8), "RGB").convert("RGBA")


def bokeh(w, h, colors, rnd, n, rmin, rmax, alpha=(40, 110)):
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(n):
        r = rnd.uniform(rmin, rmax)
        x, y = rnd.uniform(0, w), rnd.uniform(0, h * 0.62)
        c = hex_rgb(rnd.choice(colors))
        d.ellipse([x - r, y - r, x + r, y + r], fill=c + (rnd.randint(*alpha),))
    return layer.filter(ImageFilter.GaussianBlur(max(2, rmin * 0.35)))


def string_lights(w, h, color, rnd):
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bulbs = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dg, db = ImageDraw.Draw(glow), ImageDraw.Draw(bulbs)
    for k in range(2):
        y0 = h * (0.08 + 0.1 * k) + rnd.uniform(-10, 10) * SS
        sag = h * rnd.uniform(0.05, 0.09)
        n = 15
        pts = []
        for i in range(n + 1):
            t = i / n
            x = t * w
            y = y0 + sag * 4 * t * (1 - t)
            pts.append((x, y))
        db.line(pts, fill=(20, 16, 14, 150), width=max(1, int(1.5 * SS)))
        c = hex_rgb(color)
        for (x, y) in pts[1:-1]:
            r = 3.4 * SS
            dg.ellipse([x - 4 * r, y - 4 * r, x + 4 * r, y + 4 * r], fill=c + (70,))
            db.ellipse([x - r, y - r + 2 * SS, x + r, y + r + 2 * SS], fill=c + (255,))
    return glow.filter(ImageFilter.GaussianBlur(9 * SS)), bulbs


def scene_props(scene, w, h, rnd):
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if scene == "lantern":
        # striped stall canopy along the top, lanterns hanging under it
        stripe = w / 14
        for i in range(15):
            col = hex_rgb("#8E2B22") if i % 2 == 0 else hex_rgb("#E9D8B8")
            d.polygon([(i * stripe, 0), ((i + 1) * stripe, 0), ((i + 1) * stripe, h * 0.09), (i * stripe, h * 0.11)], fill=col + (235,))
        for i in range(5):
            x = w * (0.1 + 0.2 * i) + rnd.uniform(-20, 20) * SS
            y = h * rnd.uniform(0.17, 0.24)
            r = h * 0.03
            d.line([(x, h * 0.1), (x, y - r)], fill=(30, 20, 15, 200), width=SS)
            d.ellipse([x - r * 0.8, y - r, x + r * 0.8, y + r], fill=hex_rgb("#E8503A") + (240,))
    elif scene == "truck":
        # the lit service window of a food truck
        x0, x1 = w * rnd.uniform(0.05, 0.4), 0
        x1 = x0 + w * 0.5
        y0, y1 = h * 0.12, h * 0.36
        d.rectangle([x0 - 12 * SS, y0 - 12 * SS, x1 + 12 * SS, y1 + 40 * SS], fill=hex_rgb("#D9D2C3") + (255,))
        d.rectangle([x0, y0, x1, y1], fill=hex_rgb("#FFDFA0") + (255,))
        d.rectangle([x0, y1 + 6 * SS, x1, y1 + 22 * SS], fill=hex_rgb("#C2443A") + (255,))
        # menu board lines and jars on the counter
        for k in range(4):
            ly = y0 + (y1 - y0) * (0.18 + 0.15 * k)
            d.rectangle([x0 + (x1 - x0) * 0.62, ly, x0 + (x1 - x0) * rnd.uniform(0.8, 0.94), ly + 5 * SS], fill=(70, 48, 30, 200))
        for k in range(3):
            bx = x0 + (x1 - x0) * (0.08 + 0.16 * k)
            d.rounded_rectangle([bx, y1 - (y1 - y0) * 0.32, bx + (x1 - x0) * 0.1, y1 - 3 * SS], radius=4 * SS, fill=(196, 120, 52, 230))
        d.polygon([(x0 - 30 * SS, y0 - 12 * SS), (x1 + 30 * SS, y0 - 12 * SS), (x1 + 10 * SS, y0 - 50 * SS), (x0 - 10 * SS, y0 - 50 * SS)], fill=hex_rgb("#2F6F63") + (255,))
    elif scene == "dance":
        # two spotlight cones from above
        for cx in (w * rnd.uniform(0.15, 0.35), w * rnd.uniform(0.65, 0.85)):
            d.polygon([(cx - 20 * SS, 0), (cx + 20 * SS, 0), (cx + w * 0.22, h), (cx - w * 0.22, h)], fill=(255, 220, 255, 38))
    return layer


def draw_person(layer, cx, cy, r, p, rnd):
    """Head centered at (cx, cy) with radius r. Returns the head's bounding box."""
    d = ImageDraw.Draw(layer)
    w, h = layer.size
    skin = hex_rgb(p["skin"])
    hair = hex_rgb(p["hair"])
    outfit = p["outfit"]
    hw, hh = r * 0.86, r * 1.06  # head half-width / half-height
    style = p.get("style", "short")

    # hair that falls behind the shoulders
    if style == "long":
        d.rounded_rectangle([cx - hw * 1.18, cy - hh * 0.6, cx + hw * 1.18, cy + hh * 2.2], radius=hw, fill=hair)
    if style == "bob":
        d.rounded_rectangle([cx - hw * 1.22, cy - hh * 0.9, cx + hw * 1.22, cy + hh * 1.05], radius=hw * 0.7, fill=hair)

    # torso
    top = cy + hh * 1.25
    sw = r * 2.3
    d.rounded_rectangle([cx - sw, top, cx + sw, h + r], radius=r * 1.1, fill=hex_rgb(outfit))
    if p.get("stripes"):
        sc = hex_rgb(p["stripes"])
        y = top + r * 0.55
        while y < h + r:
            d.rectangle([cx - sw + 2, y, cx + sw - 2, y + r * 0.16], fill=sc)
            y += r * 0.5
    # arms: a slightly darker edge on each side reads as sleeves
    dark = shade(outfit, 0.78)
    d.rounded_rectangle([cx - sw, top + r * 0.2, cx - sw + r * 0.55, h + r], radius=r * 0.3, fill=dark)
    d.rounded_rectangle([cx + sw - r * 0.55, top + r * 0.2, cx + sw, h + r], radius=r * 0.3, fill=dark)

    # neck and neckline
    d.rectangle([cx - r * 0.36, cy + hh * 0.6, cx + r * 0.36, top + r * 0.3], fill=shade(p["skin"], 0.88))
    neck = p.get("neck", "crew")
    if neck == "scoop":
        d.chord([cx - r * 0.95, top - r * 0.75, cx + r * 0.95, top + r * 0.9], 0, 180, fill=shade(p["skin"], 0.92))
    elif neck in ("tee", "suit"):
        inner = hex_rgb(p.get("inner", "#F2EFE8"))
        d.polygon([(cx - r * 0.9, top), (cx + r * 0.9, top), (cx, top + r * 1.9)], fill=inner)
        d.polygon([(cx - r * 0.34, top), (cx + r * 0.34, top), (cx, top + r * 0.55)], fill=shade(p["skin"], 0.9))
        if neck == "suit":
            d.polygon([(cx - r * 0.9, top), (cx - r * 0.1, top + r * 1.9), (cx - r * 1.3, top + r * 1.2)], fill=shade(outfit, 1.25))
            d.polygon([(cx + r * 0.9, top), (cx + r * 0.1, top + r * 1.9), (cx + r * 1.3, top + r * 1.2)], fill=shade(outfit, 1.25))
    else:
        d.chord([cx - r * 0.55, top - r * 0.35, cx + r * 0.55, top + r * 0.35], 0, 180, fill=shade(p["skin"], 0.9))

    # long hair falls over the shoulders, in front of the torso
    if style == "long":
        d.rounded_rectangle([cx - hw * 1.16, cy - hh * 0.2, cx - hw * 0.62, cy + hh * 2.05], radius=hw * 0.3, fill=hair)
        d.rounded_rectangle([cx + hw * 0.62, cy - hh * 0.2, cx + hw * 1.16, cy + hh * 2.05], radius=hw * 0.3, fill=hair)

    # head, with a soft side light
    box = [cx - hw, cy - hh, cx + hw, cy + hh]
    d.ellipse(box, fill=skin)
    d.ellipse([cx - hw * 0.15, cy - hh * 0.95, cx + hw * 0.98, cy + hh * 0.9], fill=shade(p["skin"], 1.06))
    d.ellipse([cx - hw * 1.08, cy - hh * 0.08, cx - hw * 0.78, cy + hh * 0.3], fill=shade(p["skin"], 0.9))  # ear
    d.ellipse([cx + hw * 0.78, cy - hh * 0.08, cx + hw * 1.08, cy + hh * 0.3], fill=shade(p["skin"], 0.95))

    # hair on top
    if style in ("long", "short", "bob"):
        d.chord([cx - hw * 1.08, cy - hh * 1.14, cx + hw * 1.08, cy + hh * (0.35 if style == "short" else 0.55)], 180, 360, fill=hair)
        if style != "short":
            d.pieslice([cx - hw * 1.1, cy - hh * 1.1, cx + hw * 0.6, cy + hh * 0.4], 180, 300, fill=hair)
    elif style == "bun":
        d.chord([cx - hw * 1.06, cy - hh * 1.1, cx + hw * 1.06, cy + hh * 0.4], 180, 360, fill=hair)
        d.ellipse([cx - r * 0.5, cy - hh * 1.65, cx + r * 0.5, cy - hh * 0.75], fill=hair)
    elif style == "buzz":
        d.chord([cx - hw * 1.02, cy - hh * 1.06, cx + hw * 1.02, cy + hh * 0.05], 180, 360, fill=hair)
    elif style == "curly":
        for i in range(11):
            a = math.pi + i * math.pi / 10
            px, py = cx + math.cos(a) * hw * 0.92, cy - hh * 0.25 + math.sin(a) * hh * 0.92
            cr = r * rnd.uniform(0.32, 0.42)
            d.ellipse([px - cr, py - cr, px + cr, py + cr], fill=hair)
        d.chord([cx - hw, cy - hh * 1.05, cx + hw, cy + hh * 0.1], 180, 360, fill=hair)
    return box


def render(index, frame, rnd):
    scene, orient, guests, extras, highlight = frame
    W, H = (1200, 800) if orient == "L" else (960, 1200)
    w, h = W * SS, H * SS
    pal = SCENES[scene]
    img = gradient(w, h, pal["sky"])
    img.alpha_composite(bokeh(w, h, pal["bokeh"], rnd, 26, 10 * SS, 34 * SS))
    img.alpha_composite(scene_props(scene, w, h, rnd))
    if scene in ("dusk", "lantern"):
        g, b = string_lights(w, h, pal["glow"], rnd)
        img.alpha_composite(g)
        img.alpha_composite(b)

    # background crowd, out of focus
    crowd = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    base_r = h * (0.05 if orient == "L" else 0.042)
    for _ in range(extras):
        e = dict(rnd.choice(EXTRA_PALETTE))
        e["style"] = rnd.choice(["short", "long", "buzz", "bob", "bun"])
        e["neck"] = rnd.choice(["crew", "scoop", "tee"])
        r = base_r * rnd.uniform(0.75, 1.15)
        draw_person(crowd, rnd.uniform(0.04, 0.96) * w, h * rnd.uniform(0.4, 0.52), r, e, rnd)
    crowd = crowd.filter(ImageFilter.GaussianBlur(5 * SS))
    # haze over the crowd so the foreground separates
    haze = Image.new("RGBA", (w, h), hex_rgb(pal["sky"][2]) + (48,))
    crowd.alpha_composite(haze)
    img.alpha_composite(crowd)

    # foreground guests, spread across the frame
    people = []
    n = len(guests)
    slots = {1: [0.5], 2: [0.32, 0.68], 3: [0.2, 0.5, 0.8]}.get(n, [])
    fr = h * (0.1 if orient == "L" else 0.078)
    order = sorted(range(n), key=lambda i: rnd.random())
    sizes = [fr * rnd.uniform(0.88, 1.08) for _ in range(n)]
    for i in sorted(order, key=lambda i: sizes[i]):
        gid = guests[i]
        cx = w * (slots[i] + rnd.uniform(-0.05, 0.05))
        cy = h * rnd.uniform(0.44, 0.52)
        box = draw_person(img, cx, cy, sizes[i], GUESTS[gid], rnd)
        people.append({"guestId": gid, "face": [round(box[0] / SS), round(box[1] / SS), round((box[2] - box[0]) / SS), round((box[3] - box[1]) / SS)]})

    # warm rim light and vignette
    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    vig = np.clip((dist - 0.55) * 0.55, 0, 0.5)
    arr = np.array(img).astype(float)
    arr[..., :3] *= (1 - vig)[..., None]
    img = Image.fromarray(arr.astype(np.uint8), "RGBA")

    out = img.convert("RGB").resize((W, H), Image.LANCZOS)
    # a touch of grain so it reads as a photo print
    noise = np.random.default_rng(index).normal(0, 2.2, (H, W, 1))
    out = Image.fromarray(np.clip(np.array(out).astype(float) + noise, 0, 255).astype(np.uint8))
    name = f"frame-{index:02d}.jpg"
    out.save(OUT / name, "JPEG", quality=76, optimize=True, progressive=True)
    people.sort(key=lambda p: p["face"][0])
    return {"file": name, "w": W, "h": H, "people": people, "highlight": highlight}


# Real photos of Gilbert, used with his permission, with metadata stripped.
# The matcher finds him in these in the browser; nothing here says who is in them.
REAL = [
    ("real-01.jpg", False), ("real-02.jpg", False), ("real-07.jpg", False), ("real-03.jpg", False),
    ("real-04.jpg", False), ("real-05.jpg", False), ("real-06.jpg", False), ("highlight-night.jpg", True),
]
REAL_GUEST = {"id": "g-gilbert", "name": "Gilbert Anderson", "contact": "gilbert@example.com", "selfie": "selfie-gilbert.jpg"}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("frame-*.jpg"):
        old.unlink()
    rnd = random.Random(20261114)
    photos = []
    start = 19 * 60  # 7:00 pm
    for i, frame in enumerate(FRAMES, start=1):
        p = render(i, frame, rnd)
        minutes = start + i * 4 + rnd.randint(0, 3)
        p["takenAt"] = f"{EVENT['date']}T{minutes // 60:02d}:{minutes % 60:02d}:00-06:00"
        photos.append(p)
    for name, highlight in REAL:
        with Image.open(OUT / name) as im:
            w, h = im.size
        minutes = start + (len(photos) + 1) * 4 + rnd.randint(0, 3)
        photos.append({"file": name, "w": w, "h": h, "people": [], "highlight": highlight, "checkFaces": not highlight,
                       "takenAt": f"{EVENT['date']}T{minutes // 60:02d}:{minutes % 60:02d}:00-06:00"})
    guests = [{"id": gid, "name": g["name"], "contact": g["contact"]} for gid, g in GUESTS.items()] + [REAL_GUEST]
    manifest = {"version": 1, "event": EVENT, "guests": guests, "photos": photos,
                "note": "Frames 1-36 are illustrations drawn by scripts/make-placeholders.py; the rest are real photos of Gilbert Anderson, used with his permission."}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1))
    counts = {gid: sum(any(p["guestId"] == gid for p in ph["people"]) for ph in photos) for gid in GUESTS}
    print("photos:", len(photos), "per guest:", counts)


if __name__ == "__main__":
    main()
