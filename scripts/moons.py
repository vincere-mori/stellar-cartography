"""Карты для окрестностей планет. Мозаики NASA и USGS лежат в папке из первого аргумента"""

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
    "titan": "PIA22770.tif",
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

    if name == "titan":
        return Image.fromarray(data)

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
        gain = 1 - .91 * smooth((np.asarray(level.filter(ImageFilter.BoxBlur(10)), dtype="f") - 5) / 22)
        detail = soft - np.asarray(tile.filter(ImageFilter.GaussianBlur(5)))
        y = (soft - 127) * 1.08 + 149 + fine * gain + detail * .32 * gain
        rust = smooth((143 - soft - detail * (1.18 + .5 * gain)) / 63)
        return np.stack([y * 1.05 + rust * 26, y - rust * 7, y * .945 - rust * 27], axis=2)
    if name == "io":
        gray = a.mean(axis=2, keepdims=True)
        return (a + (a - gray) * .18 - 105) * 1.11 + 112
    if name == "triton":
        return a
    if name == "titan":
        # калиброванное альбедо Cassini ISS на длине волны 938 нм
        detail = a - np.asarray(tile.filter(ImageFilter.GaussianBlur(3)))
        light = np.clip((a - 9) / 231, 0, 1)
        return np.stack([
            27 + 214 * light,
            18 + 185 * light**1.07,
            15 + 139 * light**1.18,
        ], axis=2) + .45 * detail[..., None]
    tint, contrast, base = {
        "phobos": ([1, .88, .79], .76, 119),
        "ganymede": ([1.04, .985, .92], 1.4, 138),
        "callisto": ([.99, .94, .93], 1.42, 98),
        "rhea": ([1, .99, .96], 1.38, 168),
        "enceladus": ([.9, .97, 1], 1.48, 205),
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


def seal_globe(color):
    height, width = color.shape[:2]
    # распределяем разницу яркости по узкой полосе, сохраняя фактуру
    span = width // 64
    weight = smooth(1 - np.arange(span, dtype="f") / span)
    delta = (color[:, :1] - color[:, -1:]) / 2
    color[:, :span] -= delta * weight[None, :, None]
    color[:, -span:] += delta * weight[None, ::-1, None]
    # в точке полюса все долготы сходятся
    rows = max(3, height // 120)
    blend = smooth(np.arange(rows, dtype="f") / rows)[:, None, None]
    for side in (1, -1):
        pole = color[::side][:rows]
        pole[:] = pole.mean(axis=1, keepdims=True) * (1 - blend) + pole * blend


def save(name, color):
    seal_globe(color)
    pixels = np.clip(color, 2, 253).astype("uint8")
    height, width = pixels.shape[:2]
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


for name in sys.argv[2:] or [*files, "deimos", "titania"]:
    width = 4096 if name in ("europa", "io", "titan") else 2048
    save(name, colorize(name, mosaic(name, width)) if name in files else terrain(name))

if len(sys.argv) == 2:
    with Image.open(assets / "moon-map.webp") as moon:
        moon.resize((256, 128), Image.Resampling.LANCZOS).save(assets / "moon-low.webp", quality=78)
