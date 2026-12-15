import { lengthKm } from "../data/circuits.js";
import { clock } from "./charts.js";
import { tires, optimum } from "../engine/tires.js";
import { modes } from "../engine/lap.js";

export const signed = (n, d = 2) =>
  (n >= -0.5 * 10 ** -d ? "+" : "−") + Math.abs(n).toFixed(d);
export const pct = (n) => n.toFixed(1) + "%";
export const kg = (n) => n.toFixed(2) + " kg";
export const sec = (n) => n.toFixed(2) + " s";
export function summary(rows, index) {
  const sample = rows.slice(0, index + 1);
  const sum = (key) => sample.reduce((total, x) => total + x[key], 0);
  return {
    average: sum("lapTime") / sample.length,
    best: Math.min(...sample.map((x) => x.lapTime)),
    fuel: sum("burn"),
    traffic: sum("traffic"),
    pits: sum("loss"),
  };
}
function group(title, items) {
  return (
    "<div><strong>" +
    title +
    "</strong><dl>" +
    items.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("") +
    "</dl></div>"
  );
}

export function stats(el, series, r) {
  const old = el.querySelector("select")?.value;
  if (!series.length || !series[0].rows.length) {
    el.textContent = series.length
      ? "Complete one lap to see measured values."
      : "No valid strategies.";
    return;
  }
  el.innerHTML = `<div class="statControls">
 ${series.length > 1 ? `<label>Strategy<select>${series.map((s, i) => `<option value="${i}">${s.label}</option>`).join("")}</select></label>` : ""}
 <div class="lapPicker">Inspect lap<div class="scrub"><button aria-label="Previous lap">−</button><input aria-label="Inspect lap" type="range" min="0" max="${series[0].rows.length - 1}" value="${series[0].rows.length - 1}"><button aria-label="Next lap">+</button><output></output></div></div>
 </div><div class="statDetail"></div>`;
  const select = el.querySelector("select"),
    slider = el.querySelector("input"),
    [prev, next] = el.querySelectorAll("button");
  if (select && old && series[old]) select.value = old;
  function update() {
    const rows = series[select?.value ?? 0].rows,
      i = +slider.value,
      x = rows[i],
      a = summary(rows, i);
    prev.disabled = !i;
    next.disabled = i === rows.length - 1;
    el.querySelector("output").textContent = "L" + x.lap;
    slider.setAttribute("aria-valuetext", "Lap " + x.lap);
    const prevRow = rows[i - 1],
      target = optimum[x.code];
    const diff = (k) => signed(x[k] - prevRow[k], 3);
    const reserve = x.remaining - r.burn * (r.laps - x.lap);
    el.querySelector(".statDetail").innerHTML = `
   <div class="statGroups">
   ${group("Timing", [
     ["Lap time", sec(x.lapTime)],
     ["On track", sec(x.pace)],
     ["Traffic", sec(x.traffic)],
     ["Pit loss", sec(x.loss)],
     ["Elapsed", clock(x.time)],
     ["Fuel-corrected", x.corrected.toFixed(3) + " s"],
   ])}
   ${group("Fuel", [
     ["Remaining", kg(x.remaining)],
     ["This lap", kg(x.burn)],
     ["Used so far", kg(a.fuel)],
     ["Mass penalty", sec(x.mass)],
     ["Finish reserve", signed(reserve) + " kg"],
     ...(x.temperature == null
       ? []
       : [
           ["Wetness", pct(x.wetness)],
           ["Weather", sec(x.weather)],
           ["Race control", x.flag.toUpperCase()],
         ]),
   ])}
   ${group(tires[x.code].name + " tires", [
     ["Age", x.age + " laps"],
     ["Life left", pct(x.condition)],
     ["Wear this lap", pct(x.wear)],
     ["Degradation", sec(x.degradation)],
     [
       "Change per lap",
       prevRow && x.age > 1 ? diff("degradation") + " s" : "—",
     ],
     ["Cold loss", sec(x.warm)],
     ...(x.temperature == null
       ? []
       : [
           ["Tire temp", x.temperature.toFixed(1) + "°C"],
           ["Window", target - 4 + "–" + (target + 4) + "°C"],
           ["Heat loss", sec(x.heatLoss)],
         ]),
   ])}</div>
   <p class="formula"><b>L${x.lap} · ${modes[x.mode].label}</b> &nbsp; ${r.base.toFixed(2)} base ${x.evolution ? signed(x.evolution) + " track " : ""}${signed(x.mass)} fuel ${signed(x.tire)} tires ${signed(x.driver)} pace ${x.weather ? signed(x.weather) + " weather" : ""} ${x.control ? signed(x.control) + " control" : ""} ${signed(x.traffic)} traffic ${signed(x.loss)} pits = <b>${sec(x.lapTime)}</b></p>
   ${prevRow ? `<div class="change"><b>L${prevRow.lap} → L${x.lap} · ${diff("lapTime")} s</b><span>Fuel ${diff("mass")}</span><span>Tires ${diff("tire")}</span><span>Traffic ${diff("traffic")}</span><span>Pit ${diff("loss")}</span><span>Other ${signed(x.driver + x.control + x.weather + x.evolution - (prevRow.driver + prevRow.control + prevRow.weather + prevRow.evolution), 3)}</span></div>` : ""}
   <p class="caption">L${rows[0].lap}–${x.lap} · Avg speed ${((lengthKm(r) * 3600) / a.average).toFixed(1)} km/h · Best ${sec(a.best)} · Mean ${sec(a.average)} · Traffic ${sec(a.traffic)} · Pits ${sec(a.pits)}</p>
   <p class="caption">Timing includes pit laps. Fuel-corrected pace excludes pit and mass cost. Tire time includes compound offset, degradation and temperature. Negative changes mean time saved. Wear is percentage points used. Finish reserve assumes balanced pace from here. Values rounded independently.</p>`;
  }
  if (select) select.onchange = update;
  slider.oninput = update;
  prev.onclick = () => {
    slider.stepDown();
    update();
  };
  next.onclick = () => {
    slider.stepUp();
    update();
  };
  update();
}
