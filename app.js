import { objects, getObject, filterObjects, discoveryRoute } from "./src/catalog.js";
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
const intro = startIntro(objects.length);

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
  cinematic = !cinematic;
  document.body.classList.toggle("cinematic", cinematic);
  $("#exit-cinema").hidden = !cinematic;
  if (cinematic) $("#exit-cinema").focus({ preventScroll: true });
  else {
    if (scene) scene.lastProjection = null;
    $("#cinema").focus({ preventScroll: true });
  }
}

const labels = new Map();
const origin = () => state.arrived || "sun";
const picture = (id) => `./assets/${id}.webp`;

for (const object of objects) {
  const button = document.createElement("button");
  button.className = "marker";
  button.dataset.object = object.id;
  button.setAttribute("aria-label", "На карте: " + object.name);
  button.innerHTML = `<img src="${picture(object.id)}" alt=""><i></i><b></b><span>${object.name}</span>`;
  button.onclick = (event) => {
    select(object.id);
    if (event.shiftKey) changeRoute(object.id);
    else if (event.detail === 2) launch();
    else if (event.detail) button.blur();
  };
  $("#labels").append(button);
  labels.set(object.id, button);
}

function renderLabels(points, width, height) {
  if (cinematic || !width) return;
  const used = [];
  const priority = (id) => (id === state.selected ? 2 : id === origin() ? 1 : 0);
  points.sort((a, b) => priority(b.id) - priority(a.id));
  for (const { id, visible, x, y } of points) {
    const button = labels.get(id);
    button.hidden = !visible;
    if (!visible) continue;
    const name = button.querySelector("span");
    const half = name.offsetWidth / 2;
    const cx = Math.max(half + 5, Math.min(width - half - 5, x));
    const offset = button.offsetHeight / 2;
    const bottom = width <= 760 && height > width ? height - 52 : height;
    const below = y + offset - 3;
    const above = y - offset - 22;
    const hitsPoint = points.some(
      (p) => p.id !== id && Math.abs(p.x - cx) < half + 8 && Math.abs(p.y - below - 9) < offset,
    );
    const labelY = below + 22 > bottom || (hitsPoint && above > 0) ? above : below;
    const overlap = used.some(
      (p) => Math.abs(p.x - cx) < p.half + half + 3 && Math.abs(p.y - labelY) < 20,
    );
    name.style.visibility = overlap ? "hidden" : "";
    if (!overlap) used.push({ x: cx, y: labelY, half });
    name.style.transform = `translate(calc(-50% + ${Math.round(cx - x)}px), ${Math.round(labelY - y)}px)`;
    button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%,-50%)`;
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
  const visible = filterObjects($("#search").value, filter);
  $("#object-list").innerHTML = visible.map((o) => row(o.id)).join("");
  $("#empty-search").hidden = visible.length > 0;
}

function syncUI() {
  const object = getObject(state.selected);
  const orbit = state.mode === "orbit";
  const flight = state.mode === "flight";
  const queued = state.route.includes(object.id);
  document.body.dataset.mode = state.mode;
  document.title = `${orbit ? object.name : "Млечный Путь"} | Stellar Cartography`;
  $("#view-title").textContent = orbit ? object.name : "Млечный Путь";
  $("#view-subtitle").textContent = orbit ? object.alias : "Карта галактики";
  $("#return-map").hidden = state.mode === "map";
  $("#map-nav").setAttribute("aria-current", state.mode === "map" ? "page" : "false");
  $("#detail-name").textContent = object.name;
  $("#detail-type").textContent = object.type;
  $("#detail-description").textContent = object.description;
  $("#detail-distance").textContent = object.distance;
  $("#distance-label").textContent = object.distanceLabel.replace("От", "от");
  $("#portrait").src = picture(object.id);
  $("#journal-count").textContent = `${state.visited.length}/${objects.length}`;
  $("#route-count").textContent = state.route.length;
  $("#route-count").hidden = !state.route.length;
  $("#queue-label").textContent = queued ? "Убрать" : "В маршрут";
  $("#queue [data-icon]").innerHTML = icon(queued ? "minus" : "plus");
  $("#queue").setAttribute("aria-pressed", String(queued));
  $("#launch-label").textContent = flight
    ? "Пропустить"
    : !orbit
      ? "Перелёт"
      : state.route.length
        ? "Следующая цель"
        : "К карте";
  $("#launch").disabled = !scene;
  $("#flight").hidden = !flight;
  for (const name of ["#route-nav", "#catalog-nav", "#journal-nav", "#queue", "#hangar", "#cinema"])
    $(name).disabled = flight;
  for (const [id, button] of labels) {
    button.setAttribute("aria-pressed", String(id === object.id));
    button.classList.toggle("here", id === origin());
    button.querySelector("b").textContent = state.route.indexOf(id) + 1 || "";
  }
  $("#next").hidden = !state.route.length || flight;
  if (state.route.length) $("#next-name").textContent = getObject(state.route[0]).name;
  scene?.select(object.id, origin(), state.route);
}

function select(id) {
  if (!selectObject(state, id)) return;
  if (state.mode === "orbit") {
    returnToMap(state);
    scene?.showMap();
  }
  history.replaceState(null, "", "#" + id);
  tone(420);
  syncUI();
}

function goMap() {
  if (cinematic) toggleCinema();
  if (state.mode === "map") scene?.resetView();
  else {
    returnToMap(state);
    scene?.showMap();
  }
  syncUI();
}

function launch(followRoute = false) {
  if (!scene) return;
  if (state.mode === "flight") return scene.finishFlight();
  if (state.mode === "orbit" && !state.route.length) return goMap();
  if ((followRoute || state.mode === "orbit") && state.route.length)
    selectObject(state, state.route[0]);
  if (!startFlight(state)) return;
  history.replaceState(null, "", "#" + state.selected);
  if (cinematic) toggleCinema();
  $("#flight-name").textContent = getObject(state.selected).name;
  $("#flight-phase").textContent = "Разгон";
  scene.startFlight(getObject(state.selected));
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
    : "Выберите цель на карте и нажмите «В маршрут» или загрузите готовый путь от Солнца до Стрельца A*.";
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
  $("#tour").hidden = !!count;
  $("#depart").hidden = $("#clear-route").hidden = !count;
}

$("#queue").onclick = () => changeRoute(state.selected);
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
$("#tour").onclick = () => {
  state.route = [...discoveryRoute];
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
    scene = new SpaceScene($("#scene"), {
      onLabels: renderLabels,
      onFPS: (fps) => ($("#fps").textContent = fps + " FPS"),
      onFlightProgress: (p) => {
        $("#flight-phase").textContent = p < 0.25 ? "Разгон" : p < 0.78 ? "Переход" : "Подлёт";
      },
      onArrive: () => {
        const last = state.route.length === 1 && state.route[0] === state.selected;
        if (!arrive(state)) return;
        history.replaceState(null, "", "#" + state.arrived);
        saveRoute();
        tone(640, 0.5);
        if (!document.querySelector("dialog[open]")) $("#launch").focus({ preventScroll: true });
        if (!saveVisits(storage, state.visited)) toast("Журнал доступен до закрытия вкладки");
        else if (last) toast("Маршрут завершён");
      },
      onError: renderError,
    });
    selectObject(state, location.hash.slice(1) || state.route[0]);
    $("#intro").addEventListener(
      "close",
      () => {
        if (location.hash === "#strizh") $("#hangar").click();
      },
      { once: true },
    );
    intro.ready();
    syncUI();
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
  if (state.mode === "flight") return;
  if (cinematic) toggleCinema();
  renderCatalog();
  $("#catalog").showModal();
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
  const button = event.target.closest("[data-object]");
  if (!button) return;
  button.closest("dialog").close();
  select(button.dataset.object);
  scene?.resetView();
  $("#launch").focus();
};
$("#launch").onclick = () => launch();
$("#skip-flight").onclick = () => scene?.finishFlight();
$("#return-map").onclick = $("#map-nav").onclick = $(".brand").onclick = goMap;
$("#hangar").onclick = () => {
  $("#ship-dialog").showModal();
  scene?.inspectShip($("#ship-view"));
  $("#angles button").click();
};
$("#angles").onclick = (event) => {
  const angle = event.target.dataset.angle;
  if (!angle) return;
  const notes = {
    full: "Потяните за корпус, чтобы повернуть корабль. Приближайте колесом или двумя пальцами.",
    bridge: "Под козырьком рубки видны смотровые окна. За рубкой стоит антенная мачта.",
    engines: "Два маршевых двигателя вынесены по бокам. Между ними видны сопла меньшего диаметра.",
    sensors: "Между носовыми балками расположен блок оптики. На концах балок стоят дальномеры.",
  };
  $("#ship-note").textContent = notes[angle];
  for (const b of $("#angles").children)
    b.setAttribute("aria-pressed", String(b.dataset.angle === angle));
  scene?.shipAngle(angle);
};
$("#ship-dialog").onclose = () => {
  scene?.closeHangar();
  if (location.hash === "#strizh") history.replaceState(null, "", "#" + state.selected);
};
$("#snapshot").onclick = () => scene?.snapshot();

$("#zoom-in").addEventListener("click", () => scene?.zoom(0.8));
$("#zoom-out").addEventListener("click", () => scene?.zoom(1.25));
$("#reset-view").addEventListener("click", () => scene?.resetView());
$("#rotate").addEventListener("click", () => {
  const value = $("#rotate").getAttribute("aria-pressed") !== "true";
  $("#rotate").setAttribute("aria-pressed", String(value));
  scene?.setAutoRotate(value);
});
$("#cinema").addEventListener("click", toggleCinema);
$("#exit-cinema").addEventListener("click", toggleCinema);
$("#quality").addEventListener("change", (event) => scene?.setQuality(event.target.value));
$("#retry").addEventListener("click", () => location.reload());
$("#help-button").addEventListener("click", () => $("#help-dialog").showModal());
$("#object-info").addEventListener("click", () => {
  const object = getObject(state.selected);
  $("#object-dialog-content").innerHTML =
    `<h2 id="object-dialog-title">${object.name}</h2><span class="object-type">${object.type}</span><p class="description">${object.description}</p><dl class="facts">${[[object.distanceLabel, object.distance], ...object.facts].map(([label, value]) => `<div class="fact"><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl><div class="field-note"><span class="eyebrow">На что посмотреть</span><p>${object.highlight}</p></div><a class="source-link" href="${object.source}" target="_blank" rel="noopener noreferrer">Об объекте на NASA ${icon("external")}</a><p class="science-note">Масштаб модели условный.</p>`;
  $("#object-dialog").showModal();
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
    $("#sound").innerHTML = icon(soundEnabled ? "soundOn" : "soundOff");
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
  const key = event.key.toLowerCase();
  if (key === "escape") cinematic ? toggleCinema() : goMap();
  else if ((key === "h" || key === "р") && state.mode !== "flight") toggleCinema();
  else if (key === "/") openCatalog();
  else if (key === "enter" && !event.target.closest("button,a")) launch();
  else if (key === "-" || key === "_") scene?.zoom(1.25);
  else if (key === "+" || key === "=") scene?.zoom(0.8);
  else if (key === "0" && state.mode !== "flight") scene?.resetView();
  else if (event.code === "KeyP" && state.mode === "orbit") scene?.snapshot();
  else return;
  event.preventDefault();
});
window.addEventListener("hashchange", () => {
  const id = location.hash.slice(1);
  if (id === "strizh" && !document.querySelector("dialog[open]")) $("#hangar").click();
  if (getObject(id)) select(id);
});
syncUI();
init();
