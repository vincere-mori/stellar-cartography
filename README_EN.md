<h1 align="center">Stellar Cartography</h1>
<p align="center">A 3D atlas of the Milky Way in your browser</p>

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/"><strong>Open the atlas</strong></a>
  &nbsp; / &nbsp;
  <a href="README.md">Русский</a>
</p>

[![Map of the Milky Way with the Solar System and Sagittarius A* at the galactic centre](docs/atlas.jpg)](https://vincere-mori.github.io/stellar-cartography/)

## A trip to Europa

Point at the [Solar System](https://vincere-mori.github.io/stellar-cartography/#system) and scroll in. Once the orbits appear, move the pointer to Jupiter, then to Europa. If the moon has slipped behind Jupiter, scroll over its thumbnail at the bottom. Scroll back out to return to the map.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#jupiter/full"><img src="docs/orbits.jpg" width="49%" alt="Io, Europa, Ganymede and Callisto orbiting Jupiter"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#jupiter/europa/close"><img src="docs/europa.jpg" width="49%" alt="Fractures in the ice on Europa"></a>
</p>

Click any screenshot to open that view in the atlas. The one on the right takes you straight to the fractures in Europa’s ice.

## Four more views

On the night side of Earth, city lights trace the Nile all the way to its delta. Beside it, Saturn casts a shadow across its rings.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#earth/night"><img src="docs/night.jpg" width="49%" alt="City lights around the Mediterranean and along the Nile"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn/full"><img src="docs/saturn.jpg" width="49%" alt="Titan above the rings of Saturn and the shadow cast by the planet"></a>
</p>

The Pillars of Creation in the Eagle Nebula are on the left. On the right is Sagittarius A* at the centre of the Milky Way. Try looking at the disc [edge-on](https://vincere-mori.github.io/stellar-cartography/#sgr-a/edge).

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#eagle/pillars"><img src="docs/eagle.jpg" width="49%" alt="Pillars of Creation in the Eagle Nebula"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#sgr-a/full"><img src="docs/centre.jpg" width="49%" alt="The accretion disc around Sagittarius A*"></a>
</p>

Choose a view in «Инструменты» (Tools) and copy the URL to share it. Press `H` to hide the interface and `P` to save a PNG.

<details>
<summary>Controls and routes</summary>

Drag to rotate the map or model. On a phone, tap an object to select it and pinch to zoom.

| Action | Control |
| --- | --- |
| Search by name or Messier number | `/` |
| Open an object on the map | Double-click its label |
| Move to the next or previous object | Right or left arrow |
| Start or skip a flight | `Enter` |
| Cancel a flight or go back | `Esc` |
| Reset the camera | `0` |
| Pause or resume orbital motion | `A` |

To plan a trip, click the plus next to a name in the catalogue or hold `Shift` and click a map label. Open «Маршрут» (Route) under «Перелёты» (Flights), arrange your stops and choose «В путь» (Depart). Press `Enter` at each stop to continue.

Your browser saves the route and observation log locally.

</details>

<details>
<summary>Scale and data sources</summary>

The atlas includes 27 objects, with all eight planets and 12 moons. Positions on the map are approximate. Orbits are compressed, moons are enlarged and time runs faster. The moon descriptions use [orbital distances and periods from JPL](https://ssd.jpl.nasa.gov/sats/elem/sep.html).

Earth uses the August 2004 [Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) composite and a [cloud map](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) from NASA / GSFC (Reto Stöckli). City lights come from the 2016 [Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) composite (NASA Earth Observatory, Joshua Stevens, Suomi NPP / VIIRS). Cloud motion is simulated.

Mercury uses imagery from [MESSENGER](https://science.nasa.gov/photojournal/enhanced-color-mercury-map/) (NASA / Johns Hopkins APL / Carnegie Institution of Washington). The surface of Venus uses radar data from [Magellan](https://astrogeology.usgs.gov/search/map/venus_magellan_global_c3_mdir_synthetic_color_mosaic_4641m) (NASA / USGS).

The Moon uses LROC colour and LOLA elevation data from [NASA / GSFC, CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) (Ernie Wright). Mars uses the [USGS, Viking MDIM 2.1](https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m) mosaic. Jupiter and Neptune have procedural cloud bands. Their storms are illustrative.

Titan uses Cassini imagery at 938 nm (NASA/JPL-Caltech/University of Arizona). Europa and Titan use illustrative colours. Missing polar coverage is filled from adjacent rows. The terrain of Deimos and Titania and the plumes on Io and Enceladus are simulated.

</details>

## Run locally

```bash
git clone https://github.com/vincere-mori/stellar-cartography.git
cd stellar-cartography
python -m http.server 7821 --bind 127.0.0.1
```

Open [localhost:7821](http://localhost:7821) in a browser with WebGL 2. Three.js, fonts and textures are included.

<details>
<summary>Source and tests</summary>

[Camera and flights](src/scene.js), [views](src/views.js), [map](src/models.js), [compass glyphs](src/glyphs.js), [catalogue](src/catalog.js) and [moon orbits](src/satellites.js).

Rendering [Earth](src/earth.js), [Saturn](src/saturn.js), [moons](src/moons.js), [stars](src/stars.js), [nebulae](src/nebula.js) and [star trails](src/transit.js).

Tests use Node.js 22 or newer.

```bash
npm ci
npm test
npm run check
```

After updating Three.js or the fonts, run `npm run vendor` to copy them into the project.

The [desktop prototype](main.py) is still available via `pip install -r requirements.txt` and `python main.py`.

</details>

<details>
<summary>Rebuilding textures</summary>

Use Python with NumPy and Pillow. Put the source maps in one folder, keep the filenames and replace `path/to/maps` below with that folder.

For the Moon, use `lroc_color_poles_4k.tif` and `ldem_16_uint.tif` from the CGI Moon Kit. For Mars, use `mars_viking_mdim21_clrmosaic_1km.jpg` from Viking MDIM 2.1.

| Map | Source file |
| --- | --- |
| Earth by day | [world.topo.bathy.200408.3x5400x2700.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/august/world.topo.bathy.200408.3x5400x2700.jpg) |
| Cloud cover | [cloud_combined_2048.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/content-feature/bluemarble/images/cloud_combined_2048.jpg) |
| City lights | [BlackMarble_2016_3km_gray.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_3km_gray.jpg) |
| Mercury | [PIA17386.jpg](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia17/pia17386/PIA17386.jpg) |
| Venus | [Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif](https://planetarymaps.usgs.gov/mosaic/Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif) |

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
python scripts/sky.py
python scripts/terrain.py path/to/maps
python scripts/clouds.py
python scripts/planets.py path/to/maps
python scripts/moons.py path/to/maps
python scripts/orbits.py
```

The last script packs the small maps for the Solar System overview into `assets/orbits.webp`.

</details>

[GPL-3.0-only](LICENSE) / [Three.js](vendor/THREE-LICENSE) / [Golos Text](assets/fonts/GOLOS-LICENSE) / [Cormorant Garamond](assets/fonts/CORMORANT-LICENSE) / [Oswald](assets/fonts/OSWALD-LICENSE)
