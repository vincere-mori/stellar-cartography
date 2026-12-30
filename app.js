import { satellites, moonsOf, satelliteLink } from "./src/satellites.js";
import { glyph } from "./src/glyphs.js";
import { views, parseView } from "./src/views.js";
import {
  objects,
  getObject,
  filterObjects,
  discoveryRoute,
  atlasOrder,
  mapId,
  mapObjects,
  solarRoute,
} from "./src/catalog.js";
import {
  createState,
  selectObject,
  startFlight,
  arrive,
  returnToMap,
  editRoute,
  readVisits,
  saveVisits,
} from "./src/state.js";
import { icon, fillIcons } from "./src/icons.js";
import { wheelDelta, hitBody } from "./src/wheel.js";
import { startIntro } from "./src/intro.js";

const $ = (selector) => document.querySelector(selector);
const state = createState();
let storage;
try {
  storage = localStorage;
} catch {
  storage = null;
}
state.visited = readVisits(storage);
state.arrived = state.visited.at(-1) || null;
const routeKey = "stellar-route-v1";
state.route = readVisits(storage, routeKey);
let scene,
  filter = "all",
  toastTimer,
  cinematic = false,
  audioContext,
  soundEnabled = false;
fillIcons();
const intro = startIntro(() => scene.resume(), Boolean(location.hash));

function toast(message) {
  $("#toast").textContent = message;
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 3300);
}

function tone(frequency = 350, duration = 0.12) {
  if (!soundEnabled || !audioContext || document.hidden) return;
  const oscillator = audioContext.createOscillator(),
    volume = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(
    frequency * 0.6,
    audioContext.currentTime + duration,
  );
  volume.gain.setValueAtTime(0.025, audioContext.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration);
  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
  oscillator.onended = () => {
    oscillator.disconnect();
    volume.disconnect();
  };
}

function toggleCinema() {
  closePanels();
  cinematic = !cinematic;
  document.body.classList.toggle("cinematic", cinematic);
  $("#exit-cinema").hidden = !cinematic;
  if (cinematic) $("#exit-cinema").focus({ preventScroll: true });
  else {
    if (scene) scene.lastProjection = null;
    $("#tools-menu").focus({ preventScroll: true });
  }
}

const labels = new Map();
const sizes = new Map();
let lastLayout = 0;
const metrics = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    const id = target.closest(".marker").dataset.object;
    const size = sizes.get(id);
    if (target.matches("span")) size[0] = contentRect.width / 2;
    else size[1] = contentRect.height / 2;
  }
  lastLayout = 0;
  if (scene) scene.lastProjection = null;
});
const origin = () => state.arrived || "sun";
const picture = (id) => `./assets/${id}.webp?v=passage1`;

const dial = $("#bodies");
const progressMark = $(".track");
let toGalaxy = false;
function mapReady(manual = false, id = "sun") {
  returnToMap(state);
  selectObject(state, id);
  history.replaceState(null, "", "#" + id);
  syncUI();
  if (!manual) $(".brand").focus({ preventScroll: true });
}

function crossGalaxy(back) {
  if (back && cinematic) toggleCinema();
  state.mode = "flight";
  state.flightTarget = null;
  scene.startGalaxy(back);
  syncUI();
  $("#skip-flight").focus({ preventScroll: true });
}

function systemReady(continuing = false, manual = false) {
  state.mode = "system";
  state.flightTarget = null;
  if (toGalaxy) {
    toGalaxy = false;
    requestAnimationFrame(() => {
      if (state.mode === "system") crossGalaxy(true);
    });
    return;
  }
  if (!solarRoute.includes(state.selected)) state.selected = "earth";
  if (continuing) return;
  history.replaceState(null, "", "#system");
  syncUI();
  if (!manual && !document.querySelector("dialog[open]"))
    $("#back-to-map").focus({ preventScroll: true });
}

function showOverview() {
  if (!scene || state.mode === "flight") return;
  if (cinematic) toggleCinema();
  if (state.mode === "system") return scene.resetView();
  if (state.mode === "map") return crossGalaxy(false);
  if (state.mode === "orbit" && solarRoute.includes(state.selected))
    return launch(false, state.selected, true);
  scene.showSystem();
  systemReady();
}
$("#system-link").onclick = showOverview;

function closePanels() {
  document.querySelector("[popover]:popover-open")?.hidePopover();
}
$("#destinations").addEventListener(
  "click",
  (event) => {
    if (event.target.closest("button:not([popovertarget],#queue)")) closePanels();
  },
  true,
);
$("#instruments").addEventListener(
  "click",
  (event) => {
    if (event.target.closest("#views button,#cinema,#help-button,#snapshot")) closePanels();
  },
  true,
);

const bodyLabels = new Map();
for (const id of solarRoute) {
  const button = document.createElement("button");
  button.type = "button";
  const name = getObject(id).name;
  button.innerHTML = `<span>${name}</span>`;
  button.setAttribute("aria-label", "Приблизить объект " + name);
  button.onclick = () => launch(false, id);
  button.dataset.world = id;
  $("#orbit-labels").append(button);
  bodyLabels.set(id, button);
}

// начинаем готовить планету, только если курсор задержался на ней
function anticipatePlanet(event) {
  const button = event.target.closest("[data-world]");
  if (!button || !scene || scene.flight || navigator.connection?.saveData) return;
  const id = button.dataset.world;
  if (scene.models.has(id)) return;
  clearTimeout(scene.warmTimer);
  scene.warmTimer = setTimeout(() => {
    if (!scene.flight && button.matches(":hover, :focus-visible")) scene.warm(getObject(id));
  }, 180);
}
for (const group of [$("#orbit-labels"), dial]) {
  group.addEventListener("pointerover", anticipatePlanet);
  group.addEventListener("focusin", anticipatePlanet);
}

function anticipateMoon(event) {
  const button = event.target.closest(".moon-label, #system-nav [data-target]");
  if (!button || !scene?.system || scene.flight || navigator.connection?.saveData) return;
  const id = button.dataset.moon || button.dataset.target;
  const system = scene.system;
  const item = system.bodies.find((entry) => entry.moon.id === id);
  if (!item || item.hd) return;
  clearTimeout(scene.warmTimer);
  scene.warmTimer = setTimeout(() => {
    if (scene.system === system && !scene.flight && button.matches(":hover,:focus-visible"))
      system.load(item, "map");
  }, 150);
}
for (const group of [$("#scene"), $("#system-nav")]) {
  group.addEventListener("pointerover", anticipateMoon);
  group.addEventListener("focusin", anticipateMoon);
}

let projectedBodies = [];
const labelPositions = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
  [1, 1],
  [1, -1],
];
function renderBodies(points, width, height) {
  projectedBodies = points;
  if (cinematic) return;
  const compact = width < 680;
  const top = height < 450 ? 52 : width < 541 ? 62 : 75;
  const used = [];
  for (const p of points) {
    const button = bodyLabels.get(p.id);
    if (!button) continue;
    const { x, y, r } = p;
    const inside = p.visible && y > top - 10 && y < height - 10 && x > 8 && x < width - 8;
    if (button.hidden === inside) button.hidden = !inside;
    if (!inside) continue;
    const half = getObject(p.id).name.length * (compact ? 3.6 : 4.7) + 6;
    const gap = Math.max(18, r + 14);
    const side = x < width / 2 ? -1 : 1;
    const horizontal = (r + half + 6) * side;
    let labelX, labelY;
    for (const [sx, sy] of labelPositions) {
      const dx = sx * horizontal,
        dy = sy * gap;
      const u = x + dx,
        v = y + dy;
      if (u < half + 3 || u > width - half - 3 || v < top || v > height - 12) continue;
      if (
        points.some(
          (other) =>
            other.id !== p.id &&
            Math.abs(u - other.x) < half + other.r &&
            Math.abs(v - other.y) < other.r + 9,
        )
      )
        continue;
      if (
        used.some(
          (other) => Math.abs(u - other.x) < half + other.half && Math.abs(v - other.y) < 21,
        )
      )
        continue;
      labelX = dx;
      labelY = dy;
      used.push({ x: u, y: v, half });
      break;
    }
    const name = button.firstElementChild;
    button.classList.toggle("crowded", labelY === undefined);
    button.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`;
    name.style.transform = `translate(calc(-50% + ${Math.round(labelX ?? 0)}px),calc(-50% + ${Math.round(labelY ?? gap)}px))`;
  }
}
$("#speeds").onclick = (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  scene.orrery.rate = Number(button.dataset.rate);
  for (const b of $("#speeds").querySelectorAll("button"))
    b.setAttribute("aria-pressed", String(b === button));
  if (scene.still) $("#motion").click();
};
const solarSizes = {
  sun: 59,
  mercury: 22,
  venus: 32,
  earth: 35,
  moon: 22,
  mars: 28,
  jupiter: 54,
  saturn: 70,
  uranus: 41,
  neptune: 40,
};
dial.innerHTML = solarRoute
  .map((id) => {
    const name = getObject(id).name;
    return `<button data-world="${id}" style="--disc:${solarSizes[id]}px" aria-label="${name}, перелёт"><i><img src="${picture(id)}" alt=""></i><span>${name}</span></button>`;
  })
  .join("");
dial.onclick = (event) => {
  const button = event.target.closest("[data-world]");
  if (!button || state.mode === "flight") return;
  if (state.mode === "orbit" && button.dataset.world === state.selected) planetView();
  else launch(false, button.dataset.world);
};

function centerWorld(current) {
  const frame = $("#solar-nav");
  if (current && frame.offsetWidth && frame.scrollWidth > frame.clientWidth)
    frame.scrollLeft = current.offsetLeft + current.offsetWidth / 2 - frame.clientWidth / 2;
}
new ResizeObserver(() => centerWorld(dial.querySelector('[aria-current="true"]'))).observe(
  $("#solar-nav"),
);

function locate(id) {
  for (const button of dial.children)
    button.setAttribute("aria-current", String(button.dataset.world === id));
  centerWorld(dial.querySelector('[aria-current="true"]'));
}

for (const object of mapObjects) {
  const button = document.createElement("button");
  button.className = "marker";
  button.dataset.object = object.id;
  const title = object.id === "sun" ? "Солнечная система" : object.name;
  button.setAttribute("aria-label", "На карте: " + title);
  button.innerHTML = `<img src="${picture(object.id)}" alt=""><i></i><b></b><span>${title}</span>`;
  button.onclick = (event) => {
    if (object.id === "sun" && !event.shiftKey) return showOverview();
    select(object.id);
    if (event.shiftKey) changeRoute(object.id);
    else if (event.detail === 2) launch();
    else if (event.detail) button.blur();
  };
  $("#labels").append(button);
  labels.set(object.id, button);
  sizes.set(object.id, [object.name.length * 4, 22]);
  metrics.observe(button);
  metrics.observe(button.querySelector("span"));
}

function renderLabels(points, width, height) {
  if (cinematic || !width) return;
  const now = performance.now();
  const layout = !lastLayout || now - lastLayout > 100 || scene?.dragging;
  if (layout) lastLayout = now;
  for (const { id, visible, x, y } of points) {
    const button = labels.get(id);
    if (button.hidden === visible) button.hidden = !visible;
    if (visible)
      button.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`;
  }
  if (!layout) return;
  const used = [];
  const selected = mapId(state.selected),
    start = mapId(origin());
  const priority = (id) => (id === selected ? 2 : id === start ? 1 : 0);
  points = [...points].sort((a, b) => priority(b.id) - priority(a.id));
  for (const { id, visible, x, y } of points) {
    const button = labels.get(id);
    if (!visible) continue;
    const name = button.lastElementChild;
    const [half, offset] = sizes.get(id);
    const cx = Math.max(half + 5, Math.min(width - half - 5, x));

    const bottom = height - (width <= 760 && height > width ? 54 : height < 500 ? 30 : 67);
    const below = y + offset;
    const above = y - offset - 22;
    const fits = (top) =>
      top >= 0 &&
      top + 22 <= bottom &&
      !points.some(
        (p) =>
          p.id !== id && Math.abs(p.x - cx) < half + 12 && Math.abs(p.y - top - 11) < offset + 6,
      ) &&
      !used.some((p) => Math.abs(p.x - cx) < p.half + half + 3 && Math.abs(p.y - top) < 22);
    const position = [below, above].find(fits);
    const labelY = position ?? (below + 22 > bottom ? above : below);
    const overlap = position == null && !priority(id) && !button.matches(":hover,:focus-visible");
    name.style.visibility = overlap ? "hidden" : "";
    if (!overlap) used.push({ x: cx, y: labelY, half });
    name.style.transform = `translate(calc(-50% + ${Math.round(cx - x)}px), ${Math.round(labelY - y)}px)`;
  }
}

function row(id) {
  const o = getObject(id);
  return `<button class="row" data-object="${id}">
    <img src="${picture(id)}" alt=""><span>${o.name}<small>${o.alias}</small></span>
    <small>${o.distance}</small>${state.visited.includes(id) ? icon("check") : ""}
  </button>`;
}

function renderCatalog() {
  const visible = filterObjects($("#search").value, filter).sort(
    (a, b) => atlasOrder.indexOf(a.id) - atlasOrder.indexOf(b.id),
  );
  $("#object-list").innerHTML = visible
    .map((o) => {
      const inRoute = state.route.includes(o.id);
      const label = inRoute ? "Убрать из маршрута" : "В маршрут";
      return `<div class="catalog-entry">${row(o.id)}<button class="add-stop" aria-label="${label} - ${o.name}" title="${label}" aria-pressed="${inRoute}" data-stop="${o.id}">${icon(inRoute ? "minus" : "plus")}</button></div>`;
    })
    .join("");
  const query = $("#search").value.trim().toLowerCase();
  const results =
    filter === "all" || filter === "solar" || filter === "satellite"
      ? satellites.filter(
          (m) =>
            (m.id !== "moon" || filter === "satellite") &&
            (m.name + " " + m.id + " спутник " + getObject(m.parent).name)
              .toLowerCase()
              .includes(query),
        )
      : [];
  $("#object-list").insertAdjacentHTML(
    "beforeend",
    results
      .map(
        (m) =>
          `<button class="row" data-satellite="${m.parent}/${m.id}"><img src="${picture(m.id)}" alt=""><span>${m.name}<small>Спутник</small></span><small>${getObject(m.parent).name}</small></button>`,
      )
      .join(""),
  );
  $("#empty-search").hidden = visible.length + results.length > 0;
  $("#object-list").scrollTop = 0;
}

function markView(index) {
  for (const button of $("#views").children)
    button.setAttribute("aria-pressed", String(button.dataset.view === String(index)));
}

function showSystem(planet, moon, wide) {
  const dock = $("#system-nav");
  const items = planet ? moonsOf(planet.id) : [];
  dock.hidden = !items.length;
  if (dock.hidden) return;
  if (dock.dataset.parent !== planet.id) {
    dock.dataset.parent = planet.id;
    dock.innerHTML = [planet, ...items]
      .map(
        (item) =>
          `<button data-target="${item.id}" aria-label="Перейти к объекту ${item.name}"><img src="${picture(item.id)}" alt=""><span>${item.name}</span></button>`,
      )
      .join("");
  }
  for (const button of dock.children) {
    button.hidden = !moon && !wide && button.dataset.target === planet.id;
    const selected = button.dataset.target === (moon?.id || planet.id);
    button.setAttribute("aria-current", String(selected));
  }
}

$("#system-nav").onclick = (event) => {
  const button = event.target.closest("button");
  if (!button || state.mode !== "orbit") return;
  const id = button.dataset.target;
  if (id === state.selected) planetView();
  else seeMoon(id);
  button.focus({ preventScroll: true });
};

function activeMoon() {
  return state.mode === "orbit" ? scene?.system?.focus?.moon : null;
}

function seeMoon(id, mode = "full") {
  if (state.mode !== "orbit") return;
  scene.setAutoRotate(false);
  scene.inspectMoon(id, mode);
  syncUI();
  const suffix = mode === "full" ? "" : "/" + mode;
  history.replaceState(null, "", "#" + state.selected + "/" + id + suffix);
  if (document.activeElement === document.body || document.activeElement?.hidden) {
    const selected = $('#system-nav [aria-current="true"]');
    selected?.focus({ preventScroll: true });
  }
}

function showViews(object) {
  const group = $("#views");
  const moon = activeMoon();
  const wide = object && scene.system?.wide;
  const key = moon ? moon.parent + "/" + moon.id : (object?.id || "") + (wide ? "/moons" : "");
  if (group.dataset.object === key) return;
  group.dataset.object = key;
  if (!object) return group.replaceChildren();
  const system = moonsOf(object.id);
  if (moon) {
    const closeLabel = { europa: "Разломы", io: "Вулканы", titan: "Атмосфера" }[moon.id] || "Ближе";
    group.innerHTML =
      '<button data-moon="moons">Орбиты</button>' +
      '<button data-zoom="full">Общий вид</button><button data-zoom="close">' +
      closeLabel +
      "</button>" +
      (moon.id === "titan" ? '<button data-zoom="infrared">Под дымкой</button>' : "");
  } else {
    group.innerHTML =
      ["Общий вид", ...views[object.id].map(([, name]) => name)]
        .map((name, i) => '<button data-view="' + i + '">' + name + "</button>")
        .join("") + (system.length ? '<button data-moon="moons">Спутники</button>' : "");
    if (wide) group.querySelector("[data-moon]").setAttribute("aria-pressed", "true");
    else markView(0);
  }
}

function planetView(index = 0) {
  scene.setAutoRotate(false);
  scene.inspect(views[state.selected][index - 1]);
  syncUI();
  markView(index);
  const view = views[state.selected][index - 1]?.[0] || "full";
  history.replaceState(null, "", "#" + state.selected + "/" + view);
}

$("#views").onclick = (event) => {
  const { moon, zoom, view } = event.target.closest("button")?.dataset || {};
  if (moon) return seeMoon(moon);
  if (zoom) return seeMoon(activeMoon().id, zoom);
  if (view != null) planetView(Number(view));
};

function resetView() {
  if (activeMoon()) seeMoon(activeMoon().id);
  else if (state.mode === "orbit") planetView();
  else scene?.resetView();
}

function moonNeighbor(step) {
  const group = moonsOf(state.selected);
  const index = group.indexOf(activeMoon());
  return group[(index + step + group.length) % group.length];
}

const mapOrder = mapObjects.map((o) => o.id);
function neighbor(step) {
  if (state.mode === "map")
    return mapOrder[
      (mapOrder.indexOf(mapId(state.selected)) + step + mapOrder.length) % mapOrder.length
    ];
  return atlasOrder[
    (atlasOrder.indexOf(state.selected) + step + atlasOrder.length) % atlasOrder.length
  ];
}

function browse(step) {
  if (!scene || state.mode === "flight") return;
  if (state.mode === "system") {
    const id =
      solarRoute[
        (solarRoute.indexOf(state.selected) + step + solarRoute.length) % solarRoute.length
      ];
    state.selected = id;
    syncUI();
    bodyLabels.get(id)?.focus({ preventScroll: true });
    return;
  }
  if (activeMoon() && moonsOf(state.selected).length > 1) return seeMoon(moonNeighbor(step).id);
  if (state.mode === "map") {
    select(neighbor(step));
    scene.resetView();
  } else launch(false, neighbor(step));
}

function syncUI() {
  const object = getObject(state.selected);
  const orbit = state.mode === "orbit";
  const flight = state.mode === "flight";
  const queued = state.route.includes(object.id);
  const moon = activeMoon();
  const inner = orbit && (moon || scene.system?.wide);
  document.body.dataset.mode = state.mode;
  const overview = state.mode === "system";
  const solar = orbit && solarRoute.includes(object.id);
  document.body.classList.toggle("overview", overview);
  document.body.classList.toggle(
    "system-zoom",
    Boolean(flight && (scene?.flight?.zoom || scene?.flight?.galactic || scene?.flight?.manual)),
  );
  if (flight) closePanels();
  $("#speeds").hidden = !overview;
  $("#orbit-labels").hidden = !overview;
  $("#system-title").hidden = !overview;
  document.body.classList.toggle("between", Boolean(flight && scene?.flight?.pair));
  document.title = `${orbit ? moon?.name || object.name : "Млечный Путь"} | Stellar Cartography`;
  if (overview) document.title = "Солнечная система | Stellar Cartography";
  showViews(orbit ? object : null);
  showSystem(orbit ? object : null, moon, scene?.system?.wide);
  $("#rotate").setAttribute("aria-pressed", String(!!scene?.rotating()));
  if (scene) markStill(scene.still);

  $("#return-map").hidden = !flight || Boolean(scene?.flight?.galactic && scene.flight.back);
  $("#system-link").disabled = flight;
  $("#system-link").setAttribute("aria-current", solar || overview ? "page" : "false");

  $("#map-nav").setAttribute("aria-current", state.mode === "map" ? "page" : "false");
  $("#detail-name").textContent = moon?.name || object.name;
  if (moon)
    for (const el of document.querySelectorAll("#views [data-zoom]"))
      el.setAttribute("aria-pressed", String(el.dataset.zoom === scene.system.mode));
  locate(overview || solar ? object.id : null);
  $("#detail-type").textContent = moon ? "Спутник" : object.type;
  $("#detail-distance").textContent = moon ? moon.km.toLocaleString("ru") + " км" : object.distance;
  $("#distance-label").textContent = moon
    ? "от планеты"
    : object.distanceLabel.split(",")[0].replace("От", "от");
  $("#queue").hidden = Boolean(overview || inner);
  $("#launch").hidden = Boolean(overview || flight || inner || (orbit && !state.route.length));
  $("#route-count").textContent = state.route.length;
  $("#route-count").hidden = !state.route.length;
  $("#queue-label").textContent = queued ? "Убрать" : "В маршрут";
  $("#queue [data-icon]").innerHTML = icon(queued ? "minus" : "plus");
  $("#queue").setAttribute("aria-pressed", String(queued));
  $("#launch-label").textContent = orbit ? "Дальше" : "Открыть";
  const systemEntry = state.mode === "map" && object.id === "sun";
  $("#object-info").title = systemEntry ? "О Солнце" : "Об объекте";
  $("#object-info").setAttribute("aria-label", $("#object-info").title);
  if (systemEntry) {
    $("#detail-name").textContent = "Солнечная система";
    $("#detail-type").textContent = "Солнце";
    $("#detail-distance").textContent = "8 планет";
    $("#distance-label").textContent = "";
    $("#queue-label").textContent = queued ? "Убрать" : "Солнце в маршрут";
  }
  $("#launch").disabled = !scene;
  $("#flight").hidden = !flight;
  const manual = Boolean(scene?.flight?.manual);
  $("#zoom-scale").hidden = !manual;
  $("#skip-flight").hidden = manual;
  $("#flyby").hidden = !scene?.flight?.pair;
  for (const name of ["#route-nav", "#catalog-nav", "#journal-nav", "#queue", "#cinema"])
    $(name).disabled = flight;
  for (const [id, button] of labels) {
    button.setAttribute("aria-pressed", String(id === mapId(object.id)));
    button.classList.toggle("here", id === mapId(origin()));
    button.querySelector("b").textContent =
      state.route.findIndex((stop) => mapId(stop) === id) + 1 || "";
  }
  $("#next").hidden = !state.route.length || flight || orbit || overview;
  if (state.route.length) $("#next-name").textContent = getObject(state.route[0]).name;
  if (state.mode === "map") {
    lastLayout = 0;
    scene?.select(object.id, origin(), state.route);
  }
}

function select(id) {
  if (!selectObject(state, id)) return;
  if (state.mode === "orbit" || state.mode === "system") {
    returnToMap(state);
    scene?.showMap();
  }
  history.replaceState(null, "", "#" + id);
  tone(420);
  syncUI();
}

function cancelOverview() {
  toGalaxy = false;
  scene.showSystem();
  systemReady();
}

function goMap() {
  if (state.mode === "system") return crossGalaxy(true);
  if (state.mode === "orbit" && solarRoute.includes(state.selected)) {
    toGalaxy = true;
    return showOverview();
  }
  toGalaxy = false;
  history.replaceState(null, "", "#" + state.selected);
  if (cinematic) toggleCinema();
  if (state.mode === "map") scene?.resetView();
  else {
    returnToMap(state);
    scene?.showMap();
  }
  syncUI();
}

function launch(followRoute = false, destination = null, back = false) {
  if (!scene) return;
  if (state.mode === "flight") return scene.finishFlight();
  if (state.mode === "map" && state.selected === "sun" && !destination && !followRoute)
    return showOverview();
  if (!destination && !followRoute && (activeMoon() || scene.system?.wide)) return planetView();
  if (destination) selectObject(state, destination);
  else if (state.mode === "orbit" && !state.route.length) return goMap();
  else if ((followRoute || state.mode === "orbit") && state.route.length)
    selectObject(state, state.route[0]);
  if (state.mode === "system" && !solarRoute.includes(state.selected)) {
    returnToMap(state);
    scene.showMap();
  }
  if (!startFlight(state)) return;
  history.replaceState(null, "", "#" + state.selected);
  if (cinematic) toggleCinema();
  $("#flyby").textContent = "";
  $("#flight-from").textContent = scene.activeObject ? scene.activeObject.name : "";
  $("#flight").style.setProperty("--journey", 0);
  progressMark.setAttribute("aria-valuenow", "0");
  $("#flight-name").textContent = getObject(state.selected).name;
  $("#flight-sigil").innerHTML = glyph(objects.indexOf(getObject(state.selected)));
  scene.startFlight(getObject(state.selected), back);
  $("#flight").classList.toggle("reverse", scene.flight?.pair?.direction < 0);
  tone(100, 1.1);
  syncUI();
  $("#skip-flight").focus({ preventScroll: true });
}

function saveRoute() {
  if (!saveVisits(storage, state.route, routeKey)) toast("Маршрут сохранится до закрытия вкладки");
  syncUI();
  if ($("#itinerary").open) renderRoute();
}

function changeRoute(id, action = "toggle") {
  if (!editRoute(state, id, action)) return;
  tone(490);
  saveRoute();
}

function renderRoute() {
  const count = state.route.length;
  $("#route-summary").textContent = count
    ? "После каждой остановки нажмите Enter, чтобы лететь дальше."
    : "Добавляйте остановки знаком плюс в каталоге или выберите готовый маршрут.";
  $("#route-list").innerHTML = state.route
    .map(
      (id, i) =>
        `<div class="stop" data-id="${id}">
      <b>${i + 1}</b><span>${getObject(id).name}</span>
      <button data-move="up" aria-label="Выше" ${i ? "" : "disabled"}>${icon("up")}</button>
      <button data-move="down" aria-label="Ниже" ${i === count - 1 ? "disabled" : ""}>${icon("down")}</button>
      <button data-move="toggle" aria-label="Удалить">${icon("close")}</button>
    </div>`,
    )
    .join("");
  $("#solar-tour").hidden = $("#tour").hidden = !!count;
  $("#depart").hidden = $("#clear-route").hidden = !count;
}

$("#queue").onclick = () =>
  activeMoon() || (state.mode === "orbit" && scene.system?.wide)
    ? goMap()
    : changeRoute(state.selected);
$("#route-nav").onclick = () => {
  renderRoute();
  $("#itinerary").showModal();
};
$("#route-list").onclick = (event) => {
  const button = event.target.closest("[data-move]");
  if (!button) return;
  const id = button.parentElement.dataset.id;
  const action = button.dataset.move;
  changeRoute(id, action);
  const replacement = $(`[data-id="${id}"] [data-move="${action}"]:enabled`);
  (replacement || $("#route-list button:enabled") || $("#tour")).focus();
};
$("#solar-tour").onclick = $("#tour").onclick = (event) => {
  state.route = [...(event.currentTarget.id === "tour" ? discoveryRoute : solarRoute)];
  saveRoute();
  $("#depart").focus();
};
$("#clear-route").onclick = () => {
  state.route = [];
  saveRoute();
  $("#tour").focus();
};
$("#depart").onclick = $("#next").onclick = () => {
  $("#itinerary").close();
  launch(true);
};

async function init() {
  try {
    const { SpaceScene } = await import("./src/scene.js");
    scene = await SpaceScene.create($("#scene"), {
      onLabels: renderLabels,
      onBodies: renderBodies,
      onScrollStart: (object, moon) => {
        if (cinematic) toggleCinema();
        if (object && !moon) {
          selectObject(state, object.id);
          startFlight(state);
        } else {
          state.mode = "flight";
          state.flightTarget = null;
        }
        $("#scale-out").textContent = moon
          ? object.name
          : object && !scene.flight.deep
            ? "Солнечная система"
            : "Млечный Путь";
        $("#scale-in").textContent = moon?.name || object?.name || "Солнечная система";
        syncUI();
      },
      onMoonStop: (moon, mode, wide) => {
        state.mode = "orbit";
        const suffix = moon
          ? moon.id + (mode === "full" ? "" : "/" + mode)
          : wide
            ? "moons"
            : "full";
        history.replaceState(null, "", "#" + state.selected + "/" + suffix);
        syncUI();
      },
      onScale: (t) => $("#zoom-scale").style.setProperty("--scale", t),
      onFlyby: (id) => ($("#flyby").textContent = id ? getObject(id).name : ""),
      onOverview: systemReady,
      onMap: mapReady,
      onTransit: (progress) => {
        $("#flight").style.setProperty("--journey", progress);
        progressMark.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
      },
      onMoon: seeMoon,
      onApproach: (moving) => document.body.classList.toggle("approaching", moving),
      onStill: markStill,
      onRotation: (value) => $("#rotate").setAttribute("aria-pressed", String(value)),
      onFPS: (fps) => ($("#fps").textContent = fps + " FPS"),
      onArrive: (object, preview, manual) => {
        const last = state.route.length === 1 && state.route[0] === state.selected;
        if (!arrive(state, !preview)) return;
        history.replaceState(null, "", "#" + object.id + "/full");
        saveRoute();
        if (!preview) tone(640, 0.5);
        if (!manual && !document.querySelector("dialog[open]")) {
          const main = $("#launch");
          const dest = main.offsetWidth ? main : $("#object-info");
          dest?.focus({ preventScroll: true });
        }
        if (!saveVisits(storage, state.visited)) toast("Журнал доступен до закрытия вкладки");
        else if (last && !preview) toast("Маршрут завершён");
      },
      onError: renderError,
    });
    selectObject(state, location.hash.slice(1) || state.route[0]);
    if (location.hash === "#system") {
      scene.showSystem();
      systemReady();
    } else openViewLink();
    syncUI();
    if (state.mode === "orbit") {
      await scene.warm(getObject(state.selected)).done;
      await scene.system?.focus?.hd;
      if (scene.motion) scene.advance();
    }
    scene.frame(performance.now());
    document.body.classList.add("booted");
    intro.ready();
  } catch (error) {
    console.error(error);
    renderError("Не удалось запустить 3D. Проверьте поддержку WebGL 2 и аппаратное ускорение.");
  }
}

function renderError(message) {
  intro.fail();
  $("#render-error-text").textContent = message;
  $("#render-error").showModal();
}

function openCatalog() {
  closePanels();
  if (state.mode === "flight") return;
  if (cinematic) toggleCinema();
  renderCatalog();
  $("#catalog").showModal();
  $("#search").focus();
  $("#search").select();
}

$("#catalog-nav").onclick = openCatalog;
$("#search").oninput = renderCatalog;
$("#search").onkeydown = (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  event.stopPropagation();
  $("#object-list button")?.click();
};
$("#filters").onclick = (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  filter = button.dataset.filter;
  for (const item of $("#filters").children)
    item.setAttribute("aria-pressed", String(item === button));
  renderCatalog();
};
$("#object-list").onclick = $("#journal-list").onclick = (event) => {
  const entry = event.target.closest("[data-satellite]");
  if (entry) {
    entry.closest("dialog").close();
    openViewLink("#" + entry.dataset.satellite);
    return;
  }
  const stop = event.target.closest("[data-stop]");
  if (stop) {
    const pos = $("#object-list").scrollTop;
    changeRoute(stop.dataset.stop);
    renderCatalog();
    $("#object-list").scrollTop = pos;
    $('[data-stop="' + stop.dataset.stop + '"]').focus({ preventScroll: true });
    return;
  }
  const button = event.target.closest("[data-object]");
  if (!button) return;
  button.closest("dialog").close();
  const target = button.dataset.object;
  if (
    (state.mode === "system" && solarRoute.includes(target)) ||
    (state.mode === "map" && target === "sun")
  )
    return launch(false, target);
  if (state.mode === "orbit" && solarRoute.includes(target) && solarRoute.includes(state.selected))
    return target === state.selected ? planetView() : launch(false, target);
  select(target);
  scene?.resetView();
  $("#launch").focus();
};
$("#launch").onclick = () => launch();
$("#skip-flight").onclick = () => scene?.finishFlight();
$("#back-to-map").onclick =
  $("#return-map").onclick =
  $("#map-nav").onclick =
  $(".brand").onclick =
    goMap;
function markStill(still) {
  const button = $("#motion");
  button.title = still ? "Продолжить анимацию" : "Приостановить анимацию";
  button.setAttribute("aria-label", button.title);
  button.firstElementChild.innerHTML = icon(still ? "play" : "pause");
  button.children[1].textContent = still ? "Продолжить движение" : "Приостановить движение";
}
$("#motion").onclick = () => {
  scene.still = !scene.still;
  markStill(scene.still);
};
$("#snapshot").onclick = () => scene?.snapshot();

$("#zoom-in").addEventListener("click", () => scene?.zoom(0.8));
function atSystemEdge() {
  return (
    state.mode === "orbit" &&
    solarRoute.includes(state.selected) &&
    !scene.motion &&
    !scene.system?.focus &&
    !scene.system?.wide &&
    scene.camera.position.length() > 1.78 * scene.orbitDistance(scene.activeObject)
  );
}
function zoomOut() {
  if (atSystemEdge()) showOverview();
  else scene?.zoom(1.25);
}
$("#scale-in").onclick = () => scene.land(1);
$("#scale-out").onclick = () => scene.land(0);
document.addEventListener(
  "wheel",
  (event) => {
    if (
      !scene ||
      scene.paused ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      document.querySelector("dialog[open]") ||
      event.target.closest("header, dialog, [popover]") ||
      (scene.flight && (!scene.flight.manual || scene.flight.skipping))
    )
      return;
    if (state.mode === "orbit" && scene.motion) return;
    closePanels();
    const delta = wheelDelta(event, scene.height);
    const x = event.clientX,
      y = event.clientY;
    let id, moon;
    if (delta > 0) {
      if (state.mode === "map") {
        id = event.target.closest(".marker")?.dataset.object || hitBody(scene.projected, x, y);
        if (id === "sun") id = "system";
      } else if (state.mode === "system" || scene.flight?.galactic) {
        const points = state.mode === "system" ? projectedBodies : scene.nearbyBodies();
        const world = event.target.closest("[data-world]")?.dataset.world;
        id = event.target.closest("#orbit-labels span") ? world : hitBody(points, x, y) || world;
      } else if (scene.flight?.zoom) {
        moon = hitBody(scene.nearbyMoons(), x, y);
      } else if (state.mode === "orbit" && scene.system && !activeMoon()) {
        const target = event.target.closest("[data-moon],[data-target]")?.dataset;
        const candidate =
          target?.moon ||
          target?.target ||
          (scene.system.show && hitBody(scene.system.projected || [], x, y));
        if (scene.system.bodies.some((item) => item.moon.id === candidate)) moon = candidate;
      }
    }
    if (state.mode === "orbit" && !moon && !activeMoon()) {
      if (scene.system?.wide) {
        if (delta > 0) return;
        event.preventDefault();
        event.stopPropagation();
        return planetView();
      }
      if (scene.controls.target.lengthSq() > 0.0001) {
        if (delta > 0) return;
        event.preventDefault();
        event.stopPropagation();
        return planetView();
      }
    }
    event.preventDefault();
    event.stopPropagation();
    scene.scroll(delta, id, moon, x, y);
  },
  { capture: true, passive: false },
);
$("#zoom-out").addEventListener("click", zoomOut);
$("#reset-view").addEventListener("click", resetView);
$("#rotate").addEventListener("click", () => {
  const value = $("#rotate").getAttribute("aria-pressed") !== "true";
  $("#rotate").setAttribute("aria-pressed", String(value));
  scene?.setAutoRotate(value);
});
$("#cinema").addEventListener("click", toggleCinema);
$("#exit-cinema").addEventListener("click", toggleCinema);
$("#quality").addEventListener("change", (event) => scene?.setQuality(event.target.value));
$("#replay").onclick = () => {
  $("#help-dialog").close();
  scene.pause();
  startIntro(() => scene.resume()).ready();
};
$("#retry").addEventListener("click", () => location.reload());
$("#help-button").addEventListener("click", () => $("#help-dialog").showModal());
function showMoonInfo(moon) {
  const parent = getObject(moon.parent);
  const km = moon.km.toLocaleString("ru-RU");
  $("#object-dialog-content").innerHTML = `
    <div class="plate"><img alt="" src="${picture(moon.id)}"></div>
    <h2 id="object-dialog-title">${moon.name}</h2>
    <span class="object-type">Спутник / ${parent.name}</span>
    <dl class="facts">
      <div class="fact"><dt>Радиус орбиты</dt><dd>${km} км</dd></div>
      <div class="fact"><dt>Оборот вокруг планеты</dt><dd>${moon.period}</dd></div>
    </dl>
    <div class="field-note"><span class="eyebrow">На что посмотреть</span><p>${moon.note}</p></div>
    <a class="source-link" href="${moon.source}" target="_blank" rel="noopener noreferrer">О спутнике на NASA ${icon("external")}</a>
    <p class="science-note">Орбиты уменьшены, спутники увеличены. Время ускорено.</p>`;
  $("#object-dialog").showModal();
  $("#object-dialog").scrollTop = 0;
}
$("#object-info").addEventListener("click", () => {
  if (activeMoon()) return showMoonInfo(activeMoon());
  const object = getObject(state.selected);
  $("#object-dialog-content").innerHTML =
    `<div class="plate"><img alt="" src="${picture(object.id)}"><div class="insignia"><i></i>${glyph(objects.indexOf(object))}<i></i></div></div><h2 id="object-dialog-title">${object.name}</h2><span class="object-type">${object.type}</span><p class="description">${object.description}</p><dl class="facts">${[[object.distanceLabel, object.distance], ...object.facts].map(([label, value]) => `<div class="fact"><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl><div class="field-note"><span class="eyebrow">На что посмотреть</span><p>${object.highlight}</p></div><a class="source-link" href="${object.source}" target="_blank" rel="noopener noreferrer">Об объекте на NASA ${icon("external")}</a><p class="science-note">Масштаб модели условный.</p>`;
  $("#object-dialog").showModal();
  $("#object-dialog").scrollTop = 0;
});
$("#journal-nav").onclick = () => {
  $("#journal-summary").textContent = state.visited.length
    ? "Посещено " +
      state.visited.length +
      " из " +
      objects.length +
      ". Выберите место, чтобы вернуться к нему."
    : "Здесь появятся объекты, которые вы посетите.";
  $("#journal-list").innerHTML = [...state.visited].reverse().map(row).join("");
  $("#journal-dialog").showModal();
};
document
  .querySelectorAll("[data-close-dialog]")
  .forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelectorAll("dialog").forEach((dialog) =>
  dialog.addEventListener("click", (event) => {
    const rect = dialog.getBoundingClientRect();
    if (
      event.target === dialog &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom)
    )
      dialog.close();
  }),
);
$("#sound").addEventListener("click", async () => {
  try {
    audioContext ??= new AudioContext();
    await audioContext.resume();
    soundEnabled = !soundEnabled;
    $("#sound").setAttribute("aria-pressed", String(soundEnabled));
    $("#sound").setAttribute("aria-label", soundEnabled ? "Выключить звук" : "Включить звук");
    $("#sound span").innerHTML = icon(soundEnabled ? "soundOn" : "soundOff");
    tone(520);
  } catch {
    toast("Звук недоступен в этом браузере");
  }
});
document.addEventListener("visibilitychange", () => {
  if (audioContext) {
    if (document.hidden) audioContext.suspend().catch(() => {});
    else if (soundEnabled) audioContext.resume().catch(() => {});
  }
});
document.addEventListener("keydown", (event) => {
  if (
    event.defaultPrevented ||
    document.querySelector("dialog[open]") ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.repeat
  )
    return;
  if (document.querySelector("[popover]:popover-open") && event.key === "Escape") return;
  const key = event.key.toLowerCase();
  if (key === "escape")
    scene?.flight?.lunar
      ? scene.land(0)
      : cinematic
        ? toggleCinema()
        : activeMoon() || (state.mode === "orbit" && scene.system?.wide)
          ? planetView()
          : state.mode === "orbit" && solarRoute.includes(state.selected)
            ? showOverview()
            : scene?.flight?.zoom || (scene?.flight?.galactic && scene.flight.back)
              ? cancelOverview()
              : goMap();
  else if ((key === "h" || key === "р") && state.mode !== "flight") toggleCinema();
  else if (key === "arrowright" || key === "arrowleft") browse(key === "arrowleft" ? -1 : 1);
  else if (key === "/") openCatalog();
  else if (key === "enter" && !event.target.closest("button,a")) launch();
  else if (key === "-" || key === "_") zoomOut();
  else if (key === "+" || key === "=") scene?.zoom(0.8);
  else if (key === "0" && state.mode !== "flight") resetView();
  else if (event.code === "KeyA" && ["system", "orbit"].includes(state.mode)) $("#motion").click();
  else if (event.code === "KeyP" && ["system", "orbit"].includes(state.mode)) scene?.snapshot();
  else return;
  event.preventDefault();
});
function openViewLink(hash = location.hash) {
  if (hash === "#system" && scene && state.mode !== "flight") {
    showOverview();
    return true;
  }
  const moon = satelliteLink(hash);
  const view = moon ? { id: moon.parent } : parseView(hash);
  if (!scene || !view || state.mode === "flight") return false;
  if (state.mode !== "orbit" || state.arrived !== view.id) {
    selectObject(state, view.id);
    startFlight(state);
    scene.startFlight(getObject(view.id));
    scene.finishFlight(true);
  }
  if (moon) seeMoon(moon.id, moon.mode);
  else planetView(view.index);
  return true;
}

window.addEventListener("hashchange", () => {
  if (openViewLink()) return;
  const id = location.hash.slice(1);
  if (getObject(id)) select(id);
});
syncUI();
init();
