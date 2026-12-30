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
  "M3 3Q12 17 21 3M5 15a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 22V31M7 26H17",
  "M12 1L20 11L12 21L4 11ZM7 11L12 5L17 11L12 17ZM12 21V31M6 26H18",
  "M1 16a11 11 0 1 0 22 0a11 11 0 1 0-22 0M12 1V31M1 16H23M12 5Q1 16 12 27Q23 16 12 5",
  "M12 3V23M4 6V18L1 21M20 6V18L23 21M4 12H20M8 26a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
];

export function glyph(index) {
  return `<svg class="glyph" viewBox="0 0 24 32" aria-hidden="true"><path d="${shapes[index % shapes.length]}"/></svg>`;
}

export function inscription(node) {
  if (!node || node.childElementCount) return;
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const marks = shapes.map((d, i) => `<path id="sign${i}" d="${d}"/>`).join("");
  const rain = repeat(12, (i) => {
    const x = 12 + 28 * i;
    const top = (i * 197) % 480;
    const train = repeat(
      13,
      (j) =>
        `<use href="#sign${(i * 5 + j * 7 + j * j) % 12}" x="${2 * x}" y="${-j * 42}" opacity="${(1 - j / 13) ** 2}" stroke="${!j ? "#e4fff8" : i % 5 ? "#61dec8" : "#e5be80"}"/>`,
    );
    return `<g transform="translate(0 ${top}) scale(.5)">${train}<g transform="translate(0 960)">${train}</g></g>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="336" height="480" fill="none" stroke-width="1.8"><defs>${marks}</defs>${rain}</svg>`;
  node.style.setProperty("--rain", 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
  const dial = (className, paths) =>
    `<svg aria-hidden="true" class="${className}" viewBox="-220 -220 440 440">${paths}</svg>`;
  const rim = dial(
    "rim",
    `<circle r="186"/><circle r="182"/><circle r="152"/><circle r="148"/>
    ${repeat(180, (i) => `<path transform="rotate(${2 * i})" d="M0 -187v-${i % 15 ? (i % 5 ? 3 : 8) : 15}"/>`)}
    ${repeat(24, (i) => `<path stroke-width="1.9" transform="rotate(${i * 15}) translate(-8 -177) scale(.66)" d="${shapes[i % shapes.length]}"/>`)}`,
  );
  const wheel = dial(
    "wheel",
    `<circle r="110"/><circle r="66"/><circle r="60"/>
    ${repeat(
      8,
      (i) => `<g transform="rotate(${45 * i})">
       <path d="M0 -146 Q-17 -70 -71 -71 Q-32 -49 0 -8 Q32 -49 71 -71 Q17 -70 0 -146Z"/>
       <path d="M0 -124 Q-6 -85 -36 -60 L0 -12 36 -60 Q6 -85 0 -124Z M0 -104V-25"/>
       <circle cy="-146" r="2.5" fill="#f8dca3"/></g>`,
    )}`,
  );
  const stone = dial(
    "stone",
    `<path d="M0 -48 L19 0 0 48 -19 0Z M0 -36 L13 0 0 36 -13 0Z" fill="#04151d"/>
    <path d="M0 -28 L9 0 0 28 -9 0Z" fill="#adffeb" stroke="#effff3"/>`,
  );
  node.innerHTML = `<div class="rain"></div><div class="rain distant"></div>
    <div class="astrolabe">${rim}${wheel}${stone}</div>`;
}
