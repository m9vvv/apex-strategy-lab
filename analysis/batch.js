// Run with Node. This script is deliberately separate from page startup.
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { exercise, exercises } from "./scenarios.js";
import { estimate, replay } from "../js/engine/decisions.js";

const all = ["now", "later", "hold", "rain"];
const records = [];
for (const [i, scenario] of exercises.entries()) {
  for (
    let seed = (i + 1) * 100000 + 1;
    seed <= (i + 1) * 100000 + 500;
    seed++
  ) {
    const { s, actions, options } = exercise(i, seed);
    const predicted = estimate(s, all, options);
    // Record both choices before generating any of the realized outcomes.
    const choose = (pool) =>
      predicted
        .filter((x) => pool.includes(x.action))
        .sort((a, b) => a.duration - b.duration)[0].action;
    const choice = choose(actions),
      panel = choose(all);
    const rec = { scenario, seed, choice, panel };
    for (const f of predicted) {
      assert.ok(Number.isFinite(f.duration), JSON.stringify({ seed, f }));
      const x = replay(s, f.action, options);
      assert.ok(Number.isFinite(x.duration));
      rec[f.action + "_forecast"] = f.duration.toFixed(6);
      rec[f.action + "_time"] = x.duration.toFixed(6);
      rec[f.action + "_pos"] = x.place;
      if (rec.rain !== undefined) {
        assert.equal(rec.rain, +x.rain);
        assert.equal(rec.caution_laps, x.cautions);
      }
      rec.rain = +x.rain;
      rec.caution_laps = x.cautions;
    }
    records.push(rec);
  }
  console.log(scenario, records.length);
}
writeFileSync(
  new URL("trials.csv", import.meta.url),
  [Object.keys(records[0]), ...records.map((r) => Object.values(r))]
    .map((row) => row.join(","))
    .join("\n") + "\n",
);
