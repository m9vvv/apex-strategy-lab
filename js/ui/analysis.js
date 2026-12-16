import { $, fmt, sign, panel, number, select, opt } from "./garage.js";
import { compute } from "./compute.js";
import {
  you,
  conditions,
  pitPlan,
  service,
  copySession,
} from "../engine/endurance.js";
import { callFor } from "../engine/policies.js";
import {
  analyze,
  depths,
  objectives,
  cautionValue,
} from "../engine/analysis.js";
import { evidenceFor } from "../engine/uncertainty.js";
import { heatmap, plots, pct, sensitivity } from "./distributions.js";

function summary(s, result) {
  const best = result.rows[0],
    comparison = result.comparison,
    a = you(s);
  if (best.failed)
    return '<p class="e-error">Every plan failed in at least one future. Check the failure counts and adjust fuel, energy, driver limits or tire sets before committing.</p>';
  const plan = best.option;
  const next = callFor(s, plan) ?? pitPlan(s);
  const pit = service(a, next, conditions(s));
  const action = pit.pit
    ? "Pit now"
    : next.mode === "save"
      ? "Save fuel"
      : "Stay out";
  const serviceItems = [
    next.tire,
    pit.add ? fmt(pit.add) + " kg" : "",
    pit.charge ? fmt(pit.charge) + " MJ" : "",
    pit.swap ? "change driver" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const window = pit.pit
    ? "Immediate service"
    : best.window
      ? "First stop after L" +
        best.window[0] +
        (best.window[1] !== best.window[0] ? "–" + best.window[1] : "") +
        (plan.delay == null ? " when needed" : "")
      : "No stop forecast";
  const risk = sensitivity(best.runs)[0];
  const gap =
    comparison?.n > 1
      ? `<p>${Math.abs(comparison.avg) < 0.005 ? "Tied on average with" : fmt(Math.abs(comparison.avg), 2) + " s " + (comparison.avg < 0 ? "quicker" : "slower") + " on average than"} ${comparison.name}. Faster in ${pct(comparison.probability)} of ${comparison.n} paired finishes. ${Math.abs(comparison.avg) <= comparison.ci ? "The 95% interval includes a tie." : ""}</p>`
      : "";
  return `<div class="e-tip"><div><span class="cap">${objectives[result.objective]} · ${plan.name}</span>
 <h2>${action}${serviceItems ? " · " + serviceItems : ""}</h2>
 <p>${window} · Mean class P${fmt(best.position.avg, 2)} · ${pct(best.podium)} podium</p></div>
 <button class="a-use">Use plan</button></div>${gap}
 <p>Downside · The 95th percentile is ${sign(best.adjusted.p95 - best.score)} s relative to average. ${Math.abs(risk.corr) > 0.05 ? risk.name + " has the strongest time association (" + sign(risk.corr) + ")." : ""}</p>
 <p>${conditions(s).caution ? "Caution active. Check the reduced lane loss before committing." : s.c.hazard ? "If a caution starts, recheck the Caution window plan before extending." : "Cautions are off for this race."} ${result.cut == null || comparison?.name === "Extend 4" || plan.name === "Extend 4" ? "" : Math.abs(result.cut) < 0.005 ? "Pit now and Extend 4 are tied." : (result.cut > 0 ? "Pit now" : "Extend four laps") + " gains " + fmt(Math.abs(result.cut), 2) + " s in the four-lap comparison among paired finishes."}</p>`;
}
function table(rows, n) {
  const heads = [
    "Strategy",
    "Gap ± 95% CI · s",
    "Mean class P",
    "Overall P",
    "Win",
    "Podium",
    "Points",
    "DNF",
    "Fuel DNF",
    "Paired finishes",
    "Finish · s",
    "SD · s",
    "Stops",
    "Pit exit P",
    "Laps",
  ];
  return `<div class="scroll"><table><thead><tr>${heads.map((k) => "<th>" + k + "</th>").join("")}</tr></thead><tbody>${rows
    .map((r, i) => {
      const cells = [
        r.option.name + (r.option.save && r.option.delay ? " · save" : ""),
        r.ci != null ? sign(r.delta) + " ± " + fmt(r.ci, 2) : "—",
        fmt(r.position.avg, 2),
        fmt(r.overall.avg, 2),
        pct(r.win),
        pct(r.podium),
        fmt(r.points, 2),
        pct(r.failed / n),
        pct((r.failures.Fuel || 0) / n),
        r.pairs,
        fmt(r.time.avg),
        fmt(r.time.sd),
        fmt(r.stops),
        fmt(r.classExit),
        fmt(r.laps),
      ];
      return `<tr class="${i === 0 && !r.failed ? "you" : ""}">${cells.map((x) => "<td>" + x + "</td>").join("")}</tr>`;
    })
    .join("")}</tbody></table></div>`;
}
function download(result, s, seed, type) {
  const rows = result.rows;
  let content;
  if (type === "json") {
    content = JSON.stringify({
      model: 5,
      seed,
      session: copySession(s, true),
      ...result,
    });
  } else {
    const keys = [
      "seed",
      "failure",
      "lap",
      "time",
      "score",
      "laps",
      "classFinish",
      "finish",
      "firstStop",
      "classExit",
      "pits",
      "stop",
      "used",
      "traffic",
      "passing",
      "mass",
      "weather",
      "tire",
      "caution",
    ];
    const lines = [
      [
        "car",
        "raceSeed",
        "forecastSeed",
        "startLap",
        "objective",
        "strategy",
        "trial",
        ...keys,
      ].join(","),
    ];
    for (const r of rows)
      r.runs.forEach((x, i) =>
        lines.push(
          [
            '"' + s.c.id.replaceAll('"', '""') + '"',
            s.seed,
            seed,
            you(s).lap,
            result.objective,
            r.option.name,
            i + 1,
            ...keys.map((k) => x[k]),
          ].join(","),
        ),
      );
    content = lines.join("\r\n");
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: type === "json" ? "application/json" : "text/csv",
    }),
  );
  a.download = "apex-L" + you(s).lap + "-" + seed + "." + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function cautionNote(s) {
  if (!s.c.hazard) return "";
  const { probability, saving, value } = cautionValue(s);
  return `<details><summary>Caution value · ${fmt(value, 2)} s over eight minutes</summary>
 <p>Four independent two-minute slots give a ${fmt(probability * 100, 2)}% chance of at least one new caution. A stop under yellow saves ${fmt(saving, 2)} s of lane transit.</p>
 <p>Isolated estimate · ${fmt(probability * 100, 2)}% × ${fmt(saving, 2)} s = ${fmt(value, 2)} s. This assumes you could always pit under yellow and the race lasts eight more minutes. The full simulations account for service, range and traffic.</p></details>`;
}
function historical(p) {
  const d = evidenceFor(p);
  return `<details><summary>Evidence & limitations</summary>
 <p>${p.date} · ${p.model} · ${p.count} timed laps · ${d.pits.length} pit observations · ${d.slopes.length} stint trends · ${d.near} close crossings with another class.</p>
 <p>${d.pits.length >= 4 ? "Pit scatter samples bounded event losses." : "Limited pit data. Using assumed pit scatter."} ${d.slopes.length >= 3 ? "Wear varies with observed stint trends." : "Limited stints. Using assumed wear scatter."} Timing includes traffic and fuel effects. Close crossings only approximate pass delays. Fuel and energy spreads are assumptions.</p>
 <p>${d.events ? d.events + " prior races at this circuit suggest " + fmt(d.hazard, 2) + "% cautions per two minutes." : "No prior same-series circuit data."} To change the rate, use Race setup → Track & weather.</p>
 <p>Policy search tests feasible windows and target stop counts. Service, rain and driver rules can change the actual stops. A plan can still fail outside these samples.</p>
 </details>`;
}
export function mountAnalysis(s, apply, pause, preferences) {
  const a = you(s),
    wall = $("a-wall"),
    panelRoot = $("a-analysis"),
    brief = $("e-forecast");
  function toggle(on) {
    if (on) pause();
    wall.hidden = on;
    panelRoot.hidden = !on;
    $("a-tab").setAttribute("aria-pressed", on);
    $("a-back").setAttribute("aria-pressed", !on);
  }
  $("a-tab").onclick = () => toggle(true);
  $("a-back").onclick = () => toggle(false);
  const entries = (obj, defaultKey) =>
    Object.entries(obj)
      .map(([k, v]) =>
        opt(
          k,
          v + (obj === depths ? " · " + Number(k).toLocaleString("en-US") : ""),
          k === defaultKey,
        ),
      )
      .join("");
  panelRoot.innerHTML =
    panel(
      "Strategy Analysis",
      `<form id="a-form" class="a-controls">
 ${select("depth", "Runs per plan", entries(depths, "100"))}
 ${select("objective", "Prioritize", entries(objectives, preferences.objective))}
 ${number("analysisSeed", "Forecast seed", preferences.seed, 0, 999999, 1)}
 <button class="primary" id="a-go">Run analysis</button><button id="a-cancel" type="button">Cancel</button></form>
 <p>Lap ${a.lap} · Rain ${fmt(s.c.rain)}% / hour · Caution ${fmt(s.c.hazard, 2)}% / 2 min. Each strategy sees the same seeded futures. Long races and larger samples take longer.</p>
 <div id="a-status" role="status"></div>${cautionNote(s)}${historical(s.v.p)}<button id="a-help">How to read these results</button>`,
    ) + '<div id="a-result"></div>';
  let cancel, result, seed;
  function render() {
    const n = result.count,
      rows = result.rows;
    const lead = summary(s, result);
    brief.innerHTML =
      lead +
      '<button id="a-open">Strategy Analysis · ' +
      n +
      " runs per plan →</button>";
    $("a-open").onclick = () => {
      toggle(true);
      panelRoot.scrollIntoView({ block: "start" });
    };
    $("a-result").innerHTML =
      panel("Recommended call", lead) +
      panel(
        "Compare plans",
        `<div class="e-short"><span class="cap">${rows.length} plans · ${n} runs each · Seed ${seed}</span><button id="a-csv">CSV</button><button id="a-json">JSON</button></div>${table(rows, n)}
  <p>Fewer failures rank first. The gap is mean adjusted time minus the leading plan on shared finishes. Negative is quicker. Positions and times use finishes only. Win, podium and DNF use all runs. Points use an illustrative top-ten scale. Pit exit is median class rank after the out-lap.</p>`,
      ) +
      heatmap(rows, a.lap) +
      panel(
        "Explore a plan",
        select(
          "detail",
          "Distribution & risk",
          rows.map((r, i) => opt(i, r.option.name)).join(""),
        ) + '<div id="a-plots"></div>',
      );
    for (const el of document.querySelectorAll("#engineer .a-use"))
      el.onclick = () => {
        apply(rows[0].option);
        toggle(false);
        wall.scrollIntoView({ block: "start" });
      };
    for (const type of ["csv", "json"])
      $("a-" + type).onclick = () => download(result, s, seed, type);
    const detail = $("e-detail");
    detail.onchange = () =>
      ($("a-plots").innerHTML = plots(rows[detail.value]));
    detail.onchange();
  }
  function status(html, running) {
    $("a-status").innerHTML = html;
    $("a-cancel").disabled = !running;
    $("a-go").textContent = running ? "Restart" : "Run analysis";
    brief.innerHTML =
      html + '<button id="a-view">Open Strategy Analysis →</button>';
    $("a-view").onclick = () => {
      toggle(true);
      panelRoot.scrollIntoView({ block: "start" });
    };
  }
  function run() {
    cancel?.();
    result = null;
    $("a-result").innerHTML = "";
    seed = preferences.seed = $("e-analysisSeed").valueAsNumber;
    const total = Number($("e-depth").value);
    const objective = $("e-objective").value;
    cancel = compute(
      s,
      { total, objective, seed },
      (done, plans, local) => {
        status(
          `<p>${depths[total]} · ${done} / ${total} runs per plan · ${plans} plans${local ? " · Local fallback" : ""}</p><progress value="${done}" max="${total}" aria-label="Analysis progress"></progress>`,
          true,
        );
      },
      (data) => {
        status(
          `<p>Complete · ${total * data.rows.length} simulations · Seed ${seed}</p>`,
          false,
        );
        result = data;
        rerank();
      },
      () =>
        status(
          "<p>Analysis failed. Check the setup or retry with Quick.</p>",
          false,
        ),
    );
  }
  function rerank() {
    if (!result) return;
    const objective = $("e-objective").value;
    if (result.objective !== objective) {
      const sorted = result.rows.slice().sort((x, y) => x.index - y.index);
      result = analyze(
        s,
        sorted.map((r) => r.option),
        sorted.map((r) => r.runs),
        objective,
      );
    }
    render();
  }
  $("e-objective").onchange = () => {
    preferences.objective = $("e-objective").value;
    rerank();
  };
  $("a-form").onsubmit = (e) => {
    e.preventDefault();
    run();
  };
  $("a-cancel").onclick = () => {
    cancel();
    status("<p>Cancelled. Run again to compare complete samples.</p>", false);
  };
  run();
  return () => cancel?.();
}
