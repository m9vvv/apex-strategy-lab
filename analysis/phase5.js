// Run with a path to an exported copy of commit 37d4016.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { createSession, scenario, advanceLap } from "../js/engine/endurance.js";
import { advice, batch, paired, stats } from "../js/engine/analysis.js";
import { references } from "../js/engine/history.js";
import { settings } from "../js/engine/vehicle.js";
const old = await import(
  pathToFileURL(resolve(process.argv[2], "js/engine/engineer.js"))
);
const results = [];
for (const [key, config, laps] of [
  ["IMSA wet", scenario("damp"), 0],
  ["IMSA fuel", scenario("road"), 0],
  [
    "F1",
    {
      ...settings(
        references.find(
          (p) => p.year === "2025" && p.track === 0 && p.series === "F1",
        ),
      ),
      rain: 45,
      hazard: 3,
    },
    20,
  ],
  [
    "WEC",
    {
      ...settings(
        references.find((p) => p.model === "Ferrari 499P" && p.year === "2026"),
      ),
      rain: 40,
      hazard: 4,
      hours: 1,
    },
    8,
  ],
]) {
  for (const seed of [42, 751, 9803]) {
    const s = createSession({ ...config, seed });
    for (let j = 0; j < laps; j++) advanceLap(s);
    const v4 = old.advice(s).rows[0],
      v5 = advice(s).rows[0];
    if (!v4 || v5.failed) throw Error("Missing complete policy");
    const [a, b] = batch(s, [v4.option, v5.option], seed + 770000, 0, 200);
    const d = paired(a, b);
    results.push([
      key,
      seed,
      v4.option.name,
      v5.option.name,
      a.filter((r) => r.failure).length,
      b.filter((r) => r.failure).length,
      d.n,
      d.avg.toFixed(2),
      d.ci.toFixed(2),
    ]);
  }
}
// Independent simulated reference for one paired confidence interval diagnostic.
const s = createSession(scenario("damp"));
const compare = (seed, n) =>
  paired(...batch(s, [{ delay: 0 }, { delay: 4 }], seed, 0, n));
const ref = compare(531003, 10000);
let inside = 0;
for (let j = 0; j < 100; j++) {
  const x = compare(10000 + j * 13, 100);
  inside += Math.abs(x.avg - ref.avg) <= x.ci;
}
console.log(results.map((row) => "| " + row.join(" | ") + " |").join("\n"));
console.log({
  inside,
  ref,
  states: stats(results.map((row) => Number(row.at(-2)))),
});
