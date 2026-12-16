import { test } from "node:test";
import assert from "node:assert/strict";
import { references } from "../js/engine/history.js";
import { settings } from "../js/engine/vehicle.js";
import {
  category,
  encounters,
  eventClasses,
  trafficPreview,
} from "../js/engine/multiclass.js";
import {
  createSession,
  advanceLap,
  rank,
  classOrder,
  classRank,
  order,
  you,
  scenario,
} from "../js/engine/endurance.js";
import { advice, projection } from "../js/engine/engineer.js";

const pick = (year, category, track = 1) =>
  references.find(
    (x) => +x.year === year && x.category === category && x.track === track,
  );
const grid = () => ({
  ...settings(pick(2026, "GTD", 4)),
  classes: { GTP: 2, GTD: 3, LMP2: 2, GTDPRO: 1 },
  grid: 8,
  position: 2,
  hours: 1,
});
test("event grids match the actual classes and never borrow a different season", () => {
  assert.deepEqual(eventClasses(pick(2023, "HYPERCAR")), ["HYPERCAR", "LMP2"]);
  assert.deepEqual(eventClasses(pick(2026, "HYPERCAR")), ["HYPERCAR", "LMGT3"]);
  const s = createSession(grid());
  assert.equal(rank(s), 7);
  assert.equal(classRank(s), 2);
  assert.deepEqual(s.cars.map(category), [
    "GTP",
    "GTP",
    "LMP2",
    "LMP2",
    "GTDPRO",
    "GTD",
    "GTD",
    "GTD",
  ]);
  assert.ok(s.cars.every((a) => a.v.p.event === s.v.p.event));
  assert.ok(
    s.cars
      .filter((a) => category(a) === "LMP2")
      .every((a) => a.cfg.energy === 0),
  );
  assert.ok(s.cars[0].cfg.energy > 0);
});
test("invalid fields and out-of-class grid positions are rejected", () => {
  const c = grid();
  for (const bad of [
    { classes: { GTD: 4, LMGT3: 4 } },
    { grid: 25, classes: { GTD: 20, GTP: 5 } },
    { position: 4 },
    { classes: { GTP: 8 } },
    { classes: { GTD: 5, GTP: 2.5, LMP2: 0.5 } },
  ])
    assert.throws(() => createSession({ ...c, ...bad }));
  assert.throws(() =>
    createSession({ ...settings(references[0]), classes: { F1: 4, GTP: 4 } }),
  );
});
test("closing speeds wrap the line, exclude same-class cars and respect caution", () => {
  const s = createSession(grid()),
    slow = you(s),
    fast = s.cars[0];
  slow.time = 100;
  fast.time = 10;
  fast.pending = { pace: 100, flag: "Green", loss: 0 };
  const hit = encounters(s, slow, 125).find((x) => x.id === fast.id);
  assert.ok(hit.yieldTo && Math.abs(hit.eta - 50) < 1e-6 && hit.cost > 0);
  assert.equal(hit.sector, 2);
  assert.deepEqual(trafficPreview(s, slow, { caution: true }), []);
  assert.ok(!encounters(s, slow, 125).some((x) => x.group === "GTD"));
  slow.pending = { pace: 125, flag: "Green", loss: 0 };
  fast.time = 110;
  assert.equal(
    encounters(s, fast, 100).find((x) => x.id === slow.id).yieldTo,
    false,
  );
});
test("all classes take the same chequered flag and retain independent results", () => {
  const s = createSession(grid());
  const rows = [];
  while (!s.done) rows.push(advanceLap(s));
  assert.ok(
    s.flagAt >= 3600 &&
      s.cars.every(
        (a) =>
          a.finished &&
          !a.dnf &&
          a.time >= s.flagAt &&
          a.time - a.rows.at(-1).lapTime < s.flagAt,
      ),
  );
  assert.ok(order(s)[0].lap > you(s).lap);
  assert.ok(classOrder(s).every((a) => category(a) === "GTD"));
  assert.ok(rows.some((r) => r.hits.some((h) => h.yieldTo)));
  for (const x of rows) {
    assert.ok(x.passing <= x.traffic && x.passing >= 0);
    assert.equal(x.pace + x.loss, x.lapTime);
  }
});
test("forecasts and rejoin projections retain overall and class position", () => {
  const s = createSession(scenario("damp"));
  const x = projection(s, { add: 5 });
  assert.ok(x.classPos <= 4 && x.pos > x.classPos);
  const { rows } = advice(s);
  assert.ok(rows.some((r) => !r.failed));
  assert.ok(rows.some((r) => r.failed === r.runs.length));
  assert.ok(
    rows
      .filter((r) => r.failed < r.runs.length)
      .every(
        (x) =>
          x.classFinish <= 4 &&
          x.classFinish <= x.finish &&
          x.passing <= x.traffic,
      ),
  );
  assert.equal(you(s).lap, 85);
});
