"""Generate the Devpost 3:2 thumbnail and hub hero from the original Momentum cover."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# New PICO build screenshot with the rebuilt classic corridor, clouds, and cyan marble.
SRC = os.path.join(ROOT, 'assets', 'brand', 'pico-arcade.webp')
OUT_PNG = os.path.join(ROOT, 'assets', 'devpost-thumbnail.png')
OUT_WEBP = os.path.join(ROOT, 'public', 'brand', 'hero-new.webp')

W, H = 1200, 800
base = Image.open(SRC).convert('RGB')
# Crop to 3:2, keeping the corridor, ball, and blue sky.
bw, bh = base.size
target = W / H
if bw / bh > target:
    nw = int(bh * target)
    left = (bw - nw) // 2
    base = base.crop((left, 0, left + nw, bh))
else:
    nh = int(bw / target)
    top = (bh - nh) // 2
    base = base.crop((0, top, bw, top + nh))
base = base.resize((W, H), Image.Resampling.LANCZOS)
base = ImageEnhance.Color(base).enhance(1.12)

# Dark blue gradient over the lower third for readable new title.
overlay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
od = ImageDraw.Draw(overlay)
for y in range(H):
    t = max(0.0, (y - 340) / (H - 340))
    alpha = int(170 * (t ** 1.35))
    od.line([(0, y), (W, y)], fill=(7, 24, 46, alpha))
base = Image.alpha_composite(base.convert('RGBA'), overlay)

d = ImageDraw.Draw(base)
impact = ImageFont.truetype(r'C:\Windows\Fonts\impact.ttf', 108)
segoe_b = ImageFont.truetype(r'C:\Windows\Fonts\segoeuib.ttf', 34)
segoe_s = ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf', 22)
segoe_xs = ImageFont.truetype(r'C:\Windows\Fonts\segoeuib.ttf', 18)

# Top badge
d.rounded_rectangle([36, 32, 318, 78], radius=22, fill=(230, 49, 107, 235))
d.text((54, 41), 'PICO OS 6  ·  WEBXR', font=segoe_xs, fill=(255, 255, 255))

# Authentic textured MOMENTUM wordmark from the original Momentum Artwork XCF exports.
word = Image.open(os.path.join(ROOT, 'assets', 'legacy', 'momentum-cloud-logo.png')).convert('RGBA')
word.thumbnail((900, 260), Image.Resampling.LANCZOS)
wx = (W - word.width) // 2
wy = 306
base.alpha_composite(word, (wx, wy))

# Subtitle and mode chips
d.text((600, 580), 'ARCADIA DASH', font=segoe_b, fill=(255, 77, 132), anchor='mt')
d.rounded_rectangle([210, 634, 535, 682], radius=14, fill=(14, 62, 104, 220), outline=(57, 210, 238, 220), width=2)
d.text((372, 658), '300 LEVELS + BLITZ', font=segoe_s, fill=(210, 246, 255), anchor='mm')
d.rounded_rectangle([665, 634, 990, 682], radius=14, fill=(14, 62, 104, 220), outline=(230, 49, 107, 220), width=2)
d.text((827, 658), 'TIME MOVES IN LIGHT', font=segoe_s, fill=(255, 220, 232), anchor='mm')
d.rounded_rectangle([950, 32, 1164, 78], radius=20, fill=(7, 24, 46, 190), outline=(57, 210, 238, 140), width=1)
d.text((1057, 55), 'Three.js + Box3D', font=segoe_s, fill=(210, 238, 252), anchor='mm')

base.convert('RGB').save(OUT_PNG, 'PNG', optimize=True)
base.convert('RGB').save(OUT_WEBP, 'WEBP', quality=86)
print('wrote', OUT_PNG, os.path.getsize(OUT_PNG), 'bytes')
print('wrote', OUT_WEBP, os.path.getsize(OUT_WEBP), 'bytes')
