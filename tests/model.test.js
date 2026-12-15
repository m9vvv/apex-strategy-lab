import test from "node:test";
import assert from "node:assert/strict";
import { fuelAfter, fuelPenalty } from "../js/engine/fuel.js";
import { pitLoss } from "../js/engine/pitstops.js";
import { tireAt, compounds } from "../js/engine/tires.js";
import { simulate } from "../js/engine/simulation.js";
import { optimize } from "../js/engine/optimizer.js";
import { setup, plan } from "../js/data/scenarios.js";
import { circuits } from "../js/data/circuits.js";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} vs ${b}`);
const { race, plans } = setup();
const short = { ...race, laps: 10, fuel: 26, burn: 2.6 };
const one = plan("1", "MH", 5),
  two = plan("2", "MSH", 3, 6);
test("26 kg used over 10 laps; zero is legal only at finish", () => {
  const result = simulate(short, one);
  assert.equal(result.rows.length, 10);
  close(result.finish.remaining, 0);
  close(fuelAfter(short, 5), 13);
  assert.throws(() => simulate({ ...short, laps: 11 }, one), /fuel/);
  assert.throws(() => fuelPenalty(short, 11), /fuel/);
});
test("mass uses lap average and declines across stops", () => {
  close(fuelPenalty(short, 1), 24.7 * 0.032);
  close(fuelPenalty(short, 10), 1.3 * 0.032);
  close(simulate(short, two).totals.fuel, 13 * 10 * 0.032);
});
test("wear is separate from pace, with nonlinear loss and a cliff", () => {
  close(tireAt("M", 18, 1).condition, 58);
  const t = (n) => tireAt("M", n, 1).penalty;
  assert.ok(t(0) > t(2));
  close(t(10), 0.32 + 0.098);
  assert.ok(t(20) - t(10) > t(10) - t(2));
  assert.ok(t(39) - t(38) > t(25) - t(24));
  close(tireAt("M", 9, 2).condition, 58);
});
test("compound differences and out-lap reset", () => {
  assert.ok(tireAt("S", 3, 1).penalty < tireAt("H", 3, 1).penalty);
  assert.ok(tireAt("S", 15, 1).condition < tireAt("H", 15, 1).condition);
  const lap = simulate(short, one).rows[5];
  assert.equal(lap.code, "H");
  close(lap.condition, 98.28);
  close(lap.pace, short.base + fuelPenalty(short, 6) + 0.45 + 1.35);
});
test("service and transit charged exactly once per stop; extra stops lose more when transit increases", () => {
  close(pitLoss(short), 22.4);
  for (const p of [one, two]) {
    const a = simulate(short, p),
      b = simulate({ ...short, transit: 29.9 }, p);
    close(b.time - a.time, p.stops.length * 10);
    close(a.totals.pits, p.stops.length * 22.4);
    close(
      a.time,
      Object.values(a.totals).reduce((x, y) => x + y),
    );
    close(
      a.time,
      a.rows.reduce((x, row) => x + row.lapTime, 0),
    );
  }
});
test("rejects impossible stops, illegal tires, shortages and invalid settings", () => {
  for (const invalid of [
    plan("", "H"),
    plan("", "SS", 3),
    plan("", "MH", 0),
    plan("", "MX", 1),
    plan("", "MH", 10),
    plan("", "MH", 3.1),
    plan("", "MSH", 3, 3),
    plan("", "MSH", 5, 4),
    plan("", "MSH", 5),
  ])
    assert.throws(() => simulate(short, invalid));
  assert.throws(() => simulate({ ...short, H: 0 }, one));
  assert.throws(() => simulate({ ...short, burn: NaN }, one));
  assert.throws(() => simulate(race, plan("", "SH", 25)), /exhausted/);
  assert.equal(optimize({ ...short, S: 0, M: 0 }, 1), null);
  assert.equal(optimize({ ...short, S: 0, M: 0, rule: false }, 2), null);
  assert.equal(
    simulate({ ...short, rule: false }, plan("", "H")).totals.pits,
    0,
  );
});
test("Catalunya starts after lap 18, permits pitting immediately and charges only remaining distance", () => {
  const { race: r, plans: p } = setup(0, true);
  const result = simulate(r, p[0]);
  assert.equal(result.rows.length, 48);
  assert.equal(result.rows[0].lap, 19);
  close(result.rows[0].lapTime - result.rows[0].pace, 22.4);
  close(simulate(r, p[1]).rows[0].condition, tireAt("M", 19, 1).condition);
  assert.throws(() => simulate(r, plan("", "SH", 20)));
  assert.throws(() => simulate(r, plan("", "MH", 17)));
});
test("every preset returns repeatable feasible plans", () => {
  for (const i of circuits.keys()) {
    const { race: r, plans: p } = setup(i);
    for (const s of [...p, optimize(r, 1), optimize(r, 2)]) {
      const result = simulate(r, s);
      assert.equal(result.finish.lap, r.laps);
      assert.deepEqual(result.rows, simulate(r, s).rows);
    }
  }
});
// Independent oracle: fully simulate every candidate in these small races.
test("prefix search matches brute-force lap simulation for both stop counts", () => {
  for (const r of [
    short,
    { ...short, rule: false, S: 1 },
    { ...setup(0, true).race, laps: 26 },
  ]) {
    for (const k of [1, 2]) {
      let best = Infinity;
      for (const a of compounds)
        for (const b of compounds)
          for (const c of k === 1 ? [""] : compounds) {
            for (let i = r.done || 1; i < r.laps; i++)
              for (
                let j = c ? i + 1 : r.laps;
                j <= (c ? r.laps - 1 : r.laps);
                j++
              ) {
                try {
                  best = Math.min(
                    best,
                    simulate(r, {
                      codes: [...(a + b + c)],
                      stops: c ? [i, j] : [i],
                    }).time,
                  );
                } catch (e) {
                  if (!/available sets|exhausted/.test(e.message)) throw e;
                }
              }
          }
      close(optimize(r, k).time, best);
    }
  }
});
test("changing the pit loss can reverse the preferred stop count", () => {
  assert.ok(optimize(race, 2).time < optimize(race, 1).time);
  const slowPit = { ...race, transit: 60 };
  assert.ok(optimize(slowPit, 2).time > optimize(slowPit, 1).time);
});
