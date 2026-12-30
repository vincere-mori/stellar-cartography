"""Карты облаков гигантов и миниатюры для каталога"""

from pathlib import Path

import numpy as np
from PIL import Image

assets = Path(__file__).resolve().parents[1] / "assets"
rng = np.random.default_rng(3691)
field = rng.standard_normal((512, 512), dtype=np.float32)


def smooth(x):
    t = np.clip(x, 0, 1)
    return t * t * (3 - 2 * t)


def noise(x, y):
    a = np.floor(x).astype(np.int32)
    b = np.floor(y).astype(np.int32)
    u = smooth(x - a.astype(np.float32))
    v = smooth(y - b.astype(np.float32))

    top = field[b % 512, a % 512] * (1 - u) + field[b % 512, (a + 1) % 512] * u
    bottom = field[(b + 1) % 512, a % 512] * (1 - u) + field[(b + 1) % 512, (a + 1) % 512] * u
    return top + v * (bottom - top)


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[..., None]


def swirls(x, y, storms):
    # деформируем координаты полос вокруг каждого вихря
    spots = np.zeros_like(x)
    for cx, cy, radius, angle in storms:
        region = (np.abs(x - cx) < radius * 2.2) & (np.abs(y - cy) < radius * 2)
        dx, dy = x[region] - cx, (y[region] - cy) * 1.28
        dist = (dx * dx + dy * dy) / (radius * radius)
        phase = angle * np.exp(-dist * .95)
        c, s = np.cos(phase), np.sin(phase)
        x[region] = cx + c * dx - s * dy
        y[region] = cy + (s * dx + c * dy) / 1.28
        spots[region] += np.exp(-dist * 5) * min(1, radius * .48)
    return spots


def clouds(ice, w=3072):
    storms = []
    for i in range(135):
        a = rng.uniform(-169, 169)
        b = rng.choice([-1, 1]) * rng.uniform(8, 68)
        if abs(a - 12) > 19 or abs(b + 22) > 13:
            storms.append((a, b, rng.uniform(.55, 3.9), rng.choice([-1, 1]) * rng.uniform(2, 7)))
    if not ice:
        storms.extend([(a, -35 + np.sin(a), 2.65, 5) for a in range(-62, 74, 13)])

    result = np.empty((w // 2, w, 3), np.uint8)
    for start in range(0, w // 2, 128):
        columns = np.arange(w, dtype=np.float32)
        rows = np.arange(start, start + 128, dtype=np.float32)
        x, y = np.meshgrid((columns + .5) * (360 / w) - 180, 90 - (rows + .5) * (360 / w))
        x0, y0 = x.copy(), y.copy()
        eddies = swirls(x, y, storms)
        dx = x - 12
        dy = (y + 22) * 1.46
        warp = np.exp(-(dx**2 + dy**2) / 160)
        y += dy * warp * .86
        x += dx * warp * .18
        f = 1. if not ice else .48
        for k in [9, 4, 1.9, .85, .36]:
            y += k * .13 * f * noise(x / (1.6 * k), y / k)
            x += k * .32 * f * noise(x / k, y / k + 79)
        # широтные струи и разрывы в верхних облаках
        t = y + .78 * f * np.sin(.67 * y + .19 * x)
        grains = noise(x * 3, y * 4)
        storm = np.sqrt(dx**2 + dy**2) / (10.8 if ice else 9.2)
        r = storm + .018 * grains + .046 * noise(x * .57, y)
        theta = np.arctan2(dy, dx) + 8.5 * r
        coils = noise(5 * r * np.cos(theta), 5 * r * np.sin(theta))
        lines = noise(x / 9, t / 1.4) + .54 * noise(x / 3, t * 2) + .34 * noise(x, t * 5) + grains * .16

        if ice:
            base = np.array([78, 150, 194], np.float32)
            bands = np.sin(t * .21) * .55 + np.sin(t * .55) * .16
            color = base + (bands * 12 + lines * 4 + np.abs(y) * .37)[..., None]
            color = mix(color, np.array([29, 66, 123]), .84 * smooth((1 - r) * 3) + .22 * eddies)
            edge = np.exp(-((r - 1.02) / .23)**2)
            cirrus = noise(x * .09, t * 1.75) + .5 * noise(x * .42, t * 3.5)
            banks = np.exp(-((y + 38) / 8)**2) + .7 * np.exp(-((y - 29) / 6)**2)
            clouds = smooth(cirrus - 1.05) * (.05 + .83 * banks)
            clouds += edge * smooth(cirrus + .12) * smooth(.4 + .25 * dy)
            color = mix(color, np.array([229, 249, 252]), clouds)
        else:
            belt = np.interp(t, [-90,-55,-39,-33,-29,-26,-21,-19,-14,-8,-6,-3,3,6,8,14,17,21,24,27,35,48,66,90],
                [.93,.66,.3,.62,.08,.38,.08,.64,.74,.46,.08,.22,.08,.2,.92,.86,.12,.02,.66,.06,.54,.31,.83,.93])
            belt += lines * .14 + .064 * np.sin(t * 3.65)
            color = mix(np.array([241,222,182]), np.array([146,74,42]), belt)
            high = smooth((np.abs(t) - 28) / 33) + .17 * smooth(lines)
            color = mix(color, np.array([115,105,97]), .8 * high)
            color += (lines * 10 + grains * 3)[..., None]
            color = mix(color, np.array([255,243,217]), eddies * .87)
            color = mix(color, np.array([255,227,188]), np.exp(-((r - 1.14) / .22)**2) * .78)
            spot = np.array([198,81,39]) + (12 * coils + 7 * grains + 31 * r - 24 * np.cos(14 * r + .51 * coils))[..., None]
            color = mix(color, spot, smooth((1 - r) * 8))
        seam = smooth((np.abs(x0) - 173) / 7)
        polar = smooth((np.abs(y0) - 74) / 16)
        color = mix(color, color.mean(axis=1, keepdims=True), np.maximum(seam, polar))
        result[start:start+128] = np.clip(color, 0, 255).astype(np.uint8)
    return Image.fromarray(result)

def thumbnail(name, center, flatten):
    pixels = np.asarray(Image.open(assets / (name + "-map.webp")).convert("RGB"))
    d = ((np.arange(480) + .5) / 480 - .5) * 2.15
    x, y = np.meshgrid(d, -d / flatten)
    z = np.sqrt(np.maximum(0, 1 - x*x - y*y))
    u = ((np.arctan2(x, z) / (2 * np.pi) + center) * pixels.shape[1]).astype(int)
    v = ((.5 - np.arcsin(np.clip(y, -1, 1)) / np.pi) * pixels.shape[0]).astype(int)
    light = np.maximum(0, -.63*x+.38*y+.68*z)**.64
    c = pixels[np.clip(v,0,pixels.shape[0]-1),u % pixels.shape[1]].astype(float)
    if name == "mars":
        c *= [1.38, 1.02, .79]
    c *= (light[..., None] * 1.04 + .08) * (z > 0)[..., None]
    Image.fromarray(np.uint8(np.clip(c,0,255))).resize((160,160),Image.Resampling.LANCZOS).save(assets / (name+".webp"),quality=93)


if __name__ == "__main__":
    for name in ("jupiter", "neptune"):
        clouds(name == "neptune").save(assets / (name + "-map.webp"),quality=89)
    for name,center,flatten in [("jupiter",.5,.935),("neptune",.5,.98),("moon",.5,1),("mars",.275,1)]:
        thumbnail(name,center,flatten)
