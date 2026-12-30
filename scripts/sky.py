"""Bake the chart layers and transparent object sprites with NumPy and Pillow."""

from pathlib import Path

import numpy as np
from PIL import Image

assets = Path(__file__).resolve().parents[1] / "assets"
rng = np.random.default_rng(1781)


def coordinates(size):
    t = np.linspace(-1, 1, size, dtype=np.float32)
    return np.meshgrid(t, t)


def noise(x, y, frequency, layers=7, decay=.63):
    value = 0
    for i in range(layers):
        scale = frequency * 2**i
        u, v = x * scale, y * scale
        a, b = np.floor(u).astype(np.int32), np.floor(v).astype(np.int32)
        u, v = u - a, v - b
        u, v = u*u*(3-2*u), v*v*(3-2*v)
        field = rng.standard_normal((512, 512), dtype=np.float32)
        lower = (1-u)*field[a%512, b%512] + u*field[(a+1)%512, b%512]
        upper = (1-u)*field[a%512, (b+1)%512] + u*field[(a+1)%512, (b+1)%512]
        value += ((1-v)*lower + v*upper).astype(np.float32) * decay**i
    return value


def tint(brightness, color):
    return brightness[..., None] * np.array(color, dtype=np.float32)


def bake(name, light, alpha=None):
    c = np.clip(light, 0, 255)
    if alpha is not None:
        a = np.clip(alpha, 0, 1)
        c = np.dstack((np.minimum(255, c / np.maximum(a[..., None], .001)), a*255))
    image = Image.fromarray(c.astype("uint8"))
    image.save(assets / (name+".webp"), quality=92, method=5)


def disk():
    x, y = coordinates(1536)
    r = np.hypot(x, y)
    a = np.arctan2(y, x)
    f = noise(x, y, 6)
    phase = a - r*6.6 + .11*np.sin(12*r + 2*a) + f*.055
    arm = np.cos(4*phase)
    u = np.cos(phase)*r
    v = np.sin(phase)*r
    gas = noise(u, v, 12, 7, .76)
    smoke = noise(x + gas*.003, y + f*.02, 30, 6, .72)
    stripe = np.exp((np.cos(4*phase + .5 + .17*smoke)-1)*6)
    intensity = np.exp((arm-1)*1.65) + .19
    intensity *= .98 + .28*np.cos(phase*2-2)
    intensity *= np.exp(.29*gas + .24*smoke + .14*f)
    intensity *= 1 - .81*stripe
    intensity *= np.clip((1-r)*2.1, 0, 1)**1.6
    star = rng.random(r.shape, dtype=np.float32)
    clouds = tint(intensity, [38, 89, 142]) + tint(intensity**1.75, [37, 36, 38])
    clouds += tint(intensity * star**11, [98, 132, 154])
    clouds += tint(np.maximum(0, f+.11*smoke)**2 * intensity, [19, 2, 11])
    clouds *= np.clip(r[..., None]*6, .14, 1)
    clouds += tint(np.exp(-r*6.5) * (1+.18*gas+.13*smoke), [221, 133, 66])
    clouds += tint(np.exp(-r*r*91), [240, 196, 98])
    clouds += tint(np.exp(-r*r*6), [17, 19, 30])
    bake("milky-way", clouds)


def background():
    x, y = coordinates(1024)
    n = noise(x, y, 3, 9)
    g = noise(x+n*.032, y+n*.062, 4, 8, .72)
    k = (g*.38 + n*.24 + .82)**2
    k *= (.2 + np.abs(x)**1.6) * (1 - np.exp(-6*(x*x+y*y)))
    fog = tint(k, [5, 12, 21]) + tint(k * (1-x)*.5, [9, 1, 5])
    fog += tint(rng.random(x.shape, dtype=np.float32)**620, [109, 148, 188])
    bake("deep", fog + [3, 7, 15])


def sprite(name, light, mask=0):
    bake(name, light, np.maximum(mask, light.max(axis=2)/250))


def flare(x, y, size):
    radius = np.hypot(x, y)/size
    return np.exp(-radius*1.9)*1.6 + .34*np.exp(-radius*.5) + .48*np.exp(-np.abs(y/size)*9-radius*.19)


def markers():
    x, y = coordinates(384)
    r = np.hypot(x, y)
    for name, color in [("sun", [255, 120, 12]), ("proxima", [255, 58, 18])]:
        plasma = noise(x, y, 12, 6, .75)
        heat = np.exp(-np.maximum(0, r-.3)*6)*np.clip(1-r, 0, 1)
        light = tint(heat*(1.7+.21*plasma) + .58*flare(x, y, .09), color)
        light += tint((r<.32)*(1.1+.32*plasma), [155, 137, 74])
        light += tint(np.exp(-np.abs(r-.32)*70), [255, 242, 147])
        sprite(name, light)
    u, v = x*.949-y*.315, x*.315+y*.949
    rings = np.hypot(u, v*4.2)
    z = np.sqrt(np.clip(.44**2-r*r, 0, 1))
    sun = np.clip(-x*1.5-y*.93+z*.94, 0, 1)**.65
    stripes = 1+.06*np.sin(v*51)+.04*np.cos(v*130)+.02*np.sin(v*367)
    planet = tint(stripes*sun, [255, 212, 150]) + [23, 18, 23]
    planet += tint(np.exp(-np.abs(r-.435)*44), [55, 50, 36])
    band = (rings>.54) & (rings<.97) & ((rings<.81)|(rings>.84))
    band &= (v>0)|(r>.44)
    material = .72+.1*np.sin(106*rings)+.1*np.sin(322*rings)+.14*(rings<.81)
    light = np.where((r<=.44)[..., None], planet, 0)
    light[band] = tint(material, [250, 218, 180])[band]
    sprite("saturn", light, (r<=.44)|band)
    u, v = x*.977-y*.213, y*.977+x*.213
    shadow = np.hypot(u, v)
    height = .34*np.sqrt(np.maximum(0,1-(u/.34)**2))
    lens = np.minimum(abs(v+height), abs(v-height)*1.8)
    q = np.hypot(u, (v-.02)*5.5)
    dust = noise(u, v*5, 13, 4)
    light = tint(np.exp(-np.abs(shadow-.34)*5)*.96, [210, 76, 18])
    light[shadow<.328] = [2, 2, 4]
    light += tint(np.exp(-np.abs(shadow-.34)*68), [255, 207, 114])
    light += tint(np.exp(-lens*22)*(np.abs(u)<.34), [169, 84, 29])
    light += tint(np.exp(-q*2.1)*np.maximum(0, 1+.3*dust)*3.3, [245, 110, 29])
    light += tint(np.exp(-abs(v)*55-np.abs(u)*1.9)*2, [255, 222, 141])
    sprite("sgr-a", light*np.clip((1-r)*6,0,1)[...,None], shadow<.34)
    for name, color, hot in [
        ("orion", [218, 49, 105], [165, 111, 232]),
        ("crab", [38, 176, 186], [246, 120, 32]),
        ("eagle", [72, 149, 199], [240, 137, 54]),
        ("pleiades", [51, 112, 224], [88, 172, 248])
    ]:
        n = noise(x, y, 3)
        f = noise(x+n*.08, y+n*.05, 6, 6, .75)
        gas = np.exp(-r*r*5) * np.clip(1-r,0,1)
        light = tint(gas*(.92+.5*n+.28*f)**2, color)
        light += tint(gas*np.maximum(.2, 1-.34*n+.28*f)**2*.68, hot)
        if name=="pleiades":
            light *= .4
        for i in range(96):
            px, py = rng.normal(0, .256, 2)
            s = (.057 if name=="pleiades" else .037) if i<7 else .009
            light += tint(flare(x-px, y-py, s), [194, 216, 255])
        sprite(name, light * np.clip((1-r)*4,0,1)[...,None])


disk()
background()
markers()
