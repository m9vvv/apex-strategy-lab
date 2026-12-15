import test from "node:test";
import assert from "node:assert/strict";
import { setup, plan } from "../js/data/scenarios.js";
import { circuits } from "../js/data/circuits.js";
import {
  createRace,
  step,
  player,
  advance,
  compare,
  place,
  stock,
  retirement,
} from "../js/engine/live.js";
import { simulate } from "../js/engine/simulation.js";
import { summary } from "../js/ui/stats.js";
import { optimize } from "../js/engine/optimizer.js";
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} vs ${b}`);
const start = (scenario = false, options = {}) => {
  const { race, plans } = setup(0, scenario);
  return createRace(race, plans, options);
};
test("manual lap check for saving followed by preserving", () => {
  let s = start(false, { position: 1 });
  s = step(s, { mode: "save" });
  let x = player(s).rows[0];
  close(x.burn, 1.6 * 0.92);
  close(x.mass, (107 - (1.6 * 0.92) / 2) * 0.032);
  close(x.lapTime, 77.5 + x.mass + 0.85 + 0.65);
  close(x.condition, 100 - (0.94 * 42) / 18);
  s = step(s, { mode: "preserve" });
  x = player(s).rows[1];
  close(x.condition, 100 - ((0.94 + 0.82) * 42) / 18);
  close(x.degradation, 0.032 * 0.94 + 0.00098 * 0.94 ** 2);
  close(x.warm, 0.85 * 0.3);
  close(x.remaining, 107 - 1.6 * (0.92 + 0.98));
  close(x.driver, 0.48);
});
test("lap 19 immediate pit consumes one set and one service, not a second lap", () => {
  const s = start(true);
  const next = step(s, { change: "H" });
  const c = player(next),
    x = c.rows[0];
  close(player(s).condition, 58);
  close(c.remaining, 76.4);
  close(x.lapTime, 77.5 + 77.2 * 0.032 + 0.45 + 1.35 + 22.4);
  close(x.traffic, 0);
  close(c.condition, 98.28);
  assert.equal(c.age, 1);
  assert.equal(stock(next, "H"), 1);
  assert.equal(stock(next, "M"), 1);
  assert.equal(next.lap, 19);
  const y = player(step(next)).rows[1];
  close(y.loss, 0);
  close(y.warm, 1.35 * 0.3);
});
test("seeded fields reproduce and do not depend on the chosen reference plan", () => {
  const a = start(),
    b = start(false, { reference: 1 }),
    c = start(false, { seed: 12 });
  assert.deepEqual(
    a.cars.filter((c) => !c.me),
    b.cars.filter((c) => !c.me),
  );
  assert.notDeepEqual(a, c);
  assert.deepEqual(advance(a, "push", 9), advance(start(), "push", 9));
});
test("dirty air adds time only to the following car and scales with traffic", () => {
  const s = start(false, { position: 2, grid: 2, passing: 0.5 });
  s.cars[0].bias = -1;
  s.cars[0].code = "M";
  const x = step(s);
  close(x.cars[0].rows[0].traffic, 0);
  close(player(x).rows[0].traffic, (0.22 + 0.32 * 0.5) * (1 - 0.38 / 1.6));
  close(
    player(step({ ...s, traffic: 2 })).rows[0].traffic,
    player(x).rows[0].traffic * 2,
  );
});
test("catching a slower car can cause blocking or a pass, never free time", () => {
  const s = start(false, { grid: 2, position: 2, passing: 1, traffic: 0 });
  s.cars[0].bias = 5;
  const blocked = step(s);
  assert.equal(place(blocked), 2);
  close(blocked.cars[1].time - blocked.cars[0].time, 0.03);
  assert.ok(player(blocked).rows[0].traffic > 3);
  const passed = step({ ...s, passing: 0 });
  assert.equal(place(passed), 1);
  close(player(passed).rows[0].traffic, 0);
});
test("clean-air lab and live balances agree over every preset and all drivers finish legally", () => {
  for (const i of circuits.keys()) {
    const { race: r, plans } = setup(i);
    const p = optimize(r, 2);
    let s = createRace(r, [p, ...plans], { seed: 100 + i, grid: 24 });
    const baseline = simulate(r, p);
    for (let lap = 0; lap < r.laps; lap++) {
      const change = p.stops.includes(lap)
        ? p.codes[player(s).used.length]
        : null;
      s = step(s, { change });
      s.cars.forEach((c, j) => {
        const x = c.rows.at(-1);
        assert.ok(c.time >= s.cars[j - 1]?.time || !j);
        assert.ok(x.traffic >= 0 && c.remaining >= 0 && c.condition > 0);
        close(x.time, c.time - c.offset);
        close(
          x.lapTime,
          r.base + x.driver + x.mass + x.tire + x.traffic + x.loss,
        );
        close(x.gap, c.time - s.cars[0].time);
        close(x.time, (c.rows.at(-2)?.time ?? 0) + x.lapTime);
        assert.equal(j + 1, x.position);
      });
    }
    const me = player(s);
    close(
      me.time - me.offset,
      baseline.time + me.rows.reduce((a, x) => a + x.traffic, 0),
    );
    assert.ok(s.cars.every((c) => new Set(c.used).size >= 2));
    assert.throws(() => step(s), /complete/);
  }
});
test("decision preview matches both committed branches including the same rival and pit loss", () => {
  const s = start(true),
    original = JSON.stringify(s);
  const options = { mode: "preserve", delay: 4, target: 4, change: "H" };
  const result = compare(s, options);
  assert.equal(JSON.stringify(s), original);
  for (const [key, when] of [
    ["now", 18],
    ["later", 22],
  ]) {
    let trial = s;
    while (trial.lap < result.lap)
      trial = step(trial, {
        mode: "preserve",
        change: trial.lap === when ? "H" : null,
      });
    const x = result[key],
      c = player(trial);
    close(x.duration, c.time - player(s).time);
    close(x.loss, 22.4);
    close(x.margin, trial.cars.find((c) => c.id === 4).time - c.time);
    close(x.condition, c.condition);
    assert.equal(x.position, place(trial));
  }
  const a = result.now,
    b = result.later;
  close(a.duration - b.duration, a.tire - b.tire + a.traffic - b.traffic);
});
test("advance to event stops at the first pit, position or warning; count stops at planned pit", () => {
  const s = start(true);
  const event = advance(s, "balanced", 30, true);
  assert.equal(event.state.events.length, 1);
  assert.equal(event.state.events[0].lap, event.state.lap);
  const full = start();
  assert.equal(advance(full, "balanced", 40).state.lap, 24);
  assert.throws(() => advance(full, "balanced", 0.2));
});
test("illegal pit decisions, fuel exhaustion and mandatory compound enforcement", () => {
  const { race } = setup();
  assert.throws(() => step(start(), { change: "S" }));
  assert.throws(() => createRace(race, [], {}));
  assert.throws(() =>
    createRace(race, [plan("bad", "MH", 30)], { position: 25 }),
  );
  const r = { ...race, laps: 15, fuel: 24, M: 1 };
  const s = createRace(r, [plan("A", "MH", 8)]);
  assert.throws(() => step(step(s), { change: "M" }));
  const near = advance(s, "balanced", 8).state;
  const last = advance(near, "balanced", 6).state;
  assert.throws(() => step(last), /different compound/);
  assert.equal(step(last, { change: "S" }).lap, 15);
  const pushed = advance(advance(s, "push", 8).state, "push", 6).state;
  assert.equal(pushed.lap, 14);
  assert.match(retirement(pushed), /fuel/);
  assert.throws(() => step(pushed, { change: "S", mode: "save" }), /fuel/);
});
test("Stats aggregates only up through the inspected lap, including pit time", () => {
  const s = step(step(start(true), { change: "H" }));
  const rows = player(s).rows;
  const a = summary(rows, 0),
    b = summary(rows, 1);
  close(a.pits, 22.4);
  close(a.fuel, 1.6);
  close(a.best, rows[0].lapTime);
  close(b.average, rows[1].time / 2);
  close(b.traffic, rows[1].traffic);
});
test("sector gains ramp by absolute lap, with no impact on relative strategy costs", () => {
  const { race, plans } = setup();
  const r = { ...race, gains: [0.15, 0.2, 0.25] };
  const a = simulate(r, plans[0]),
    b = simulate(race, plans[0]);
  close(a.rows[0].evolution, 0);
  close(a.finish.evolution, -0.6);
  close(b.time - a.time, 0.3 * 66);
  close(b.totals.base - a.totals.base, 0.3 * 66);
  assert.deepEqual(optimize(r, 1).stops, optimize(race, 1).stops);
  assert.throws(() => simulate({ ...r, gains: [0, -1, 2] }, plans[0]));
});
