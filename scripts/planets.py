"""Подготовка текстур четырёх планет для WebGL"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from clouds import assets, noise, smooth

source = Path(sys.argv[1])
Image.MAX_IMAGE_PIXELS = 100_000_000


def save(image, name, width, quality):
    image.resize((width, width // 2), Image.Resampling.LANCZOS).save(
        assets / (name + ".webp"), quality=quality, method=5
    )


def weather(venus):
    # смещаем координаты слоёв вдоль зональных ветров
    w = 2048
    x, y = np.meshgrid(np.arange(w, dtype="f") / w * 2 - 1, 1 - np.arange(w // 2, dtype="f") / (w // 4))
    polar = np.abs(y)
    if venus:
        jet = y + .085 * np.sin(4.2 * x + 5 * y) * (1 - polar)
        x = x + .55 * jet**2 + .06 * np.cos(jet * 12 - x * 3)
        lat = jet * .72 + .24 * x
    else:
        lat = y.copy()
    f = np.zeros_like(x)
    for scale in [5, 10, 22, 46, 93, 185, 370]:
        v = noise(x * scale, lat * scale * (2 if venus else 5))
        f += v * (5 / scale)**.33
        lat += (.24 if venus else .024) * v / scale
    if venus:
        wisps = .46 + .13 * f + .13 * np.sin(26 * lat + .4 * f)
        base = [201, 150, 83] + wisps[..., None] * np.array([51, 81, 104])
        base += smooth((polar - .65) * 4)[..., None] * [16, 17, 24]
    else:
        bands = 3 * np.sin(y * 41) + 2 * np.sin(67 * y) + 3 * np.sin(134 * lat)
        bright = smooth((y - .47 + f * .015) * 14)
        storm = 36 * smooth(f - 1.7) * np.exp(-((y - .41) / .15)**2)
        base = [114, 191, 202] + (bands + 3.1 * f + storm)[..., None]
        base += bright[..., None] * [68, 31, 18]
        base -= 8 * np.exp(-((y - .43) / .014)**2)[..., None]
    edge = smooth((np.abs(np.arange(w) * (2 / w) - 1) - .98) * 50)
    base += (base.mean(axis=1, keepdims=True) - base) * edge[None, :, None]
    return Image.fromarray(np.clip(base, 0, 255).astype("uint8"))


def globe_preview(name, longitude, tilt):
    pixels = np.asarray(Image.open(assets / (name + "-map.webp")).convert("RGB"))
    t = (np.arange(400) + .5) / 400 * 2.1 - 1.05
    x, y = np.meshgrid(t, -t)
    z = np.sqrt(np.maximum(0, 1 - x*x - y*y))
    u = ((np.arctan2(x, z) / (2 * np.pi) + longitude) * pixels.shape[1]).astype(int)
    v = ((.5 - np.arcsin(np.clip(y, -1, 1)) / np.pi) * pixels.shape[0]).astype(int)
    u, v = u % pixels.shape[1], np.clip(v, 0, pixels.shape[0]-1)
    rgb = pixels[v, u].astype(float)
    if name == "earth":
        clouds = np.asarray(Image.open(assets / "earth-clouds.webp").convert("L"))[v // 2, u // 2] / 255
        rgb += (255 - rgb) * clouds[..., None]
        rgb += (1 - z[..., None])**2 * [39, 100, 175]
    sun = np.maximum(0, -.61*x+.4*y+.70*z)**.61
    rgb *= (.07 + sun[..., None]) * (z > 0)[..., None]
    preview = Image.fromarray(np.clip(rgb, 0, 255).astype("uint8")).rotate(tilt)
    preview.resize((160, 160), Image.Resampling.LANCZOS).save(assets / (name + ".webp"), quality=94)


save(Image.open(source / "world.topo.bathy.200408.3x5400x2700.jpg"), "earth-map", 4096, 92)
save(Image.open(source / "cloud_combined_2048.jpg").convert("L"), "earth-clouds", 2048, 93)

# сохраняем мелкие поселения при переходе от данных VIIRS к экранной текстуре
lights = Image.open(source / "BlackMarble_2016_3km_gray.jpg").convert("L")
lights = lights.resize((4096, 2048), Image.Resampling.LANCZOS)
glow = lights.filter(ImageFilter.GaussianBlur(1.3))
levels = np.asarray(lights, dtype="f") + np.asarray(glow, dtype="f") * .45
pixels = 255 * (1 - np.exp(-levels / 54))
save(Image.fromarray(pixels.astype("uint8")), "earth-lights", 4096, 98)

mercury = Image.open(source / "PIA17386.jpg")
gray = mercury.convert("L").convert("RGB")
save(Image.blend(gray, mercury, .27), "mercury-map", 4096, 88)
save(Image.open(source / "Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif"), "venus-radar", 3072, 84)
save(weather(True), "venus-map", 2048, 85)
save(weather(False), "uranus-map", 2048, 85)
for planet, center, angle in [("mercury", .25, -3), ("venus", .5, 6), ("earth", .55, 10), ("uranus", .5, 98)]:
    globe_preview(planet, center, angle)
