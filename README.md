<h1 align="center">Stellar Cartography</h1>
<p align="center">Трёхмерный атлас Млечного Пути для браузера</p>

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/"><strong>Открыть атлас</strong></a>
  &nbsp; / &nbsp;
  <a href="README_EN.md">English</a>
</p>

[![Млечный Путь со Стрельцом A* в центре и Солнечной системой справа](docs/atlas.jpg)](https://vincere-mori.github.io/stellar-cartography/)

## Как долететь до Европы

Наведи курсор на [Солнечную систему](https://vincere-mori.github.io/stellar-cartography/#system) и крути колесо вперёд. Когда появятся орбиты, переведи курсор на Юпитер, потом на Европу. Если она спряталась за планетой, подойдёт и её миниатюра внизу. Чтобы вернуться к карте, крути колесо на себя.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#jupiter/full"><img src="docs/orbits.jpg" width="49%" alt="Ио, Европа, Ганимед и Каллисто на орбитах вокруг Юпитера"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#jupiter/europa/close"><img src="docs/europa.jpg" width="49%" alt="Разломы на ледяной поверхности Европы"></a>
</p>

Справа видна сетка разломов во льду Европы. Нажми на любой снимок, чтобы открыть этот ракурс в атласе.

## Ещё четыре ракурса

На ночной стороне Земли по огням городов можно проследить русло Нила до самой дельты. У Сатурна хорошо видно, где тень планеты пересекает кольца.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#earth/night"><img src="docs/night.jpg" width="49%" alt="Огни городов вокруг Средиземного моря и вдоль Нила"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn/full"><img src="docs/saturn.jpg" width="49%" alt="Титан над кольцами Сатурна и тень планеты на кольцах"></a>
</p>

Слева видны Столпы Творения в туманности Орёл. Справа светится диск вокруг Стрельца A* в центре Млечного Пути. На диск можно посмотреть и [с ребра](https://vincere-mori.github.io/stellar-cartography/#sgr-a/edge).

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#eagle/pillars"><img src="docs/eagle.jpg" width="49%" alt="Столпы Творения в туманности Орёл"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#sgr-a/full"><img src="docs/centre.jpg" width="49%" alt="Аккреционный диск вокруг Стрельца A*"></a>
</p>

Чтобы поделиться видом, выбери ракурс в «Инструментах» и скопируй адрес страницы. `H` скрывает интерфейс, `P` сохраняет снимок в PNG.

<details>
<summary>Управление и маршруты</summary>

Потяни мышью, чтобы повернуть карту или модель. На телефоне коснись объекта и меняй масштаб двумя пальцами.

| Действие | Управление |
| --- | --- |
| Найти объект по имени или номеру Мессье | `/` |
| Открыть объект на карте | Двойной щелчок по метке |
| Перейти к соседнему объекту | Стрелки влево и вправо |
| Начать или пропустить перелёт | `Enter` |
| Отменить перелёт или вернуться назад | `Esc` |
| Вернуть камеру в исходное положение | `0` |
| Остановить или продолжить движение на орбите | `A` |

Чтобы собрать свой маршрут, нажми плюс рядом с названием в каталоге или щёлкни по метке с зажатым `Shift`. В меню «Перелёты» открой «Маршрут», расставь остановки и нажми «В путь». После каждой остановки нажимай `Enter`, чтобы лететь дальше.

Маршрут и журнал наблюдений хранятся в браузере.

</details>

<details>
<summary>Масштаб и источники данных</summary>

В атласе 27 объектов, в том числе все восемь планет и 12 спутников. Положение объектов на карте условное. Орбиты сжаты, спутники увеличены, время ускорено. В карточках спутников указаны [расстояния и периоды обращения по данным JPL](https://ssd.jpl.nasa.gov/sats/elem/sep.html).

Для Земли использованы [Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) за август 2004 года и [карта облаков](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) NASA / GSFC (Reto Stöckli). Огни городов взяты из [Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) за 2016 год (NASA Earth Observatory, Joshua Stevens, Suomi NPP / VIIRS). Движение облаков смоделировано.

Поверхность Меркурия собрана по снимкам [MESSENGER](https://science.nasa.gov/photojournal/enhanced-color-mercury-map/) (NASA / Johns Hopkins APL / Carnegie Institution of Washington), Венеры по данным радара [Magellan](https://astrogeology.usgs.gov/search/map/venus_magellan_global_c3_mdir_synthetic_color_mosaic_4641m) (NASA / USGS).

Цвет и рельеф Луны взяты с карт LROC и LOLA из [NASA / GSFC, CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) (Ernie Wright). Поверхность Марса собрана по мозаике [USGS, Viking MDIM 2.1](https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m). Облачные пояса Юпитера и Нептуна созданы процедурно. Положение вихрей условное.

Карта Титана собрана из снимков Cassini на длине волны 938 нм (NASA/JPL-Caltech/University of Arizona). Цвета Титана и Европы условные. В полярных областях пробелы в съёмке заполнены по соседним участкам. Рельеф Деймоса и Титании, выбросы на Ио и Энцеладе смоделированы.

</details>

## Локальный запуск

```bash
git clone https://github.com/vincere-mori/stellar-cartography.git
cd stellar-cartography
python -m http.server 7821 --bind 127.0.0.1
```

Открой [localhost:7821](http://localhost:7821) в браузере с WebGL 2. Three.js, шрифты и текстуры уже в репозитории.

<details>
<summary>Код и тесты</summary>

[Камера и перелёты](src/scene.js), [ракурсы](src/views.js), [карта](src/models.js), [знаки компаса](src/glyphs.js), [каталог](src/catalog.js) и [орбиты спутников](src/satellites.js).

Как устроены [Земля](src/earth.js), [Сатурн](src/saturn.js), [спутники](src/moons.js), [звёзды](src/stars.js), [туманности](src/nebula.js) и [звёздные следы при перелёте](src/transit.js).

Для тестов нужен Node.js 22 или новее.

```bash
npm ci
npm test
npm run check
```

После обновления Three.js или шрифтов выполни `npm run vendor`, чтобы скопировать их в проект.

Старый [настольный прототип](main.py) запускается отдельно через `pip install -r requirements.txt` и `python main.py`.

</details>

<details>
<summary>Сборка текстур из исходных снимков</summary>

Для повторной сборки нужны Python, NumPy и Pillow. Сложи исходные карты в одну папку, сохранив имена файлов. В командах ниже замени `path/to/maps` на путь к ней.

Для Луны нужны `lroc_color_poles_4k.tif` и `ldem_16_uint.tif` из CGI Moon Kit, для Марса нужен `mars_viking_mdim21_clrmosaic_1km.jpg` из Viking MDIM 2.1.

| Карта | Исходный файл |
| --- | --- |
| Земля днём | [world.topo.bathy.200408.3x5400x2700.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/august/world.topo.bathy.200408.3x5400x2700.jpg) |
| Облака Земли | [cloud_combined_2048.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/content-feature/bluemarble/images/cloud_combined_2048.jpg) |
| Огни городов | [BlackMarble_2016_3km_gray.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_3km_gray.jpg) |
| Меркурий | [PIA17386.jpg](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia17/pia17386/PIA17386.jpg) |
| Венера | [Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif](https://planetarymaps.usgs.gov/mosaic/Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif) |

| Спутник | Мозаика NASA или USGS |
| --- | --- |
| [Европа](https://astrogeology.usgs.gov/search/map/europa_voyager_galileo_ssi_global_mosaic_500m) | [Europa_Voyager_GalileoSSI_global_mosaic_500m.tif](https://planetarymaps.usgs.gov/mosaic/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif) |
| [Ио](https://astrogeology.usgs.gov/search/map/io_galileo_ssi_global_color_merge_mosaic_1km) | [Io_Galileo_SSI_Global_Mosaic_ClrMerge_1km.tif](https://planetarymaps.usgs.gov/mosaic/Io_Galileo_SSI_Global_Mosaic_ClrMerge_1km.tif) |
| [Титан](https://science.nasa.gov/resource/titan-mosaic-the-surface-under-the-haze/) | [PIA22770.tif](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/p/i/a/PIA22770.tif) |
| [Ганимед](https://astrogeology.usgs.gov/search/map/ganymede_voyager_galileo_ssi_global_mosaic_1km) | [Ganymede_Voyager_GalileoSSI_global_mosaic_1km.tif](https://planetarymaps.usgs.gov/mosaic/Ganymede_Voyager_GalileoSSI_global_mosaic_1km.tif) |
| [Каллисто](https://astrogeology.usgs.gov/search/map/callisto_galileo_voyager_global_mosaic_1km) | [Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif](https://planetarymaps.usgs.gov/mosaic/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif) |
| [Фобос](https://astrogeology.usgs.gov/search/map/phobos_mars_express_src_global_mosaic_12m) | [Phobos_ME_SRC_Mosaic_Global_16ppd.tif](https://planetarymaps.usgs.gov/mosaic/Phobos_ME_SRC_Mosaic_Global_16ppd.tif) |
| [Тритон](https://astrogeology.usgs.gov/search/map/triton_voyager_2_global_color_mosaic_600m) | [Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif](https://planetarymaps.usgs.gov/mosaic/Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif) |
| [Рея](https://astrogeology.usgs.gov/search/map/rhea_cassini_voyager_global_mosaic_417m) | [Rhea_Cassini_Voyager_mosaic_global_417m.tif](https://planetarymaps.usgs.gov/mosaic/Rhea_Cassini_Voyager_mosaic_global_417m.tif) |
| [Энцелад](https://astrogeology.usgs.gov/search/map/enceladus_cassini_iss_global_mosaic_hpf_110m) | [Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif](https://planetarymaps.usgs.gov/mosaic/Enceladus/Cassini/Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif) |

```bash
python scripts/sky.py
python scripts/terrain.py path/to/maps
python scripts/clouds.py
python scripts/planets.py path/to/maps
python scripts/moons.py path/to/maps
python scripts/orbits.py
```

Последний скрипт собирает миниатюры для общего вида Солнечной системы в `assets/orbits.webp`.

</details>

[GPL-3.0-only](LICENSE) / [Three.js](vendor/THREE-LICENSE) / [Golos Text](assets/fonts/GOLOS-LICENSE) / [Cormorant Garamond](assets/fonts/CORMORANT-LICENSE) / [Oswald](assets/fonts/OSWALD-LICENSE)
