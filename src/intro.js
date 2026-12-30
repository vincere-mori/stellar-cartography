import { inscription } from "./glyphs.js";

export function startIntro(onReveal = () => {}) {
  const dialog = document.querySelector("#intro");
  const button = document.querySelector("#intro-skip");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const events = new AbortController();
  const options = { signal: events.signal };
  let ready = false,
    skipped = reduced,
    done = false,
    elapsed = false,
    fade;
  dialog.classList.remove("ready", "leaving");
  button.textContent = "Пропустить";
  button.disabled = false;
  if (!reduced) inscription(dialog.querySelector(".inscription"));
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
    dialog.classList.add("leaving");
    fade = setTimeout(close, 740);
  }

  function skip() {
    skipped = true;
    if (!ready) {
      button.textContent = "Загружается карта";
      button.disabled = true;
    }
    reveal();
  }

  const timer = setTimeout(() => {
    elapsed = true;
    reveal();
  }, 5450);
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
      dialog.classList.add("ready");
      reveal();
    },
    fail: close,
  };
}
