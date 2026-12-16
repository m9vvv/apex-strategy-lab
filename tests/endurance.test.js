import test from "node:test";
import assert from "node:assert/strict";
import { references } from "../js/engine/history.js";
import { settings, tune, vehicle, defaultTune } from "../js/engine/vehicle.js";
import {
  createSession,
  advanceLap,
  scenario,
  you,
  service,
  conditions,
} from "../js/engine/endurance.js";
import { advice } from "../js/engine/engineer.js";
const ferrari = (year) =>
  references.find(
    (p) => p.track === 1 && p.model === "Ferrari 499P" && +p.year === year,
  );
test("Spa caps stay with the published event", () => {
  assert.equal(vehicle(ferrari(2025)).energy, 897);
  assert.equal(vehicle(ferrari(2026)).bop, null);
  assert.equal(references.filter((p) => vehicle(p).bop).length, 38);
  const c = settings(ferrari(2025));
  assert.throws(() => createSession({ ...c, energy: 898 }));
});
test("vehicle and wing affect consumption, tire wear and pace", () => {
  const v = vehicle(ferrari(2025)),
    x = tune(v),
    y = tune(v, { ...defaultTune, wing: 2 });
  assert.ok(y.top < x.top && y.corner > x.corner && y.burn > x.burn);
  assert.notEqual(x.wear, y.wear);
  assert.notEqual(x.delta, y.delta);
  assert.notEqual(x.burn, vehicle(ferrari(2026)).burn);
});
test("pit work overlaps only when permitted and rejects overflow", () => {
  const s = createSession(scenario("road")),
    a = you(s);
  const plan = { add: 74.4, tire: "Slick" };
  const env = { caution: false };
  assert.ok(Math.abs(service(a, plan, env).loss - 67.76) < 1e-6);
  a.cfg.overlap = false;
  assert.ok(Math.abs(service(a, plan, env).loss - 82.76) < 1e-6);
  assert.throws(() => service(a, { add: 75 }, env));
});
test("time expiry, night, driver rotation and energy accounting", () => {
  const s = createSession({ ...settings(ferrari(2025)), start: 18 });
  while (!s.done) advanceLap(s);
  assert.ok(s.flagAt >= 21600 && you(s).time >= s.flagAt);
  assert.ok(s.cars.every((a) => a.finished && !a.dnf));
  assert.ok(conditions(s).night);
  assert.ok(you(s).rows.some((x) => x.swap));
  assert.ok(you(s).rows.every((x) => x.energy >= -1e-6 && x.fuel >= -1e-6));
});
test("F1 rejects refueling and finishes with two compounds", () => {
  const s = createSession(settings(references[0]));
  advanceLap(s);
  assert.throws(() => advanceLap(s, { add: 1 }));
  while (!s.done) advanceLap(s);
  assert.equal(Math.max(...s.cars.map(a => a.lap)), s.laps);
  assert.ok(new Set(you(s).used).size >= 2);
});
test("paired forecasts leave the current race untouched", () => {
  const s = createSession(scenario("road")),
    before = JSON.stringify(s);
  const result = advice(s);
  assert.ok(Number.isFinite(result.cut));
  assert.equal(result.rows[0].delta, 0);
  assert.equal(JSON.stringify(s), before);
});
