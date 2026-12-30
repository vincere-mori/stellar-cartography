<h1 align="center">Stellar Cartography</h1>
<p align="center">A rotating chart of the Milky Way with twelve objects to explore in 3D</p>

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/"><strong>Open the atlas</strong></a>
  &nbsp; / &nbsp;
  <a href="README.md">Русский</a>
</p>

[![Milky Way chart](docs/atlas.jpg)](https://vincere-mori.github.io/stellar-cartography/)

## Where to look

Look for the central peak in the Moon’s [Tycho crater](https://vincere-mori.github.io/stellar-cartography/#moon/tycho), then follow the cliffs along [Valles Marineris](https://vincere-mori.github.io/stellar-cartography/#mars/valleys) on Mars.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#moon/tycho"><img src="docs/moon.jpg" alt="Tycho crater" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#mars/valleys"><img src="docs/mars.jpg" alt="Valles Marineris" width="49%"></a>
</p>

Compare Jupiter’s [Great Red Spot](https://vincere-mori.github.io/stellar-cartography/#jupiter/storm) with the white ovals to its south. On Neptune, follow the bright clouds along the [dark vortex](https://vincere-mori.github.io/stellar-cartography/#neptune/storm).

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#jupiter/storm"><img src="docs/jupiter.jpg" alt="The Great Red Spot" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#neptune/full"><img src="docs/neptune.jpg" alt="Neptune" width="49%"></a>
</p>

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

Zoom in on the [sunspots](https://vincere-mori.github.io/stellar-cartography/#sun/spots) to see the fine strands around each dark centre. On [Proxima Centauri](https://vincere-mori.github.io/stellar-cartography/#proxima/corona), follow the loops of plasma above the limb. In the [Pleiades](https://vincere-mori.github.io/stellar-cartography/#pleiades/veil), drag sideways to see the stars behind the blue dust.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#sun/spots"><img src="docs/sun.jpg" alt="Sunspot detail" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#proxima/full"><img src="docs/proxima.jpg" alt="Proxima Centauri" width="49%"></a>
</p>

Choose a view below the name, then copy the URL to share that angle. Search **Каталог** by name or Messier number. **Об объекте** opens the measurements and NASA references.

## A course of your own

Use the plus sign beside an object in the catalog to add a stop. The route menu also has a six-stop tour of the Solar System from the Sun to Neptune.

**Shift + click** adds a stop. On a phone, select a marker and tap **В маршрут**. Open **Маршрут** to reorder the stops and choose **В путь** to depart. An empty route also offers a five-stop trip from the Sun to the galactic centre.

Press **Enter** after arrival to move to the next stop. Cancelling a flight keeps the stop in the queue. The browser remembers the route and journal.

[![Flight to Saturn](docs/flight.jpg)](https://vincere-mori.github.io/stellar-cartography/#saturn)

| Input | Action |
| --- | --- |
| Double-click a marker | Fly directly to it |
| Drag, wheel or pinch | Orbit and zoom |
| Left / Right | Select a neighbour on the chart or fly to it from orbit |
| Enter / Esc | Fly or skip / cancel or return |
| / | Search the catalog |
| 0 / H | Reset camera / hide controls |
| P | Save a PNG from orbit |

The Moon uses LROC colour and LOLA elevation data from [NASA / GSFC, CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) (Ernie Wright). Mars uses the [USGS, Viking MDIM 2.1](https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m) mosaic. Jupiter and Neptune have procedural cloud bands. Their storms are illustrative.

Planet distances are measured from the Sun. Other distances are measured from Earth. Positions on the chart, proportions, colours and travel times are illustrative. Open the help menu to replay the falling glyphs.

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

The [transit shader](src/transit.js) draws the trails between views. [Stellar surfaces](src/stars.js) and [camera positions](src/views.js) are separate modules. To rebuild the chart textures, use Python with NumPy and Pillow.

```bash
python scripts/sky.py
```

The finished maps and thumbnails are included. To rebuild them, put the three source files in one directory (`lroc_color_poles_4k.tif`, `ldem_16_uint.tif`, `mars_viking_mdim21_clrmosaic_1km.jpg`).

```bash
python scripts/terrain.py path/to/maps
python scripts/clouds.py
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
