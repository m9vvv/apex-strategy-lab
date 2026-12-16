import {
  advanceLap,
  copySession,
  you,
  rank,
  classRank,
  conditions,
  remaining,
} from "./endurance.js";
import { callFor, candidates } from "./policies.js";
import { sampleFuture } from "./uncertainty.js";

export const depths = {
  100: "Quick",
  500: "Standard",
  1000: "Detailed",
  5000: "Engineering",
};
export const objectives = {
  score: "Fastest time",
  position: "Best class finish",
  risk: "Lowest downside",
  win: "Most wins",
  points: "Most points",
};
export const points = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const mean = (x) =>
  x.length ? x.reduce((a, b) => a + b, 0) / x.length : null;
export function stats(values) {
  const a = values.slice().sort((a, b) => a - b),
    n = a.length;
  if (!n) return {};
  const avg = mean(a);
  const q = (p) => {
    const k = p * (n - 1),
      j = Math.floor(k);
    return a[j] + (k - j) * (a[Math.ceil(k)] - a[j]);
  };
  const sd =
    n > 1
      ? Math.sqrt(a.reduce((s, x) => s + (x - avg) ** 2, 0) / (n - 1))
      : null;
  return {
    avg,
    sd,
    ci: n > 1 ? (1.96 * sd) / Math.sqrt(n) : null,
    min: a[0],
    p05: q(0.05),
    median: q(0.5),
    p95: q(0.95),
    max: a[n - 1],
  };
}
export function wilson(k, n) {
  const z = 1.96,
    p = k / n,
    den = 1 + (z * z) / n,
    mid = (p + (z * z) / (2 * n)) / den;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return [Math.max(0, mid - h), Math.min(1, mid + h)];
}
function failure(e) {
  if (!(e instanceof Error)) throw e;
  if (/fuel/i.test(e.message)) return "Fuel";
  if (/energy/i.test(e.message)) return "Energy";
  if (/tire|legal set|compound/i.test(e.message)) return "Tires";
  if (/driver/i.test(e.message)) return "Driver";
  throw e;
}
export function simulate(start, option, seed) {
  const s = copySession(start, true);
  s.observed = conditions(start);
  sampleFuture(s, seed);
  s.observeUntil = (Math.floor(start.time / 120) + 1) * 120;
  const a = you(s),
    first = a.lap,
    left = remaining(s, a);
  const r = {
    seed,
    firstStop: null,
    exit: null,
    classExit: null,
    pits: 0,
    stop: 0,
    traffic: 0,
    encounters: 0,
    passing: 0,
    mass: 0,
    tire: 0,
    weather: 0,
    caution: 0,
    used: 0,
    trace: [],
  };
  try {
    while (!s.done) {
      const step = a.lap - first,
        action = callFor(s, option, step);
      const row = advanceLap(s, action);
      if (row.pit) {
        r.pits++;
        if (r.firstStop === null) {
          r.firstStop = row.lap - 1;
          r.exit = rank(s);
          r.classExit = classRank(s);
        }
      }
      r.stop += row.loss;
      r.traffic += row.traffic;
      r.encounters += row.hits.length;
      r.passing += row.passing;
      r.mass += row.massLoss;
      r.tire += row.wearLoss + row.warm;
      r.weather += row.weather;
      r.used += row.burn;
      r.caution += Number(row.flag !== "Green");
      // Deciles of the remaining clock (or fixed distance), plus the finish.
      const progress = s.laps
        ? (a.lap - first) / left
        : (a.time - start.time) / Math.max(1, s.limit - start.time);
      while (
        r.trace.length < 10 &&
        (s.done ||
          (r.trace.length < 9 && progress >= (r.trace.length + 1) / 10))
      )
        r.trace.push([row.life, r.used]);
    }
  } catch (e) {
    return { seed, failure: failure(e), lap: a.lap + 1 };
  }
  return {
    ...r,
    time: a.time,
    laps: a.lap,
    score: a.time + (first + left - a.lap) * a.v.p.median,
    finish: rank(s),
    classFinish: classRank(s),
  };
}
export function batch(s, options, seed, from, count) {
  return options.map((option) =>
    Array.from({ length: count }, (_, i) =>
      simulate(
        s,
        option,
        (seed + Math.imul(104729, from + i + 1) + you(s).lap * 733) >>> 0,
      ),
    ),
  );
}
// Only compare durations where both calls completed the same future.
export function paired(a, b) {
  const d = [];
  let faster = 0;
  a.forEach((x, i) => {
    const y = b[i];
    if (x.seed !== y.seed) throw Error("Unmatched futures");
    if (!x.failure && !y.failure) {
      d.push(x.score - y.score);
      if (x.score < y.score - 1e-8) faster++;
    }
  });
  return {
    ...stats(d),
    n: d.length,
    probability: d.length ? faster / d.length : null,
  };
}
function summarize(option, runs, start) {
  const ok = runs.filter((r) => !r.failure);
  const vals = (k) => ok.map((x) => x[k]).filter((x) => x != null);
  const pct = (fn) => ok.filter(fn).length / runs.length;
  const failures = {};
  for (const r of runs)
    if (r.failure) failures[r.failure] = (failures[r.failure] || 0) + 1;
  const time = stats(vals("time")),
    adjusted = stats(vals("score")),
    position = stats(vals("classFinish")),
    overall = stats(vals("finish"));
  const windows = stats(vals("firstStop"));
  const win = pct((r) => r.classFinish === 1);
  const row = {
    option,
    runs,
    failures,
    failed: runs.length - ok.length,
    time,
    adjusted,
    position,
    overall,
    score: adjusted.avg,
    win,
    winCI: wilson(Math.round(win * runs.length), runs.length),
    podium: pct((r) => r.classFinish <= 3),
    gain: pct((r) => r.classFinish < start),
    lose: pct((r) => r.classFinish > start),
    points:
      runs.reduce((sum, r) => sum + (points[r.classFinish - 1] || 0), 0) /
      runs.length,
    finish: overall.median,
    classFinish: position.median,
    low: overall.min,
    high: overall.max,
    window: windows.min == null ? null : [windows.min, windows.max],
    classExit: stats(vals("classExit")).median,
    exit: stats(vals("exit")).median,
    stops: mean(vals("pits")),
    loss: mean(vals("stop")),
  };
  for (const key of [
    "encounters",
    "passing",
    "mass",
    "tire",
    "traffic",
    "weather",
    "laps",
  ])
    row[key] = mean(vals(key));
  return row;
}
export function analyze(s, options, groups, objective = "score") {
  const rows = options.map((o, i) => ({
    ...summarize(o, groups[i], classRank(s)),
    index: i,
  }));
  const cost = (r) =>
    ({
      score: r.score,
      position: r.position.avg,
      risk: r.adjusted.p95,
      win: -r.win,
      points: -r.points,
    })[objective];
  rows.sort(
    (a, b) => a.failed - b.failed || cost(a) - cost(b) || a.score - b.score,
  );
  const best = rows[0];
  for (const r of rows) {
    const diff = paired(r.runs, best.runs);
    r.delta = diff.avg;
    r.ci = diff.ci;
    r.pairs = diff.n;
  }
  const now = rows.find((x) => x.option.name === "Pit now"),
    later = rows.find((x) => x.option.name === "Extend 4");
  const ref = best === now ? later : now || rows[1];
  return {
    rows,
    objective,
    count: groups[0].length,
    cut: now && later ? paired(later.runs, now.runs).avg : null,
    comparison: ref
      ? { name: ref.option.name, ...paired(best.runs, ref.runs) }
      : null,
  };
}
export function advice(s) {
  if (s.done) return null;
  const options = candidates(s);
  return analyze(s, options, batch(s, options, s.seed, 0, 100));
}

// Standalone estimate. The simulation itself evaluates actual pit timing.
export function cautionValue({ c, v }, slots = 4) {
  const probability = 1 - (1 - c.hazard / 100) ** slots;
  const saving =
    c.lane - (c.scenario === "road" ? 14 : c.lane * (v.wec ? 0.55 : 0.43));
  return { probability, saving, value: probability * saving };
}
