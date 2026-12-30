// 0 - карта, 1 - орбиты или объект карты, 2 - планета, 3 - спутник
export function wheelDelta(event, height) {
  const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? height : 1;
  return (-event.deltaY * unit) / 660;
}

export class WheelZoom {
  constructor(value, id, moon) {
    this.moon = moon;
    this.value = this.request = this.target = value;
    this.id = id;
  }

  push(delta, limit = 5) {
    if ((this.request - this.value) * delta < 0) this.request = this.value;
    this.request = Math.max(0, Math.min(limit, this.request + delta));
    const stop = Math.round(this.request);
    this.target =
      stop <= (this.moon ? 3 : 2) && Math.abs(this.request - stop) < 0.105 ? stop : this.request;
  }

  step(dt, low, high, reduced = false, waiting = false) {
    const end = Math.max(low, Math.min(high, this.target));
    const gap = (waiting ? end : this.target) - this.value;
    const elapsed = Math.min(dt, 1);
    const move = Math.min(1.12 * elapsed, Math.abs(gap) * (1 - Math.exp(-10 * elapsed)));
    this.value =
      reduced || Math.abs(end - this.value) <= move + 0.001
        ? end
        : this.value + Math.sign(gap) * move;
    return this.value;
  }
}

export function hitBody(points, x, y) {
  let best = Infinity,
    id = null;
  for (const point of points) {
    if (!point.visible) continue;
    const distance = Math.hypot(x - point.x, y - point.y);
    const radius = (point.r ?? 18) * (point.id === "saturn" ? 1.45 : 1);
    if (distance <= Math.max(9, radius + 3) && distance < best) {
      best = distance;
      id = point.id;
    }
  }
  return id;
}
