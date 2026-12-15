import {
  retirement,
  createRace,
  step,
  advance,
  compare,
  stock,
  nextPit,
  player,
  place,
  difficulty,
} from "../engine/live.js";
import { modes } from "../engine/lap.js";
import { compounds, tires, tireAt } from "../engine/tires.js";
import { pitLoss } from "../engine/pitstops.js";
import { circuitName } from "../data/circuits.js";
import { clock, drawChart } from "./charts.js";
import { stats, kg, pct, sec, signed } from "./stats.js";

const $ = (id) => document.getElementById(id);
const option = (value, label, disabled = false) =>
  `<option value="${value}" ${disabled ? "disabled" : ""}>${label}</option>`;
const tire = (c) => `<b class="ring ${c}">${c}</b>`;
const metric = (key, value, hint) =>
  `<div><span class="cap">${key}</span><strong>${value}</strong><span class="caption">${hint}</span></div>`;
let state,
  initial,
  mode = "balanced",
  view = "lapTime";

export function switchView(prefix, numbers) {
  $(prefix + "Graph").setAttribute("aria-pressed", !numbers);
  $(prefix + "Stats").setAttribute("aria-pressed", numbers);
  $(prefix + "Numbers").hidden = !numbers;
  $(prefix + "Plot").hidden = numbers;
  $(prefix === "live" ? "liveTabs" : "tabs").hidden = numbers;
}

export function initRace({ show, getSetup, escape }) {
  function navigate(live) {
    $("live").hidden = !live;
    $("lab").hidden = live;
    $("labNav").classList.toggle("active", !live);
    $("liveNav").classList.toggle("active", live);
    window.scrollTo(0, 0);
  }
  $("labNav").onclick = () => navigate(false);
  $("liveNav").onclick = () => (state ? navigate(true) : configure());
  $("newRace").onclick = configure;
  function configure() {
    const setup = getSetup();
    if (!setup) {
      navigate(false);
      return;
    }
    const { race, results } = setup;
    if (!results.length) {
      show(
        "Live Race",
        "Create a valid strategy in Strategy Lab before starting.",
      );
      return;
    }
    show(
      "Start a live race",
      `<form id="startForm">
   <p>${escape(circuitName(race))} · ${race.done ? "After lap " + race.done : "Grid start"} · ${race.laps} laps. Uses the current Strategy Lab settings.</p>
   <label>Reference strategy<select name="ref">${results.map((p, i) => option(i, p.label + " · " + p.codes.join(" → ") + (p.stops.length ? " · L" + p.stops.join(", L") : ""))).join("")}</select></label>
   <div class="pair"><label>Cars (2–24)<input type="number" name="grid" required value="12" min="2" max="24"></label><label>Start position<input type="number" name="position" required value="6" min="1" max="24"></label></div>
   <div class="pair"><label>Traffic intensity<select name="traffic">${option(0.5, "Low")}${option(1, "Normal")}${option(1.5, "High")}</select></label>
   <label>Passing difficulty (%)<input name="passing" type="number" min="0" max="100" value="${Math.round(difficulty[race.track] * 100)}" required></label></div>
   <label>Race seed<input name="seed" type="number" min="0" max="999999" value="42" required></label>
   <p>Your plan sets the starting tire and pit reminders. You decide when to pit. Rivals use variations of valid lab plans. ${state ? "Starting replaces the current live session." : ""}</p>
   <p class="error" id="gridError" role="alert"></p><button class="primary">Start race</button></form>`,
    );
    const form = $("startForm");
    form.elements.traffic.value = 1;
    form.onsubmit = (e) => {
      e.preventDefault();
      const { ref, grid, position, traffic, passing, seed } =
        Object.fromEntries(new FormData(form));
      try {
        initial = createRace(race, results, {
          reference: +ref,
          grid: +grid,
          position: +position,
          traffic: +traffic,
          passing: +passing / 100,
          seed: +seed,
        });
      } catch (err) {
        $("gridError").textContent = err.message;
        return;
      }
      $("modal").close();
      navigate(true);
      restart();
    };
  }
  function restart() {
    state = initial;
    liveView("wall");
    mode = "balanced";
    $("delay").value = "4";
    $("countLaps").value = 5;
    $("target").innerHTML = "";
    $("compound").innerHTML = "";
    render();
  }
  $("restart").onclick = () => {
    if (
      state === initial ||
      confirm(
        "Restart this field with the same seed? Current laps will be cleared.",
      )
    )
      restart();
  };
  $("delay").innerHTML = Array.from({ length: 10 }, (_, i) =>
    option(i + 1, i + 1 + (i ? " laps" : " lap")),
  ).join("");
  $("modes").innerHTML = Object.entries(modes)
    .map(([k, v]) => `<button data-mode="${k}">${v.label}</button>`)
    .join("");
  $("modes").onclick = (e) => {
    if (e.target.dataset.mode) {
      mode = e.target.dataset.mode;
      updateDecision();
    }
  };
  $("compound").onchange = updateDecision;
  $("target").onchange = $("delay").onchange = preview;
  $("step").onclick = () => go(1);
  $("event").onclick = () => go(150, true);
  $("multi").onclick = () => {
    if ($("countLaps").reportValidity()) go(+$("countLaps").value);
  };
  function go(count, event = false) {
    const result = advance(state, mode, count, event);
    state = result.state;
    render(result.warning);
  }
  $("box").onclick = () => {
    try {
      state = step(state, { mode, change: $("compound").value });
    } catch (e) {
      $("warning").textContent = e.message;
      return;
    }
    render();
  };
  function liveView(tab) {
    const wall = tab === "wall";
    $("wall").hidden = !wall;
    $("wallTab").setAttribute("aria-pressed", wall);
    $("analysis").hidden = wall;
    $("analysisTitle").textContent =
      tab === "stats" ? "Lap statistics" : "Driver telemetry";
    switchView("live", tab === "stats");
    if (wall) $("liveGraph").setAttribute("aria-pressed", false);
  }
  $("wallTab").onclick = () => liveView("wall");
  $("liveGraph").onclick = () => liveView("graph");
  $("liveStats").onclick = () => liveView("stats");
  $("liveTabs").onclick = (e) => {
    if (e.target.dataset.m) {
      view = e.target.dataset.m;
      plot();
    }
  };
  new ResizeObserver(() => requestAnimationFrame(plot)).observe($("trace"));
}

function render(warning = "") {
  const { r, lap, cars } = state,
    c = player(state),
    pos = place(state),
    dnf = retirement(state),
    finished = lap === r.laps || !!dnf;
  $("liveTitle").textContent =
    `${circuitName(r)} · ${cars.length} cars · Seed ${state.seed} · ${dnf ? "Retired" : finished ? "Chequered flag" : "Green flag"}`;
  const last = c.rows.at(-1),
    ahead = cars[pos - 2],
    behind = cars[pos];
  const interval = ahead
    ? "+" + sec(c.time - ahead.time) + " to " + ahead.name
    : sec(behind.time - c.time) + " lead";
  const delta =
    last && ahead
      ? signed(last.lapTime - ahead.rows.at(-1).lapTime) + " s vs " + ahead.name
      : "";
  $("dashboard").innerHTML =
    metric(
      "Completed",
      lap + " / " + r.laps,
      clock(c.time - c.offset) + " elapsed",
    ) +
    metric("Position", "P" + pos, interval) +
    metric(
      "Last lap",
      last ? clock(last.lapTime) : "—",
      delta || "From session start",
    ) +
    metric("Fuel", kg(c.remaining), '<span id="window"></span>') +
    metric(
      "Tire life",
      tire(c.code) + " " + pct(c.condition),
      c.age + " laps on set",
    );
  $("duel").hidden = finished;
  if (!finished) {
    const target = $("target").value;
    $("target").innerHTML = cars
      .map((a, i) => (a.me ? "" : option(a.id, "P" + (i + 1) + " · " + a.name)))
      .join("");
    $("target").value = target || String((ahead || behind).id);
    const next = nextPit(c, lap);
    $("controlStatus").textContent = "Next lap " + (lap + 1);
    $("planNote").textContent =
      (next === lap ? "Pit window open · " : "") +
      "Reference plan · " +
      c.plan.codes.join(" → ") +
      (c.plan.stops.length
        ? " after L" + c.plan.stops.join(", L")
        : " · no stops");
    const lastChoice = $("compound").value;
    $("compound").innerHTML = compounds
      .map((k) =>
        option(
          k,
          tires[k].name + " · " + stock(state, k) + " left",
          !stock(state, k),
        ),
      )
      .join("");
    const planned =
      next == null ? null : c.plan.codes[c.plan.stops.indexOf(next) + 1];
    const afterPit = last?.pit && next != null;
    $("compound").value =
      [afterPit ? planned : lastChoice, planned, ...compounds].find(
        (k) => k && stock(state, k) > 0,
      ) ?? "";
    updateDecision();
    if (warning) $("warning").textContent = warning;
  } else {
    $("window").textContent = dnf ? "At retirement" : "At finish";
    $("controlStatus").textContent = dnf
      ? "Retired"
      : "Finished P" + pos + " · " + clock(last.time);
  }
  $("buttons").hidden = finished;
  $("retired").hidden = !dnf;
  $("retired").textContent = dnf + " Restart to try a different strategy.";
  tower();
  $("log").innerHTML =
    state.events
      .map((e) => `<div><b>L${e.lap}</b><span>${e.text}</span></div>`)
      .join("") +
    `<div><b>L${r.done}</b>Session started · P${state.start}</div>`;
  $("log").scrollTop = 0;
  stats($("liveNumbers"), [{ rows: c.rows }], r);
  plot();
}

function updateDecision() {
  const { r, lap } = state,
    c = player(state),
    m = modes[mode],
    change = $("compound").value;
  const burn = r.burn * m.burn,
    margin = c.remaining - (r.laps - lap) * burn;
  const next = tireAt(c.code, c.age + 1, r.severity, c.load + m.wear);
  $("window").textContent =
    Math.floor((c.remaining + 1e-8) / burn) + " laps at pace";
  for (const b of $("modes").children)
    b.setAttribute("aria-pressed", b.dataset.mode === mode);
  $("paceHint").innerHTML =
    `${signed(m.seconds)} s/lap · ${kg(burn)}/lap · ${Math.round(m.wear * 100)}% wear rate · <span class="${margin < -1e-8 ? "error" : ""}">${signed(margin)} kg at finish</span>`;
  $("box").disabled = !lap || !change;
  $("box").textContent = "Pit now · +" + pitLoss(r).toFixed(1) + " s";
  const required = r.rule && new Set(c.used).size === 1;
  $("pitHint").textContent =
    (!lap
      ? "Complete one lap before pitting."
      : change
        ? "Pit now fits " + tires[change].name + " tires and runs one lap."
        : "No fresh sets left.") +
    (required ? " Still need another compound." : "");
  $("warning").textContent = "";
  if (c.remaining + 1e-8 < burn)
    $("warning").textContent =
      "Insufficient fuel for this pace. Select Save fuel.";
  else if (!next.condition)
    $("warning").textContent =
      "Pit before advancing. This set cannot complete the next lap at this pace.";
  else if (c.condition <= 25)
    $("warning").textContent =
      "Tires past 75% wear. Degradation is accelerating.";
  if (required && lap === r.laps - 1)
    $("warning").textContent = "Final lap. Fit a different compound now.";
  preview();
}
function preview() {
  const { lap, r, cars } = state,
    change = $("compound").value;
  const out = $("preview");
  const rival = cars.find((c) => c.id === +$("target").value);
  const delay = +$("delay").value;
  const stop = nextPit(rival, lap);
  const stopInfo =
    stop === undefined ? "no more planned stops" : "pits after L" + stop;
  const tactic =
    stop == null
      ? ""
      : stop === lap
        ? "Match vs overcut"
        : stop < lap + delay
          ? "Undercut vs overcut"
          : stop === lap + delay
            ? "Undercut vs match"
            : "Two early stops";
  $("horizon").textContent = "";
  if (!lap || !change || r.laps - lap < 2) {
    out.textContent = !lap
      ? "Complete a lap to compare pit windows."
      : !change
        ? "No fresh sets left."
        : "No later stop available.";
    return;
  }
  const {
    now,
    later,
    lap: end,
  } = compare(state, { mode, change, delay, target: rival.id });
  $("horizon").textContent = "Through L" + end;
  const row = (a, b, c) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`;
  const diff = now.duration - later.duration;
  out.innerHTML = `<p class="caption">${tactic ? tactic + " · " : ""}${rival.name} · ${stopInfo}. Both runs use ${tires[change].name} and ${modes[mode].label.toLowerCase()} pace.</p>`;
  if (now.error || later.error) {
    out.innerHTML +=
      '<p class="error">' +
      (now.error ? "Pit now — " + now.error : "Extend — " + later.error) +
      "</p>";
    return;
  }
  const margin = (x) =>
    sec(Math.abs(x.margin)) + (x.margin >= 0 ? " ahead" : " behind");
  const versus = now.margin - later.margin;
  const verdict =
    Math.abs(diff) < 0.005
      ? "Equal elapsed time"
      : (diff < 0 ? "Pit now" : "Extend") + " saves " + sec(Math.abs(diff));
  out.innerHTML += `<strong class="verdict">${verdict}</strong><div class="scroll"><table><thead><tr><th>Projection</th><th>Pit L${lap}</th><th>Pit L${lap + delay}</th></tr></thead><tbody>
 ${row("Position", "P" + now.position, "P" + later.position)}
 ${row("vs " + rival.name, margin(now), margin(later))}
 ${row("Elapsed", sec(now.duration), sec(later.duration))}
 ${row("Tires", sec(now.tire), sec(later.tire))}
 ${row("Traffic", sec(now.traffic), sec(later.traffic))}
 ${row("Life left", pct(now.condition), pct(later.condition))}
 </tbody></table></div><p class="caption">One stop each · ${sec(now.loss)} pit loss · ${sec(now.mass)} fuel mass cost each. Gap to ${rival.name} changes by ${signed(versus)} s for the earlier stop (positive favors early). ${stop != null && stop >= end ? "Rival has not yet stopped." : ""} Window only.</p>`;
}
function tower() {
  const { cars, lap } = state;
  const old = $("tower").scrollLeft;
  $("tower").innerHTML =
    `<table><thead><tr>${["Pos", "Driver", "Gap", "Interval", "Last lap", "Tire", "Age", "Stops", "Pit plan"].map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${cars
      .map((c, i) => {
        const last = c.rows.at(-1),
          pit = nextPit(c, lap);
        return `<tr class="${c.me ? "you" : ""}"><td>${i + 1}</td><td>${c.name}</td>
   <td>${i ? "+" + (c.time - cars[0].time).toFixed(2) : "Leader"}</td>
   <td>${i ? "+" + (c.time - cars[i - 1].time).toFixed(2) : "—"}</td>
   <td>${last ? clock(last.lapTime) : "—"}</td><td>${tire(c.code)}</td><td>${c.age}</td>
   <td>${c.used.length - 1}</td><td>${last?.pit ? "Pitted" : pit === undefined ? "—" : pit === lap ? "Now" : "L" + pit}</td></tr>`;
      })
      .join("")}</tbody></table>`;
  $("tower").scrollLeft = old;
  const el = $("tower"),
    you = el.querySelector(".you");
  el.scrollTop =
    you.getBoundingClientRect().top -
    el.getBoundingClientRect().top +
    el.scrollTop -
    el.clientHeight / 2;
}
function plot() {
  const el = $("trace");
  if (!state || !el.clientWidth) return;
  const { rows } = player(state);
  for (const b of $("liveTabs").children)
    b.setAttribute("aria-pressed", b.dataset.m === view);
  $("traceNote").textContent = rows.length
    ? "Your laps only · Pit loss included in timing · Gap to leader in seconds."
    : "";
  if (!rows.length) {
    el.textContent = "Advance a lap to start recording telemetry.";
    el.onpointermove = el.onpointerdown = el.onkeydown = null;
    return;
  }
  drawChart(el, [{ label: "YOU", color: "#36d9fa", rows }], view);
}
