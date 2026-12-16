import { initEngineer } from "./ui/engineer.js";
import { reference } from "./engine/history.js";
import { describe, chooseCar } from "./ui/history.js";
import { layouts } from "./data/layouts.js";
import { initRace, switchView } from "./ui/race.js";
import { stats } from "./ui/stats.js";
import { circuits, circuitName, lengthKm } from "./data/circuits.js";
import { setup, plan } from "./data/scenarios.js";
import { simulate, limits, validateRace } from "./engine/simulation.js";
import { optimize } from "./engine/optimizer.js";
import { tires, compounds } from "./engine/tires.js";
import { pitLoss } from "./engine/pitstops.js";
import { clock, drawChart } from "./ui/charts.js";
import { icon, initIcons } from "./ui/icons.js";

const $ = (id) => document.getElementById(id);
const form = $("race"),
  modal = $("modal");
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const profileName = (r) => escape(circuitName(r));
const colors = [
  "#36d9fa",
  "#b095ff",
  "#ff9c5c",
  "#43dca8",
  "#ef87d3",
  "#7eabff",
];
let race,
  plans,
  results = [],
  metric = "pace",
  hidden = new Set();
initIcons();
const launchSpa = initRace({
  show,
  escape,
  getSetup: () => (run() ? { race, results } : null),
});
$("labGraph").onclick = () => switchView("lab", false);
$("labStats").onclick = () => switchView("lab", true);
function openLab() {
  $("labNav").click();
}
const field = (key, label, unit) => {
  const [min, max, step] = limits[key];
  return `<label>${label}<span class="field"><input type="number" inputmode="${step === 1 ? "numeric" : "decimal"}" required name="${key}" min="${min}" max="${max}" step="${step}"><span>${unit}</span></span></label>`;
};
$("track").innerHTML = circuits
  .map((c, i) => `<option value="${i}">${c.name}</option>`)
  .join("");
$("fields").innerHTML = `
<div class="pair">${field("laps", "Race distance", "laps")}${field("base", "Base lap time", "s")}</div>
<h3>Fuel</h3><div class="pair">${field("fuel", '<span id="fuelLabel"></span>', "kg")}${field("burn", "Consumption", "kg/lap")}</div>
<h3>Pit stop</h3><div class="pair">${field("transit", "Pit lane loss", "s")}${field("service", "Tire change", "s")}</div>
<div class="sum">Total pit loss <b id="total"></b></div>
${field("severity", "Tire degradation", "×")}`;
$("advanced").innerHTML =
  field("weight", "Fuel mass penalty", "s/kg") +
  '<h3>Available sets</h3><div class="pair">' +
  compounds.map((c) => field(c, tires[c].name, "")).join("") +
  `</div><h3>Circuit profile</h3>
  <label>Custom name (optional)<input name="profile" type="text" maxlength="32" placeholder="Use preset name"></label>
  <label>Length (km)<input name="km" type="number" inputmode="decimal" min="0.1" max="50" step="0.001" required></label>
  <p class="caption">Track evolution · seconds gained by the final lap in each sector.</p>
  <div class="pair">${[1, 2, 3].map((n) => "<label>S" + n + '<input required type="number" inputmode="decimal" min="0" max="1" step="0.01" name="gain' + n + '"></label>').join("")}</div>`;
function notify(msg = "", error = false) {
  $("message").hidden = !msg;
  $("message").textContent = msg;
  $("message").classList.toggle("error", error);
}
function show(title, html) {
  $("title").textContent = title;
  $("body").innerHTML = html;
  modal.showModal();
}
$("close").onclick = () => modal.close();
function load(state) {
  race = state.race;
  plans = state.plans;
  form.elements.profile.value = race.profile ?? "";
  form.elements.km.value = lengthKm(race);
  for (let i = 0; i < 3; i++)
    form.elements["gain" + (i + 1)].value = race.gains?.[i] ?? 0;
  const track = circuits[race.track];
  $("track").value = race.track;
  $("flag").className = track.country;

  $("subtitle").textContent = race.done
    ? "Catalunya undercut · P6 after lap 18 · Medium, 42% worn at default severity"
    : "Pre-race simulation · Formula · Dry conditions";
  $("fuelLabel").textContent = race.done ? "Fuel left" : "Starting fuel";
  for (const k of Object.keys(limits)) form.elements[k].value = race[k];
  form.elements.rule.checked = race.rule;
  form.elements.laps.min = Math.max(3, race.done + 1);
  hidden.clear();
  run();
}
function read() {
  const input = { ...race, rule: form.elements.rule.checked };
  for (const k of Object.keys(limits))
    input[k] = form.elements[k].valueAsNumber;
  input.profile = form.elements.profile.value.trim();
  input.km = form.elements.km.valueAsNumber;
  input.gains = [1, 2, 3].map((n) => form.elements["gain" + n].valueAsNumber);
  if (!reference(input)) delete input.reference;
  return input;
}
$("chooseCar").onclick = () => {
  if (!run()) return;
  chooseCar(race, show, (race, custom) =>
    load({ race, plans: custom ?? plans }),
  );
};
function updateLoss() {
  const loss = pitLoss(read());
  $("total").textContent = Number.isFinite(loss) ? loss.toFixed(1) + " s" : "—";
}
$("track").onchange = () => load(setup(+$("track").value));
$("reset").onclick = () => load(setup(race.track, !!race.done));
form.oninput = (e) => {
  if (e.target === $("track")) return;
  updateLoss();
  if (race.reference) describe(read());
  notify("Settings changed. Run simulation to update results.");
};
form.onsubmit = (e) => {
  e.preventDefault();
  if (run()) {
    notify(
      "Simulation complete · " + results.length + " valid strategies compared.",
    );
    if (matchMedia("(max-width: 900px)").matches)
      $("results").scrollIntoView({ block: "start" });
  }
};
function run() {
  updateLoss();
  if (!form.checkValidity()) {
    form.querySelector("details").open = true;
    form.reportValidity();
    return false;
  }
  const next = read();
  try {
    validateRace(next);
  } catch (e) {
    notify(e.message, true);
    $("message").scrollIntoView({ block: "nearest" });
    return false;
  }
  race = next;
  describe(race);
  $("map").innerHTML =
    (race.profile
      ? `<div class="customName">${profileName(race)}<br><span class="caption">Custom circuit</span></div>`
      : `<svg viewBox="0 0 1000 540" aria-hidden="true"><path d="M${layouts[race.track].points.join("L")}Z"/></svg>`) +
    `<small>${lengthKm(race).toFixed(3)} km</small>`;

  notify();
  render();
  return true;
}
function render() {
  const rows = [1, 2].map(
    (n) =>
      optimize(race, n) || {
        error: "No feasible plan with this distance, tire wear and allocation.",
      },
  );
  for (const p of plans) {
    try {
      rows.push(simulate(race, p));
    } catch (e) {
      rows.push({ error: e.message });
    }
  }
  rows.forEach((s, i) => {
    s.color = colors[i];
    s.label = i < 2 ? i + 1 + "-stop" : escape(plans[i - 2].name);
  });
  results = rows.filter((s) => !s.error);
  const best = Math.min(...results.map((s) => s.time));
  $("table").innerHTML =
    `
 <div class="line cap"><span>Strategy</span><span>Tire stints</span><span>${race.done ? "Time left" : "Race time"}</span><span>Gap</span></div>` +
    rows
      .map((s, i) => {
        const fastest = s.time - best < 1e-7;
        const label = `<div class="name"><b class="dot" style="background:${s.color}"></b><div>${s.label}<small>${i < 2 ? icon("auto") + "Optimized" : "Manual"}</small></div></div>`;
        const edit =
          i < 2
            ? ""
            : `<button class="quiet icon" data-edit="${i - 2}" aria-label="Edit ${s.label}">${icon("edit")}</button>`;
        return `<div class="line ${fastest ? "winner" : ""}">${label}${
          s.error
            ? `<span class="error invalid">${s.error}</span>`
            : `
   <div class="stints">${stints(s)}</div><b class="num">${clock(s.time)}</b><span class="gap">${fastest ? "<strong>Fastest</strong>" : "+" + (s.time - best).toFixed(1) + "s"}</span>`
        }${edit}</div>`;
      })
      .join("");
  $("add").disabled = plans.length >= 4;
  $("add").title =
    plans.length >= 4 ? "Four manual plans maximum" : "Create a manual plan";
  $("table")
    .querySelectorAll("[data-edit]")
    .forEach((b) => (b.onclick = () => editPlan(+b.dataset.edit)));
  $("breakdown").innerHTML = results.length
    ? `<table><thead><tr>${["Strategy", "Base incl. track", "Tires", "Fuel mass", "Pit loss", "Finish fuel", "Tire left"].map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${results.map((s) => `<tr><td><b class="dot" style="background:${s.color}"></b>${s.label}</td>${[s.totals.base, s.totals.tires, s.totals.fuel, s.totals.pits].map((v) => "<td>" + v.toFixed(1) + "</td>").join("")}<td>${s.finish.remaining.toFixed(1)} kg</td><td>${s.finish.condition.toFixed(1)}%</td></tr>`).join("")}</tbody></table>`
    : "No valid strategies.";
  hidden.clear();
  stats($("labNumbers"), results, race);
  chart();
}
function stints(s) {
  const ends = [...s.stops, race.laps];
  const begin = [race.done, ...s.stops];
  const total = race.laps - race.done;
  const compact = ends.some((lap, i) => (lap - begin[i]) / total < 0.15);
  const summary = compact
    ? '<div class="summary">' +
      s.codes
        .map((c, i) => c + (i < s.stops.length ? " → L" + s.stops[i] : ""))
        .join(" · ") +
      "</div>"
    : "";
  const bars = ends
    .map((lap, i) => {
      const n = lap - begin[i],
        c = s.codes[i];
      const text = `${tires[c].name}, ${n} laps${i < s.stops.length ? ", pit after lap " + lap : ""}`;
      return `<div class="tire ${c}" style="width:${(n / total) * 100}%" title="${text}" aria-label="${text}"><span><b class="ring ${c}">${c}</b>${n / total < 0.28 ? "" : n + " laps"}</span>${!compact && i < s.stops.length ? `<small>L${lap}</small>` : ""}</div>`;
    })
    .join("");
  return bars + summary;
}
function chart() {
  const series = results.filter((s) => !hidden.has(s.color));
  $("include").hidden = metric !== "pace";
  const key = metric === "pace" && $("loss").checked ? "lapTime" : metric;
  $("tabs")
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === metric));
  $("legend").innerHTML = results
    .map(
      (s) =>
        `<button class="quiet" aria-pressed="${!hidden.has(s.color)}"><b style="background:${s.color}"></b>${s.label}</button>`,
    )
    .join("");
  Array.from($("legend").children).forEach(
    (b, i) =>
      (b.onclick = () => {
        const c = results[i].color;
        if (hidden.has(c)) hidden.delete(c);
        else if (series.length > 1) hidden.add(c);
        chart();
      }),
  );
  $("note").textContent = {
    corrected:
      "Pace minus the fuel mass cost. Tire wear and track evolution remain.",
    pace: "On-track pace including tire warm-up. Pit losses excluded.",
    lapTime: "Pit loss is charged to the lap following each stop.",
    time: "Cumulative elapsed time including pit stops.",
    remaining: "All strategies share the same fuel burn and overlap.",
    condition: "Remaining tire life at the end of each lap.",
  }[key];
  if (series.length && $("chart").clientWidth)
    drawChart($("chart"), series, key);
  else $("chart").textContent = "Adjust your settings to get a valid result.";
}
$("tabs").onclick = (e) => {
  if (e.target.dataset.m) {
    metric = e.target.dataset.m;
    chart();
  }
};
$("loss").onchange = chart;
new ResizeObserver(() => {
  if (results.length) requestAnimationFrame(chart);
}).observe($("chart"));
$("add").onclick = () => editPlan(-1);
function editPlan(index) {
  if (!run()) return;
  const fresh = index < 0;
  const original =
    plans[index] ??
    plan(
      "Plan " +
        ["A", "B", "C", "D"].find(
          (k) => !plans.some((p) => p.name === "Plan " + k),
        ),
      "MH",
      Math.floor((race.done + race.laps) / 2),
    );
  const p = {
    name: original.name,
    codes: [...original.codes],
    stops: [...original.stops],
  };
  show(
    fresh ? "Add strategy" : "Edit strategy",
    `
 <form id="editor"><label>Strategy name<input name="planName" value="${escape(p.name)}" maxlength="14" required></label>
 <label>Pit stops<select id="count">${[0, 1, 2, 3].map((n) => `<option ${n === p.stops.length ? "selected" : ""}>${n}</option>`).join("")}</select></label>
 <p>Enter the last lap of each stint. ${race.done ? "Lap 18 means pit now. " : ""}Each stint uses one set, including the starting tires.</p>
 <div id="segments"></div><p id="invalid" class="error" role="alert"></p>
 <div class="actions">${fresh ? "" : '<button type="button" id="delete" class="danger">Remove</button>'}<button class="primary">Apply strategy</button></div></form>`,
  );
  function segments() {
    $("segments").innerHTML = p.codes
      .map(
        (code, i) => `<div class="pair">
    <label>Stint ${i + 1}<select name="c${i}" ${race.done && i === 0 ? "disabled" : ""}>${compounds.map((c) => `<option value="${c}" ${code === c ? "selected" : ""}>${tires[c].name}</option>`).join("")}</select></label>
    ${i === p.stops.length ? '<label>Finish<input value="Lap ' + race.laps + '" disabled></label>' : `<label>Pit after lap<input name="s${i}" type="number" inputmode="numeric" required min="${race.done || 1}" max="${race.laps - 1}" value="${p.stops[i]}"></label>`}</div>`,
      )
      .join("");
  }
  segments();
  const inputs = $("editor").elements;
  $("count").onchange = () => {
    const n = +$("count").value;
    p.codes = Array.from(
      { length: n + 1 },
      (_, i) => inputs["c" + i]?.value ?? ["M", "H", "S", "M"][i],
    );
    p.stops = Array.from(
      { length: n },
      (_, i) =>
        race.done + Math.floor(((race.laps - race.done) * (i + 1)) / (n + 1)),
    );
    segments();
  };
  if (!fresh)
    $("delete").onclick = () => {
      plans.splice(index, 1);
      modal.close();
      render();
    };
  $("editor").onsubmit = (e) => {
    e.preventDefault();
    p.name = inputs.planName.value.trim();
    p.codes = p.codes.map((_, i) => inputs["c" + i].value);
    p.stops = p.stops.map((_, i) => inputs["s" + i].valueAsNumber);
    try {
      if (
        !p.name ||
        [
          "1-stop",
          "2-stop",
          ...plans.filter((_, i) => i !== index).map((q) => q.name),
        ].some((name) => name.toLowerCase() === p.name.toLowerCase())
      )
        throw new Error("Use a unique strategy name.");
      simulate(race, p);
    } catch (err) {
      $("invalid").textContent = err.message;
      return;
    }
    plans[fresh ? plans.length : index] = p;
    modal.close();
    render();
  };
}
const storageKey = "apex.setups.v1";
function saved() {
  const data = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  if (!Array.isArray(data)) throw new Error();
  return data;
}
function write(entries) {
  localStorage.setItem(storageKey, JSON.stringify(entries));
}
$("save").onclick = () => {
  if (!run()) return;
  show(
    "Save setup",
    `<form id="store"><label>Setup name<input id="setupName" maxlength="40" required value="${escape((reference(race)?.label ?? circuitName(race)) + " · " + race.laps + " laps")}"></label><p>Stores settings and manual strategies in this browser on this device.</p><button class="primary">Save setup</button><p id="storageError" class="error" role="alert"></p></form>`,
  );
  $("store").onsubmit = (e) => {
    e.preventDefault();
    const name = $("setupName").value.trim();
    if (!name) {
      $("storageError").textContent = "Enter a name.";
      return;
    }
    try {
      write([{ name, race, plans }, ...saved()]);
      modal.close();
      notify("Setup saved on this device.");
    } catch {
      $("storageError").textContent =
        "Could not save. Check available browser storage.";
    }
  };
};
function library() {
  try {
    const list = saved();
    $("body").innerHTML =
      "<p>Loading replaces the current workspace.</p>" +
      (list.length
        ? list
            .map(
              (s, i) =>
                `<div class="entry"><button data-load="${i}">${escape(s.name)}<small>${profileName(s.race)} · ${s.race.laps} laps ${escape(reference(s.race)?.label ?? "")}</small></button><button class="quiet icon" data-remove="${i}" aria-label="Delete ${escape(s.name)}">${icon("trash")}</button></div>`,
            )
            .join("")
        : "No saved setups on this device.");
    $("body")
      .querySelectorAll("[data-load]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            openLab();
            load(list[+b.dataset.load]);
            modal.close();
          }),
      );
    $("body")
      .querySelectorAll("[data-remove]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            if (!confirm("Delete this saved setup?")) return;
            try {
              write(list.filter((_, i) => i !== +b.dataset.remove));
              library();
            } catch {
              notify("Could not update browser storage.", true);
              modal.close();
            }
          }),
      );
  } catch {
    $("body").textContent =
      "Could not read saved setups. Check browser storage permissions.";
  }
}
$("saved").onclick = () => {
  show("Saved setups", "");
  library();
};
$("scenarios").onclick = () => {
  show(
    "Scenarios",
    `<p>Loading a preset replaces current settings and plans.</p>
 <h3>Catalunya undercut</h3><p>P6 after 18 of 66 laps · Mediums at 42% wear · 27°C air / 45°C track · 22.4 s pit loss.</p>
 <p>Compare pitting now for hards, extending to lap 27 and running medium–medium–soft. The model calculates remaining clean-air time only. Position and temperatures are context. Choose Live Race after loading to try the same decision against rivals. Use New race if a session is running.</p>
 <button class="primary" id="challenge">Load Catalunya scenario</button>
 <h3>Spa · GT3 rain exercise</h3><p>Approx. 34 minutes left · 60% chance of rain in about 15–20 minutes. Try saving fuel, fitting slicks or waiting for the wet crossover. Fixed 14-lap exercise.</p><button id="spa">Start Spa exercise</button>
 <h3>Pre-race start</h3><p>Return to lap one with default settings for the selected circuit.</p><button id="start">Load full race</button>`,
  );
  $("spa").onclick = () => {
    modal.close();
    launchSpa();
  };
  $("challenge").onclick = () => {
    openLab();
    load(setup(0, true));
    modal.close();
  };
  $("start").onclick = () => {
    openLab();
    load(setup(race.track));
    modal.close();
  };
};
$("guide").onclick = () =>
  show(
    "Model guide",
    `
<p>Use Choose car &amp; season to load pace from a specific event. Defaults are illustrative. Track map follows the simulation. Tap a driver or filter the field. Play pauses at decision points. Other tabs show completed laps. The lab compares clean-air time. Live Race adds simulated drivers and traffic.</p>
<h3>Race engineer</h3><p>Open Engineer for car setup, timed endurance races or Formula 1. The lab and Live Race keep the earlier simplified comparison model. The Engineer uses separate settings and race progress.</p>
<h3>Set up a race</h3><p>Selecting a circuit resets settings and manual plans. Base time is an empty-fuel reference. Each lap adds a penalty for average fuel mass, plus tire pace, wear and warm-up. Fuel must cover the whole distance. Pit loss is lane transit relative to the track plus stationary service. Under Advanced settings, name a custom profile and set its length and sector gains. Save setup keeps the profile. Sector gains increase linearly from zero on lap one.</p>
<h3>Read the results</h3><p>The optimizer checks all legal one- and two-stop sequences and splits. Equal-cost orders may tie. Fastest compares displayed plans. Pit after the marked lap. The next lap includes the change and warm-up. Tap a plan’s pencil to edit it.</p>
<h3>Manage tires</h3><p>Degradation scales effective tire age. A steep penalty starts at 75% wear. Plans must finish every stint above zero condition. Use Advanced settings to limit sets or allow a single compound.</p>
<h3>Inspect telemetry</h3><p>Tap or drag across the graph for values. Select a legend item to hide or restore its line. Identical data overlap. Toggle pit loss to see the full lap time.</p>
<p>Stats lets you inspect lap timing, tire wear and fuel. Use the slider or step through laps.</p>
<h3>Run a live race</h3><p>Choose a lab strategy and a seed. Advance keeps your current tires. Longer runs pause at a planned stop or when wear reaches 75%. Next event also stops for position changes, rival stops and fuel warnings. Pit now changes tires and advances one lap. Only you can pit your car.</p>
<p>Compare stopping now with staying out for several laps. Match the delay to a rival’s planned stop to test an undercut, or stay out beyond their stop to test an overcut. Both branches replay the same field through the same lap. Monitor the finish fuel projection. If you run out of fuel or usable tires, restart.</p>
<p>Switching tabs preserves your race. Reloading clears it. Enable dynamic conditions at race start to see the rain radar, wet compounds and caution effects. Weather is a lap-based forecast. Select Compounds to compare fresh pace at different wetness. The dry Strategy Lab retains the original reference model. Refueling is planned for Phase 4.</p>`,
  );
initEngineer(() => reference(read()));
load(setup());
