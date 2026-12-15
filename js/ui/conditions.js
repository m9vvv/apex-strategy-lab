import {
  controls,
  defaults,
  forecast,
  opportunity,
  stateName,
} from "../engine/conditions.js";
import {
  crossover,
  tires,
  allCodes,
  optimum,
  surface,
} from "../engine/tires.js";
import { estimate, pathCount } from "../engine/decisions.js";
import { pct, sec, signed } from "./stats.js";
import { player } from "../engine/live.js";
const $ = (id) => document.getElementById(id);
const labels = {
  rain: "Rain chance (%)",
  early: "Earliest lap",
  late: "Latest lap",
  duration: "Rain laps",
  intensity: "Intensity (%)",
  drain: "Drainage (%/lap)",
  temp: "Dry track (°C)",
  wet: "Starting wetness (%)",
  hazard: "Caution % per lap",
  length: "Caution laps",
};
const limits = {
  early: [1, 150],
  late: [1, 150],
  duration: [1, 150],
  length: [1, 15],
  temp: [5, 65],
  drain: [1, 30],
  intensity: [10, 100],
};
const fraction = ["rain", "drain", "wet", "hazard", "intensity"];
export function setupConditions(preset) {
  const cfg = { ...defaults, ...preset };
  const field = (k) => {
    const [lo, hi] = limits[k] ?? [0, 100];
    return `<label>${labels[k]}<input type="number" name="${k}" min="${lo}" max="${hi}" step="${fraction.includes(k) ? 0.1 : 1}" required value="${+(cfg[k] * (fraction.includes(k) ? 100 : 1)).toFixed(2)}"></label>`;
  };
  const pair = (a, b) => '<div class="pair">' + field(a) + field(b) + "</div>";
  return `<label class="check"><input type="checkbox" name="dynamic" checked> Dynamic conditions & tire temperatures</label>
 <details id="config"><summary>Weather & race control</summary>
 <p>Onset is in laps from this start. One possible shower. Set both chances to zero for a clear, green run.</p>
 ${pair("rain", "duration")}${pair("early", "late")}${pair("intensity", "drain")}${pair("temp", "wet")}${pair("hazard", "length")}
 <label>Caution type<select name="kind"><option value="mixed">Mixed · SC / VSC / FCY</option><option value="SC">Safety car</option><option value="VSC">Virtual safety car</option><option value="FCY">Full-course yellow</option></select></label>
 </details>`;
}
export function readConditions(form) {
  if (!form.elements.dynamic.checked) return null;
  const cfg = { kind: form.elements.kind.value };
  for (const key of Object.keys(labels))
    cfg[key] =
      form.elements.namedItem(key).valueAsNumber /
      (fraction.includes(key) ? 100 : 1);
  return cfg;
}
export function radar(w, n) {
  const f = forecast(w);
  if (w.started) return n <= f.active ? 1 : 0;
  const count = Math.max(
    0,
    Math.min(w.n + n, f.last) -
      Math.max(f.first, w.n + n - w.cfg.duration + 1) +
      1,
  );
  return count ? (f.prob * count) / (f.last - f.first + 1) : 0;
}
export function conditionsPanel(s) {
  const w = s.weather,
    el = $("conditions");
  el.hidden = !w;
  if (!w) return;
  const c = player(s),
    f = forecast(w),
    remaining = s.r.laps - s.lap;
  const series = Array.from({ length: Math.min(12, remaining) }, (_, i) => {
    const p = radar(w, i + 1);
    return `<span><b style="--prob:${p}">${Math.round(100 * p)}%</b>L${s.lap + i + 1}</span>`;
  }).join("");
  const onset =
    f.first > w.n + remaining
      ? "Shower window after finish"
      : f.prob
        ? `${Math.round(100 * f.prob)}% onset L${s.r.done + f.first}–${s.r.done + f.last}`
        : f.active
          ? "Rain continuing"
          : "No further rain forecast";
  const target = optimum[c.code],
    temp = c.temperature;
  el.innerHTML = `<div class="signal ${w.flag === "green" ? "" : "yellow"}"><strong>${remaining ? controls[w.flag].label : "Chequered flag"}${w.left && remaining ? " · " + Math.min(w.left, remaining) + " laps" : ""}</strong>
 <span>${stateName(w)} · ${w.temp.toFixed(1)}°C track · ${pct(100 * w.wet)} wet</span>
 <span>${tires[c.code].name} · ${temp == null ? "Target " + target + "°C" : temp.toFixed(1) + "°C"} ${temp == null ? "" : temp < target - 4 ? "· Cold" : temp > target + 4 ? "· Hot" : "· In range"}</span></div>
 ${remaining ? `<div class="radar"><div><b>Rain radar</b><span class="caption">${onset}</span></div><div class="forecast">${series}</div></div>` : ""}`;
}
export function dynamicPreview(s, options) {
  const w = s.weather,
    c = player(s),
    out = $("preview");
  const { change, target, delay } = options;
  const remaining = s.r.laps - s.lap;
  $("horizon").textContent = "";
  if (!s.lap || !remaining) {
    out.textContent = "Complete one lap to compare pit windows.";
    return;
  }
  const horizon = s.r.spa
    ? remaining
    : Math.min(remaining, Math.max(10, delay + 3));
  $("horizon").textContent = "Through L" + (s.lap + horizon);
  const actions = ["now", "later", "hold"];
  if (!["W", "I"].includes(c.code)) actions.push("rain");
  const names = {
    now: "Pit now",
    later: "Pit L" + (s.lap + delay),
    hold: "Stay out",
    rain: "Wait for wet",
  };
  const predictions = estimate(s, actions, { ...options, horizon });
  const ranked = predictions
    .filter((p) => !p.error)
    .sort((a, b) => a.duration - b.duration);
  const [best, other] = ranked;
  const rival = s.cars.find((c) => c.id === target);
  const gain = other?.duration - best?.duration;
  const verdict = !best
    ? "No feasible option in this window"
    : !other
      ? "One feasible option"
      : gain < 0.01
        ? "Top options within 0.01 s"
        : names[best.action] +
          " saves " +
          sec(gain) +
          " vs " +
          names[other.action].toLowerCase();
  const [early, late] = predictions;
  const pitDelta = late.duration - early.duration;
  const opp = opportunity(w, Math.min(remaining - 1, delay), s.r.transit);
  out.innerHTML = `<p class="caption">Pit choices fit ${change ? tires[change].name : "no available set"}. ${actions.includes("rain") ? "Wait for wet fits I or W at the observed crossover." : ""}</p>
 <strong class="verdict">${verdict}</strong><div class="scroll"><table><thead><tr><th>Forecast</th><th>Time</th><th>Pos.</th><th>vs ${rival?.name ?? "—"}</th><th>Life</th></tr></thead>
 <tbody>${predictions.map((p) => `<tr class="${p === best ? "you" : ""}"><td>${names[p.action]}</td>${p.error ? `<td colspan="4" class="unavailable">${p.error}</td>` : `<td>${sec(p.duration)}</td><td>${p.place.toFixed(1)}</td><td>${p.margin == null ? "—" : signed(p.margin) + " s"}</td><td>${pct(p.life)}</td>`}</tr>`).join("")}</tbody></table></div>
 ${Number.isFinite(pitDelta) ? `<p class="caption">One stop each · ${Math.abs(pitDelta) < 0.01 ? "Equal within 0.01 s" : (pitDelta > 0 ? "Early" : "Late") + " stop quicker by " + sec(Math.abs(pitDelta))}. Mean pit loss ${sec(early.pitCost)} now vs ${sec(late.pitCost)} later.</p>` : ""}
 <p class="caption">Mean of ${pathCount} forecast paths · Positive gap means ahead. ${horizon < remaining ? "Window only. Staying out can defer required stops beyond it." : "To the finish."} An invalid path excludes that option.</p>
 ${w.flag === "green" && remaining > 1 ? `<p class="caption">Caution in ${Math.min(remaining - 1, delay)} green laps · ${pct(100 * opp.chance)} chance · ${sec(opp.saving)} potential average saving if you pit at first signal. Isolated estimate.</p>` : ""}`;
}
export function compoundChart() {
  return allCodes.map((code, i) => ({
    label: tires[code].name,
    color: ["#ff606b", "#ffd04d", "#e0e7f0", "#43dca8", "#61acff"][i],
    rows: Array.from({ length: 101 }, (_, lap) => ({
      lap,
      offset: surface(code, lap / 100) + tires[code].offset,
    })),
  }));
}
