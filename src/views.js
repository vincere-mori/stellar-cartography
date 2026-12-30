// координаты камеры и точки наблюдения до наклона оси объекта
export const views = {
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
    ["dust", "Пыль", [-5.5, 0.8, 6.6], [-1.3, 0.44, 1.02]],
  ],
  sun: [
    ["surface", "Фотосфера", [0.2, 0.22, 3.65]],
    ["corona", "Корона", [-2.5, 0.5, 3.3], [-1.86, 0, 0.28]],
  ],
  proxima: [
    ["surface", "Фотосфера", [-0.8, 0.45, 3.62]],
    ["corona", "Корона", [2.3, 1.3, 3.4], [1.8, 0.71, 0.24]],
  ],
  "sgr-a": [
    ["edge", "Диск с ребра", [0, 0.38, 14]],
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
