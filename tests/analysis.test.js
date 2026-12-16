import test from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  batch,
  cautionValue,
  depths,
  paired,
  stats,
  wilson,
} from "../js/engine/analysis.js";
import {
  copySession,
  conditions,
  createSession,
  you,
  scenario,
  advanceLap,
} from "../js/engine/endurance.js";
import { references } from "../js/engine/history.js";
import { settings } from "../js/engine/vehicle.js";
import { candidates, callFor } from "../js/engine/policies.js";
import { evidenceFor, sampleFuture } from "../js/engine/uncertainty.js";
const close = (a, b, tol = 1e-8) =>
  assert.ok(Math.abs(a - b) < tol, a + " vs " + b);
test("quantiles, sample SD, confidence limits and zero wins", () => {
  const x = stats([1, 5, 3, 7]);
  close(x.avg, 4);
  close(x.median, 4);
  close(x.p05, 1.3);
  close(x.p95, 6.7);
  close(x.sd, Math.sqrt(20 / 3));
  close(x.ci, (1.96 * x.sd) / 2);
  close(wilson(0, 100)[1], 0.0369948, 1e-6);
  assert.equal(stats([4]).ci, null);
});
test("pit window expected value compounds four slots", () => {
  const x = cautionValue(createSession(scenario("road")));
  close(x.probability, 0.18);
  close(x.saving, 24);
  close(x.value, 4.32);
});
test("paired intervals exclude unmatched failures and cancel common variation", () => {
  const a = [
    { seed: 1, score: 8 },
    { seed: 2, score: 808 },
    { seed: 3, failure: "Fuel" },
  ];
  const b = [
    { seed: 1, score: 10 },
    { seed: 2, score: 810 },
    { seed: 3, score: 4 },
  ];
  const x = paired(a, b);
  assert.equal(x.probability, 1);
  assert.equal(x.n, 2);
  assert.equal(x.avg, -2);
  assert.equal(x.ci, 0);
  assert.throws(() => paired(a, b.reverse()), /Unmatched/);
});
test("trials and order repeat across worker boundaries and leave the live field untouched", () => {
  const s = createSession(scenario("damp"));
  advanceLap(s);
  const before = JSON.stringify(s),
    options = [{ auto: true }, { delay: 0 }];
  const all = batch(s, options, 500, 0, 6),
    a = batch(s, options, 500, 0, 3),
    b = batch(s, options, 500, 3, 3);
  assert.deepEqual(
    all,
    a.map((x, i) => x.concat(b[i])),
  );
  assert.deepEqual(
    all[0].map((x) => x.seed),
    all[1].map((x) => x.seed),
  );
  assert.notDeepEqual(all, batch(s, options, 501, 0, 6));
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(Object.keys(depths), ["100", "500", "1000", "5000"]);
  for (const row of all.flat()) {
    assert.equal(row.trace.length, 10);
    assert.equal(row.trace.at(-1)[1], row.used);
    close(
      row.score,
      row.time +
        (you(s).lap +
          Math.ceil((s.limit - s.time) / s.v.p.median) +
          1 -
          row.laps) *
          s.v.p.median,
    );
  }
});
test("class points, risk, win and time objectives rerank identical futures, retaining DNFs", () => {
  const s = createSession(scenario("damp"));
  const samples = (v, p) =>
    v.map((score, i) => ({
      seed: i,
      time: score,
      score,
      classFinish: p[i],
      finish: p[i] + 2,
    }));
  const groups = [
    samples([80, 120, 80], [1, 4, 4]),
    samples([95, 95, 95], [2, 2, 2]),
    [...samples([50, 55], [1, 1]), { seed: 2, failure: "Fuel" }],
  ];
  for (const [key, first] of [
    ["score", 0],
    ["win", 0],
    ["risk", 1],
    ["points", 1],
    ["position", 1],
  ]) {
    const { rows } = analyze(s, [{}, {}, {}], groups, key);
    assert.equal(rows[0].index, first);
    assert.equal(rows[2].failures.Fuel, 1);
    assert.equal(rows[2].win, 2 / 3);
    assert.equal(rows[2].points, 50 / 3);
    assert.equal(rows[2].pairs, 2);
    assert.equal(rows[2].gain, 2 / 3);
    assert.equal(rows[2].overall.avg, 3);
  }
});
test("historical samples join by exact profile and circuit priors use earlier events", () => {
  let pits = 0,
    slopes = 0;
  for (const p of references) {
    const x = evidenceFor(p);
    pits += x.pits.length;
    slopes += x.slopes.length;
    if (p.series === "F1") {
      const earlier = new Set(
        references
          .filter(
            (q) => q.series === "F1" && q.track === p.track && q.date < p.date,
          )
          .map((q) => q.date),
      );
      assert.equal(x.events, earlier.size);
    }
  }
  assert.equal(pits, 4953);
  assert.equal(slopes, 5362);
});
test("the forecast continues observed rain and never re-rolls a known green slot", () => {
  const s = createSession({ ...scenario("damp"), rain: 100, hazard: 0 });
  for (let t = 7200; t < 10800; t += 60)
    if (conditions(s, t).rainAge > 200) {
      s.time = t;
      break;
    }
  const x = copySession(s, true);
  x.observed = conditions(s);
  assert.ok(x.observed.water > 0);
  sampleFuture(x, 9882);
  close(conditions(x, s.time + 120).water, conditions(s, s.time + 120).water);
  assert.equal(x.carryCaution, false);
});
test("stop targets respect tire inventory and forecast plans can be driven", () => {
  const c = settings(references.find((p) => p.series === "F1"));
  const s = createSession({ ...c, sets: 7 });
  const options = candidates(s);
  assert.deepEqual(
    options.filter((o) => o.count).map((o) => o.count),
    [1, 2, 3, 4, 5, 6],
  );
  assert.ok(!options.some((o) => o.delay === 0 || o.full));
  const plan = options.find((o) => o.count === 2);
  while (!s.done) advanceLap(s, callFor(s, plan, you(s).lap));
  assert.equal(you(s).stops, 2);
  assert.ok(new Set(you(s).used).size >= 2);
});
