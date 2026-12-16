import { sameClass, crossing } from "./multiclass.js";
import { you, service, conditions } from "./endurance.js";
export { targets, callFor } from "./policies.js";
export { advice } from "./analysis.js";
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
