import test from "node:test";
import assert from "node:assert/strict";
import { references, reference, applyReference } from "../js/engine/history.js";
import { layouts } from "../js/data/layouts.js";
import { sessions } from "../js/data/sessions.js";
import { setup } from "../js/data/scenarios.js";
import { tireAt } from "../js/engine/tires.js";
import { createRace, player, step } from "../js/engine/live.js";
import {
  motion,
  point,
  locate,
  pitEnd,
  lane,
  rejoin,
} from "../js/engine/tracking.js";
import { validateRace } from "../js/engine/simulation.js";

const near = (a, b, tolerance = 1e-8) =>
  assert.ok(Math.abs(a - b) < tolerance, a + " vs " + b);
const find = (track, year, category, model) =>
  references.find(
    (p) =>
      p.track === track &&
      p.year === String(year) &&
      p.category === category &&
      p.model === model,
  );
test("one identity per event, class and model, with distinct season and series data", () => {
  assert.equal(sessions.length, 36);
  assert.equal(new Set(references.map((p) => p.id)).size, 487);
  assert.equal(
    references.reduce((sum, p) => sum + p.count, 0),
    151289,
  );
  assert.equal(references.filter((p) => p.timeline).length, 234);
  assert.ok(
    !references.some(
      (p) =>
        p.track === 5 || p.year < 2022 || (p.track === 0 && p.year === 2022),
    ),
  );
  for (const p of references) {
    assert.ok(p.numbers.includes(p.number) && p.count >= 8);
    assert.ok(p.spread[0] <= p.median && p.median <= p.spread[1]);
    assert.ok(p.sectors.every((s) => s > 0));
    assert.match(p.url, /\/blob\/[a-f0-9]{40}\//);
    if (p.series === "F1") {
      assert.equal(p.category, "F1");
      assert.ok(p.driver && p.temp >= 5 && p.temp <= 65);
      assert.equal(p.timeline.length, 121);
      assert.ok(p.timeline.slice(1).every((x, i) => x > p.timeline[i]));
      assert.ok(p.url.includes("/" + p.year + "/"));
    } else {
      assert.ok(!p.timeline);
      assert.ok(
        p.url.includes("/" + p.series.toLowerCase() + "/" + p.year + "/"),
      );
      assert.ok(
        (p.series === "WEC"
          ? ["HYPERCAR", "LMGT3", "LMP2"]
          : ["GTP", "GTD", "GTDPRO", "LMP2"]
        ).includes(p.category),
      );
    }
  }
});
test("exact modern chassis, no substitution across years, BoP classes or championships", () => {
  assert.ok(find(1, 2026, "HYPERCAR", "Genesis GMR-001-Hypercar"));
  assert.ok(!find(1, 2025, "HYPERCAR", "Genesis GMR-001-Hypercar"));
  assert.ok(find(1, 2026, "LMGT3", "Ferrari 296 LMGT3 Evo"));
  assert.ok(find(1, 2025, "LMGT3", "Ferrari 296 LMGT3"));
  assert.ok(find(0, 2025, "F1", "McLaren MCL39"));
  assert.ok(!find(0, 2026, "F1", "McLaren MCL39"));
  assert.ok(find(0, 2026, "F1", "McLaren MCL40"));
  const ids = [
    find(1, 2025, "HYPERCAR", "Porsche 963"),
    find(3, 2025, "GTP", "Porsche 963"),
    find(3, 2026, "GTD", "Ferrari 296 GT3 EVO"),
    find(3, 2026, "GTDPRO", "Ferrari 296 GT3 EVO"),
  ];
  assert.equal(new Set(ids.map((x) => x.id)).size, 4);
  assert.equal(new Set(ids.map((x) => x.median)).size, 4);
});
test("saved profiles fail closed for unknown keys, edits, custom layouts or scenarios", () => {
  const p = find(1, 2026, "HYPERCAR", "Ferrari 499P");
  const race = applyReference(setup(1).race, p);
  assert.equal(reference(JSON.parse(JSON.stringify(race))), p);
  for (const change of [
    { track: 0 },
    { base: 101 },
    { profile: "Custom" },
    { km: 6 },
    { done: 1 },
    { reference: "stale" },
  ])
    assert.equal(reference({ ...race, ...change }), undefined);
  assert.throws(() => applyReference(setup(0).race, p));
  assert.throws(() => applyReference(setup(1).race, { ...p, year: "2025" }));
});
test("all profiles reproduce the median at reference load and the measured sector shares", () => {
  for (const p of references) {
    const r = applyReference(setup(p.track).race, p);
    validateRace(r);
    assert.equal(r.rule, p.series === "F1");
    near(
      r.base + (r.fuel / 2) * r.weight + tireAt("M", 8, r.severity).penalty,
      p.median,
      0.00501,
    );
    const m = motion(r);
    const [a, b, c] = p.sectors;
    near(m.time(m.cuts[0]), a / (a + b + c));
    near(m.time(m.cuts[1]), (a + b) / (a + b + c));
    for (let i = 0; i <= 100; i++) {
      const x = m.at(i / 100);
      assert.ok(x.slope > 0);
      near(m.time(x.value), i / 100);
    }
  }
});
test("eight continuous closed layouts with ordered turns and a nonuniform pace", () => {
  assert.equal(layouts.length, 8);
  for (const [k, { turns, points }] of layouts.entries()) {
    assert.equal(points.length, 500);
    assert.ok(
      turns.every((x, i) => x > 0 && x < 1000 && (!i || turns[i - 1] < x)),
    );
    assert.deepEqual(point(points, 0), point(points, 1));
    assert.ok(
      points.every(
        ([x, y], i) =>
          Math.hypot(
            x - points[(i + 1) % 500][0],
            y - points[(i + 1) % 500][1],
          ) < 12,
      ),
    );
    const m = motion(setup(k).race);
    assert.ok(
      Math.max(...Array.from({ length: 100 }, (_, i) => m.at(i / 100).slope)) >
        1.1,
    );
  }
});
test("shared time respects offsets, crossings and lapped runners", () => {
  const { race, plans } = setup(0);
  const m = motion(race);
  let s = createRace(race, plans, { position: 1 });
  for (let i = 0; i < 4; i++) s = step(s, { change: i ? "HMS"[i - 1] : null });
  const car = player(s);
  assert.ok(car.time - s.cars[0].time > 50);
  for (const c of s.cars) {
    if (c.offset > 0) assert.ok(locate(m, c, 0, race).distance > 0.8);
    for (const row of c.rows) {
      const crossing = c.offset + row.time;
      near(locate(m, c, crossing - 0.00001, race).distance, 1, 0.0001);
      near(locate(m, c, crossing, race).distance, 0);
    }
  }
  const back = { ...car, offset: car.offset + 90, time: car.time + 90 };
  assert.ok(locate(m, back, s.cars[0].time, race).lap < 4);
});
test("pit path rejoins exactly after service and lane loss, current gaps drive projection", () => {
  const { race, plans } = setup(3);
  const s = step(createRace(race, plans, { position: 1 }));
  const { rank, loss } = rejoin(s);
  assert.equal(rank, 12);
  const next = step(s, { change: "H" });
  const m = motion(race),
    car = player(next),
    row = car.rows.at(-1);
  const exit = loss + m.time(pitEnd) * row.pace;
  const service = locate(m, car, player(s).time + exit / 2, race);
  assert.ok(service.pit);
  assert.equal(service.speed, 0);
  near(service.distance, pitEnd / 2);
  near(locate(m, car, player(s).time + exit, race).distance, pitEnd);
  lane(m.points, pitEnd).forEach((v, i) => near(v, point(m.points, pitEnd)[i]));
});
