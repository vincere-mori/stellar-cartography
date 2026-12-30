"""Paint the Strizh hull sheet. Run before strizh.py with Pillow and NumPy installed."""

from pathlib import Path
import random

import numpy as np
from PIL import Image, ImageDraw

work = Path(__file__).resolve().parents[1] / "artifacts"
work.mkdir(exist_ok=True)
random.seed(51)
rng = np.random.default_rng(51)
side = 384
sheet = Image.new("RGB", (side*4, side*4))
palette = [
    "#39414a", "#64686b", "#b7b6ae", "#9d9d98",
    "#be501e", "#1d242b", "#514238", "#988164",
    "#bdbdb6", "#ad4822", "#99968c", "#373d45",
    "#adada5", "#313842", "#a19e92", "#3b4148",
]
black = "#21262b"
cream = "#d9d5c7"
yellow = "#d8a646"


def digits(code, x, y, scale, ink):
    glyphs = {
        "S": ["1111","1000","1000","1111","0001","0001","1111"],
        "C": ["1111","1000","1000","1000","1000","1000","1111"],
        "0": ["1111","1001","1001","1001","1001","1001","1111"],
        "1": ["0110","1110","0010","0010","0010","0010","1111"],
        "-": ["0000","0000","0000","1111","0000","0000","0000"],
    }
    for letter in code:
        for j, line in enumerate(glyphs[letter]):
            for i, on in enumerate(line):
                if on == "1":
                    draw.rectangle((x+i*scale, y+j*scale*2, x+(i+1)*scale, y+(j+1)*scale*2), ink)
        x += 5*scale


for index, base in enumerate(palette):
    panel = Image.new("RGB", (side,side), base)
    draw = ImageDraw.Draw(panel)
    if index in [2,3,4,8,9,10,11,12,13,14,15]:
        draw.rounded_rectangle((13,14,370,370), 16, outline="#24292c", width=3)
        draw.line((26,18,351,18),fill="#ccccbb",width=2)
        for x in [29, 355]:
            for y in [28,184,355]:
                draw.ellipse((x-6,y-6,x+6,y+6), fill="#1a1e22")
                draw.ellipse((x-3,y-2,x+3,y+4), fill="#838587")
        for x in (48,294):
            draw.rectangle((x,12,x+39,28), fill=black)
            draw.rectangle((x+4,9,x+34,20), fill="#696c69")
    if index in [2,4,12]:
        draw.line([(17,280),(184,280),(226,318),(370,318)],fill=black,width=3)
        draw.rectangle((260,58,322,96),fill="#373c42")
        for j in range(3):
            draw.line((265,66+10*j,317-7*j,66+10*j), fill=cream,width=3)
        draw.rectangle((67,225,88,232),fill=black)
        draw.rectangle((97,225,118,232),fill=black)
    if index == 3:
        for x in [120,282]:
            draw.line((x,14,x,370),fill=black,width=3)
            draw.line((x+4,14,x+4,370),fill=cream,width=2)
        for x in (52,290):
            draw.rectangle((x,266,x+38,316),fill="#343c43")
    if index == 8:
        digits("SC-01", 45, 104, 12, black)
        draw.rectangle((44,301,332,316),fill="#a23a18")
    if index == 9:
        draw.polygon([(29,95),(355,158),(355,236),(29,173)],fill=cream)
        draw.polygon([(29,207),(355,270),(355,290),(29,227)],fill=cream)
    if index == 10:
        for y in [90,190,290]:
            draw.polygon([(42,y-26),(201,y+8),(342,y-26),(342,y+19),(201,y+56),(42,y+19)],fill=black)
    if index == 11:
        for x in range(19,345,46):
            draw.polygon([(x,335),(x+23,335),(x+43,51),(x+20,51)],fill=yellow)
    if index == 12:
        digits("01",80,81,18,black)
    if index == 13:
        for y in range(40,349,27):
            draw.rectangle((46,y,337,y+17),fill="#0e1114")
            draw.line((46,y+17,337,y+17),fill="#777f83",width=3)
    if index == 14:
        for r in [132,115,78,69]:
            draw.ellipse((192-r,192-r,192+r,192+r),outline=black,width=6)
        draw.line((192,61,192,315),fill=black,width=6)
    if index == 15:
        digits("01", 91, 62, 19, cream)
    for i in range(130):
        x, y = random.randint(0,side), random.randint(0,side)
        length = random.randrange(2,40)
        draw.line((x,y,x+length,y+random.randint(-8,8)),fill=random.choice([black,"#b5b5a9"]),width=1)
    surface = np.asarray(panel, dtype=float)
    y, x = np.indices((side,side))
    dist = np.minimum.reduce([x,side-x,y,side-y])
    noise = rng.normal(0, 6, (side,side))
    for n, strength in [(6,7), (25,6), (90,5)]:
        field = Image.fromarray(rng.standard_normal((n,n),dtype=np.float32))
        noise += np.asarray(field.resize((side,side),Image.Resampling.BICUBIC))*strength
    surface *= (1-.45*np.exp(-dist/19))[:,:,None]
    surface += noise[:,:,None]
    surface[(dist<12) & (noise>dist+8)] = [143,145,142]
    tile = Image.fromarray(np.clip(surface,0,255).astype("uint8"))
    sheet.paste(tile, (index%4*side,index//4*side))

sheet.save(work/"hull.jpg",quality=91)
