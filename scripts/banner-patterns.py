"""Draws assets/banner-{dots,stripes}{,@2x,@3x}.png: seamless, transparent tiles.
The app tints them, so only the alpha channel matters. Run from the repo root."""
from PIL import Image, ImageDraw
SIZE = 24; OVER = 4  # drawn larger, then shrunk, for smooth edges
for scale in (1, 2, 3):
    s = SIZE * scale; b = s * OVER
    dots = Image.new('L', (b, b), 0); d = ImageDraw.Draw(dots); r = b * 0.09
    for cx, cy in ((b * .25, b * .25), (b * .75, b * .75)):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    stripes = Image.new('L', (b, b), 0); d = ImageDraw.Draw(stripes)
    for off in (-b, 0, b):
        d.polygon([(off, b), (off + b, 0), (off + b * 1.35, 0), (off + b * .35, b)], fill=255)
    for name, tile in (('dots', dots), ('stripes', stripes)):
        out = Image.new('RGBA', (s, s), (0, 0, 0, 0)); out.putalpha(tile.resize((s, s), Image.LANCZOS))
        out.save(f'assets/banner-{name}{"" if scale == 1 else f"@{scale}x"}.png', optimize=True)
