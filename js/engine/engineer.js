import { sameClass, crossing } from "./multiclass.js";
import {
  advanceLap,
  classRank,
  classOrder,
  conditions,
  copySession,
  pitPlan,
  range,
  rank,
  remaining,
  service,
  you,
} from "./endurance.js";

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
export const samples = 12;
export function targets(s) {
  const a = you(s),
    v = a.v;
  const left = remaining(s, a);
  const wear = Math.max(0, Math.floor((a.life - 1) / a.perf.wear));
  const fuel = v.f1 ? Infinity : range(a);
  const rotation = v.f1
    ? Infinity
    : Math.max(0, Math.ceil((s.c.rotation * 60 - a.drive) / v.p.median));
  const rule =
    v.f1 && new Set(a.used).size === 1 && !["I", "W"].includes(a.code)
      ? Math.max(0, left - Math.ceil(s.laps * 0.47))
      : Infinity;
  const delay = Math.min(fuel, wear, rotation, rule, left);
  const reason =
    delay === left
      ? "Finish"
      : delay === rule
        ? "Compound rule"
        : delay === wear
          ? "Tire life"
          : delay === rotation
            ? "Driver change"
            : v.energy > 0 &&
                a.energy / a.perf.use < (a.fuel - a.cfg.reserve) / a.perf.burn
              ? "Stint energy"
              : "Fuel";
  const n = Math.max(1, v.f1 ? left : Math.min(left, fuel + 1));
  return {
    left,
    delay,
    reason,
    wear,
    target: Math.max(0, (a.fuel - a.cfg.reserve) / n),
    n,
  };
}
function candidates(s) {
  const a = you(s),
    { delay, left } = targets(s);
  const choices = [{ name: "Adaptive", auto: true }];
  const min = a.lap ? 0 : 1;
  const offsets = new Set([
    min,
    Math.max(min, delay - 2),
    Math.max(min, delay),
    Math.max(min, delay + 1),
  ]);
  if (a.lap) offsets.add(4);
  for (const n of offsets)
    if (n < left)
      choices.push({
        name: n ? "Extend " + n : "Pit now",
        delay: n,
        save: n > delay && !a.v.f1,
      });
  if (!a.v.f1 && a.lap)
    choices.push({ name: "Keep tires", delay: 0, keep: true });
  return choices;
}
export function callFor(s, option, elapsed = 0) {
  if (option.auto || elapsed > option.delay) return null;
  if (elapsed < option.delay) return { mode: option.save ? "save" : "normal" };
  const plan = pitPlan(s, you(s), true);
  if (option.keep) delete plan.tire;
  else if (!plan.tire) plan.tire = you(s).v.f1 ? "H" : "Slick";
  return plan;
}
function run(s, option, k) {
  const copy = copySession(s, true);
  // Use independent future draws, paired between alternatives, never the race seed.
  copy.seed = (s.seed + 104729 * (k + 1) + you(s).lap * 733) >>> 0;
  // Hold current race control and track readings fixed through the observed slot.
  copy.observed = conditions(s);
  copy.observeUntil = (Math.floor(s.time / 120) + 1) * 120;
  const a = you(copy),
    first = a.lap;
  let stop = 0,
    classExit = null,
    encounters = 0,
    passing = 0,
    traffic = 0,
    fuel = 0,
    tire = 0,
    pits = 0,
    weather = 0,
    exit = null,
    firstStop = null;
  try {
    while (!copy.done) {
      const step = a.lap - first,
        action = callFor(copy, option, step);
      const row = advanceLap(copy, action);
      if (row.pit && firstStop === null) {
        firstStop = row.lap - 1;
        exit = rank(copy);
        classExit = classRank(copy);
      }
      if (step === option.delay && !row.pit) return null;
      stop += row.loss;
      traffic += row.traffic;
      encounters += row.hits.length;
      passing += row.passing;
      fuel += row.massLoss;
      tire += row.wearLoss + row.warm;
      weather += row.weather;
      pits += Number(row.pit);
    }
  } catch {
    return null;
  }
  const field = classOrder(copy);
  const leader = field[0];
  const score = a.time + (leader.lap - a.lap) * s.v.p.median;
  return {
    score,
    finish: rank(copy),
    classFinish: classRank(copy),
    classExit,
    encounters,
    passing,
    exit,
    firstStop,
    pits,
    stop,
    traffic,
    fuel,
    tire,
    weather,
    laps: a.lap,
    time: a.time,
  };
}
export function advice(s) {
  if (s.done) return null;
  const rows = [];
  for (const option of candidates(s)) {
    const runs = [];
    for (let i = 0; i < samples; i++) {
      const result = run(s, option, i);
      if (!result) break;
      runs.push(result);
    }
    if (runs.length !== samples) continue;
    const avg = (key) => mean(runs.map((r) => r[key]));
    const stops = runs.map((r) => r.firstStop).filter((t) => t != null);
    const exits = runs.map((r) => r.exit).filter((t) => t != null);
    rows.push({
      option,
      runs,
      score: avg("score"),
      finish: median(runs.map((r) => r.finish)),
      low: Math.min(...runs.map((x) => x.finish)),
      high: Math.max(...runs.map((x) => x.finish)),
      window: stops.length ? [Math.min(...stops), Math.max(...stops)] : null,
      classFinish: median(runs.map((r) => r.classFinish)),
      classExit: exits.length
        ? median(runs.map((r) => r.classExit).filter((x) => x !== null))
        : null,
      encounters: avg("encounters"),
      passing: avg("passing"),
      exit: exits.length ? median(exits) : null,
      stops: avg("pits"),
      loss: avg("stop"),
      mass: avg("fuel"),
      traffic: avg("traffic"),
      tire: avg("tire"),
      weather: avg("weather"),
      laps: avg("laps"),
    });
  }
  rows.sort((a, b) => a.score - b.score);
  const best = rows[0];
  if (!best) return { rows: [] };
  for (const row of rows) {
    const d = row.runs.map((x, i) => x.score - best.runs[i].score);
    row.delta = mean(d);
    row.ci =
      2.201 *
      Math.sqrt(
        d.reduce((sum, x) => sum + (x - row.delta) ** 2, 0) /
          (samples * (samples - 1)),
      );
  }
  const now = rows.find((x) => x.option.name === "Pit now"),
    later = rows.find((x) => x.option.name === "Extend 4");
  for (const row of rows) delete row.runs;
  return { rows, cut: now && later ? later.score - now.score : null };
}
export function validation(v) {
  const { p, stats } = v;
  return [
    [
      "Lap pace",
      p.test,
      p.mae != null ? (100 * p.mae) / p.median : null,
      1,
      "%",
    ],
    ["Fuel consumption", 0, null, 3, "%"],
    [
      "Stint length",
      stats.spanTest?.[0],
      stats.spanTest?.[1] ?? null,
      2,
      " laps",
    ],
    ["Pit loss", stats.pitTest?.[0], stats.pitTest?.[1] ?? null, 2, " s"],
  ];
}
export function projection(s, plan) {
  const a = you(s),
    pit = service(a, plan, conditions(s));
  const exit = a.time + pit.loss;
  let near = null,
    closest = Infinity,
    pos = 1,
    classPos = 1;
  for (const b of s.cars)
    if (!b.me && !b.dnf) {
      const progress = crossing(b, exit);
      if (progress > a.lap) {
        pos++;
        if (sameClass(a, b)) classPos++;
      }
      if (b.pending?.pit && exit < b.time + b.pending.loss) continue;
      const diff = Math.abs(progress - Math.round(progress)) * b.v.p.median;
      if (diff < closest) {
        near = b;
        closest = diff;
      }
    }
  return {
    ...pit,
    pos,
    classPos,
    near: near ? near.v.p.category + " · " + near.v.p.model : null,
    closest,
  };
}
