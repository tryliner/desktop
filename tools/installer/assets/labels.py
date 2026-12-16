"""Rebuild labels.png with Pillow 13, RAQM and ffmpeg 7.1 (librsvg).

Run python labels.py /path/to/Inter_400Regular.ttf from any directory.
Inter 4.001: https://github.com/rsms/inter (OFL-Inter.txt)
SHA256 a414b48aa577ef2c62ebb135341ddeef33ee26a4f5dc9f787f93c1aab08ebb50
Montserrat SemiBold 9.000: https://github.com/JulietaUla/Montserrat
See assets/fonts/montserrat/OFL.txt. Only rasterized artwork ships.
"""

from io import BytesIO
from pathlib import Path
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

out = Path(__file__).resolve().parent
assets = out.parents[2] / "assets"
png = subprocess.check_output([
    "ffmpeg", "-loglevel", "error", "-width", "270", "-height", "210",
    "-i", assets / "brand/liner-mark.svg", "-frames:v", "1",
    "-f", "image2pipe", "-vcodec", "png", "-"
])

scale = 4
atlas = Image.new("L", (200 * scale, 256 * scale))
logo = Image.open(BytesIO(png)).getchannel("A")
atlas.paste(logo.resize((34 * scale, 26 * scale), Image.Resampling.LANCZOS))
title = ImageFont.truetype(assets / "fonts/montserrat/Montserrat-SemiBold.ttf", 23 * scale)
body = ImageFont.truetype(sys.argv[1], 15 * scale)
draw = ImageDraw.Draw(atlas)
lines = [
    "Installing Liner", "Liner is ready", "Preparing…",
    "Copying files…", "Finishing up…", "Opening Liner…",
]
for i, line in enumerate(lines):
    baseline = 32 * (i + 1) + (23 if i < 2 else 21)
    draw.text((4 * scale, baseline * scale), line, anchor="ls",
              fill=255, font=title if i < 2 else body)
for i, char in enumerate("0123456789%"):
    draw.text(((i * 16 + 8) * scale, 245 * scale), char, anchor="ms", fill=255, font=body)

both = Image.new("L", (atlas.width, atlas.height * 2))
both.paste(atlas)
both.paste(atlas.filter(ImageFilter.GaussianBlur(1.7 * scale)), (0, atlas.height))
both.save(out / "labels.png", optimize=True)
