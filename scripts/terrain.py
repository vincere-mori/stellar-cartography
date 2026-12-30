"""Подготовка карт для модели Луны и Марса из LROC, LOLA и Viking"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

assets = Path(__file__).resolve().parents[1] / "assets"
source = Path(sys.argv[1])
Image.MAX_IMAGE_PIXELS = 240_000_000

mars = Image.open(source / "mars_viking_mdim21_clrmosaic_1km.jpg")
mars.draft("RGB", (4096, 2048))
mars = mars.resize((4096, 2048), Image.Resampling.LANCZOS)
mars.save(assets / "mars-map.webp", quality=91, method=5)

moon = Image.open(source / "lroc_color_poles_4k.tif")
moon.save(assets / "moon-map.webp", quality=89, method=5)

# у LOLA один отсчёт равен половине метра, по долготе шаг сужается к полюсам
elevation = Image.open(source / "ldem_16_uint.tif").convert("F").resize(moon.size, Image.Resampling.LANCZOS)
height = np.asarray(elevation) * 0.5 - 10000
dz, dx = np.gradient(height)
dx /= np.maximum(np.sin(np.pi * (np.arange(len(dx)) + 0.5) / len(dx)), 0.22)[:, None]

# рельеф усилен для скользящего освещения
slopes = np.stack([-dx, dz, np.full_like(dx, 1150)], axis=2)
slopes /= np.linalg.norm(slopes, axis=2, keepdims=True)
Image.fromarray(np.uint8(127.5 + 127.5 * slopes)).save(assets / "moon-normal.webp", quality=89, method=5)
