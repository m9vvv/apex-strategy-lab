import { evidenceFor } from "../engine/uncertainty.js";
import { eventClasses } from "../engine/multiclass.js";
import { references } from "../engine/history.js";
import { vehicle, tune, settings, defaultTune } from "../engine/vehicle.js";
import { validation } from "../engine/engineer.js";
import { circuits } from "../data/circuits.js";
import { clock } from "./charts.js";
export const $ = (id) => document.getElementById(id);
export const fmt = (x, n = 1) => (Number.isFinite(x) ? x.toFixed(n) : "—");
export const sign = (x) => (x > 0 ? "+" : "") + fmt(x, 2);
export const opt = (v, text, sel = false) =>
  `<option value="${v}" ${sel ? "selected" : ""}>${text}</option>`;
export const select = (key, title, options) =>
  `<label>${title}<select id="e-${key}" name="${key}">${options}</select></label>`;
export const number = (key, title, value, min, max, step = "any") =>
  `<label>${title}<input required type="number" name="${key}" id="e-${key}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
export const stat = (title, value, small = "") =>
  `<div><span class="cap">${title}</span><strong>${value}</strong><small>${small}</small></div>`;
export const panel = (title, body, extra = "") =>
  `<section class="card e-panel ${extra}"><h2>${title}</h2>${body}</section>`;
const unique = (rows, key) => [...new Set(rows.map((x) => x[key]))];
const durations = [1, 160 / 60, 3, 6, 12, 24];
const grid = (body) => `<div class="e-grid">${body}</div>`;
const fold = (title, body) =>
  `<details><summary>${title}</summary>${body}</details>`;
export function evidence(v) {
  const { p, bop, stats } = v;
  return `<div class="e-evidence"><p><b>Measured</b> · ${p.date} · ${p.count} laps · ${fmt(p.median, 3)} s median · ${stats.runs} stints · ${stats.stops} green stops. ${stats.speed ? fmt(stats.speed) + " km/h " + (v.f1 ? "trace peak" : "upper-quartile trap") + "." : ""}</p>
 <p>${bop ? `<b>Published · ${bop.source}</b> · ${bop.mass} kg ${p.category === "LMGT3" ? "before success ballast" : "minimum"}${bop.energy ? ` · ${bop.energy} MJ · ${typeof bop.power === "number" ? bop.power + " kW below 250 km/h" : bop.power + " power map"}${v.proto ? " · " + bop.dock + " s docking" : ""}` : ` · ${bop.litres} L · ${bop.minFill} s full fill`}.` : "<b>Event limits</b> · " + (v.f1 ? "No BoP." : "No verified bulletin attached. Race pace includes the event’s balance.")}</p>
 <p><b>Estimated</b> · Stint range, mass cost, lane loss, wear and setup effects. ${v.f1 ? "Acceleration and braking from the sample trace." : "Fuel burn inferred from stops. Performance estimates use timing splits."}</p>
 <p><b>Assumed</b> · ${bop?.litres ? "Fuel density 0.75 kg/L" : "Usable tank mass"}${v.energy && !bop?.energy ? ", energy cap" : ""}, thermal response, crew times and event rules unless linked. Edits are scenario inputs.</p>
 <a target="_blank" rel="noopener" href="${p.url}">Race timing ↗</a> ${bop ? `<a target="_blank" rel="noopener" href="${bop.url}">Bulletin ↗</a>` : ""}
 <a target="_blank" rel="noopener" href="https://github.com/m9vvv/apex-strategy-lab/blob/main/MODEL4.md">Methods ↗</a></div>`;
}
export function checks(v) {
  return `<div class="scroll"><table><thead><tr><th>Measure</th><th>Later samples</th><th>Error</th><th>Goal</th></tr></thead><tbody>${validation(
    v,
  )
    .map(
      ([key, n, x, goal, unit]) =>
        `<tr><td>${key}</td><td>${n || "—"}</td><td class="${x == null ? "" : x < goal ? "e-good" : "e-warn"}">${x == null ? "Unknown" : fmt(x, 2) + unit}</td><td>&lt; ${goal + unit}</td></tr>`,
    )
    .join("")}</tbody></table></div>
 <p>Early median vs final quarter · mean absolute error. Pace is scaled by event median. These checks test historical consistency only. Fuel logs are unavailable.</p>`;
}
function pick(p) {
  const group = references.filter((x) => x.group === p.group);
  const events = group.filter((x) => x.track === p.track);
  const cars = events.filter((x) => x.year === p.year);
  return grid(
    select(
      "group",
      "Series & class",
      unique(references, "group")
        .map((g) => opt(g, g, g === p.group))
        .join(""),
    ) +
      select(
        "track",
        "Circuit",
        unique(group, "track")
          .map((i) => opt(i, circuits[i].name, p.track === i))
          .join(""),
      ) +
      select(
        "year",
        "Season",
        unique(events, "year")
          .map((y) => opt(y, y, p.year === y))
          .join(""),
      ) +
      select(
        "id",
        "Car",
        cars.map((q) => opt(q.id, q.model, p.id === q.id)).join(""),
      ),
  );
}
function setupControls() {
  return Object.entries({
    wing: ["Wing", "Trim", "Downforce"],
    suspension: ["Suspension", "Soft", "Firm"],
    pressure: ["Tire pressure", "Lower", "Higher"],
    bias: ["Brake balance", "Rear", "Front"],
  })
    .map(
      ([k, [title, l, r]]) =>
        `<label class="e-slider">${title}<output id="out-${k}"></output><input type="range" name="${k}" min="-2" max="2" step="1" value="0"><span>${l}</span><span>${r}</span></label>`,
    )
    .join("");
}
export function garage(p, start, exercise, resume) {
  const v = vehicle(p),
    c = settings(p);
  const num = (k, label, min, max, step) =>
    number(k, label, c[k], min, max, step);
  const classes = eventClasses(p);
  const mixed = classes.length > 1;
  const field = mixed
    ? `<div class="e-entry">
  <label><input type="checkbox" id="e-mix" checked> Multiclass race</label>
  <div id="e-list">${grid(classes.map((k) => number("cars-" + k, k + (k === p.category ? " · You" : ""), k === p.category ? 4 : classes.length > 2 ? 2 : 4, k === p.category ? 1 : 0, 23, 1)).join(""))}
  <p id="e-total"></p></div></div>`
    : "";
  const race = grid(
    (v.f1
      ? `<label>Distance<strong>${circuits[p.track].laps} laps</strong></label>`
      : select(
          "hours",
          "Race duration",
          durations
            .map((h) =>
              opt(
                h,
                h === 160 / 60 ? "2 h 40 min" : h + " hours",
                h === c.hours,
              ),
            )
            .join(""),
        )) +
      select(
        "compound",
        "Starting tire",
        v.compounds.map((k) => opt(k, k, k === c.compound)).join(""),
      ) +
      num("grid", "Cars", 2, 16, 1) +
      num("position", "Start position", 1, 16, 1),
  );
  const fuel = grid(
    num("initial", "Starting fuel · kg", 1, 150) +
      num("burn", "Burn · kg/lap", 0.1, 8) +
      (v.f1
        ? ""
        : num("capacity", "Tank · kg", 20, 150) +
          num("rate", "Fuel flow · kg/s", 0.25, 5)) +
      (v.energy
        ? num("energy", "Stint cap · MJ", 200, 1500) +
          num("use", "Energy · MJ/lap", 5, 100)
        : "") +
      num("reserve", "Reserve target · kg", 0, 10) +
      num("lane", "Lane loss · s", 5, 100) +
      num("service", "Tire service · s", 1, 60) +
      num("sets", "Dry sets", 2, 100, 1),
  );
  const crew = v.f1
    ? ""
    : fold(
        "Drivers & service",
        grid(
          num("drivers", "Drivers", 2, 4, 1) +
            num("limit", "Max min in 6 h", 60, 240) +
            num("rotation", "Swap after · min", 30, 240) +
            select(
              "overlap",
              "Fuel & tires",
              opt(0, "Sequential", !c.overlap) + opt(1, "Together", c.overlap),
            ) +
            select(
              "tireStints",
              "Stints per set",
              [1, 2, 3]
                .map((n) =>
                  opt(n, ["Single", "Double", "Triple"][n - 1], n === 2),
                )
                .join(""),
            ),
        ) +
          "<p>Automatic calls change drivers early if required. Tire wear can shorten a run.</p>",
      );
  const past = evidenceFor(p);
  const weather = fold(
    "Track & weather",
    grid(
      num("start", "Local start · hour", 0, 23.99) +
        num("temp", "Peak track · °C", 5, 60) +
        num("rain", "Rain chance · %/hr", 0, 100) +
        num("hazard", "Caution · %/2 min", 0, 25) +
        num("seed", "Seed", 0, 999999, 1),
    ) +
      (past.events
        ? `<p>${past.episodes} estimated caution periods across ${past.events} earlier races here in ${p.series}. <button type="button" id="e-prior">Use ${fmt(past.hazard, 2)}% per 2 min</button></p>`
        : "<p>No earlier same-series race here in this archive.</p>"),
  );
  const assumptions = v.f1
    ? "Fixed laps · No refueling · Two different dry compounds unless rain tires are used."
    : `Timed finish · ${v.wec ? "Sequential service · FCY" : "Concurrent service · Safety car"} · Slicks and wets${v.energy ? " · Stint energy cap" : ""}.`;
  $("engineer").innerHTML =
    `<div class="intro"><div><h1>Race engineer</h1><p>Choose a car, adjust its setup and test your calls against the field.</p></div>
 <div class="actions">${resume ? '<button id="e-resume">Resume race</button>' : ""}<button id="e-road">GTP fuel challenge</button><button id="e-damp">GTD Pro rain</button></div></div>
 <form id="garage" class="e-layout">
 <div>${panel(
   "Race setup",
   pick(p) +
     `<p class="e-accent">${assumptions}</p>` +
     race +
     field +
     `<p id="e-rules">${v.f1 ? "" : "Series defaults are editable. Different durations are practice races."}</p>` +
     crew +
     fold("Fuel, tires & pit lane", fuel) +
     weather +
     `<p role="alert" class="e-error"></p><button class="primary e-wide">${resume ? "Start new race" : "Start race"} →</button>`,
 )}</div>
 <div>${panel(
   p.model,
   `<p>${p.year} · ${p.group} · ${circuits[p.track].name} · ${p.date}</p><div class="e-metrics" id="e-preview"></div>
 <div class="e-grid e-tune">${setupControls()}</div>
 <div class="e-grid">${number("ballast", "Added ballast · kg", 0, 0, 80)}<button type="button" id="e-reset">Reset setup</button></div>
 <p id="e-handling"></p><p>Each slider moves two steps either way. More wing adds grip and drag. Firm suspension warms tires faster. Pressure and brake balance affect wear.</p>`,
 )}
 ${panel("Historical checks", checks(v) + fold("Data & assumptions", evidence(v)))}</div></form>`;
  const form = $("garage"),
    el = form.elements;
  if ($("e-prior"))
    $("e-prior").onclick = () => {
      el.hazard.value = fmt(past.hazard, 2);
    };
  if (mixed) {
    const total = () => {
      const multi = $("e-mix").checked;
      const n = classes.reduce((s, k) => s + Number(el["cars-" + k].value), 0);
      $("e-grid").parentElement.hidden = multi;
      $("e-grid").disabled = multi;
      $("e-list").hidden = !multi;
      for (const k of classes) el["cars-" + k].disabled = !multi;
      el.position.parentElement.firstChild.textContent = multi
        ? "Start in class"
        : "Start position";
      el.position.max = multi ? el["cars-" + p.category].value : el.grid.value;
      el["cars-" + p.category].setCustomValidity(
        !multi
          ? ""
          : n > 24
            ? "Reduce the field to 24 cars or fewer."
            : n === Number(el["cars-" + p.category].value)
              ? "Add a rival class or turn off multiclass."
              : "",
      );
      $("e-total").textContent =
        n + " / 24 cars · Set a rival class to zero to remove it.";
    };
    $("e-mix").onchange = total;
    for (const k of classes) el["cars-" + k].oninput = total;
    el.grid.oninput = total;
    total();
  }
  $("e-road").onclick = () => exercise("road");
  $("e-damp").onclick = () => exercise("damp");
  if (resume) $("e-resume").onclick = resume;
  for (const key of ["group", "track", "year", "id"])
    $("e-" + key).onchange = () => {
      let list = references;
      for (const field of ["group", "track", "year", "id"]) {
        const found = list.filter(
          (x) => String(x[field]) === $("e-" + field).value,
        );
        if (found.length) list = found;
      }
      garage(list[0], start, exercise, resume);
    };
  if (!v.f1) {
    el.hours.onchange = () => {
      const hours = +el.hours.value;
      el.drivers.value = hours >= 24 && !v.wec ? 4 : hours <= 3 ? 2 : 3;
      el.sets.value = Math.max(2, Math.ceil(hours * 1.35));
      $("e-rules").textContent =
        hours !== c.hours
          ? "Practice duration · Review driver and tire limits."
          : "Event duration · Editable series defaults.";
    };
  }
  function read() {
    const cfg = { ...c, tune: { ...defaultTune } };
    for (const [k, value] of new FormData(form)) {
      if (k === "compound") cfg.compound = value;
      else if (Object.hasOwn(defaultTune, k)) cfg.tune[k] = +value;
      else if (typeof cfg[k] === "number") cfg[k] = +value;
      else if (k === "overlap") cfg.overlap = !!+value;
    }
    if ($("e-mix")?.checked) {
      cfg.classes = Object.fromEntries(
        classes.map((k) => [k, +el["cars-" + k].value]),
      );
      cfg.grid = Object.values(cfg.classes).reduce((a, b) => a + b, 0);
    }
    return cfg;
  }
  function preview() {
    const cfg = read(),
      x = tune(v, cfg.tune);
    for (const k of ["wing", "pressure", "suspension", "bias"])
      $("out-" + k).textContent =
        cfg.tune[k] === 0
          ? "Neutral"
          : (cfg.tune[k] > 0 ? "+" : "") + cfg.tune[k];
    $("e-preview").innerHTML =
      stat(
        "Reference",
        clock(p.median + x.delta),
        sign(x.delta) + " s from setup",
      ) +
      stat(
        "Fuel / lap",
        fmt((x.burn * cfg.burn) / v.burn, 3) + " kg",
        "Estimated green",
      ) +
      stat("Wear / lap", fmt(x.wear, 2) + "%", "Neutral pace");
    $("e-handling").textContent =
      `Estimated · ${fmt(x.top, 0)} km/h fast · ${fmt(x.corner, 0)} km/h slow · ${fmt(x.accel, 2)} g acceleration · ${fmt(x.brake, 2)} g braking · ${fmt(v.weight, 4)} s/kg`;
  }
  form.oninput = preview;
  $("e-reset").onclick = () => {
    for (const k in defaultTune) el[k].value = 0;
    preview();
  };
  form.addEventListener(
    "invalid",
    (e) => {
      const box = e.target.closest("details");
      if (box) box.open = true;
    },
    true,
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      start(read());
    } catch (err) {
      form.querySelector(".e-error").textContent = err.message;
    }
  };
  preview();
}
