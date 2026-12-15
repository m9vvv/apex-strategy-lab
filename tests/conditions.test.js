import test from "node:test";
import assert from "node:assert/strict";
import {
  createRace,
  advance,
  step,
  player,
  stock,
  place,
} from "../js/engine/live.js";
import {
  initialWeather,
  evolve,
  wetStep,
  forecast,
  opportunity,
  cumulative,
} from "../js/engine/conditions.js";
import { driveLap } from "../js/engine/lap.js";
import { tireAt, crossover, surface, response } from "../js/engine/tires.js";
import { setup, spa, spaForecast } from "../js/data/scenarios.js";
import { simulate } from "../js/engine/simulation.js";
import { replay, estimate } from "../js/engine/decisions.js";
import { exercise } from "../analysis/scenarios.js";
import { radar } from "../js/ui/conditions.js";
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} vs ${b}`);
function start(conditions = {}) {
  const { race, plans } = setup(0, true);
  return createRace(race, plans, {
    conditions: { rain: 0, hazard: 0, ...conditions },
  });
}
test("flat raw laps and faster fresh hards are explainable without a compound inversion", () => {
  const { race, plans } = setup();
  const x = simulate(race, plans[0]).rows;
  close(x[10].mass - x[9].mass, -0.0512);
  close(x[10].degradation - x[9].degradation, 0.05062);
  close(x[10].pace - x[9].pace, -0.00058);
  close(x[10].corrected - x[9].corrected, 0.05062);
  assert.ok(x[24].tire > x[23].tire && x[25].tire < x[23].tire);
  assert.ok(tireAt("H", 2, 1).penalty > tireAt("M", 2, 1).penalty);
});
test("mass and track heat change wear. Thermal damage accumulates and a pit resets it", () => {
  const env = { wet: 0, temp: 35, wear: 1, transit: 1, burn: 1 };
  const r = setup().race,
    c = { remaining: 90, code: "M", age: 0, load: 0 };
  const lap = driveLap(r, c, 1, null, "balanced", env);
  close(lap.wear, (42 / 18) * (1 + 0.0015 * (89.2 - 50)));
  assert.ok(
    lap.wear >
      driveLap(r, { ...c, remaining: 20 }, 1, null, "balanced", env).wear,
  );
  const hot = { ...env, temp: 60 };
  let car = c;
  for (let i = 1; i < 7; i++) car = driveLap(r, car, i, null, "push", hot);
  assert.ok(car.heatLoss > 0 && car.damage > 0 && car.wear > lap.wear);
  close(driveLap(r, car, 7, "H", "balanced", env).damage, 0);
  close(response("M", 0, {}, env, "balanced", 50).temperature, 91);
});
test("conditional radar excludes impossible onsets and updates after dry laps", () => {
  let w = initialWeather({
    early: 2,
    late: 3,
    rain: 0.6,
    duration: 2,
    hazard: 0,
  });
  close(radar(w, 1), 0);
  close(radar(w, 2), 0.3);
  close(radar(w, 3), 0.6);
  close(radar(w, 4), 0.3);
  w = evolve(evolve({ ...w, onset: 0 }, 21), 21);
  close(forecast(w).prob, 0.3 / 0.7);
  close(forecast(evolve(w, 21)).prob, 0);
  assert.throws(() => initialWeather({ late: 1, early: 3 }));
});
test("progressive rain, saturation, drainage and wet crossovers", () => {
  let w = initialWeather({
    rain: 1,
    early: 1,
    late: 1,
    intensity: 1,
    duration: 7,
    temp: 35,
    drain: 0.1,
  });
  w = evolve(w, 9);
  close(w.wet, 0.22);
  for (let i = 0; i < 6; i++) w = evolve(w, 9);
  close(w.wet, 1);
  w = evolve(w, 9);
  close(w.wet, 0.9);
  for (let i = 0; i < 12; i++) w = evolve(w, 9);
  close(w.wet, 0);
  assert.ok(
    wetStep(0.5, 0, { temp: 50, drain: 0.1 }) <
      wetStep(0.5, 0, { temp: 20, drain: 0.1 }),
  );
  assert.deepEqual([0, 0.43, 1].map(crossover), ["M", "I", "W"]);
  assert.ok(surface("M", 0.5) > surface("I", 0.5));
});
test("per-lap hazard and first-signal transit EV", () => {
  close(cumulative(0.1, 4), 0.3439);
  close(
    opportunity(initialWeather({ hazard: 0.18, kind: "FCY" }), 1, 24 / 0.49)
      .saving,
    4.32,
  );
  close(cumulative(1, 0), 0);
});
for (const [kind, fuel, wear, lane] of [
  ["SC", 0.55, 0.42, 0.42],
  ["VSC", 0.69, 0.62, 0.62],
  ["FCY", 0.61, 0.5, 0.51],
]) {
  test(
    kind +
      " changes burn, wear, transit and spacing for exactly the specified duration",
    () => {
      const state = step(start({ hazard: 1, kind, length: 2 }));
      assert.equal(state.weather.flag, kind);
      const boxed = player(step(state, { change: "H" })).rows.at(-1);
      close(boxed.loss, 19.9 * lane + 2.5);
      close(boxed.burn, 1.6 * fuel);
      close(boxed.wear, 1.72 * wear * (1 + 0.0015 * (76.4 - 0.8 * fuel - 50)));
      const b = step(state);
      const gap = (s) => s.cars[1].time - s.cars[0].time;
      close(gap(b), gap(state) * (kind === "SC" ? 0.45 : 1));
      assert.equal(b.weather.left, 1);
      const green = step(b);
      assert.equal(green.weather.flag, "green");
      close(player(step(green)).rows.at(-1).control, 0.35);
    },
  );
}
test("forecast is blind to the hidden race seed, includes observed state and never advances time", () => {
  const { s, options, actions } = exercise(2, 71);
  const snap = JSON.stringify(s);
  const a = estimate(s, actions, options);
  assert.deepEqual(a, estimate({ ...s, seed: 987 }, actions, options));
  assert.equal(JSON.stringify(s), snap);
  assert.ok(a.every((x) => Number.isFinite(x.duration)));
  assert.deepEqual(replay(s, "now", options), replay(s, "now", options));
});
test("Spa can finish on save, balanced runs out, P3 and P5 intervals and pit cost match brief", () => {
  const { race, plans } = spa();
  const s = createRace(race, plans, { position: 4, conditions: spaForecast });
  close(player(s).time - s.cars[2].time, 11);
  close(s.cars[4].time - player(s).time, 4);
  close(player(step(s, { change: "I" })).rows[0].loss, 28);
  const options = { mode: "save", horizon: 14 };
  assert.ok(replay(s, "hold", options).duration > 0);
  assert.throws(
    () => replay(s, "hold", { ...options, mode: "balanced" }),
    /fuel/,
  );
});
test("wet stock, automatic pause, adaptive rivals and timing identities", () => {
  const s = start({ rain: 1, early: 1, late: 1, intensity: 1, hazard: 0.2 });
  const a = advance(s, "balanced", 10).state;
  assert.equal(a.lap, s.lap + 1);
  let b = step(a, { change: "I" });
  assert.equal(stock(b, "I"), 2);
  for (let k = 0; k < 10; k++) b = step(b);
  assert.ok(
    b.cars.some((c) => !c.me && c.used.some((x) => ["I", "W"].includes(x))),
  );
  for (const c of b.cars) {
    close(
      c.time - c.offset,
      c.rows.reduce((a, x) => a + x.lapTime, 0),
    );
    for (const x of c.rows)
      close(
        x.lapTime,
        s.r.base +
          x.evolution +
          x.tire +
          x.driver +
          x.weather +
          x.control +
          x.mass +
          x.traffic +
          x.loss,
      );
  }
});
