export function startIntro(count) {
  const dialog = document.querySelector("#intro");
  const status = document.querySelector("#intro-status");
  const progress = document.querySelector("#intro-progress");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ready = false,
    skipped = reduced,
    finished = false;
  const timers = [];
  const started = performance.now();
  dialog.showModal();
  function finish(force = false) {
    if (finished || (!force && (!ready || (!skipped && performance.now() - started < 650)))) return;
    finished = true;
    timers.forEach(clearTimeout);
    dialog.close();
  }
  function skip() {
    skipped = true;
    status.textContent = ready ? "Карта готова" : "Запуск 3D-карты...";
    finish();
  }
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    skip();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      skip();
    }
    event.stopPropagation();
  });
  document.querySelector("#intro-skip").addEventListener("click", skip);
  ["Загрузка звёзд", "Рассчитываем курс", `В каталоге ${count} объектов`, "Карта готова"].forEach(
    (line, i) => {
      timers.push(
        setTimeout(() => {
          status.textContent = line;
          progress.style.transform = `scaleX(${(i + 1) / 4})`;
        }, i * 155),
      );
    },
  );
  timers.push(setTimeout(() => finish(), 680));
  return {
    ready() {
      ready = true;
      finish();
    },
    fail() {
      finish(true);
    },
  };
}
