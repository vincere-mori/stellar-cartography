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
  const signs = shapes.map(
    (d, i) =>
      `<path transform="rotate(${i * 22.5}) translate(-5.4 -139) scale(.45)" stroke-width="1.85" d="${d}"/>`,
  );
  node.innerHTML = `
    <svg class="rim" viewBox="-160 -160 320 320">
      <circle r="149" opacity=".42"/>
      <circle r="145" stroke-dasharray=".8 4.89" stroke-width="3"/>
      <circle r="120" opacity=".55"/>
      <circle r="100" opacity=".27"/>
      ${signs.join("")}
    </svg>
    <svg class="ecliptic" viewBox="-160 -160 320 320">
      <ellipse rx="158" ry="56" transform="rotate(-26)" />
      <ellipse rx="76" ry="123" transform="rotate(37)" opacity=".44"/>
      <path d="M-115 -115L115 115M115 -115L-115 115" opacity=".65" stroke-dasharray="1 5"/>
      <circle cx="142" cy="-69" r="3.6" fill="currentColor"/>
      <circle cx="-142" cy="69" r="7" fill="#081422"/>
      <path d="M-142 62a7 7 0 1 1 0 14q8 -7 0 -14" fill="currentColor"/>
    </svg>
    <svg class="needle" viewBox="-160 -160 320 320">
      <circle r="74" stroke-dasharray="111 5.24" transform="rotate(2)"/>
      <path d="M0 -118L30 0 0 118 -30 0Z M-118 0L0 -30 118 0 0 30Z M-60 -60L60 60M-60 60L60 -60"/>
      <path d="M0 -118L0 -30 -10 -78ZM0 118L0 30 10 78ZM-118 0H-30L-78 10ZM118 0H30L78 -10Z" fill="currentColor" opacity=".55"/>
      <circle r="35" fill="#081422"/>
      <circle r="30" opacity=".6"/>
      <path fill="#b6f7e5" d="M0 -32Q0 0 24 0Q0 0 0 32Q0 0 -24 0Q0 0 0 -32Z"/>
    </svg>`;
}
