<h1 align="center">Stellar Cartography</h1>
<p align="center">Трёхмерный атлас Млечного Пути. Проложите курс для разведчика "Стриж" и рассмотрите каждую остановку с орбиты.</p>

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/"><strong>Открыть карту</strong></a>
  &nbsp; / &nbsp;
  <a href="https://vincere-mori.github.io/stellar-cartography/#strizh">Осмотреть корабль</a>
  &nbsp; / &nbsp;
  <a href="README_EN.md">English</a>
</p>

[![Карта Млечного Пути и пульт управления](docs/atlas.jpg)](https://vincere-mori.github.io/stellar-cartography/)

## Первый полёт

Выберите [Сатурн](https://vincere-mori.github.io/stellar-cartography/#saturn) и нажмите **Enter**. Поверните камеру так, чтобы кольца стали тонкой линией. Затем отправляйтесь к [Стрельцу A*](https://vincere-mori.github.io/stellar-cartography/#sgr-a). Над тенью чёрной дыры видна яркая дуга. Так выглядит дальняя сторона диска, свет от которой огибает чёрную дыру.

В каталоге можно искать по имени или номеру Мессье. Кнопка "Данные" открывает характеристики объекта, подсказку для наблюдения и ссылку на NASA.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn"><img src="docs/saturn.jpg" alt="Сатурн и щель Кассини" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#sgr-a"><img src="docs/centre.jpg" alt="Стрелец A*" width="49%"></a>
</p>

## Свой маршрут

Добавляйте остановки через **Shift + клик**. На телефоне выберите объект и нажмите "В маршрут". Во вкладке "Маршрут" расставьте остановки по порядку и нажмите "В путь". Если список пуст, можно выбрать готовый маршрут из пяти остановок от Солнца до центра галактики.

После прибытия **Enter** отправит корабль дальше. Если отменить перелёт, остановка останется в списке. Браузер запоминает маршрут, положение корабля и бортовой журнал.

## SC-01 / Стриж

Нажмите на корабль в левом нижнем углу, чтобы открыть [ангар](https://vincere-mori.github.io/stellar-cartography/#strizh). В полёте видна та же модель. В ангаре можно приблизить окна рубки, осмотреть оптику между носовыми балками и заглянуть внутрь сопел.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#strizh"><img src="docs/hangar.jpg" alt="Стриж в ангаре" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#strizh"><img src="docs/flight.jpg" alt="Вид с кормы в полёте" width="49%"></a>
</p>

| Управление | Действие |
| --- | --- |
| Двойной клик по метке | Сразу вылететь к объекту |
| Перетаскивание, колесо или жест двумя пальцами | Повернуть и приблизить |
| Enter / Esc | Вылететь или пропустить перелёт / отменить или вернуться |
| / | Открыть поиск |
| 0 / H | Сбросить камеру / скрыть панели |
| P | Сохранить снимок с орбиты в PNG |

Расстояния указаны от Земли, для Сатурна приведено среднее расстояние от Солнца. Расположение объектов на карте, масштаб, цвета и время перелёта условные.

## Локальный запуск

```bash
git clone https://github.com/vincere-mori/stellar-cartography.git
cd stellar-cartography
python -m http.server 7821 --bind 127.0.0.1
```

Откройте [localhost:7821](http://localhost:7821) в браузере с WebGL 2. Three.js, шрифты и модели уже в репозитории. GitHub Pages публикует сайт из ветки `main`.

<details>
<summary>Исходники, сборка модели и тесты</summary>

[Камера и перелёты](src/scene.js), [модели](src/models.js), [объёмные туманности](src/nebula.js) и [каталог с источниками](src/catalog.js).

У [модели корабля](assets/strizh.glb) 33 340 треугольников и девять материалов. Для сборки нужны Python с NumPy и Pillow и Blender 4.5. Редактируемая сцена сохранится в `artifacts/Strizh.blend`. Последняя команда отдельно создаёт текстуры карты.

```bash
python scripts/hull.py
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/strizh.py
python scripts/sky.py
```

Для тестов нужен Node.js 22 или новее.

```bash
npm ci
npm test
npm run check
npm run vendor
```

Старый [настольный прототип](main.py) запускается отдельно через `pip install -r requirements.txt` и `python main.py`.

</details>

[GPL-3.0-only](LICENSE) / [Three.js](vendor/THREE-LICENSE) / [Golos Text](assets/fonts/GOLOS-LICENSE) / [Oswald](assets/fonts/OSWALD-LICENSE)
