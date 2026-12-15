import { parse, names, score, stats, pool, label } from "./statistics.js";
const $ = (id) => document.getElementById(id);
const percent = (n) => (n * 100).toFixed(1) + "%";
const sec = (n) => n.toFixed(2) + " s";
const metric = (v, title) => "<span><b>" + v + "</b>" + title + "</span>";
let full = false,
  rows = [],
  data = [];
function refresh() {
  $("focus").setAttribute("aria-pressed", !full);
  $("full").setAttribute("aria-pressed", full);
  rows = data.map((r) => score(r, full));
  const a = stats(rows);
  $("summary").innerHTML =
    metric((a.rate * 100).toFixed(2) + "%", "Hit rate") +
    metric(a.hits - a.ties, "Unique hits") +
    metric(a.ties, "Tied hits") +
    metric(sec(a.regret), "Mean time lost");
  $("scope").textContent = full
    ? "All four options compete, including no stop. In dry conditions the two no-stop choices often tie."
    : "Compare stopping now or four laps later at Catalunya and Silverstone. At Spa compare fresh slicks, no stop and waiting for the wet crossover.";
  $("table").innerHTML = names
    .map((name) => {
      const s = stats(rows.filter((x) => x.r.scenario === name));
      return `<tr><td>${name}</td><td style="--v:${percent(s.rate)}">${percent(s.rate)}</td><td>${s.ci.map(percent).join("–")}</td><td>${percent(s.within)}</td><td>${sec(s.regret)}</td><td>${sec(s.p95)}</td></tr>`;
    })
    .join("");
  choices();
}
function choices() {
  const old = $("seed").value;
  const subset = rows.filter(
    (x) =>
      x.r.scenario === $("scenario").value &&
      (!$("outcome").selectedIndex ||
        $("outcome").selectedIndex ===
          (!x.hit ? 1 : x.winners.length > 1 ? 2 : 3)),
  );
  $("seed").innerHTML = subset
    .map((x) => "<option>" + x.r.seed + "</option>")
    .join("");
  if (subset.some((x) => x.r.seed === +old)) $("seed").value = old;
  $("seed").disabled = !subset.length;
  example();
}
function example() {
  const x = rows.find((x) => x.r.seed === +$("seed").value);
  if (!x) {
    $("example").textContent = "No seeds in this group. Try another outcome.";
    return;
  }
  const { r, choice, winners, regret } = x;
  const i = names.indexOf(r.scenario);
  $("example").innerHTML =
    `<p>${i === 3 ? "14 laps · Medium slicks" : i === 2 ? "10 laps · Intermediates" : "10 laps · Hards"} · ${r.rain ? "Rain" : "No rain"} · ${r.caution_laps} caution laps</p>
 <p>Forecast chose <strong>${label[choice]}</strong> · ${sec(regret)} lost to the best replay.</p>
 <div class="scroll"><table><thead><tr><th>Action</th><th>Forecast</th><th>Replay</th><th>Position</th></tr></thead><tbody>${pool(
   r.scenario,
   full,
 )
   .map(
     (a) =>
       `<tr class="${winners.includes(a) ? "highlight" : ""}"><td>${label[a]}${winners.includes(a) ? " ✓" : ""}</td><td>${sec(r[a + "_forecast"])}</td><td>${sec(r[a + "_time"])}</td><td>P${r[a + "_pos"]}</td></tr>`,
   )
   .join("")}</tbody></table></div>
 <p>✓ marks the fastest replays within 0.01 s. Forecast times average 12 separate forecast paths per action. Wait for wet changes tires only at the first observed wet crossover.</p>`;
}
async function initialize() {
  const res = await fetch("./trials.csv");
  if (!res.ok) throw new Error("Missing CSV");
  data = parse(await res.text());
  $("scenario").innerHTML = names
    .map((s) => "<option>" + s + "</option>")
    .join("");
  $("scenario").selectedIndex = 2;
  $("focus").onclick = () => {
    full = false;
    refresh();
  };
  $("full").onclick = () => {
    full = true;
    refresh();
  };
  $("scenario").onchange = $("outcome").onchange = choices;
  $("seed").onchange = example;
  refresh();
}
initialize().catch(() => {
  $("summary").textContent =
    "Unable to load the trial data. Reload the page or download the CSV.";
});
