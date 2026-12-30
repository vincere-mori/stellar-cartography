// координаты камеры и точки наблюдения до наклона оси объекта
function globe(slug, title, longitude, latitude, distance) {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  const radius = distance * Math.cos(lat);
  return [slug, title, [radius * Math.sin(lon), distance * Math.sin(lat), radius * Math.cos(lon)]];
}

export const views = {
  earth: [
    globe("day", "День", -6, 20, 5.35),
    globe("night", "Ночь", 1, 39, 4.5),
    globe("clouds", "Облака", -43, -31, 3.74),
    ["dawn", "Горизонт", [-0.67, 0.24, 3.25], [-0.16, 1.64, 1.71]],
  ],
  mercury: [
    globe("caloris", "Равнина Жары", -1, 30, 4.16),
    globe("craters", "Кратеры", -31, -20, 3.52),
  ],
  venus: [globe("clouds", "Облака", -32, 12, 4.8), globe("radar", "Радар", -25, 9, 5.36)],
  uranus: [
    globe("pole", "Полюс", 0, 87, 14.6),
    ["rings", "Кольца", [-5.17, 1.36, 2.9], [-4.12, 0, 0]],
    globe("belts", "Облака", 15, 37, 4.38),
  ],
  moon: [
    globe("seas", "Моря", -10, 23, 3.48),
    globe("tycho", "Тихо", -11.4, -43.3, 3.4),
    globe("limb", "Кратеры", 43, 9, 3.08),
  ],
  mars: [
    globe("valleys", "Долины Маринер", 14, -12, 3.31),
    globe("olympus", "Олимп", -52, 18.6, 3.27),
  ],
  jupiter: [
    globe("storm", "Красное пятно", 12, -20.7, 3.78),
    globe("pearls", "Белые овалы", -10, -33, 3.24),
    globe("bands", "Пояса", -29, 12, 3.64),
  ],
  neptune: [
    globe("storm", "Тёмное пятно", 12, -21.6, 3.74),
    globe("clouds", "Облака", -12, 29, 3.22),
  ],
  saturn: [
    ["rings", "Кольца", [-4.36, 1.06, 1.42], [-3.77, 0, 0]],
    ["north", "Северный полюс", [0, 3.72, 0.095]],
    ["clouds", "Облака", [-0.95, 1.42, 3.09]],
  ],
  orion: [
    ["trapezium", "Трапеция", [-0.63, 1.07, 5.8], [-0.59, 0.43, 1]],
    ["dust", "Пылевая полоса", [4.95, 3.1, 7.7], [1.92, 1.43, 0.72]],
  ],
  eagle: [
    ["pillars", "Столпы", [-2.3, 2.6, 11.4], [-0.78, 1.22, 0.69]],
    ["tip", "Вершина", [-5, 4.97, 5.55], [-3.3, 4.31, 1.45]],
  ],
  crab: [
    ["pulsar", "Пульсар", [0.33, 0.8, 3.8]],
    ["filaments", "Волокна", [6.8, 3.3, 4.4], [3.1, 1.64, 0.72]],
  ],
  pleiades: [
    ["sisters", "Семь сестёр", [1, 1.4, 11]],
    ["veil", "Вуаль", [1.7, -1.4, 4.7], [1.84, -2.12, 0.24]],
    ["dust", "Пыль", [-5.5, 0.8, 6.6], [-1.3, 0.44, 1.02]],
  ],
  sun: [
    ["surface", "Фотосфера", [-0.71, 0.86, 3.54]],
    ["spots", "Пятна", [-0.65, 0.77, 2.94]],
    ["corona", "Корона", [-1.98, 0.92, 3.22], [-2.38, 0.91, 0.54]],
  ],
  proxima: [
    ["surface", "Фотосфера", [-0.82, 0.45, 3.62]],
    ["flare", "Вспышка", [1.58, 1.06, 2.84]],
    ["corona", "Корона", [2, 0.87, 3.16], [2.32, 0.92, 0.57]],
  ],
  "sgr-a": [
    ["edge", "С ребра", [0, 0.57, 14]],
    ["ring", "Кольцо", [1.7, 1.86, 10.45], [1.54, 0.6, 0]],
    ["top", "Вид сверху", [1, 14, 1.3]],
  ],
};

export function parseView(hash) {
  const [id, key, extra] = hash.slice(1).split("/");
  const angles = Object.hasOwn(views, id) && views[id];
  if (!angles || extra != null) return null;
  if (key === "full") return { id, index: 0 };
  const index = angles.findIndex(([slug]) => slug === key);
  return index < 0 ? null : { id, index: index + 1 };
}
