import { getObject } from "./catalog.js";

export function createState() {
  return {
    mode: "map",
    selected: "sgr-a",
    arrived: null,
    flightTarget: null,
    route: [],
    visited: [],
  };
}
export function selectObject(state, id) {
  if (!getObject(id) || state.mode === "flight") return false;
  state.selected = id;
  return true;
}
export function startFlight(state) {
  if (state.mode === "flight") return false;
  state.flightTarget = state.selected;
  state.mode = "flight";
  return true;
}
export function arrive(state, consumeStop = true) {
  if (state.mode !== "flight" || !getObject(state.flightTarget)) return false;
  state.arrived = state.flightTarget;
  state.selected = state.flightTarget;
  state.flightTarget = null;
  state.mode = "orbit";
  if (consumeStop && state.route[0] === state.arrived) state.route.shift();
  state.visited = state.visited.filter((id) => id !== state.arrived);
  state.visited.push(state.arrived);
  return true;
}
export function returnToMap(state) {
  state.mode = "map";
  state.flightTarget = null;
}
export function editRoute(state, id, action) {
  if (state.mode === "flight" || !getObject(id) || !["toggle", "up", "down"].includes(action))
    return false;
  const route = state.route;
  const index = route.indexOf(id);
  if (action === "toggle") {
    if (index === -1) route.push(id);
    else route.splice(index, 1);
  } else {
    const next = index + (action === "up" ? -1 : 1);
    if (index < 0 || !route[next]) return false;
    [route[index], route[next]] = [route[next], route[index]];
  }
  return true;
}

export function readVisits(storage, key = "stellar-visits-v2") {
  try {
    const saved = JSON.parse(storage.getItem(key) || "[]");
    return Array.isArray(saved) ? [...new Set(saved.filter((id) => getObject(id)))] : [];
  } catch {
    return [];
  }
}
export function saveVisits(storage, visited, key = "stellar-visits-v2") {
  try {
    storage.setItem(key, JSON.stringify(visited));
    return true;
  } catch {
    return false;
  }
}
