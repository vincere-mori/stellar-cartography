<h1 align="center">Stellar Cartography</h1>
<p align="center">A rotating chart of the Milky Way with 27 objects to explore in 3D</p>

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/"><strong>Open the atlas</strong></a>
  &nbsp; / &nbsp;
  <a href="README.md">Русский</a>
</p>

[![Milky Way chart](docs/atlas.jpg)](https://vincere-mori.github.io/stellar-cartography/)

## [Solar System](https://vincere-mori.github.io/stellar-cartography/#system)

Point at the Solar System and scroll up. Once the orbits appear, scroll over Jupiter, then Europa. You can stop or reverse at any point. Scrolling over empty space zooms in on that part of the chart.

[![Planetary orbits and the asteroid belt](docs/system.jpg)](https://vincere-mori.github.io/stellar-cartography/#system)

Press A to pause or resume. Open **Инструменты** (Tools) to change the orbital speed or choose a camera view. Sizes, distances and orbital periods are compressed. The overview uses a [single texture atlas](scripts/orbits.py). Selecting a planet loads its detailed model.

## Between planets

Open [Mercury](https://vincere-mori.github.io/stellar-cartography/#mercury/full) and choose Neptune in **Перелёты** (Flights). You’ll pass Venus, Earth, Mars, Jupiter, Saturn and Uranus in orbital order. The path is illustrative. Passing a planet doesn’t count as a stop.

On a phone, tap the planet icon and swipe through the list. **Солнечная система** returns to the orbits. **Млечный Путь** opens the galaxy chart.

[![Passing Jupiter on the way to Neptune](docs/flight.jpg)](https://vincere-mori.github.io/stellar-cartography/#mercury/full)

## Moons

In [Jupiter’s orbit](https://vincere-mori.github.io/stellar-cartography/#jupiter/full), scroll over Europa or its name. If Jupiter blocks your view, scroll over Europa’s thumbnail at the bottom. Open **Инструменты** for a [view of all four orbits](https://vincere-mori.github.io/stellar-cartography/#jupiter/moons). Press Esc to return to Jupiter.

[![The four Galilean moons](docs/orbits.jpg)](https://vincere-mori.github.io/stellar-cartography/#jupiter/moons)

Follow the [fractures in Europa’s ice](https://vincere-mori.github.io/stellar-cartography/#jupiter/europa/close), then look for the red ring around Pele on [Io](https://vincere-mori.github.io/stellar-cartography/#jupiter/io/close). These two views keep the same patch of ground in the frame as the moon moves.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#jupiter/europa"><img src="docs/europa.jpg" alt="Europa’s ice shell" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#jupiter/io"><img src="docs/io.jpg" alt="Volcanic surface of Io" width="49%"></a>
</p>

On [Titan](https://vincere-mori.github.io/stellar-cartography/#saturn/titan), switch to [Под дымкой](https://vincere-mori.github.io/stellar-cartography/#saturn/titan/infrared) to see a near-infrared mosaic of the surface from Cassini.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn/titan"><img src="docs/titan.jpg" alt="Haze on Titan" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn/titan/infrared"><img src="docs/titan-surface.jpg" alt="Cassini’s view below the haze" width="49%"></a>
</p>

## Where to look

On the [day side of Earth](https://vincere-mori.github.io/stellar-cartography/#earth/day), clouds cast shadows on the ocean. Switch to [night](https://vincere-mori.github.io/stellar-cartography/#earth/night) and follow the lights along the Nile to its delta. Look along the [horizon](https://vincere-mori.github.io/stellar-cartography/#earth/dawn) for the thin blue rim of the atmosphere.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#earth/full"><img src="docs/earth.jpg" alt="Earth at twilight" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#earth/night"><img src="docs/night.jpg" alt="City lights around the Mediterranean" width="49%"></a>
</p>

On Venus, select [Радар](https://vincere-mori.github.io/stellar-cartography/#venus/radar) to see the surface beneath the clouds. The radar mosaic uses false colour.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#venus/full"><img src="docs/venus.jpg" alt="Venus cloud cover" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#venus/radar"><img src="docs/radar.jpg" alt="Magellan radar mosaic of Venus" width="49%"></a>
</p>

Zoom in on [Mercury’s craters](https://vincere-mori.github.io/stellar-cartography/#mercury/craters). For a clear view of the narrow rings of Uranus, look down on its [pole](https://vincere-mori.github.io/stellar-cartography/#uranus/pole).

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#mercury/full"><img src="docs/mercury.jpg" alt="Mercury" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#uranus/full"><img src="docs/uranus.jpg" alt="Uranus and its rings" width="49%"></a>
</p>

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

Hover over a thumbnail to pause the map. Double-click it to visit an object. On a phone, tap a thumbnail and choose **Открыть**. The interface is in Russian.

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

Open **Перелёты**, then **Маршрут** (Route). Reorder your stops here or pick the Solar System tour from the Sun to Neptune.

Click the plus sign in the catalog or **Shift + click** a map marker to add a stop. On a phone, select a marker, open **Перелёты** and tap **В маршрут**. Choose **В путь** in the route list to depart.

Press **Enter** after arrival to move to the next stop. Cancelling a flight keeps the stop in the queue. The browser saves the route and journal. Both are in **Перелёты**.

| Input | Action |
| --- | --- |
| Double-click a marker | Fly directly to it |
| Wheel | Zoom in on the object under the pointer or pull back |
| Drag / pinch | Orbit / change the zoom level |
| Left / Right | Select a neighbour on the chart or fly to it from orbit |
| Enter / Esc | Fly or skip / cancel or return |
| / | Search the catalog |
| 0 / H | Reset camera / hide controls |
| A | Pause or resume the animation |
| P | Save a PNG of the system or a close-up |

Six planets have 12 orbiting moons, including Earth’s Moon. Orbits are compressed, moons enlarged and motion accelerated. The info panels use [orbital distances and periods](https://ssd.jpl.nasa.gov/sats/elem/sep.html). Press A to pause motion while keeping control of the camera.

Earth uses the August 2004 [Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) composite and a [cloud map](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) from NASA / GSFC (Reto Stöckli). City lights come from the 2016 [Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) composite (NASA Earth Observatory, Joshua Stevens, Suomi NPP / VIIRS). Cloud motion is simulated.

Mercury uses imagery from [MESSENGER](https://science.nasa.gov/photojournal/enhanced-color-mercury-map/) (NASA / Johns Hopkins APL / Carnegie Institution of Washington). The surface of Venus uses radar data from [Magellan](https://astrogeology.usgs.gov/search/map/venus_magellan_global_c3_mdir_synthetic_color_mosaic_4641m) (NASA / USGS).

The Moon uses LROC colour and LOLA elevation data from [NASA / GSFC, CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) (Ernie Wright). Mars uses the [USGS, Viking MDIM 2.1](https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m) mosaic. Jupiter and Neptune have procedural cloud bands. Their storms are illustrative.

Planet distances are measured from the Sun. Other distances are measured from Earth. Positions on the chart, proportions, colours and travel times are illustrative. To replay the compass animation, open **Инструменты**, choose **Управление и графика** and select **Повторить заставку**. Direct links skip the intro.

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

For [Earth](src/earth.js), Mercury and Venus, save these files in the same folder - [world.topo.bathy.200408.3x5400x2700.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/august/world.topo.bathy.200408.3x5400x2700.jpg), [cloud_combined_2048.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/content-feature/bluemarble/images/cloud_combined_2048.jpg), [BlackMarble_2016_3km_gray.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_3km_gray.jpg), [PIA17386.jpg](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia17/pia17386/PIA17386.jpg), [Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif](https://planetarymaps.usgs.gov/mosaic/Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif).

```bash
python scripts/planets.py path/to/maps
```

For the [moons](src/moons.js), download the NASA and USGS mosaics into the same folder using their original filenames. Titan uses Cassini imagery at 938 nm (NASA/JPL-Caltech/University of Arizona). Europa and Titan use illustrative colours. Missing polar coverage is filled from adjacent rows. The terrain of Deimos and Titania and the plumes on Io and Enceladus are simulated.

| Moon | NASA or USGS mosaic |
| --- | --- |
| [Europa](https://astrogeology.usgs.gov/search/map/europa_voyager_galileo_ssi_global_mosaic_500m) | [Europa_Voyager_GalileoSSI_global_mosaic_500m.tif](https://planetarymaps.usgs.gov/mosaic/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif) |
| [Io](https://astrogeology.usgs.gov/search/map/io_galileo_ssi_global_color_merge_mosaic_1km) | [Io_Galileo_SSI_Global_Mosaic_ClrMerge_1km.tif](https://planetarymaps.usgs.gov/mosaic/Io_Galileo_SSI_Global_Mosaic_ClrMerge_1km.tif) |
| [Titan](https://science.nasa.gov/resource/titan-mosaic-the-surface-under-the-haze/) | [PIA22770.tif](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/p/i/a/PIA22770.tif) |
| [Ganymede](https://astrogeology.usgs.gov/search/map/ganymede_voyager_galileo_ssi_global_mosaic_1km) | [Ganymede_Voyager_GalileoSSI_global_mosaic_1km.tif](https://planetarymaps.usgs.gov/mosaic/Ganymede_Voyager_GalileoSSI_global_mosaic_1km.tif) |
| [Callisto](https://astrogeology.usgs.gov/search/map/callisto_galileo_voyager_global_mosaic_1km) | [Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif](https://planetarymaps.usgs.gov/mosaic/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif) |
| [Phobos](https://astrogeology.usgs.gov/search/map/phobos_mars_express_src_global_mosaic_12m) | [Phobos_ME_SRC_Mosaic_Global_16ppd.tif](https://planetarymaps.usgs.gov/mosaic/Phobos_ME_SRC_Mosaic_Global_16ppd.tif) |
| [Triton](https://astrogeology.usgs.gov/search/map/triton_voyager_2_global_color_mosaic_600m) | [Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif](https://planetarymaps.usgs.gov/mosaic/Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif) |
| [Rhea](https://astrogeology.usgs.gov/search/map/rhea_cassini_voyager_global_mosaic_417m) | [Rhea_Cassini_Voyager_mosaic_global_417m.tif](https://planetarymaps.usgs.gov/mosaic/Rhea_Cassini_Voyager_mosaic_global_417m.tif) |
| [Enceladus](https://astrogeology.usgs.gov/search/map/enceladus_cassini_iss_global_mosaic_hpf_110m) | [Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif](https://planetarymaps.usgs.gov/mosaic/Enceladus/Cassini/Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif) |

```bash
python scripts/moons.py path/to/maps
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
