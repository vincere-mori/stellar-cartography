<h1 align="center">Stellar Cartography</h1>
<p align="center">A rotating chart of the Milky Way with eight objects to explore in 3D</p>

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/"><strong>Open the atlas</strong></a>
  &nbsp; / &nbsp;
  <a href="https://vincere-mori.github.io/stellar-cartography/#strizh">Inspect the ship</a>
  &nbsp; / &nbsp;
  <a href="README.md">Русский</a>
</p>

[![Milky Way chart](docs/atlas.jpg)](https://vincere-mori.github.io/stellar-cartography/)

## Where to look

Hover over a glyph to pause the map. Double-click it to visit an object. On a phone, tap a glyph and choose **Открыть**. The interface is in Russian.

Start at [Saturn's rings](https://vincere-mori.github.io/stellar-cartography/#saturn/rings). The wide dark gap is the Cassini Division. Switch to the [north pole](https://vincere-mori.github.io/stellar-cartography/#saturn/north) to see the hexagon around the polar vortex.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn/full"><img src="docs/saturn.jpg" alt="Saturn and the Cassini Division" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn/north"><img src="docs/north.jpg" alt="Saturn's north pole" width="49%"></a>
</p>

Four bright stars in the [Trapezium](https://vincere-mori.github.io/stellar-cartography/#orion/trapezium) light up a cavity in the Orion Nebula. Drag the [Crab Nebula](https://vincere-mori.github.io/stellar-cartography/#crab/filaments) to see the filaments surrounding its pulsar.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#orion/full"><img src="docs/orion.jpg" alt="Orion Nebula" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#crab/full"><img src="docs/crab.jpg" alt="Crab Nebula" width="49%"></a>
</p>

Turn the [Pillars of Creation](https://vincere-mori.github.io/stellar-cartography/#eagle/pillars) sideways to see their illuminated edges. Near the centre of the galaxy, look at the [disk of Sagittarius A* edge-on](https://vincere-mori.github.io/stellar-cartography/#sgr-a/edge).

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#eagle/full"><img src="docs/eagle.jpg" alt="Eagle Nebula" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#sgr-a/full"><img src="docs/centre.jpg" alt="Sagittarius A*" width="49%"></a>
</p>

Choose a view below the name, then copy the URL to share that angle. Search **Каталог** by name or Messier number. **Об объекте** opens the measurements and NASA references.

## A course of your own

**Shift + click** adds a stop. On a phone, select a marker and tap **В маршрут**. Open **Маршрут** to reorder the stops and choose **В путь** to depart. An empty route also offers a five-stop trip from the Sun to the galactic centre.

After arrival, **Enter** takes you to the next stop. Cancelling a flight keeps the stop in the queue. The browser remembers the route, current location and journal.

## SC-01 / Strizh

Click the ship icon at the top right to open the [hangar](https://vincere-mori.github.io/stellar-cartography/#strizh). The same model flies during the jump. In the hangar you can orbit it, inspect the bridge and optics, and look inside the engine bells.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#strizh"><img src="docs/hangar.jpg" alt="Strizh in the hangar" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#strizh"><img src="docs/flight.jpg" alt="Rear view during a jump" width="49%"></a>
</p>

| Input | Action |
| --- | --- |
| Double-click a marker | Fly directly to it |
| Drag, wheel or pinch | Orbit and zoom |
| Enter / Esc | Fly or skip / cancel or return |
| / | Search the catalog |
| 0 / H | Reset camera / hide controls |
| P | Save a PNG from orbit |

Distances are approximate and measured from Earth, except for Saturn's mean distance from the Sun. The celestial objects are procedural models. Positions on the chart, proportions, colours and travel times are illustrative. Open the help menu to replay the falling glyphs.

## Run locally

```bash
git clone https://github.com/vincere-mori/stellar-cartography.git
cd stellar-cartography
python -m http.server 7821 --bind 127.0.0.1
```

Open [localhost:7821](http://localhost:7821) in a WebGL 2 browser. Three.js, fonts and models are bundled. GitHub Pages serves the project directly from `main`.

<details>
<summary>Source, asset generation and tests</summary>

[SpaceScene](src/scene.js) handles the camera and travel. [Models](src/models.js), [Saturn](src/saturn.js) and [nebulae](src/nebula.js) contain the shaders. The [catalog](src/catalog.js) holds the object data and references.

The [ship](assets/strizh.glb) has 33,340 triangles and nine materials. Rebuild it using Python with NumPy and Pillow, then Blender 4.5. The editable scene is written to `artifacts/Strizh.blend`. The last command regenerates the chart textures separately.

```bash
python scripts/hull.py
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/strizh.py
python scripts/sky.py
```

Tests use Node.js 22 or newer.

```bash
npm ci
npm test
npm run check
npm run vendor
```

The [desktop prototype](main.py) is still available via `pip install -r requirements.txt` and `python main.py`.

</details>

[GPL-3.0-only](LICENSE) / [Three.js](vendor/THREE-LICENSE) / [Golos Text](assets/fonts/GOLOS-LICENSE) / [Cormorant Garamond](assets/fonts/CORMORANT-LICENSE) / [Oswald](assets/fonts/OSWALD-LICENSE)
