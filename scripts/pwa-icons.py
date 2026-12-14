"""Regenerate the PNG icons from the same geometry as public/icons/mark.svg (Pillow)."""
from pathlib import Path

from PIL import Image, ImageDraw

directory = Path(__file__).resolve().parents[1] / "public" / "icons"
size = 1024
base = Image.new("RGB", (size, size), "#ff5722")
draw = ImageDraw.Draw(base)
draw.ellipse((266, 200, 758, 681), fill="#fff8f0")
draw.polygon([(278, 505), (746, 505), (706, 608), (636, 696), (512, 804),
              (388, 696), (318, 608)], fill="#fff8f0")
draw.pieslice((405, 345, 619, 516), 180, 360, fill="#ff5722")
draw.polygon([(414, 465), (610, 465), (584, 518), (440, 518)], fill="#ff5722")
draw.line((475, 394, 493, 382), fill="#fff8f0", width=11)
draw.line((536, 395, 551, 381), fill="#fff8f0", width=11)
for name, pixels in [("icon-192", 192), ("icon-512", 512), ("maskable-512", 512)]:
    base.resize((pixels, pixels), Image.Resampling.LANCZOS).save(directory / f"{name}.png", optimize=True)
