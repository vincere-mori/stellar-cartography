export const shapes = [
  "M12 1V31M5 10L12 4L19 10M3 13L12 24L21 13M5 23L8 26M19 23L16 26M9 14a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  "M12 1L5 14L12 30L19 14ZM12 8V23M1 19Q10 20 23 9M2 23Q14 23 22 14",
  "M3 3L6 19L12 29L18 19L21 3M8 1L12 14L16 1M12 17V30M1 12L12 22L23 12",
  "M12 1L7 11H17ZM12 11V30M2 8Q1 26 12 26Q23 26 22 8M6 16L12 21L18 16",
  "M2 29L10 3L16 20M5 22L21 6L14 29M9 27H11M3 11L6 3",
  "M3 6L12 1L21 6M12 4V17L4 24L12 31L20 24L15 20M3 11L8 15M21 11L16 15M12 22V26",
  "M3 2L18 16L9 25V31M21 2L6 16L11 21M12 1V9M16 23L21 29M3 28L6 25",
  "M12 0V8M12 24V32M4 16a8 8 0 1 1 16 0a8 8 0 1 1 -16 0M1 13L12 17L23 13M12 11L9 16L12 21L15 16Z",
  "M3 5L12 18L21 5M3 15L12 28L21 15M12 0L8 7L12 13L16 7Z",
  "M12 2V31M2 6L8 14L2 21L12 25L22 21L16 14L22 6M8 14H16M6 4L12 8L18 4",
  "M2 20L12 2L22 20L12 15ZM12 7V12M3 24L12 20L21 24M12 22V30",
  "M1 8L12 2L23 8M1 15L12 9L23 15M3 20L12 30L21 20M12 14V26M7 18H17",
];

export function glyph(index) {
  return `<svg class="glyph" viewBox="0 0 24 32" aria-hidden="true"><path d="${shapes[index % shapes.length]}"/></svg>`;
}

export function inscription(canvas) {
  if (!canvas.transferControlToOffscreen || !window.Worker)
    return animate(canvas, window, performance.now());

  const worker = new Worker(import.meta.url, { type: "module" });
  const start = performance.timeOrigin + performance.now();
  const surface = canvas.transferControlToOffscreen();
  const observer = new ResizeObserver(() => worker.postMessage(bounds()));
  function bounds() {
    return { width: canvas.clientWidth, height: canvas.clientHeight, devicePixelRatio };
  }
  const replacement = canvas.cloneNode(false);
  let fallback;
  function detach() {
    observer.disconnect();
    worker.terminate();
    canvas.replaceWith(replacement);
  }
  worker.onerror = () => {
    detach();
    fallback = animate(replacement, window, start - performance.timeOrigin);
  };
  worker.postMessage({ ...bounds(), surface, start }, [surface]);
  observer.observe(canvas);
  return () => (fallback ? fallback() : detach());
}

if (typeof document === "undefined" && typeof self !== "undefined") {
  const size = {};
  self.onmessage = ({ data }) => {
    Object.assign(size, data);
    if (data.surface) animate(data.surface, size, data.start - performance.timeOrigin);
  };
}

function animate(canvas, viewport, start) {
  const ctx = canvas.getContext("2d");
  const paths = shapes.map((s) => new Path2D(s));
  const stamps = new Map();
  function stamp(color) {
    if (stamps.has(color)) return stamps.get(color);
    const strip =
      typeof OffscreenCanvas !== "undefined"
        ? new OffscreenCanvas(1, 1)
        : document.createElement("canvas");
    strip.width = 36 * paths.length;
    strip.height = 44;
    const brush = strip.getContext("2d");
    brush.scale(1.25, 1.25);
    brush.translate(2.4, 1.6);
    brush.lineWidth = 1.72;
    brush.strokeStyle = color;
    for (const path of paths) {
      brush.stroke(path);
      brush.translate(28.8, 0);
    }
    stamps.set(color, strip);
    return strip;
  }
  let request;
  function draw(now) {
    const t = Math.max(0, now - start) / 1000;
    const w = canvas.clientWidth ?? viewport.width,
      h = canvas.clientHeight ?? viewport.height,
      d = Math.min(1.5, viewport.devicePixelRatio);
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!w || !h) {
      request = requestAnimationFrame(draw);
      return;
    }
    const r = Math.min(w * 0.33, h * 0.24);
    const cx = w * 0.5,
      cy = h * 0.444;
    const gather = Math.min(1, Math.max(0, (t - 1.1) * 0.9)) ** 2;
    function sign(id, x, y, size, rotation, alpha, color) {
      if (alpha < 0.008) return;
      if (size === 18) {
        ctx.globalAlpha = alpha;
        const image = stamp(color);
        const sx = (id % paths.length) * 36;
        if (!rotation) ctx.drawImage(image, sx, 0, 36, 44, x - 8, y - 10, 16, 20);
        else {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rotation);
          ctx.drawImage(image, sx, 0, 36, 44, -8, -10, 16, 20);
          ctx.restore();
        }
        return;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.scale(size / 32, size / 32);
      ctx.translate(-12, -16);
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.72;
      ctx.stroke(paths[id % paths.length]);
      ctx.restore();
    }
    for (let i = 0; i < w / 24 + 1; i++) {
      const x = i * 24;
      const speed = 155 + 143 * Math.sin(i * 127) ** 2;
      const head = ((h * 0.45 + i * 351.1 + t * speed) % (h + 510)) - 16;
      for (let j = 0; j < 19; j++) {
        const y = head - j * 23;
        if (y < 0 || y > h) continue;
        const dist = Math.hypot(x - cx, y - cy);
        const a = (i * 19 + j) * 2.39996 + t * 0.11;
        const v = Math.max(0, Math.min(1, (dist / r - 0.6) * 1.8));
        const alpha = (1 - j / 19) ** 1.48 * (j === 0 ? 1 : 0.72) * v * (1 - gather * 0.86);
        sign(
          i * 17 + j + Math.floor(t * 3 + j * 0.9),
          x * (1 - gather) + (cx + r * Math.cos(a)) * gather,
          y * (1 - gather) + (cy + r * Math.sin(a)) * gather,
          18,
          a * gather,
          alpha,
          j === 0 ? "#f6fff7" : i % 5 === 1 ? "#e0bb78" : "#56e8c4",
        );
      }
    }
    ctx.translate(cx, cy);
    ctx.strokeStyle = "#e5c389";
    ctx.lineWidth = 0.8;
    const bloom = Math.min(1, t * 1.55);
    for (const [radius, rotation] of [
      [0.46, 1],
      [0.66, -1],
      [0.91, 1],
      [1.13, -1],
      [1.16, 1],
    ]) {
      ctx.globalAlpha = 0.58 * bloom;
      ctx.beginPath();
      ctx.arc(0, 0, r * radius, rotation * t, rotation * t + 6.283 * bloom);
      ctx.stroke();
    }
    ctx.beginPath();
    for (let i = 0; i < 144; i++) {
      const a = (i * Math.PI) / 72 + t * 0.09;
      const v = i % 6 === 0 ? 1.24 : 1.19;
      ctx.moveTo(r * 1.16 * Math.cos(a), r * 1.16 * Math.sin(a));
      ctx.lineTo(r * v * Math.cos(a), r * v * Math.sin(a));
    }
    ctx.stroke();
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI) / 12 - t * 0.15;
      sign(
        i,
        r * 1.02 * Math.cos(angle),
        r * 1.02 * Math.sin(angle),
        r * 0.127,
        angle + Math.PI / 2,
        bloom * 0.94,
        "#ffdfa4",
      );
    }
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI * 0.25);
      ctx.globalAlpha = 0.64 * bloom;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, 0);
      ctx.quadraticCurveTo(0, -r * 0.33, 0, -r * 0.87);
      ctx.quadraticCurveTo(0, -r * 0.33, r * 0.42, 0);
      ctx.stroke();
    }
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.83);
    light.addColorStop(0, "#e7fff6");
    light.addColorStop(0.075, "#79eed5");
    light.addColorStop(0.34, "#1bbaa45c");
    light.addColorStop(1, "#1bbaa400");
    ctx.globalAlpha = bloom;
    ctx.fillStyle = light;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    request = requestAnimationFrame(draw);
  }
  request = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(request);
}
