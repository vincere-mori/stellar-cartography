import { inscription } from "./glyphs.js";

export function startIntro() {
  const dialog = document.querySelector("#intro");
  const canvas = document.querySelector("#glyph-rain");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ready = false,
    skipped = reduced,
    finished = false;
  const events = new AbortController();
  const options = { signal: events.signal };
  dialog.classList?.remove("ready");
  dialog.showModal();
  const stop = canvas && !reduced ? inscription(canvas) : null;
  const timer = setTimeout(skip, 2750);
  function finish(force = false) {
    if (finished || (!force && (!ready || !skipped))) return;
    finished = true;
    clearTimeout(timer);
    events.abort();
    stop?.();
    dialog.close();
  }
  function skip() {
    skipped = true;
    finish();
  }
  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      skip();
    },
    options,
  );
  dialog.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        skip();
      }
      event.stopPropagation();
    },
    options,
  );
  document.querySelector("#intro-skip").addEventListener("click", skip, options);
  return {
    ready() {
      ready = true;
      dialog.classList?.add("ready");
      finish();
    },
    fail() {
      finish(true);
    },
  };
}
