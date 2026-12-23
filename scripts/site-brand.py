"""Regenerate the website's brand files from the "P." mark.

The mark (navy Fraunces Black "P" + terracotta full stop) is drawn here and
nowhere else. If the app icon changes, change it here and rerun:

    python3 scripts/site-brand.py [path/to/node_modules]

Writes site/favicon.svg, site/favicon.ico,
site/apple-touch-icon.png and site/assets/og.png. Needs fontTools and Pillow.
"""
import os
import re
import sys

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NM = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "node_modules")
FONTS = os.path.join(NM, "@expo-google-fonts")
BLACK = os.path.join(FONTS, "fraunces/900Black/Fraunces_900Black.ttf")
SEMI = os.path.join(FONTS, "fraunces/600SemiBold/Fraunces_600SemiBold.ttf")
INTER = os.path.join(FONTS, "inter/600SemiBold/Inter_600SemiBold.ttf")
SITE = os.path.join(ROOT, "site")

PAPER, INK, TERRA = "#F6F1E7", "#1F2A44", "#B04425"
NIGHT_INK, NIGHT_TERRA = "#F1EADB", "#E8835F"

# Geometry of the mark in a 100x100 box, matching assets/icon.png (PR #16).
font = TTFont(BLACK)
glyph = font.getGlyphSet()[font.getBestCmap()[ord("P")]]
bp = BoundsPen(font.getGlyphSet())
glyph.draw(bp)
x0, y0, x1, y1 = bp.bounds
P_H = 48.0  # cap height in the 100 box
s = P_H / (y1 - y0)
P_LEFT, P_BASE = 20.0, 75.0
pen = SVGPathPen(font.getGlyphSet())
# font units are y-up; flip into SVG's y-down box.
glyph.draw(TransformPen(pen, (s, 0, 0, -s, P_LEFT - x0 * s, P_BASE + y0 * s)))
P_PATH = re.sub(r"-?\d+\.\d+", lambda m: f"{float(m.group()):.2f}".rstrip("0").rstrip("."), pen.getCommands())
P_RIGHT = P_LEFT + (x1 - x0) * s
DOT_R = 5.6
DOT_CX, DOT_CY = P_RIGHT + 9.8, P_BASE - DOT_R


def svg(bg, ink, dot, dark=None, viewbox="0 0 100 100"):
    style = ""
    if dark:
        style = (
            "<style>@media (prefers-color-scheme: dark){"
            f".bg{{fill:{dark[0]}}}.p{{fill:{dark[1]}}}.d{{fill:{dark[2]}}}}}</style>"
        )
    rect = f'<rect class="bg" width="100" height="100" rx="22" fill="{bg}"/>' if bg else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}">{style}{rect}'
        f'<path class="p" fill="{ink}" d="{P_PATH}"/>'
        f'<circle class="d" fill="{dot}" cx="{DOT_CX:.2f}" cy="{DOT_CY:.2f}" r="{DOT_R}"/></svg>\n'
    )


os.makedirs(os.path.join(SITE, "assets"), exist_ok=True)
with open(os.path.join(SITE, "favicon.svg"), "w") as f:
    f.write(svg(PAPER, INK, TERRA, dark=("#121826", NIGHT_INK, NIGHT_TERRA)))


def raster(size, radius=True):
    """Draw the tile with Pillow (same geometry as the SVG)."""
    k = size / 100
    big = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    K = k * 4
    if radius:
        d.rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=22 * K, fill=PAPER)
    else:
        d.rectangle([0, 0, size * 4, size * 4], fill=PAPER)
    pfont = ImageFont.truetype(BLACK, int(P_H * K / ((y1 - y0) / font["head"].unitsPerEm)))
    d.text((P_LEFT * K - x0 * pfont.size / font["head"].unitsPerEm, P_BASE * K), "P", font=pfont, fill=INK, anchor="ls")
    d.ellipse([(DOT_CX - DOT_R) * K, (DOT_CY - DOT_R) * K, (DOT_CX + DOT_R) * K, (DOT_CY + DOT_R) * K], fill=TERRA)
    return big.resize((size, size), Image.LANCZOS)


raster(180, radius=False).convert("RGB").save(os.path.join(SITE, "apple-touch-icon.png"))
raster(64).save(os.path.join(SITE, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])

# Open Graph card, 1200x630.
W, H = 1200, 630
og = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(og)
d.rectangle([60, 56, W - 60, 59], fill=INK)
d.rectangle([60, 64, W - 60, 65], fill=INK)
d.rectangle([60, H - 66, W - 60, H - 65], fill=INK)
title = ImageFont.truetype(BLACK, 200)
d.text((52, 318), "Pods", font=title, fill=INK, anchor="ls")
tw = d.textlength("Pods", font=title)
d.ellipse([52 + tw + 10, 318 - 44, 52 + tw + 54, 318], fill=TERRA)
sub = ImageFont.truetype(SEMI, 56)
d.text((62, 410), "Campus study groups & hangouts", font=sub, fill=INK, anchor="ls")
small = ImageFont.truetype(INTER, 30)
d.text((64, 478), "Starting at Boston University. Coming soon to the App Store.", font=small, fill="#5E6475", anchor="ls")
d.text((60, H - 30), "podsapp.app", font=small, fill=TERRA, anchor="ls")
og.save(os.path.join(SITE, "assets/og.png"), optimize=True)
print("wrote favicon.svg, favicon.ico, apple-touch-icon.png, og.png")
