#!/usr/bin/env python3
"""Deterministically generate the StrawAlarm PWA PNG icons.

Usage: python3 scripts/generate-icons.py [output-dir]   (default: public/)

- No network access, no random seeds: the same Pillow version yields the same bytes.
- Every PNG is RGB (no alpha channel, no transparency) on the opaque theme background.
- Artwork lives inside the central 80% safe zone (outer 10% on every edge is background),
  so the maskable icon survives any platform mask shape.
"""
import pathlib
import sys

from PIL import Image, ImageDraw

BACKGROUND = (0x17, 0x20, 0x18)  # #172018, matches theme-color and icon.svg
AMBER = (0xF3, 0xD4, 0x8A)  # matches icon.svg crescent
GREEN = (0x4C, 0x80, 0x63)  # matches icon.svg dot
SUPERSAMPLE = 4

OUTPUTS = [
    ("apple-touch-icon.png", 180),
    ("icon-192.png", 192),
    ("icon-512.png", 512),
    ("icon-maskable-512.png", 512),
]


def render(size: int) -> Image.Image:
    px = size * SUPERSAMPLE
    image = Image.new("RGB", (px, px), BACKGROUND)
    draw = ImageDraw.Draw(image)

    def disc(cx: float, cy: float, radius: float, color: tuple) -> None:
        # Unit coordinates (0..1) mapped onto the supersampled canvas.
        x, y, r = cx * px, cy * px, radius * px
        draw.ellipse([x - r, y - r, x + r, y + r], fill=color)

    # Crescent: amber disc with a background-coloured bite. Extent 0.20..0.80 (inside 10%..90%).
    disc(0.5, 0.5, 0.30, AMBER)
    disc(0.61, 0.42, 0.26, BACKGROUND)
    # Accent dot: centre distance ~0.30 from the middle, inside the 0.40 maskable safe circle.
    disc(0.69, 0.65, 0.06, GREEN)
    return image.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    out_dir = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "public")
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, size in OUTPUTS:
        render(size).save(out_dir / name, format="PNG", optimize=True)
        print(f"wrote {out_dir / name} {size}x{size} RGB")


if __name__ == "__main__":
    main()
