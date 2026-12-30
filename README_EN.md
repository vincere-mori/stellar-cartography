<h1 align="center">Stellar Cartography</h1>
<p align="center">A 3D atlas of the Milky Way. Plot a course for the survey ship Strizh and take the camera into orbit.</p>

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/"><strong>Open the atlas</strong></a>
  &nbsp; / &nbsp;
  <a href="https://vincere-mori.github.io/stellar-cartography/#strizh">Inspect the ship</a>
  &nbsp; / &nbsp;
  <a href="README.md">Русский</a>
</p>

[![Milky Way navigation deck](docs/atlas.jpg)](https://vincere-mori.github.io/stellar-cartography/)

## First flight

Select [Saturn](https://vincere-mori.github.io/stellar-cartography/#saturn) and press **Enter**. Drag until you see the rings edge-on. Then fly to [Sagittarius A*](https://vincere-mori.github.io/stellar-cartography/#sgr-a) and look above the shadow. The bright arc is light from the far side of the disk.

The interface is in Russian. Use **Каталог** to search by name or Messier number. Choose **Данные** for measurements, an observation tip and a NASA reference.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn"><img src="docs/saturn.jpg" alt="Saturn and the Cassini Division" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#sgr-a"><img src="docs/centre.jpg" alt="Sagittarius A*" width="49%"></a>
</p>

## A course of your own

**Shift + click** adds a stop. On a phone, select a marker and tap **В маршрут**. Open **Маршрут** to reorder the stops and choose **В путь** to depart. An empty route also offers a five-stop trip from the Sun to the galactic centre.

After arrival, **Enter** takes you to the next stop. Cancelling a flight keeps the stop in the queue. The browser remembers the route, current location and journal.

## SC-01 / Strizh

Click the ship in the lower left to open the [hangar](https://vincere-mori.github.io/stellar-cartography/#strizh). The same model flies during the jump. In the hangar you can orbit it, inspect the bridge and optics, and look inside the engine bells.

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

Distances are approximate and measured from Earth, except for Saturn's mean distance from the Sun. Positions on the chart, proportions, colours and travel times are illustrative.

## Run locally

```bash
git clone https://github.com/vincere-mori/stellar-cartography.git
cd stellar-cartography
python -m http.server 7821 --bind 127.0.0.1
```

Open [localhost:7821](http://localhost:7821) in a WebGL 2 browser. Three.js, fonts and models are bundled. GitHub Pages serves the project directly from `main`.

<details>
<summary>Source, asset generation and tests</summary>

[SpaceScene](src/scene.js) handles the camera and travel. [Models](src/models.js) and [nebulae](src/nebula.js) contain the shaders. The [catalog](src/catalog.js) holds the object data and references.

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

[GPL-3.0-only](LICENSE) / [Three.js](vendor/THREE-LICENSE) / [Golos Text](assets/fonts/GOLOS-LICENSE) / [Oswald](assets/fonts/OSWALD-LICENSE)
