// 0 - карта, 1 - орбиты, 2 - планета. Дальше меняется расстояние до поверхности.
export function wheelDelta(event, height) {
  const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? height : 1;
  return (-event.deltaY * unit) / 660;
}

export class WheelZoom {
  constructor(value, id) {
    this.value = this.request = this.target = value;
    this.id = id;
  }

  push(delta) {
    if ((this.request - this.value) * delta < 0) this.request = this.value;
    this.request = Math.max(0, Math.min(4, this.request + delta));
    const stop = Math.round(this.request);
    this.target = stop <= 2 && Math.abs(this.request - stop) < 0.105 ? stop : this.request;
  }

  step(dt, low, high, reduced = false) {
    const end = Math.max(low, Math.min(high, this.target));
    const gap = this.target - this.value;
    const elapsed = Math.min(dt, 1);
    const move = Math.min(1.12 * elapsed, Math.abs(gap) * (1 - Math.exp(-10 * elapsed)));
    this.value =
      reduced || Math.abs(end - this.value) <= move + 0.001
        ? end
        : this.value + Math.sign(gap) * move;
    return this.value;
  }
}
