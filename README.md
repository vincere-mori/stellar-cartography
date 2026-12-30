<h1 align="center">Stellar Cartography</h1>
<p align="center">Вращающаяся карта Млечного Пути и восемь объектов, которые можно рассмотреть вблизи</p>

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/"><strong>Открыть карту</strong></a>
  &nbsp; / &nbsp;
  <a href="https://vincere-mori.github.io/stellar-cartography/#strizh">Осмотреть корабль</a>
  &nbsp; / &nbsp;
  <a href="README_EN.md">English</a>
</p>

[![Карта Млечного Пути](docs/atlas.jpg)](https://vincere-mori.github.io/stellar-cartography/)

## Куда заглянуть

Остановите вращение карты, наведя курсор на знак. Двойной щелчок откроет объект. На телефоне коснитесь знака и нажмите "Открыть".

У Сатурна выберите [кольца](https://vincere-mori.github.io/stellar-cartography/#saturn/rings). Широкая тёмная полоса между ними называется щелью Кассини. С [северного полюса](https://vincere-mori.github.io/stellar-cartography/#saturn/north) виден шестиугольник, внутри которого закручиваются облака.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn/full"><img src="docs/saturn.jpg" alt="Сатурн и щель Кассини" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#saturn/north"><img src="docs/north.jpg" alt="Северный полюс Сатурна" width="49%"></a>
</p>

В [Трапеции Ориона](https://vincere-mori.github.io/stellar-cartography/#orion/trapezium) четыре яркие звезды освещают полость в газе. В [Крабовидной туманности](https://vincere-mori.github.io/stellar-cartography/#crab/filaments) тонкие волокна образуют оболочку вокруг пульсара. Попробуйте повернуть её за край.

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#orion/full"><img src="docs/orion.jpg" alt="Туманность Ориона" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#crab/full"><img src="docs/crab.jpg" alt="Крабовидная туманность" width="49%"></a>
</p>

У [Столпов Творения](https://vincere-mori.github.io/stellar-cartography/#eagle/pillars) удобнее рассматривать подсвеченные края сбоку. В центре галактики можно взглянуть на [диск Стрельца A* с ребра](https://vincere-mori.github.io/stellar-cartography/#sgr-a/edge).

<p align="center">
  <a href="https://vincere-mori.github.io/stellar-cartography/#eagle/full"><img src="docs/eagle.jpg" alt="Туманность Орёл" width="49%"></a>
  <a href="https://vincere-mori.github.io/stellar-cartography/#sgr-a/full"><img src="docs/centre.jpg" alt="Стрелец A*" width="49%"></a>
</p>

Ракурсы под названием меняют адрес страницы. Скопируйте ссылку, чтобы вернуться к тому же виду. В каталоге работает поиск по названию и номеру Мессье. В разделе "Об объекте" есть характеристики и ссылки на NASA.

## Свой маршрут

Добавляйте остановки через **Shift + клик**. На телефоне выберите объект и нажмите "В маршрут". Во вкладке "Маршрут" расставьте остановки по порядку и нажмите "В путь". Если список пуст, можно выбрать готовый маршрут из пяти остановок от Солнца до центра галактики.

После прибытия **Enter** отправит корабль дальше. Если отменить перелёт, остановка останется в списке. Браузер запоминает маршрут, положение корабля и журнал наблюдений.

## SC-01 / Стриж

Нажмите на знак корабля вверху справа, чтобы открыть [ангар](https://vincere-mori.github.io/stellar-cartography/#strizh). В полёте видна та же модель. В ангаре можно приблизить окна рубки, осмотреть оптику между носовыми балками и заглянуть внутрь сопел.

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
| 0 / H | Сбросить камеру / скрыть интерфейс |
| P | Сохранить снимок с орбиты в PNG |

Расстояния указаны от Земли, для Сатурна приведено среднее расстояние от Солнца. Модели созданы процедурно. Расположение объектов на карте, масштаб, цвета и время перелёта условные. Заставку с падающими знаками можно повторить через меню со знаком вопроса.

## Локальный запуск

```bash
git clone https://github.com/vincere-mori/stellar-cartography.git
cd stellar-cartography
python -m http.server 7821 --bind 127.0.0.1
```

Откройте [localhost:7821](http://localhost:7821) в браузере с WebGL 2. Three.js, шрифты и модели уже в репозитории. GitHub Pages публикует сайт из ветки `main`.

<details>
<summary>Исходники, сборка модели и тесты</summary>

[Камера и перелёты](src/scene.js), [Сатурн](src/saturn.js), [графика карты](src/models.js), [знаки](src/glyphs.js), [объёмные туманности](src/nebula.js) и [каталог с источниками](src/catalog.js).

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

[GPL-3.0-only](LICENSE) / [Three.js](vendor/THREE-LICENSE) / [Golos Text](assets/fonts/GOLOS-LICENSE) / [Cormorant Garamond](assets/fonts/CORMORANT-LICENSE) / [Oswald](assets/fonts/OSWALD-LICENSE)
