import { references, reference, applyReference } from "../engine/history.js";
import { circuits, lengthKm } from "../data/circuits.js";
import { setup } from "../data/scenarios.js";
const $ = (id) => document.getElementById(id);
function choices(id, items, selected) {
  const el = $(id);
  el.replaceChildren(...[...new Set(items)].map((v) => new Option(v, v)));
  if (items.includes(selected)) el.value = selected;
  return el.value;
}
export function describe(r) {
  const p = reference(r);
  $("chooseCar").textContent = p ? p.label : "Choose car & season  ↗";
  $("historyNote").textContent = p
    ? `${p.count.toLocaleString("en-US")} laps · ${p.median.toFixed(3)} s median · View source or change car`
    : "Illustrative pace · Explore F1, GT3 and prototypes";
  if (!r.done)
    $("subtitle").textContent = p
      ? p.label + " · Historical pace · Simulated race"
      : "Pre-race simulation · Formula · Dry conditions";
}
export function chooseCar(r, show, apply) {
  const current = reference(r);
  show(
    "Historical pace",
    `<label>Circuit<select id="venue"></select></label>
 <div id="modelFilters"><div class="pair"><label>Series & class<select id="series"></select></label><label>Season<select id="year"></select></label></div>
 <label>Car<select id="car"></select></label></div>
 <div id="sample"></div>
 <p id="effect"></p>
 <div class="actions"><button id="manual">Use preset</button><button class="primary" id="useCar">Apply pace</button></div>`,
  );
  choices(
    "venue",
    circuits.map((c) => c.name),
    circuits[r.track].name,
  );
  let selected, track, reset;
  function filter() {
    track = $("venue").selectedIndex;
    reset =
      track !== r.track ||
      !!r.profile ||
      !!r.done ||
      lengthKm(r) !== circuits[r.track].km;
    const list = references.filter((x) => x.track === track);
    $("useCar").hidden = $("modelFilters").hidden = !list.length;
    $("effect").textContent = reset
      ? "Changing circuit or leaving a scenario resets settings and plans."
      : "Applying pace changes base time and the two-compound rule. Use preset restores both defaults.";
    if (!list.length) {
      $("sample").innerHTML =
        "<p>No matched race sample for this circuit. Use illustrative pace here or try Spa for WEC, Daytona or Road America for IMSA.</p>";
      return;
    }
    const group = choices(
      "series",
      list.map((p) => p.group),
      $("series").value || current?.group,
    );
    const cars = list.filter((p) => p.group === group);
    const year = choices(
      "year",
      cars.map((p) => p.year),
      $("year").value || current?.year,
    );
    const rows = cars.filter((p) => p.year === year);
    const model = choices(
      "car",
      rows.map((p) => p.model),
      $("car").value || current?.model,
    );
    const p = (selected = rows.find((p) => p.model === model));
    const f = p.series === "F1";
    $("sample").innerHTML = `<div class="sample">
  <span class="cap">${p.date} · ${f ? (year === "2026" ? "2026 regulations" : "2022–25 ground effect") : "Green at line · surface unknown"}</span>
  <strong>${p.median.toFixed(3)} s <small>median · ${p.count.toLocaleString("en-US")} laps</small></strong>
  <span>10th–90th percentile · ${p.spread.join(" – ")} s</span>
  ${p.test ? `<span>Early median vs final quarter · ${p.mae.toFixed(3)} s mean absolute error (${p.test} laps)</span>` : ""}
  <span>Entries · #${p.numbers.join(", #")}</span>
  <span>Sample · #${p.number} ${p.driver ?? ""} L${p.lap} · S1–3 in seconds</span>
  <b>${p.sectors.map((v) => v.toFixed(3)).join("  /  ")}</b>
  ${f ? `<span>${p.compound} · age ${p.age} · ${p.temp} °C track · dry</span>` : ""}
  <a href="${p.url}" target="_blank" rel="noopener">${f ? "TracingInsights" : "MotorsportDB"} · Race timing ↗</a></div>
  <p>Base ${p.base.toFixed(2)} s after subtracting estimated half-tank and eight-lap medium costs. ${p.timeline ? "Map uses this lap’s speed pattern." : "Map uses sector times and estimated corner speeds."} ${f ? "Two compounds required." : "Two-compound rule off."} Single-model field with simulated tires, fuel and stops. No refueling.</p>`;
  }
  for (const id of ["venue", "series", "year", "car"]) $(id).onchange = filter;
  filter();
  function finish(p) {
    const defaults = setup(track);
    const next = reset ? defaults.race : r;
    const { base, rule } = defaults.race;
    $("modal").close();
    apply(
      p
        ? applyReference(next, p)
        : { ...next, reference: undefined, base, rule },
      reset ? defaults.plans : null,
    );
  }
  $("manual").onclick = () => finish(null);
  $("useCar").onclick = () => finish(selected);
}
