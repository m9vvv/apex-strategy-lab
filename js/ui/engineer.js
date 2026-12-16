import {
  $,
  garage,
  fmt,
  sign,
  panel,
  select,
  number,
  opt,
  stat,
  checks,
  evidence,
} from "./garage.js";
import {
  createSession,
  advanceLap,
  copySession,
  you,
  rank,
  classRank,
  classOrder,
  order,
  range,
  remaining,
  pitPlan,
  scenario,
  conditions,
  duty,
} from "../engine/endurance.js";
import { category, trafficPreview } from "../engine/multiclass.js";
import { targets, projection, callFor, advice } from "../engine/engineer.js";
import { driverNames } from "../engine/vehicle.js";
import { references } from "../engine/history.js";
import { motion, point, lane, pitEnd } from "../engine/tracking.js";
import { circuits } from "../data/circuits.js";
import { clock, drawChart } from "./charts.js";
import { route } from "./tracking.js";

const name = (a) => (a.me ? "YOU" : a.v.p.model);
const driver = (i) => "Driver " + driverNames[i];
const table = (head, rows) =>
  `<div class="scroll"><table><thead><tr>${head.map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
const tr = (cells, me = false) =>
  `<tr class="${me ? "you" : ""}">${cells.map((x) => "<td>" + x + "</td>").join("")}</tr>`;
const cache = new Map();
function curve(v) {
  const p = v.p;
  if (!cache.has(p.id))
    cache.set(p.id, motion({ reference: p.id, base: p.base, track: p.track }));
  return cache.get(p.id);
}
function mapAt(s, t) {
  for (const a of s.cars) {
    const m = curve(a.v);
    let row = a.pending;
    if (!row || t < a.time)
      row = a.rows.findLast((x) => x.end - x.lapTime <= t);
    const elapsed = row ? t - row.end + row.lapTime : t - a.offset;
    const inLane = row?.pit && elapsed < row.loss + row.pace * m.time(pitEnd);
    let distance = 0;
    if (inLane) {
      const run = row.transit + row.pace * m.time(pitEnd);
      distance =
        (pitEnd *
          (Math.min(elapsed, run / 2) +
            Math.max(0, elapsed - run / 2 - row.stationary))) /
        run;
    } else if (row && elapsed >= 0)
      distance = m.at(
        Math.min(1, Math.max(0, (elapsed - row.loss) / row.pace)),
      ).value;
    else if (elapsed < 0) distance = m.at(1 + elapsed / a.v.p.median).value;
    const marker = $("ec" + a.id);
    marker.setAttribute(
      "transform",
      "translate(" + (inLane ? lane : point)(m.points, distance) + ")",
    );
    marker.style.display =
      a.me ||
      ($("e-field").checked &&
        (!$("e-filter")?.value || category(a) === $("e-filter").value))
        ? ""
        : "none";
  }
  $("e-clock").textContent = clock(t);
}
const colors = {
  HYPERCAR: "#ff837b",
  GTP: "#ff837b",
  LMP2: "#82b5ff",
  LMGT3: "#76deb5",
  GTDPRO: "#ffce70",
  GTD: "#76deb5",
};
const badge = (k) =>
  `<span class="e-badge" style="--class-color:${colors[k]}">${k}</span>`;
function timing(s, filter) {
  const field = order(s),
    mixed = !!s.c.classes;
  const gap = (a, b) =>
    a === b
      ? "Leader"
      : a.lap !== b.lap
        ? b.lap - a.lap + "L"
        : "+" + fmt(a.time - b.time, 2);
  return table(
    mixed
      ? [
          "Pos",
          "Class",
          "In class",
          "Car",
          "Lap",
          "Class gap",
          "Overall gap",
          "Tire",
          "Age",
          "Stops",
          "Last lap",
        ]
      : ["Pos", "Car", "Lap", "Gap", "Tire", "Age", "Stops", "Last lap"],
    field
      .filter((a) => !filter || category(a) === filter)
      .map((a) => {
        const group = classOrder(s, a);
        return tr(
          [
            a.dnf ? "DNF" : field.indexOf(a) + 1,
            ...(mixed
              ? [badge(category(a)), a.dnf ? "—" : "P" + classRank(s, a)]
              : []),
            (a.me ? "YOU · " : "") +
              (mixed ? "#" + (a.id + 1) + " " : "") +
              a.v.p.model,
            a.lap,
            ...(mixed ? [gap(a, group[0])] : []),
            gap(a, field[0]),
            a.code,
            a.age + " laps",
            a.stops,
            a.rows.length ? clock(a.rows.at(-1).lapTime) : "—",
          ],
          a.me,
        );
      }),
  );
}
function trafficCard(s, loss = 0) {
  const a = you(s),
    env = conditions(s);
  const hits = trafficPreview(s, a, env, loss);
  const last = a.rows.at(-1);
  if (s.done)
    return `<p>${a.rows.reduce((n, r) => n + r.hits.length, 0)} encounters · ${fmt(a.rows.reduce((n, r) => n + r.passing, 0))} s lost to other classes.</p>`;
  const first = hits[0];
  return `<div class="e-traffic"><span class="cap">Traffic · ${loss ? "Two laps after stop" : "Next two laps"}</span>
 ${
   first
     ? `<strong>${first.yieldTo ? '<span class="e-blue">Blue flag advisory</span>' : "Catching"} ${badge(first.group)} #${first.id + 1} · ~${fmt(first.eta, 0)} s</strong>
 <p>${s.cars[first.id].v.p.model} · S${first.sector} · ${fmt(first.closing, 0)} km/h closing${hits.length > 1 ? " · " + (hits.length - 1) + " more" : ""}</p>`
     : `<strong>${env.caution ? "Passing paused under caution" : "No class traffic expected"}</strong>`
 }
 ${last ? `<p>Last lap · ${last.hits.length} encounters · ${fmt(last.passing, 2)} s lost</p>` : ""}</div>`;
}
function history(s) {
  const rows = you(s).rows;
  if (!rows.length) return "<p>Complete a lap to see its breakdown.</p>";
  return (
    `<div class="e-plot" id="e-plot"></div>` +
    table(
      [
        "Lap",
        "Time",
        "Fuel kg",
        "Use kg",
        "MJ left",
        "Tire",
        "Life",
        "Tire °C",
        "Track °C",
        "Traffic s",
        ...(s.c.classes ? ["Catches", "Yielded", "Class loss s"] : []),
        "Pit loss",
        "Driver",
      ],
      [...rows]
        .reverse()
        .map((x) =>
          tr(
            [
              x.lap,
              clock(x.lapTime),
              fmt(x.fuel),
              fmt(x.burn, 2),
              s.v.energy ? fmt(x.energy) : "—",
              x.code,
              fmt(x.life) + "%",
              fmt(x.temp),
              fmt(x.trackTemp),
              fmt(x.traffic, 2),
              ...(s.c.classes
                ? [
                    x.hits.filter((h) => !h.yieldTo).length,
                    x.hits.filter((h) => h.yieldTo).length,
                    fmt(x.passing, 2),
                  ]
                : []),
              fmt(x.loss),
              driverNames[x.driver],
            ],
            x.pit,
          ),
        ),
    )
  );
}
function forecastPanel(s, result) {
  const best = result.rows[0];
  if (!best)
    return "<p>No tested plan finished every run. Check fuel, driver time and tire stock before advancing.</p>";
  const win = best.window,
    plan = best.option;
  const when = win
    ? "Pit after L" + win[0] + (win[1] !== win[0] ? "–" + win[1] : "")
    : "No stop expected";
  const gap = result.rows[1];
  const confidence = gap
    ? gap.delta <= gap.ci + 0.05
      ? "Close call"
      : fmt(gap.delta, 1) + " s advantage"
    : "Only feasible call";
  const action = plan.auto
    ? "Follow adaptive plan"
    : plan.save
      ? "Save fuel · " + plan.name
      : plan.name;
  return `<div class="e-tip"><div><span class="cap">${confidence}</span><h2>${action}</h2><p>${when} · ${s.c.classes ? "Class P" + best.classFinish + " · Overall " : "Finish "}P${best.finish} (P${best.low}–P${best.high})</p></div><button id="e-follow">Use plan</button></div>
 ${table(
   [
     "Call",
     "Gap ± 95% CI",
     s.c.classes ? "Class after pit" : "After pit",
     ...(s.c.classes ? ["Class finish"] : []),
     "Finish",
     "Stops",
   ],
   result.rows.map((x, i) =>
     tr(
       [
         x.option.name + (x.option.save ? " · save" : ""),
         i ? "+" + fmt(x.delta) + " ± " + fmt(x.ci) + " s" : "Best",
         x.exit ? "P" + (s.c.classes ? x.classExit : x.exit) : "—",
         ...(s.c.classes ? ["P" + x.classFinish] : []),
         "P" + x.finish,
         fmt(x.stops),
       ],
       !i,
     ),
   ),
 )}
 <p>${result.cut != null ? (Math.abs(result.cut) < 0.05 ? "Stopping now and extending four laps are tied." : (result.cut > 0 ? "Pit now" : "Extend four laps") + " gains " + fmt(Math.abs(result.cut)) + " s on average.") : "Only feasible calls shown."} ${best.traffic > 0 ? fmt(best.traffic) + " s predicted traffic loss." : ""} ${s.c.classes ? "Includes " + fmt(best.passing) + " s across ~" + fmt(best.encounters, 0) + " class encounters." : ""}</p>
 <details><summary>Undercut, overcut & model limits</summary>
 <p>${result.cut == null ? "A four-lap comparison needs enough fuel and race distance." : "Early stop vs four more laps · " + (result.cut > 0 ? "undercut" : "overcut") + " candidate. Passing depends on rival timing."} Adaptive reacts to range, weather, tire wear and driver limits. Extend keeps the current set until the planned stop.</p>
 ${table(
   ["Call", "Pit s", "Fuel s", "Wear + warm s", "Weather s", "Traffic s"],
   result.rows.map((x) =>
     tr([
       x.option.name,
       ...["loss", "mass", "tire", "weather", "traffic"].map((k) => fmt(x[k])),
     ]),
   ),
 )}
 <p>12 matched simulated finishes. Mean gap adjusts for laps behind the class leader. Approximate paired 95% intervals measure sampling variation, conditional on this model. Ranks show median and range. Fuel cost is relative to half a tank. After pit is the position at the end of the out-lap.</p></details>`;
}
function callControls(s) {
  const a = you(s),
    cfg = s.c;
  return `<div class="e-grid">
 ${select("call", "Next decision", opt("auto", "Adaptive") + opt("out", "Stay out") + (a.lap ? opt("box", "Pit now") : ""))}
 ${select("mode", "Pace", opt("auto", "Automatic") + opt("normal", "Balanced") + opt("save", "Save fuel") + opt("protect", "Preserve tires") + opt("push", "Push"))}
 </div><div id="e-service" hidden><div class="e-grid">
 ${select("tire", "Tires", opt("", "Keep set") + a.v.compounds.map((x) => opt(x, "Fit " + x)).join(""))}
 ${
   !a.v.f1
     ? select(
         "driver",
         "Driver",
         driverNames
           .slice(0, cfg.drivers)
           .map((x, i) =>
             opt(i, x + (i === a.driver ? " · current" : ""), i === a.driver),
           )
           .join(""),
       ) +
       number("add", "Add fuel · kg", 0, 0, Math.max(0, cfg.capacity - a.fuel))
     : ""
 }
 ${cfg.energy ? number("charge", "Add energy · MJ", 0, 0, Math.max(0, cfg.energy - a.energy)) : ""}
 ${number("repair", "Repair · s", 0, 0, 300)}</div>
 ${a.v.f1 ? "" : '<div class="e-short"><button id="e-full">Full fill</button><button id="e-splash">To finish</button><button id="e-none">No fuel</button></div>'}
 </div>
 <p id="e-est"></p>
 <div class="e-grid"><button id="e-lap" class="primary">Run lap</button><button id="e-stint">To decision</button></div>
 <button id="e-end" class="e-wide">Simulate to finish</button>
 <p id="e-error" class="e-error" role="alert"></p>
 <p>Multi-lap runs use the selected action once, then follow the plan. Manual changes cancel a loaded plan.</p>`;
}
export function initEngineer(active) {
  let session,
    worker,
    raf,
    timer,
    loaded = null,
    filter = "",
    turns = false,
    showCars = true,
    tab = "field",
    view = null,
    partial = null;
  const root = $("engineer");
  const initial = () =>
    active() ??
    references.find(
      (p) => p.track === 1 && p.year === "2026" && p.model === "Ferrari 499P",
    );
  function halt() {
    cancelAnimationFrame(raf);
    raf = null;
    partial = null;
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
  }
  function configure(p) {
    halt();
    view = "setup";
    garage(p, start, (key) => start(scenario(key)), session ? render : null);
  }
  function start(c) {
    const next = createSession(c);
    if (
      session &&
      !session.done &&
      you(session).rows.length &&
      !confirm("Replace the current engineer race?")
    )
      return;
    session = next;
    loaded = null;
    filter = "";
    tab = "field";
    render();
    root.scrollIntoView({ block: "start" });
  }
  function open(fresh) {
    $("labNav").click();
    $("lab").hidden = true;
    $("labNav").classList.remove("active");
    $("engineerNav").classList.add("active");
    root.hidden = false;
    if (!fresh && session) render();
    else configure(initial());
  }
  $("engineerNav").onclick = () => open(false);
  $("proRun").onclick = () => open(true);
  for (const id of ["labNav", "liveNav"]) $(id).addEventListener("click", halt);
  new MutationObserver(() => {
    if (root.hidden) halt();
  }).observe(root, { attributes: true, attributeFilter: ["hidden"] });
  function updateTable() {
    const s = session,
      a = you(s);
    for (const btn of root.querySelectorAll("[data-view]"))
      btn.setAttribute("aria-pressed", btn.dataset.view === tab);
    $("e-data").innerHTML =
      tab === "field"
        ? timing(s, filter)
        : tab === "laps"
          ? history(s)
          : tab === "checks"
            ? checks(a.v) + evidence(a.v)
            : table(
                ["Lap", "Control", "Pit loss", "Fuel added", "Tire", "Driver"],
                s.events.map((x) =>
                  tr([
                    x.lap,
                    x.flag,
                    fmt(x.loss) + " s",
                    fmt(x.add) + " kg",
                    x.code,
                    driverNames[x.driver],
                  ]),
                ),
              );
    if ($("e-plot") && $("e-plot").clientWidth)
      drawChart(
        $("e-plot"),
        [{ label: "Lap", color: "#3bd7f6", rows: a.rows }],
        "lapTime",
      );
  }
  function render() {
    halt();
    view = "race";
    const s = session,
      a = you(s),
      v = s.v,
      p = v.p,
      t = targets(s),
      env = conditions(s);
    const left = s.laps
      ? "L" + a.lap + " / " + s.laps
      : s.done
        ? "Finished"
        : clock(Math.max(0, s.limit - s.time)) + " left";
    const heading = `<div class="intro"><div><h1>${p.model}</h1><p>${p.year} · ${p.group} · ${circuits[p.track].name} · ${s.c.scenario ? "Practice scenario · " : ""}Seed ${s.seed}</p></div><div class="actions"><button id="e-config">Race setup</button><button id="e-restart">Restart</button></div></div>`;
    const metrics =
      (s.c.classes
        ? stat(
            category(a),
            "P" + classRank(s) + " / " + classOrder(s).length,
            "Class position",
          )
        : "") +
      stat(
        s.c.classes ? "Overall" : "Position",
        "P" + rank(s) + " / " + s.cars.length,
        "Lap " + a.lap,
      ) +
      stat(
        "Race clock",
        left,
        env.flag +
          " · " +
          (env.night ? "Night" : "Day") +
          " · " +
          fmt(env.temp, 0) +
          "°C",
      ) +
      stat("Fuel", fmt(a.fuel) + " kg", range(a) + " green laps") +
      stat(
        "Tires",
        fmt(a.life, 0) + "% · " + a.code,
        a.age + " laps · " + a.sets + " dry sets",
      ) +
      (v.f1
        ? stat(
            "Last lap",
            a.rows.length ? clock(a.rows.at(-1).lapTime) : "—",
            a.stops + " stops",
          )
        : stat(
            driver(a.driver),
            fmt(a.drive / 60, 0) + " min",
            fmt(duty(a, a.driver) / 60, 0) + " / " + s.c.limit + " min in 6 h",
          )) +
      (v.energy
        ? stat(
            "Stint energy",
            fmt(a.energy, 0) + " MJ",
            fmt(a.perf.use, 2) + " MJ/lap",
          )
        : "");
    const target = `<p><b>${t.reason}</b> · ${t.delay ? "in " + t.delay + " laps" : "check now"} · Target ≤ ${fmt(t.target, 2)} kg/lap for ${t.n} laps. Current ${fmt(a.perf.burn, 2)} kg/lap.</p>
 <p>${fmt(env.hour, 1)} h local · Wetness S1–3 · ${env.sectors.map((x) => fmt(x * 100, 0) + "%").join(" / ")}</p>`;
    const finish = s.done
      ? `<h2 class="e-good">Finished P${rank(s)}${s.c.classes ? " overall · P" + classRank(s) + " in class" : ""}</h2><p>${a.lap} laps · ${a.stops} stops · ${clock(a.time)} elapsed · ${fmt(a.fuel, 2)} kg left.</p>`
      : "";
    root.innerHTML =
      heading +
      `<div class="card e-metrics e-dash">${metrics}</div><div class="e-layout e-running"><div>
 ${panel(s.done ? "Chequered flag" : "Next call", (s.done ? finish : target + callControls(s)) + (s.c.classes ? `<div id="e-traffic">${trafficCard(s)}</div>` : ""))}
 ${panel(
   "Track map",
   `${
     s.c.classes
       ? `<div class="e-legend">${Object.keys(s.c.classes)
           .filter((k) => s.c.classes[k])
           .map(badge)
           .join("")} <span>You · cyan</span></div>`
       : ""
   }<div class="e-map"><svg viewBox="0 0 1000 540"><g>${route(curve(v)).replaceAll('id="', 'id="en-')}</g>${[
     ...s.cars,
   ]
     .sort((x, y) => Number(x.me) - Number(y.me))
     .map(
       (b) =>
         `<circle id="ec${b.id}" r="${b.me ? 18 : 12}" stroke="#091420" stroke-width="4" fill="${b.me ? "#35dafa" : s.c.classes ? colors[category(b)] : "#fff"}"><title>#${b.id + 1} ${category(b)} · ${name(b)}</title></circle>`,
     )
     .join("")}</svg></div>
 <div class="e-short"><label><input type="checkbox" checked id="e-field"> Cars</label><label><input type="checkbox" id="e-turns"> Turns</label><b id="e-clock"></b></div>
 ${s.done ? "" : '<div class="e-grid"><button id="e-play">Play lap</button><select id="e-speed" aria-label="Speed"><option value="1">1×</option><option value="5">5×</option><option value="15" selected>15×</option><option value="30">30×</option></select></div>'}`,
 )}
 </div><div>
 ${s.done ? "" : panel("Race engineer", '<div id="e-forecast" aria-live="polite"><p>Comparing race strategies…</p></div>')}
 <section class="card e-panel"><div class="views">${[
   ["field", "Timing"],
   ["laps", "Laps"],
   ["log", "Stops"],
   ["checks", "Checks"],
 ]
   .map(([id, text]) => `<button data-view="${id}">${text}</button>`)
   .join("")}</div>${
   s.c.classes
     ? select(
         "filter",
         "Timing & map · Your marker stays visible",
         opt("", "All classes") +
           Object.keys(s.c.classes)
             .filter((k) => s.c.classes[k])
             .map((k) => opt(k, k, filter === k))
             .join(""),
       )
     : ""
 }<div id="e-data"></div></section></div></div>`;
    $("e-config").onclick = () => configure(p);
    $("e-restart").onclick = () => start(s.c);
    root.querySelectorAll("[data-view]").forEach(
      (b) =>
        (b.onclick = () => {
          tab = b.dataset.view;
          updateTable();
        }),
    );
    updateTable();
    if ($("e-filter"))
      $("e-filter").onchange = () => {
        filter = $("e-filter").value;
        tab = "field";
        updateTable();
        mapAt(partial?.next ?? s, partial?.time ?? s.time);
      };
    $("e-turns").checked = turns;
    $("e-field").checked = showCars;
    $("e-turns").onchange = () =>
      ($("en-turnLabels").style.display = (turns = $("e-turns").checked)
        ? ""
        : "none");
    $("e-turns").onchange();
    $("e-field").onchange = () => {
      showCars = $("e-field").checked;
      mapAt(partial?.next ?? s, partial?.time ?? s.time);
    };
    mapAt(s, s.time);
    if (s.done) return;
    function show(result) {
      if (s !== session || view !== "race" || root.hidden) return;
      $("e-forecast").innerHTML = forecastPanel(s, result);
      if ($("e-follow"))
        $("e-follow").onclick = () => {
          cancelPlayback();
          loaded = { option: result.rows[0].option, from: a.lap };
          $("e-call").value = "auto";
          $("e-mode").value = "auto";
          estimate();
        };
    }
    const snapshot = copySession(s, true);
    try {
      worker = new Worker(
        new URL("../engine/forecast-worker.js", import.meta.url),
        { type: "module" },
      );
      worker.onmessage = (e) => show(e.data);
      worker.onerror = () => {
        if ($("e-forecast"))
          $("e-forecast").textContent =
            "Forecast unavailable. Manual and adaptive calls are available.";
      };
      worker.postMessage(snapshot);
    } catch {
      timer = setTimeout(() => show(advice(snapshot)), 0);
    }
    function fill(how) {
      const factor =
        how === "none" ? 0 : how === "full" ? Infinity : t.left * 1.025;
      for (const [key, max, now, per, extra] of [
        ["add", s.c.capacity, a.fuel, a.perf.burn, s.c.reserve],
        ["charge", s.c.energy, a.energy, a.perf.use, 0],
      ])
        if ($("e-" + key)) {
          const amount =
            factor === 0
              ? 0
              : Math.max(0, Math.min(max, factor * per + extra) - now);
          $("e-" + key).value = Math.floor(amount * 1000) / 1000;
        }
      estimate();
    }
    function choice() {
      if (loaded) return callFor(s, loaded.option, a.lap - loaded.from);
      const call = $("e-call").value;
      const mode = $("e-mode").value;
      if (call === "auto" && mode === "auto") return null;
      const plan =
        call === "auto"
          ? pitPlan(s)
          : call === "out"
            ? {}
            : {
                tire: $("e-tire").value,
                add: $("e-add")?.valueAsNumber,
                charge: $("e-charge")?.valueAsNumber,
                driver: $("e-driver")?.valueAsNumber,
                repair: $("e-repair").valueAsNumber,
              };
      if (mode !== "auto") plan.mode = mode;
      return plan;
    }
    function estimate() {
      $("e-service").hidden = $("e-call").value !== "box";
      $("e-error").textContent = "";
      try {
        const x = projection(s, choice() ?? pitPlan(s));
        if (s.c.classes) $("e-traffic").innerHTML = trafficCard(s, x.loss);
        $("e-est").textContent =
          (loaded ? "Plan active · " + loaded.option.name + " · " : "") +
          (x.pit
            ? `~P${x.pos}${s.c.classes ? " overall · P" + x.classPos + " in class" : ""} rejoin · ${fmt(x.loss)} s loss (${fmt(x.transit)} lane + ${fmt(x.stationary)} stopped). ${fmt(x.fill, 2)} s fueling. ${x.near ? "Nearest " + x.near + " ~" + fmt(x.closest) + " s." : ""}`
            : "Stay out this lap.");
      } catch (e) {
        $("e-est").textContent = e.message;
      }
    }
    function cancelPlayback() {
      cancelAnimationFrame(raf);
      raf = null;
      partial = null;
      $("e-play").textContent = "Play lap";
      mapAt(s, s.time);
    }
    root
      .querySelectorAll(
        ".e-running input[type=number],.e-running select:not(#e-speed):not(#e-filter)",
      )
      .forEach(
        (el) =>
          (el.oninput = () => {
            cancelPlayback();
            loaded = null;
            if (el === $("e-call") && el.value === "box" && !v.f1) fill("full");
            estimate();
          }),
      );
    for (const how of ["full", "splash", "none"])
      if ($("e-" + how))
        $("e-" + how).onclick = () => {
          loaded = null;
          cancelPlayback();
          fill(how);
        };
    function decide(end) {
      const next = copySession(s);
      let error = "";
      try {
        advanceLap(next, choice());
        if (end)
          while (!next.done) {
            const x = you(next);
            const call = loaded
              ? callFor(next, loaded.option, x.lap - loaded.from)
              : null;
            if (
              end === "stop" &&
              (serviceDue(next, call) || conditions(next).flag !== env.flag)
            )
              break;
            advanceLap(next, call);
          }
      } catch (e) {
        if (you(next).lap === a.lap) throw e;
        error = e.message;
      }
      session = next;
      if (loaded && you(next).lap > loaded.from + loaded.option.delay)
        loaded = null;
      render();
      if (error && $("e-error")) $("e-error").textContent = error;
    }
    for (const [id, end] of [
      ["lap", false],
      ["stint", "stop"],
      ["end", "finish"],
    ])
      $("e-" + id).onclick = () => {
        cancelPlayback();
        try {
          decide(end);
        } catch (e) {
          $("e-error").textContent = e.message;
        }
      };
    function frame(now) {
      partial.time +=
        (Math.min(250, now - partial.last) / 1000) * +$("e-speed").value;
      partial.last = now;
      if (partial.time >= partial.next.time) {
        session = partial.next;
        if (loaded && you(session).lap > loaded.from + loaded.option.delay)
          loaded = null;
        render();
        return;
      }
      mapAt(partial.next, partial.time);
      raf = requestAnimationFrame(frame);
    }
    $("e-play").onclick = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = null;
        $("e-play").textContent = "Resume lap";
        return;
      }
      if (!partial) {
        const next = copySession(s);
        try {
          advanceLap(next, choice());
        } catch (e) {
          $("e-error").textContent = e.message;
          return;
        }
        partial = { next, time: s.time };
      }
      partial.last = performance.now();
      $("e-play").textContent = "Pause";
      raf = requestAnimationFrame(frame);
    };
    estimate();
  }
}
function serviceDue(s, action) {
  const plan = action ?? pitPlan(s);
  return plan.tire || plan.add || plan.charge || plan.driver != null;
}
