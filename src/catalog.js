const messier =
  "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/";

export const objects = [
  {
    id: "sun",
    name: "Солнце",
    alias: "Sol / G2V",
    type: "Звезда",
    category: "star",
    color: "#edbb76",
    distance: "1 а.е.",
    distanceLabel: "От Земли",
    sector: "Солнечная система",
    position: [19, 0.3, 19],
    description:
      "Свет от Солнца доходит до Земли за восемь минут. На поверхности видны гранулы и тёмные пятна.",
    highlight:
      "Сильное магнитное поле мешает горячей плазме подниматься к поверхности. В этих местах фотосфера холоднее, поэтому пятна выглядят тёмными. Вокруг тени каждого пятна видна волокнистая полутень.",
    facts: [
      ["Диаметр", "1,4 млн км"],
      ["Возраст", "4,6 млрд лет"],
      ["Свет до Земли", "8 минут"],
    ],
    source: "https://science.nasa.gov/sun/facts/",
    model: "sun",
    radius: 10,
  },
  {
    id: "saturn",
    name: "Сатурн",
    alias: "Saturn / Sol VI",
    type: "Газовый гигант",
    category: "planet",
    color: "#d8c5a2",
    distance: "9,5 а.е.",
    distanceLabel: "От Солнца, в среднем",
    sector: "Солнечная система",
    position: [31, 1.5, 5],
    description:
      "Мир из водорода и гелия, окружённый тысячами колец. Они состоят из частиц льда и камня, от пылинок до огромных глыб.",
    highlight:
      "Тонкую плоскость колец и тёмную щель Кассини. Поверните планету, чтобы увидеть кольца с ребра.",
    facts: [
      ["Диаметр", "116 460 км"],
      ["Год", "29,4 земного года"],
      ["Сутки", "10,7 часа"],
    ],
    source: "https://science.nasa.gov/saturn/facts/",
    model: "saturn",
    radius: 12,
  },
  {
    id: "proxima",
    name: "Проксима Центавра",
    alias: "Proxima Centauri / Alpha Cen C",
    type: "Красный карлик",
    category: "star",
    color: "#e58662",
    distance: "4,2 св. года",
    distanceLabel: "От Земли",
    sector: "Окрестности Солнца",
    position: [1, 0.7, 24],
    description:
      "Ближайшая к Солнцу звезда. Небольшой красный карлик, рядом с которым обнаружена планета Проксима b.",
    highlight:
      "Красноватую поверхность и яркие области активности. Даже маленькие звёзды способны на мощные вспышки.",
    facts: [
      ["Тип", "Красный карлик"],
      ["Созвездие", "Центавр"],
      ["Соседняя планета", "Проксима b"],
    ],
    source: "https://www.jpl.nasa.gov/news/closest-star-system-found-in-a-century/",
    model: "proxima",
    radius: 10,
  },
  {
    id: "pleiades",
    name: "Плеяды",
    alias: "M45 / Семь Сестёр",
    type: "Звёздное скопление",
    category: "star",
    color: "#8fb9ef",
    distance: "445 св. лет",
    distanceLabel: "От Земли",
    sector: "Созвездие Тельца",
    position: [19, 2.6, -26],
    description:
      "Россыпь молодых звёзд в голубой дымке. В скоплении больше тысячи звёзд, но самые яркие знакомы нам как Семь Сестёр.",
    highlight:
      "Голубые пылевые вуали вокруг ярких звёзд. Это отражённый свет, рассеянный межзвёздной пылью.",
    facts: [
      ["Каталог", "Мессье 45"],
      ["Созвездие", "Телец"],
      ["Наблюдение", "Невооружённым глазом"],
    ],
    source: `${messier}messier-45/`,
    model: "pleiades",
    radius: 18,
  },
  {
    id: "orion",
    name: "Туманность Ориона",
    alias: "M42 / NGC 1976",
    type: "Эмиссионная туманность",
    category: "nebula",
    color: "#c291b9",
    distance: "1 500 св. лет",
    distanceLabel: "От Земли",
    sector: "Созвездие Ориона",
    position: [-18, 1.4, 21],
    description:
      "Под поясом Ориона видна светлая дымка. В этом облаке газа и пыли формируются звёзды и планеты.",
    highlight:
      "Светлую полость вокруг звёзд Трапеции и тёмные складки пыли на фоне розового свечения газа.",
    facts: [
      ["Каталог", "Мессье 42"],
      ["Созвездие", "Орион"],
      ["Наблюдение", "Невооружённым глазом"],
    ],
    source: `${messier}messier-42/`,
    model: "orion",
    radius: 22,
  },
  {
    id: "crab",
    name: "Крабовидная туманность",
    alias: "M1 / NGC 1952",
    type: "Остаток сверхновой",
    category: "nebula",
    color: "#80bebe",
    distance: "6 500 св. лет",
    distanceLabel: "От Земли",
    sector: "Созвездие Тельца",
    position: [-32, 0.8, -10],
    description:
      "В 1054 году на Земле заметили вспышку сверхновой. Теперь на её месте видны нити газа, а в центре туманности вращается пульсар.",
    highlight:
      "Нити выброшенного вещества и голубое свечение в центре. Пульсар питает энергией окружающее облако.",
    facts: [
      ["Каталог", "Мессье 1"],
      ["Взрыв замечен", "1054 год"],
      ["Пульсар", "Около 30 оборотов/с"],
    ],
    source: `${messier}messier-1/`,
    model: "crab",
    radius: 22,
  },
  {
    id: "eagle",
    name: "Туманность Орёл",
    alias: "M16 / Столпы Творения",
    type: "Эмиссионная туманность",
    category: "nebula",
    color: "#a4baa0",
    distance: "7 000 св. лет",
    distanceLabel: "От Земли",
    sector: "Созвездие Змеи",
    position: [-20, 3, -24],
    description:
      "Свет молодых звёзд разрушает Столпы Творения. Внутри этих плотных облаков газа и пыли продолжают рождаться звёзды.",
    highlight:
      "Три пылевых столпа и подсвеченные края облаков. Поверните модель, чтобы рассмотреть их сбоку.",
    facts: [
      ["Каталог", "Мессье 16"],
      ["Созвездие", "Змея"],
      ["Структура", "Газ и холодная пыль"],
    ],
    source: `${messier}messier-16/`,
    model: "eagle",
    radius: 22,
  },
  {
    id: "sgr-a",
    name: "Стрелец A*",
    alias: "Sagittarius A* / Sgr A*",
    type: "Сверхмассивная чёрная дыра",
    category: "blackhole",
    color: "#e9b47d",
    distance: "26 000 св. лет",
    distanceLabel: "От Земли",
    sector: "Галактический центр",
    position: [0, 0.5, 0],
    description:
      "В центре Млечного Пути звёзды обращаются вокруг чёрной дыры массой около четырёх миллионов Солнц.",
    highlight:
      "Изогнутый свет аккреционного диска вокруг тёмной тени. Гравитация меняет видимую траекторию света.",
    facts: [
      ["Масса", "Около 4 млн Солнц"],
      ["Расположение", "Центр галактики"],
      ["Первый снимок EHT", "2022 год"],
    ],
    source:
      "https://www.jpl.nasa.gov/edu/resources/teachable-moment/telescopes-get-extraordinary-view-of-milky-ways-black-hole/",
    model: "blackhole",
    radius: 16,
  },
  {
    id: "moon",
    name: "Луна",
    alias: "Moon / Luna",
    type: "Спутник Земли",
    category: "moon",
    color: "#ddd6c6",
    distance: "385 000 км",
    distanceLabel: "От Земли, в среднем",
    sector: "Солнечная система",
    position: [-14, 0.8, -4],
    description:
      "Луна делает оборот вокруг оси за то же время, за которое обходит Землю. Поэтому мы видим почти всегда одно полушарие.",
    highlight:
      "Вдоль границы дня и ночи тени подчёркивают валы кратеров. Тёмные моря на видимой стороне заполнила застывшая лава.",
    facts: [
      ["Радиус", "1 740 км"],
      ["Оборот вокруг Земли", "Около 27 суток"],
      ["Тип поверхности", "Каменистая"],
    ],
    source: "https://science.nasa.gov/moon/facts/",
    model: "moon",
    radius: 9.8,
  },
  {
    id: "mars",
    name: "Марс",
    alias: "Mars / Sol IV",
    type: "Каменистая планета",
    category: "planet",
    color: "#e9a170",
    distance: "1,5 а.е.",
    distanceLabel: "От Солнца, в среднем",
    sector: "Солнечная система",
    position: [14, 0.9, -5],
    description:
      "Чуть южнее экватора тянутся долины Маринер. Система каньонов пересекает почти четыре тысячи километров поверхности Марса.",
    highlight:
      "Проследите разломы с запада на восток. В другом ракурсе видна вершина Олимпа с несколькими вложенными кальдерами.",
    facts: [
      ["Радиус", "3 390 км"],
      ["Сутки", "24,6 часа"],
      ["Год", "687 земных суток"],
    ],
    source: "https://science.nasa.gov/mars/facts/",
    model: "mars",
    radius: 9.8,
  },
  {
    id: "jupiter",
    name: "Юпитер",
    alias: "Jupiter / Sol V",
    type: "Газовый гигант",
    category: "planet",
    color: "#f6cc94",
    distance: "5,2 а.е.",
    distanceLabel: "От Солнца, в среднем",
    sector: "Солнечная система",
    position: [8, 0.7, 10],
    description:
      "В соседних поясах облака движутся в разные стороны. На границах струй возникают вихри, некоторые живут столетиями.",
    highlight:
      "В южном полушарии найдите Большое Красное Пятно. Под ним тянется цепочка небольших белых овалов.",
    facts: [
      ["Радиус", "69 911 км"],
      ["Сутки", "9,9 часа"],
      ["Год", "Около 12 земных лет"],
    ],
    source: "https://science.nasa.gov/jupiter/facts/",
    model: "jupiter",
    radius: 9.6,
  },
  {
    id: "neptune",
    name: "Нептун",
    alias: "Neptune / Sol VIII",
    type: "Ледяной гигант",
    category: "planet",
    color: "#8bc8ed",
    distance: "30 а.е.",
    distanceLabel: "От Солнца, в среднем",
    sector: "Солнечная система",
    position: [0, 1.4, -32],
    description:
      "В 1989 году «Вояджер-2» увидел на Нептуне Большое Тёмное Пятно. Позднее этот вихрь исчез. В атласе показан его возможный облик.",
    highlight:
      "К северу от тёмного овала заметны тонкие светлые облака. Ветры на Нептуне разгоняют облака метанового льда до 2 000 км/ч и быстрее.",
    facts: [
      ["Диаметр по экватору", "49 528 км"],
      ["Сутки", "Около 16 часов"],
      ["Год", "Около 165 земных лет"],
    ],
    source: "https://science.nasa.gov/neptune/facts/",
    model: "neptune",
    radius: 9.8,
  },
  {
    id: "mercury",
    name: "Меркурий",
    alias: "Mercury / Sol I",
    type: "Каменистая планета",
    category: "planet",
    color: "#c1ada0",
    distance: "0,4 а.е.",
    distanceLabel: "От Солнца, в среднем",
    sector: "Солнечная система",
    position: [0, 1.1, -15],
    description:
      "Меркурий облетает Солнце за 88 земных суток. Один оборот вокруг собственной оси занимает почти два месяца.",
    highlight:
      "В северном полушарии выделяется светлая равнина Жары. Цвета мозаики MESSENGER усилены, чтобы показать различия в составе пород.",
    facts: [
      ["Радиус", "2 440 км"],
      ["Оборот вокруг оси", "59 земных суток"],
      ["Год", "88 земных суток"],
    ],
    source: "https://science.nasa.gov/mercury/facts/",
    model: "mercury",
    radius: 9.9,
  },
  {
    id: "venus",
    name: "Венера",
    alias: "Venus / Sol II",
    type: "Каменистая планета",
    category: "planet",
    color: "#ffdfa0",
    distance: "0,72 а.е.",
    distanceLabel: "От Солнца, в среднем",
    sector: "Солнечная система",
    position: [-31, 1.3, 8],
    description:
      "Плотные облака серной кислоты скрывают поверхность Венеры. Чтобы увидеть сквозь них горы и равнины, станция «Магеллан» использовала радар.",
    highlight:
      "Выберите «Радар». Охристый цвет рельефа условный, яркость зависит от того, как поверхность отражает радиоволны.",
    facts: [
      ["Диаметр по экватору", "12 104 км"],
      ["Оборот вокруг оси", "243 земных суток"],
      ["Год", "225 земных суток"],
    ],
    source: "https://science.nasa.gov/venus/facts/",
    model: "venus",
    radius: 9.7,
  },
  {
    id: "earth",
    name: "Земля",
    alias: "Earth / Terra / Sol III",
    type: "Каменистая планета",
    category: "planet",
    color: "#82caed",
    distance: "1 а.е.",
    distanceLabel: "От Солнца, в среднем",
    sector: "Солнечная система",
    position: [-9, 1.4, 10],
    description:
      "Из космоса ночью хорошо видны очертания городов. Вдоль Нила огни вытягиваются в тонкую линию и расходятся веером в дельте.",
    highlight:
      "В ракурсе «Ночь» найдите Италию и долину Нила. В ракурсе «Горизонт» видно, как рассеивается свет в атмосфере. Ночные огни взяты из мозаики NASA за 2016 год.",
    facts: [
      ["Диаметр по экватору", "12 756 км"],
      ["Оборот вокруг оси", "23,9 часа"],
      ["Год", "365,25 суток"],
    ],
    source: "https://science.nasa.gov/earth/facts/",
    model: "earth",
    radius: 8.8,
  },
  {
    id: "uranus",
    name: "Уран",
    alias: "Uranus / Sol VII",
    type: "Ледяной гигант",
    category: "planet",
    color: "#99d9da",
    distance: "19 а.е.",
    distanceLabel: "От Солнца, в среднем",
    sector: "Солнечная система",
    position: [31, 1.3, -12],
    description:
      "Ось Урана наклонена так сильно, что планета вращается почти лёжа. Возле полюсов лето и зима длятся десятилетиями.",
    highlight:
      "Тонкие тёмные кольца лежат в плоскости экватора. С полюса хорошо видны промежутки между ними и светлая полярная шапка облаков.",
    facts: [
      ["Диаметр по экватору", "51 118 км"],
      ["Год", "84 земных года"],
      ["Колец", "13"],
    ],
    source: "https://science.nasa.gov/uranus/facts/",
    model: "uranus",
    radius: 15.5,
  },
];

export const solarRoute = [
  "sun",
  "mercury",
  "venus",
  "earth",
  "moon",
  "mars",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
];
export const atlasOrder = [...solarRoute, "proxima", "pleiades", "orion", "crab", "eagle", "sgr-a"];
export const discoveryRoute = ["sun", "saturn", "orion", "crab", "sgr-a"];
export const getObject = (id) => objects.find((object) => object.id === id);
export function filterObjects(query, category = "all") {
  const text = query.trim().toLocaleLowerCase("ru");
  return objects.filter(
    (object) =>
      (category === "all" ||
        object.category === category ||
        (category === "solar" && solarRoute.includes(object.id))) &&
      `${object.name} ${object.alias} ${object.type} ${object.sector}`
        .toLocaleLowerCase("ru")
        .includes(text),
  );
}

export function mapId(id) {
  return solarRoute.includes(id) ? "sun" : id;
}
export const mapObjects = objects.filter((item) => mapId(item.id) === item.id);
