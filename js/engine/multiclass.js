import { circuits } from "../data/circuits.js";
import { references } from "./history.js";

// Each class block is drawn strictly from the chosen race classification.
const groups = ["HYPERCAR", "GTP", "LMP2", "LMGT3", "GTDPRO", "GTD"];
export function eventClasses(p) {
  return groups.filter((k) =>
    references.some((q) => q.event === p.event && q.category === k),
  );
}
export function gridEntries(c, p) {
  const available = eventClasses(p);
  const counts = c.classes ?? { [p.category]: c.grid };
  if (
    c.classes &&
    (Object.keys(counts).some((k) => !available.includes(k)) ||
      Object.values(counts).some((n) => !Number.isInteger(n) || n < 0) ||
      Object.values(counts).reduce((a, b) => a + b, 0) !== c.grid ||
      available.filter((k) => counts[k] > 0).length < 2 ||
      !(counts[p.category] >= c.position))
  )
    throw Error(
      "Use classes from this event and select a valid start in your class.",
    );
  const entries = [];
  for (const k of c.classes ? available : [p.category]) {
    const pool = references.filter(
      (q) => q.event === p.event && q.category === k && q.id !== p.id,
    );
    let index = 0;
    for (let i = 1; i <= counts[k]; i++) {
      const me = k === p.category && i === c.position;
      const model = me || !pool.length ? p : pool[index++ % pool.length];
      entries.push({ model, me, slot: i });
    }
  }
  return entries;
}
export const category = (a) => a.v.p.category;
export const sameClass = (a, b) => category(a) === category(b);

// Linearized lap progress from a crossing. A stop shifts the on-track
// interval. Do not count cars in the pits as blue flag encounters.
function baseline(a) {
  return a.v.p.median + a.perf.delta + a.bias;
}
export function crossing(a, t) {
  const pace = a.pending?.pace ?? baseline(a);
  const start = a.time + (a.pending?.loss ?? 0);
  return a.lap + (t - start) / pace;
}
export function encounters(s, a, pace, loss = 0, horizon = 1) {
  if (!s.c.classes) return [];
  const hits = [];
  const depart = a.time + loss;
  for (const b of s.cars) {
    if (
      b.finished ||
      sameClass(a, b) ||
      (b.pending && b.pending.flag !== "Green")
    )
      continue;
    const other = b.pending?.pace ?? baseline(b);
    const rate = 1 / pace - 1 / other;
    if (Math.abs(rate) * pace < 0.015) continue;
    const start = Math.max(depart, b.time + (b.pending?.loss ?? 0));
    const phase = crossing(b, start) - (start - depart) / pace;
    // The next encounter occurs when the relative lap count reaches an integer.
    const distance =
      rate > 0 ? phase - Math.floor(phase) : Math.ceil(phase) - phase;
    const eta = start - depart + distance / Math.abs(rate);
    if (eta < 0.001 || eta > pace * horizon) continue;
    const frac = (eta / pace) % 1;
    const [one, two, three] = a.v.p.sectors;
    const sector =
      1 +
      Number(frac > one / (one + two + three)) +
      Number(frac > (one + two) / (one + two + three));
    const closing = 3600 * circuits[a.v.p.track].km * Math.abs(rate);
    const yieldTo = rate < 0;
    // Estimated pass costs. Tight sectors and smaller closing speeds cost more.
    const tight = sector === 2 ? 1.24 : 0.9;
    const cost =
      tight * (yieldTo ? 0.14 : 0.32) * (1 + Math.max(0, 30 - closing) / 35);
    hits.push({
      id: b.id,
      group: category(b),
      eta: eta + loss,
      sector,
      closing,
      yieldTo,
      cost,
    });
  }
  return hits.sort((a, b) => a.eta - b.eta);
}

export function trafficPreview(s, a, env, loss = 0) {
  if (env.caution) return [];
  return encounters(s, a, baseline(a), loss, 2);
}
