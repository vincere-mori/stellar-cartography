import { inscription } from "./glyphs.js";

export function startIntro(onReveal = () => {}, direct = false) {
  const dialog = document.querySelector("#intro");
  const button = document.querySelector("#intro-skip");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const events = new AbortController();
  const options = { signal: events.signal };
  let ready = false,
    skipped = reduced || direct,
    done = false,
    elapsed = false,
    fade;
  dialog.classList.remove("leaving", "direct");
  button.textContent = "Пропустить";
  button.disabled = false;
  if (skipped) dialog.classList.add("direct");
  const dial = dialog.querySelector(".inscription");
  inscription(dial);
  dialog.showModal();

  function close() {
    if (done) return;
    done = true;
    events.abort();
    clearTimeout(timer);
    clearTimeout(fade);
    dialog.close();
  }

  function reveal() {
    if (!ready || done || (!skipped && !elapsed)) return;
    if (!fade) onReveal();
    if (skipped) return close();
    // внутренний радиус кольца равен 120 из 320 единиц SVG
    if (dial) {
      const radius = dial.getBoundingClientRect().width * 0.375;
      dial.style.setProperty("--spread", (0.76 * Math.max(innerWidth, innerHeight)) / radius);
    }
    dialog.classList.add("leaving");
    fade = setTimeout(close, 2350);
  }

  function skip() {
    skipped = true;
    if (!ready) {
      button.textContent = "Загрузка";
      button.disabled = true;
    }
    reveal();
  }

  const timer = setTimeout(() => {
    elapsed = true;
    reveal();
  }, 2500);
  dialog.addEventListener(
    "animationend",
    (event) => {
      if (event.animationName === "open-dial") close();
    },
    options,
  );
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
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        skip();
      }
      event.stopPropagation();
    },
    options,
  );
  button.addEventListener("click", skip, options);

  return {
    ready() {
      ready = true;
      reveal();
    },
    fail: close,
  };
}
