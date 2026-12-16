import { you, remaining, range, pitPlan, conditions } from "./endurance.js";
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

// Explore policies, not exact calendars. Mandatory and weather calls can
// supersede a target stop count. First-call comparisons have fixed delays.
export function candidates(s) {
  const a = you(s),
    { delay, left } = targets(s),
    min = a.lap ? 0 : 1;
  const choices = [{ name: "Adaptive", auto: true }];
  const offsets = new Set([
    min,
    ...(a.lap ? [1, 2, 3, 4] : []),
    delay - 2,
    delay - 1,
    delay,
    delay + 1,
    delay + 2,
  ]);
  for (const n of [...offsets].sort((x, y) => x - y)) {
    if (n < min || n >= left) continue;
    choices.push({
      name: n ? "Extend " + n : "Pit now",
      delay: n,
      save: n > delay && !a.v.f1,
    });
  }
  if (!a.v.f1 && a.lap)
    choices.push({ name: "Keep tires", delay: 0, keep: true });
  // Equal spacing seeds the search. Endurance stints can require > 6 stops.
  const needed = a.v.f1
    ? 0
    : Math.ceil(
        Math.max(0, left - range(a)) /
          Math.max(
            1,
            Math.floor(
              Math.min(
                (s.c.capacity - s.c.reserve) / a.perf.burn,
                a.perf.use ? s.c.energy / a.perf.use : Infinity,
              ),
            ),
          ),
      );
  for (const count of new Set([1, 2, 3, 4, 5, 6, needed, needed + 1])) {
    if (!count || count * 2 >= left || (a.v.f1 && count > a.sets)) continue;
    if (!a.v.f1 && count < needed - 1) continue;
    choices.push({
      name: "Target " + count + (count === 1 ? " stop" : " stops"),
      count,
      start: a.stops,
    });
  }
  if (!a.v.f1)
    choices.push(
      { name: "Full tank", full: true },
      { name: "Short fill", short: true },
      ...[1, 2, 3].map((sets, i) => ({
        name: ["Single", "Double", "Triple"][i] + " stint",
        sets,
      })),
      { name: "Early relief", relief: true },
      { name: "Save & stretch", save: true },
    );
  choices.push({ name: "Caution window", caution: true });
  return choices;
}
export function callFor(s, option, elapsed = 0) {
  if (option.auto || elapsed > option.delay) return null;
  const a = you(s);
  if (option.delay !== undefined) {
    if (elapsed < option.delay) return option.save ? { mode: "save" } : {};
    const plan = pitPlan(s, a, true);
    if (option.keep) delete plan.tire;
    else if (!plan.tire) plan.tire = a.v.f1 ? "H" : "Slick";
    return plan;
  }
  const left = remaining(s, a);
  const cfg = { ...a.cfg };
  if (option.sets) cfg.tireStints = option.sets;
  if (option.relief) cfg.rotation *= 0.72;
  const car = { ...a, cfg };
  const env = conditions(s);
  const due = pitPlan(s, car);
  const extra =
    option.caution &&
    env.caution &&
    left > 2 &&
    a.age > 4 &&
    (a.v.f1 ? a.life < 65 : range(a) < Math.min(left, 10));
  const count = option.count - (a.stops - option.start);
  // Fixed cumulative targets avoid moving the window away each lap.
  const planned =
    count > 0 &&
    a.lap > 0 &&
    left <= Math.ceil(((left + elapsed) * count) / (option.count + 1));
  const plan = extra || planned ? pitPlan(s, car, true) : due;
  if (option.save) plan.mode = "save";
  if (
    !a.v.f1 &&
    a.lap &&
    (plan.add || plan.charge || plan.driver != null || plan.tire || planned)
  ) {
    const laps = option.full
      ? Infinity
      : option.short
        ? left
        : planned
          ? Math.ceil(left / count)
          : null;
    if (laps) {
      const factor = option.short ? 1.005 : 1.025;
      plan.add = Math.max(
        0,
        Math.min(cfg.capacity, laps * a.perf.burn * factor + cfg.reserve) -
          a.fuel,
      );
      if (cfg.energy)
        plan.charge = Math.max(
          0,
          Math.min(cfg.energy, laps * a.perf.use * factor) - a.energy,
        );
    }
  }
  return plan;
}
