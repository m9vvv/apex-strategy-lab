export function clock(seconds) {
  const tenths = Math.round(seconds * 10);
  const h = Math.floor(tenths / 36000),
    m = Math.floor(tenths / 600) % 60;
  return (
    (h ? h + ":" : "") +
    String(m).padStart(2, "0") +
    ":" +
    ((tenths % 600) / 10).toFixed(1).padStart(4, "0")
  );
}
const units = {
  corrected: "s",
  temperature: "°",
  wetness: "%",
  offset: "s",
  gap: "s",
  remaining: "kg",
  condition: "%",
  time: "min",
  pace: "s",
  lapTime: "s",
};
export function drawChart(el, series, metric) {
  const w = el.clientWidth,
    h = el.clientHeight;
  const left = 53,
    right = w - 17,
    top = 15,
    bottom = h - 32;
  const first = series[0].rows[0].lap,
    n = series[0].rows.length;
  const value = (row) => row[metric] / (metric === "time" ? 60 : 1);
  const data = series.flatMap((s) => s.rows.map(value));
  const low = ["condition", "time", "remaining"].includes(metric)
    ? 0
    : Math.min(...data);
  const high = metric === "condition" ? 100 : Math.max(...data);
  const raw = Math.max(0.1, (high - low) / 5);
  const scale = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
      .map((k) => k * scale)
      .find((k) => k >= raw) ?? 10 * scale;
  const min = Math.floor(low / step) * step,
    max = Math.max(min + step, Math.ceil(high / step) * step);
  const x = (i) => left + (right - left) * (n === 1 ? 0.5 : i / (n - 1));
  const y = (v) => bottom - ((bottom - top) * (v - min)) / (max - min);
  let svg = "";
  for (let i = 0; i <= Math.round((max - min) / step); i++) {
    const v = min + i * step,
      py = y(v);
    svg += `<path class="grid" d="M${left} ${py}H${right}"/><text x="${left - 9}" y="${py + 4}" text-anchor="end">${+v.toFixed(2)}${units[metric] === "min" ? "m" : units[metric]}</text>`;
  }
  const stride = Math.ceil(n / Math.max(2, Math.floor((right - left) / 54)));
  const every = [1, 2, 5, 10, 15, 20, 25, 30, 50, 75, 100].find(
    (k) => k >= stride,
  );
  for (let i = 0; i < n; i++) {
    if (
      i &&
      i !== n - 1 &&
      ((i + first) % every !== 0 ||
        (Math.min(i, n - 1 - i) * (right - left)) / (n - 1) < 32)
    )
      continue;
    svg += `<path class="grid vertical" d="M${x(i)} ${top}V${bottom}"/><text x="${x(i)}" y="${bottom + 22}" text-anchor="middle">${first + i}</text>`;
  }
  svg += `<text x="5" y="${bottom + 22}">${metric === "offset" ? "Wet %" : "Lap"}</text>`;
  for (const s of series) {
    const path = s.rows
      .map((r, i) => (i ? "L" : "M") + x(i) + " " + y(value(r)))
      .join(" ");
    svg += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (n === 1)
      svg += `<circle cx="${x(0)}" cy="${y(value(s.rows[0]))}" r="4" fill="${s.color}"/>`;
  }
  el.innerHTML = `<svg width="100%" height="100%">${svg}<g></g></svg><div class="tooltip" hidden></div>`;
  const focus = el.querySelector("g"),
    tip = el.querySelector(".tooltip");
  let index = 0;
  function inspect(i) {
    index = Math.min(n - 1, Math.max(i, 0));
    const px = x(index);
    focus.innerHTML =
      `<path stroke="#8995ac" stroke-dasharray="4 3" d="M${px} ${top}V${bottom}"/>` +
      series
        .map(
          (s) =>
            `<circle cx="${px}" cy="${y(value(s.rows[index]))}" r="4" fill="${s.color}" stroke="#101319"/>`,
        )
        .join("");
    tip.hidden = false;
    tip.innerHTML =
      (metric === "offset" ? "<strong>Wetness % · " : "<strong>Lap ") +
      (index + first) +
      "</strong>" +
      series
        .map((s) => {
          const r = s.rows[index];
          return `<div><span style="color:${s.color}">${s.label}</span> ${metric === "time" ? clock(r.time) : value(r).toFixed(1) + units[metric]}</div>`;
        })
        .join("");
    tip.style.left =
      Math.max(
        0,
        Math.min(
          w - tip.offsetWidth,
          px > w * 0.55 ? px - tip.offsetWidth - 10 : px + 10,
        ),
      ) + "px";
  }
  function hide() {
    focus.innerHTML = "";
    tip.hidden = true;
  }
  el.onpointermove = el.onpointerdown = (e) =>
    inspect(
      Math.round(
        ((e.clientX - el.getBoundingClientRect().left - left) /
          (right - left)) *
          (n - 1),
      ),
    );
  el.onpointerleave = (e) => {
    if (e.pointerType === "mouse") hide();
  };
  el.onblur = hide;
  el.onkeydown = (e) => {
    if (e.key === "Escape") hide();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      inspect(index + (e.key === "ArrowRight" ? 1 : -1));
    }
  };
}
