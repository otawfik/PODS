"""Make the website's icon files from the app icon.

`site/brand/` holds exact copies of the app icon files from PR #16
(assets/icon.png, icon-dark.png, splash-icon.png, favicon.png). They are the
only source of the mark on the site: if the app icon changes, copy the new
files over them and run

    python3 scripts/site-brand.py [path/to/node_modules]

This writes site/favicon.ico, site/apple-touch-icon.png, site/assets/logo.png,
site/assets/logo-dark.png and site/assets/og.png (the link preview). It only
resizes and places the copies; it never redraws the mark. Needs Pillow, and
the Fraunces and Inter fonts from node_modules for the preview's text.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NM = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "node_modules")
FONTS = os.path.join(NM, "@expo-google-fonts")
SITE = os.path.join(ROOT, "site")
BRAND = os.path.join(SITE, "brand")

PAPER, INK, SUB, TERRA = "#F6F1E7", "#1F2A44", "#5E6475", "#B04425"
NIGHT_CARD = "#1A2234"  # the website's own night card (site/style.css), not the app's

icon = Image.open(os.path.join(BRAND, "icon.png")).convert("RGB")
icon_dark = Image.open(os.path.join(BRAND, "icon-dark.png")).convert("RGBA")


def rounded(im, size):
    """The icon at `size`, with iOS-like corners (22.37% radius)."""
    im = im.resize((size, size), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=size * 4 * 0.2237, fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


# Header and push-notification logo, at 2x for a 48 px display size.
rounded(icon, 96).save(os.path.join(SITE, "assets/logo.png"), optimize=True)
dark_tile = Image.new("RGBA", icon_dark.size, NIGHT_CARD)
dark_tile.alpha_composite(icon_dark)
rounded(dark_tile.convert("RGB"), 96).save(os.path.join(SITE, "assets/logo-dark.png"), optimize=True)

# Favicons and home-screen icon. iOS rounds the corners itself.
icon.resize((180, 180), Image.LANCZOS).save(os.path.join(SITE, "apple-touch-icon.png"), optimize=True)
icon.save(os.path.join(SITE, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])

# Open Graph card, 1200x630: the icon, the name and the store subtitle.
W, H = 1200, 630
og = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(og)
d.rectangle([60, 56, W - 60, 59], fill=INK)
d.rectangle([60, 64, W - 60, 65], fill=INK)
d.rectangle([60, H - 66, W - 60, H - 65], fill=INK)
tile = rounded(icon, 260)
og.paste(tile, (60, 150), tile)
d.rounded_rectangle([60, 150, 319, 409], radius=58, outline="#E2DACB", width=2)
black = ImageFont.truetype(os.path.join(FONTS, "fraunces/900Black/Fraunces_900Black.ttf"), 150)
semi = ImageFont.truetype(os.path.join(FONTS, "fraunces/600SemiBold/Fraunces_600SemiBold.ttf"), 46)
inter = ImageFont.truetype(os.path.join(FONTS, "inter/600SemiBold/Inter_600SemiBold.ttf"), 28)
d.text((370, 290), "Pods", font=black, fill=INK, anchor="ls")
d.text((376, 362), "Campus study groups & hangouts", font=semi, fill=INK, anchor="ls")
d.text((60, 490), "Starting at Boston University. Coming soon to the App Store.", font=inter, fill=SUB, anchor="ls")
d.text((60, H - 30), "podsapp.app", font=inter, fill=TERRA, anchor="ls")
og.save(os.path.join(SITE, "assets/og.png"), optimize=True)
print("wrote favicon.ico, apple-touch-icon.png, assets/logo.png, assets/logo-dark.png, assets/og.png")
