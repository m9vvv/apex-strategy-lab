import { fmt, panel, sign, stat } from "./garage.js";
import { stats, mean } from "../engine/analysis.js";
import { clock } from "./charts.js";

export const pct = (x) => (Number.isFinite(x) ? fmt(100 * x, 1) + "%" : "—");
const causes = {
  stop: "Pit loss",
  traffic: "Traffic",
  tire: "Wear & warm-up",
  weather: "Weather",
  mass: "Fuel mass",
  caution: "Caution laps",
};
export function sensitivity(ok) {
  const times = stats(ok.map((r) => r.score));
  return Object.entries(causes)
    .map(([key, name]) => {
      const x = stats(ok.map((r) => r[key]));
      const corr =
        x.sd && times.sd
          ? ok.reduce(
              (t, r) => t + (r[key] - x.avg) * (r.score - times.avg),
              0,
            ) /
            ((ok.length - 1) * x.sd * times.sd)
          : 0;
      return { name, corr };
    })
    .sort((a, b) => Math.abs(b.corr) - Math.abs(a.corr));
}
function bars(rows) {
  return (
    '<div class="a-bars">' +
    rows
      .map(
        ([label, n, value]) =>
          `<div><span>${label}</span><div><i style="width:${100 * Math.min(1, Math.abs(n))}%;background:${n < 0 ? "#e9b45f" : "var(--cyan)"}"></i></div><b>${value}</b></div>`,
      )
      .join("") +
    "</div>"
  );
}
function histogram(r) {
  const bins = new Array(8).fill(0),
    { min, max } = r.time;
  const span = Math.max(0.8, max - min) / bins.length;
  for (const x of r.runs)
    if (!x.failure) bins[Math.min(7, Math.floor((x.time - min) / span))]++;
  return (
    bars(
      bins.map((n, i) => [
        clock(min + span * i),
        n / (r.runs.length - r.failed),
        n,
      ]),
    ) +
    "<p>Finish clock by bin start · " +
    fmt(span, 1) +
    " s wide. Counts exclude non-finishes.</p>"
  );
}
function positions(r) {
  const counts = new Map();
  for (const x of r.runs) {
    const k = x.failure ? Infinity : x.classFinish;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return bars(
    [...counts]
      .sort(([a], [b]) => a - b)
      .map(([p, n]) => [
        isFinite(p) ? "P" + p : "DNF",
        n / r.runs.length,
        pct(n / r.runs.length),
      ]),
  );
}
function band(ok, index, unit) {
  const values = Array.from({ length: 10 }, (_, i) =>
    stats(ok.map((x) => x.trace[i][index])),
  );
  const max = index ? Math.max(...values.map((x) => x.p95)) : 100;
  const y = (v) => 155 - (140 * v) / max;
  const line = (k) => values.map((v, i) => [42 + i * 44, y(v[k])].join(","));
  return `<svg viewBox="0 0 458 182" role="img" aria-label="${index ? "Cumulative burn" : "Tire life"} median and central 90 percent of finishes">
 ${[0, 0.5, 1].map((f) => `<path d="M42 ${y(max * f)}h396" stroke="#324154"/><text x="35" y="${y(max * f) + 4}" text-anchor="end">${Math.round(max * f)}</text>`).join("")}
 <polygon points="${[...line("p95"), ...line("p05").reverse()].join(" ")}" fill="#35dafa" fill-opacity=".19"/>
 <polyline points="${line("median").join(" ")}" stroke="#35dafa" stroke-width="2.5" fill="none"/>
 ${values.map((v, i) => `<circle cx="${42 + i * 44}" cy="${y(v.median)}" r="3" fill="#76eaff"/><text x="${42 + i * 44}" y="176" text-anchor="middle">${(i + 1) * 10}%</text>`).join("")}</svg>
 <p>Median · 5th–95th percentile by remaining race progress. Finish ${fmt(values[9].median)} ${unit}.</p>
 <details><summary>Read exact values</summary><div class="scroll"><table><thead><tr><th>Progress</th><th>P05</th><th>Median</th><th>P95</th></tr></thead><tbody>${values.map((v, i) => `<tr><td>${(i + 1) * 10}%</td><td>${fmt(v.p05)}</td><td>${fmt(v.median)}</td><td>${fmt(v.p95)}</td></tr>`).join("")}</tbody></table></div></details>`;
}
export function plots(r) {
  const ok = r.runs.filter((x) => !x.failure);
  const failures = Object.entries(r.failures)
    .map(([reason, n]) => n + " " + reason.toLowerCase())
    .join(" · ");
  if (!ok.length) return panel("No finishes", failures);
  const summary = [
    ["Finish clock · s", r.time],
    ["Adjusted time · s", r.adjusted],
    ["Class place", r.position],
    ["Overall place", r.overall],
  ];
  return `<div class="a-pair">
 ${panel("Class finish", positions(r) + `<p>Gain ${pct(r.gain)} · Lose ${pct(r.lose)} vs current class rank. Win 95% interval ${r.winCI.map(pct).join("–")}. ${failures}</p>`)}
 ${panel("Race time", histogram(r))}
 ${panel("Tire life · %", band(ok, 0, "%"))}
 ${panel("Fuel used from now · kg", band(ok, 1, "kg"))}
 ${panel("Time sensitivity", bars(sensitivity(ok).map(({ name, corr }) => [name, corr, sign(corr)])) + "<p>Correlation with adjusted time, from −1 to +1. Positive means higher values tend to accompany slower finishes. Zero includes constant inputs. Associations can overlap.</p>")}
 ${panel("Average time costs", `<div class="e-metrics">${["stop", "traffic", "tire", "mass", "weather", "passing"].map((k) => stat(causes[k] || "Of traffic · passes", fmt(mean(ok.map((x) => x[k]))) + " s")).join("")}</div><p>Fuel mass is relative to half a tank. Pass cost is included in traffic. The components can interact.</p>`)}
 </div>${panel("Outcome ranges", `<div class="scroll"><table><thead><tr><th>Finishers</th>${["Mean", "SD", "Best", "5th", "Median", "95th", "Worst"].map((k) => "<th>" + k + "</th>").join("")}</tr></thead><tbody>${summary.map(([label, v]) => `<tr><td>${label}</td>${["avg", "sd", "min", "p05", "median", "p95", "max"].map((k) => "<td>" + fmt(v[k], 2) + "</td>").join("")}</tr>`).join("")}</tbody></table></div>`)}`;
}
export function heatmap(rows, lap) {
  const fixed = rows
    .filter((r) => r.option.delay !== undefined && !r.option.keep)
    .sort((a, b) => a.option.delay - b.option.delay);
  if (!fixed.length) return "";
  const values = fixed.filter((r) => !r.failed).map((r) => r.delta);
  const low = Math.min(...values),
    span = Math.max(0.01, Math.max(...values) - low);
  return panel(
    "First stop window",
    `<div class="a-heat">${fixed.map((r) => `<div style="background:${r.failed ? "#452b31" : "rgba(39,180,196," + (0.09 + 0.39 * (1 - (r.delta - low) / span)) + ")"}"><small>After L${lap + r.option.delay}</small><b>${r.failed ? pct(r.failed / r.runs.length) + " DNF" : sign(r.delta) + " s"}</b>${r.option.save ? " · save" : ""}</div>`).join("")}</div><p>Brighter cells are quicker. Gaps compare each fixed stop to the selected objective’s leader. Red shows any failure. ${lap ? "L" + lap + " means pit now." : "The opening lap must be completed first."}</p>`,
  );
}
