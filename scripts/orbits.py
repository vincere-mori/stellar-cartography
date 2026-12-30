"""Упаковка уменьшенных карт в одну текстуру для общего вида."""

from pathlib import Path

from PIL import Image

assets = Path(__file__).resolve().parents[1] / "assets"
names = ["mercury", "venus", "earth", "mars", "jupiter", "moon", "uranus", "neptune"]
atlas = Image.new("RGB", (256, len(names) * 128))

for row, name in enumerate(names):
    with Image.open(assets / f"{name}-map.webp") as source:
        tile = source.convert("RGB").resize((256, 128), Image.Resampling.LANCZOS)
    atlas.paste(tile, (0, row * 128))

atlas.save(assets / "orbits.webp", quality=89, method=5)
