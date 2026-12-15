import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { parse, score, stats, names, pool } from "./statistics.js";
const rows = parse(
  readFileSync(new URL("trials.csv", import.meta.url), "utf8"),
);
assert.equal(rows.length, 2000);
assert.equal(new Set(rows.map((r) => r.seed)).size, 2000);
for (const [index, name] of names.entries()) {
  const group = rows.filter((r) => r.scenario === name);
  assert.equal(group.length, 500);
  for (const full of [false, true]) {
    const results = group.map((r) => score(r, full)),
      summary = stats(results);
    for (const { r, choice } of results) {
      for (const a of pool(name, full)) {
        assert.ok(r[choice + "_forecast"] <= r[a + "_forecast"] + 0.000001);
        assert.ok(
          r[a + "_time"] > 0 && r[a + "_pos"] >= 1 && r[a + "_pos"] <= 12,
        );
      }
    }
    assert.equal(
      summary.hits,
      (full ? [500, 492, 394, 459] : [498, 378, 233, 459])[index],
    );
    console.log(name, full ? "panel" : "focused", summary);
  }
}
