"""Карты для окрестностей планет. Исходные мозаики USGS лежат в папке из первого аргумента"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from clouds import assets, noise, smooth

source = Path(sys.argv[1])
Image.MAX_IMAGE_PIXELS = 240_000_000
files = {
    "europa": "Europa_Voyager_GalileoSSI_global_mosaic_500m.tif",
    "io": "Io_Galileo_SSI_Global_Mosaic_ClrMerge_1km.tif",
    "titan": "Titan_ISS_P19658_Mosaic_Global_4km.tif",
    "ganymede": "Ganymede_Voyager_GalileoSSI_global_mosaic_1km.tif",
    "callisto": "Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif",
    "phobos": "Phobos_ME_SRC_Mosaic_Global_16ppd.tif",
    "triton": "Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif",
    "rhea": "Rhea_Cassini_Voyager_mosaic_global_417m.tif",
    "enceladus": "Enceladus/Cassini/Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif"
}


def mosaic(name, width):
    path = source / Path(files[name]).name
    with Image.open(path) as tile:
        data = np.asarray(tile.resize((width, width // 2), Image.Resampling.LANCZOS)).copy()

    # полярные пробелы заполняем отражением ближайших строк со снимками
    level = data if data.ndim == 2 else data.max(axis=2)
    for side in (1, -1):
        edge = (level[::side] > 10).argmax(axis=0)
        row, col = np.nonzero(np.arange(width // 4)[:, None] < edge)
        data[::side][row, col] = data[::side][np.minimum(2 * edge[col] - row, width // 2 - 1), col]
    return Image.fromarray(data)


def colorize(name, tile):
    a = np.asarray(tile, dtype="f")
    if name == "europa":
        # коричневые полосы вдоль трещин в светлом льду
        # ограничиваем контраст только там, где стыкуются кадры разного разрешения
        soft = np.asarray(tile.filter(ImageFilter.GaussianBlur(1.15)), dtype="f")
        fine = a - soft
        level = Image.fromarray((np.abs(fine) * 4).clip(0, 255).astype("uint8"))
        gain = 1 - .8 * smooth((np.asarray(level.filter(ImageFilter.BoxBlur(14)), dtype="f") - 6) / 32)
        detail = soft - np.asarray(tile.filter(ImageFilter.GaussianBlur(5)))
        y = (soft - 127) * 1.08 + 149 + fine * gain + detail * .4
        rust = smooth((143 - soft - detail * 1.75) / 63)
        return np.stack([y * 1.05 + rust * 26, y - rust * 7, y * .945 - rust * 27], axis=2)
    if name == "io":
        gray = a.mean(axis=2, keepdims=True)
        return (a + (a - gray) * .18 - 105) * 1.11 + 112
    if name == "triton":
        return a
    if name == "titan":
        # тонкий облачный слой скрывает перепады яркости на полюсах
        y = np.abs(np.linspace(-1, 1, a.shape[0], dtype="f"))[:, None]
        haze = smooth((y - .29) / .42)
        blurred = np.asarray(tile.filter(ImageFilter.GaussianBlur(38)), dtype="f")
        a += haze * (170 - blurred) * .67
        a += haze * (171 - a) * .47
    tint, contrast, base = {
        "phobos": ([1, .88, .79], .76, 119),
        "ganymede": ([1.04, .985, .92], 1.4, 138),
        "callisto": ([.99, .94, .93], 1.42, 98),
        "rhea": ([1, .99, .96], 1.38, 168),
        "enceladus": ([.9, .97, 1], 1.48, 205),
        "titan": ([1, .81, .56], .98, 141),
    }[name]
    return ((a - np.median(a)) * contrast + base)[..., None] * tint


def terrain(name):
    # условный рельеф Деймоса и Титании
    rng = np.random.default_rng(531 if name == "deimos" else 771)
    y, x = np.mgrid[-512:512, -1024:1024].astype("f")
    z = sum(noise(x / scale, y / scale) * scale**.55 for scale in [128, 64, 32, 16, 8, 4, 2])
    if name == "titania":
        z -= 34 * np.exp(-np.square((x - 1.3*y - 190 + .75*z) / 9))
    for r in np.sort(3 + 92 * rng.random(2300) ** 12)[::-1]:
        cx, cy = rng.integers(-1024, 1024), rng.integers(-460, 460)
        a = int(1.35 * r)
        region = np.s_[max(0, 512 + cy - a):512 + cy + a, max(0, 1024 + cx - a):1024 + cx + a]
        d = np.hypot(x[region] - cx, y[region] - cy) / r
        z[region] += (np.exp(-((d - .9) * 8) ** 2) * .38 - smooth(1 - d)) * r
    shade = z * .61 + np.gradient(z, axis=1) * (3 if name == "deimos" else 7)
    return (shade + (116 if name == "deimos" else 148))[..., None] * [1, .93, .87]


def save(name, color):
    pixels = np.clip(color, 2, 253).astype("uint8")
    height, width = pixels.shape[:2]
    for i in range(10):
        t = .5 * (1 - i / 10)
        left, right = pixels[:, i].copy(), pixels[:, -1-i].copy()
        pixels[:, i] = left * (1 - t) + right * t
        pixels[:, -1-i] = right * (1 - t) + left * t
    tile = Image.fromarray(pixels)
    tile.save(assets / (name + "-map.webp"), quality=92 if width > 2048 else 85, method=5)
    tile.resize((256, 128), Image.Resampling.LANCZOS).save(assets / (name + "-low.webp"), quality=78)
    if name == "titan":
        pixels = pixels * .14 + [188, 126, 46]
    y, x = np.mgrid[-160:160, -160:160].astype("f") / 156
    z = np.sqrt(np.maximum(0, 1 - x*x - y*y))
    lon = .77 if name == "io" else .4
    u = ((lon + np.arctan2(x, z) / (2*np.pi)) * width).astype(int) % width
    v = ((.5 + np.arcsin(y.clip(-1, 1)) / np.pi) * (height - 1)).astype(int)
    light = .043 + np.maximum(0, z*.74 - x*.5 - y*.46)**.6
    globe = pixels[v, u] * (light * (z > 0))[..., None]
    Image.fromarray(globe.clip(0, 255).astype("uint8")).resize((140, 140), Image.Resampling.LANCZOS).save(
        assets / (name + ".webp"), quality=91
    )


for name in [*files, "deimos", "titania"]:
    width = 4096 if name in ("europa", "io", "titan") else 2048
    save(name, colorize(name, mosaic(name, width)) if name in files else terrain(name))

with Image.open(assets / "moon-map.webp") as moon:
    moon.resize((256, 128), Image.Resampling.LANCZOS).save(assets / "moon-low.webp", quality=78)
