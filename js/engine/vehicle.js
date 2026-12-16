import { balance } from "../data/balance.js";
import { stints } from "../data/stints.js";
import { circuits } from "../data/circuits.js";
import { references } from "./history.js";

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const defaultTune = {
  wing: 0,
  suspension: 0,
  pressure: 0,
  bias: 0,
  ballast: 0,
};
export const driverNames = ["A", "B", "C", "D"];
const pool = new Map();
export function peers(p) {
  const key = p.event + "|" + p.category;
  if (!pool.has(key))
    pool.set(
      key,
      references.filter(
        (q) => q.category === p.category && q.event === p.event,
      ),
    );
  return pool.get(key);
}
const round = (x, n = 2) => +x.toFixed(n);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

export function vehicle(p) {
  const stats = stints[p.id],
    bop = balance(p),
    track = circuits[p.track];
  const f1 = p.series === "F1",
    wec = p.series === "WEC",
    lmp2 = p.category === "LMP2",
    proto = lmp2 || ["GTP", "HYPERCAR"].includes(p.category);
  const field = peers(p),
    ratios = p.sectors.map(
      (t, i) =>
        ((t / mean(field.map((x) => x.sectors[i]))) *
          mean(field.map((x) => x.median))) /
        p.median,
    );
  const straight = [2, 2, 0, 2, 0, 0, 0, 2][p.track];
  const dragIndex = clamp(ratios[straight] - 1, -0.05, 0.05);
  const mass =
    bop?.mass ??
    (f1 ? (p.year === "2026" ? 770 : 798) : lmp2 ? 950 : proto ? 1040 : 1340);
  const fuel = bop?.litres
    ? round(bop.litres * 0.75)
    : f1
      ? p.year === "2026"
        ? 70
        : 110
      : proto
        ? 88
        : 80;
  const top = stats.speed ?? (proto ? 302 : 268) * (1 - dragIndex);
  const accel =
    stats.accel ??
    (((proto ? 0.7 : 0.51) * (1 - 2 * dragIndex) * (proto ? 1040 : 1340)) /
      mass) *
      (typeof bop?.power === "number" ? bop.power / 505 : 1);
  const brake = stats.brake ?? (proto ? 1.63 : 1.26) * (1 + dragIndex);
  const corner = stats.slow ?? (proto ? 110 : 94) * (1 + dragIndex);
  const aero = clamp(
    (top / (f1 ? 330 : proto ? 304 : 266)) ** 2 * (1 - 4 * dragIndex),
    0.76,
    1.25,
  );
  const weight = round(
    ((0.032 * track.km) / 5.8) * (950 / mass) ** 0.45 * (1 - dragIndex),
    4,
  );
  // Shrink observed stop spacing towards the event-class mean. It is a proxy
  // for green range, never a measurement of the quantity delivered.
  const spans = field.map((q) => stints[q.id].span).filter(Boolean);
  const normal = spans.length ? mean(spans) : 3600 / p.median;
  const range = clamp(
    ((stats.span ?? normal) * stats.runs + normal * 4) / (stats.runs + 4),
    0.82 * normal,
    1.18 * normal,
  );
  const burn = round(
    f1
      ? ((fuel * 0.965) / track.laps) * (1 + 0.35 * dragIndex)
      : ((fuel * 0.967) / range) * (1 + 0.25 * dragIndex),
    3,
  );
  const energy = bop?.energy ?? (lmp2 ? 0 : proto ? 900 : wec ? 680 : 0);
  const use = energy ? round((energy / range) * (1 + 0.5 * dragIndex), 3) : 0;
  const flow = round(fuel / (f1 ? 1 : wec ? 38 : 40), 3);
  const service = f1 ? 2.5 : wec ? 12 : 15;
  const transit = f1 ? track.transit : wec ? 21 : p.track === 3 ? 33 : 32;
  const nominal = f1 ? service : (wec ? 38 + service : 40) + (bop?.dock ?? 0);
  const lane =
    stats.stops >= 3
      ? round(
          clamp(
            0.45 * (stats.loss - nominal) + 0.55 * transit,
            transit * 0.68,
            transit * 1.38,
          ),
        )
      : transit;
  // Observed slopes include fuel, traffic and driver changes. Bound their
  // influence instead of identifying them as pure rubber degradation.
  const trend = clamp(
    (((stats.drift ?? 0) + burn * weight) * stats.runs) / (stats.runs + 6),
    -0.03,
    0.14,
  );
  const wear = round(
    (f1 ? 2.35 : proto ? 1.03 : 1.15) *
      track.severity *
      (1 + trend * 1.6 + dragIndex * 2) *
      (mass / (f1 ? 798 : proto ? 1040 : 1340)) ** 0.55,
    4,
  );
  return {
    p,
    stats,
    bop,
    f1,
    wec,
    proto,
    mass,
    fuel,
    burn,
    energy,
    use,
    flow: f1 ? 0 : flow,
    service,
    lane,
    weight,
    wear,
    range,
    trend,
    top,
    accel,
    brake,
    corner,
    aero,
    compounds: f1 ? ["S", "M", "H", "I", "W"] : ["Slick", "Wet"],
  };
}
export function tune(v, t = defaultTune) {
  const { wing: w, suspension: s, pressure: p, bias: b, ballast } = t;
  const high = [0.44, 0.61, 0.86, 0.74, 0.66, 0.54, 0.52, 0.45][v.p.track];
  const corner =
    1 + 0.017 * w * v.aero + 0.006 * s - 0.004 * p * p - 0.002 * b * b;
  const straight = 1 - 0.013 * w * v.aero - 0.002 * w * w + 0.002 * p;
  const brake = 1 + 0.008 * w + 0.006 * b - 0.006 * b * b;
  const accel = 1 - 0.005 * w - 0.005 * s - ballast / v.mass;
  const split = 1 - high;
  // Changes to each performance metric affect only its share of the lap.
  const delta =
    v.p.median *
      (high * 0.36 * (1 / straight - 1) +
        split * 0.45 * (1 / corner - 1) +
        0.12 * (1 / brake - 1) +
        0.13 * (1 / accel - 1)) +
    ballast * v.weight;
  const factor = 1 + 0.014 * w * v.aero - 0.004 * p + (ballast / v.mass) * 0.4;
  return {
    top: v.top * straight,
    corner: v.corner * corner,
    accel: v.accel * accel,
    brake: v.brake * brake,
    delta,
    burn: v.burn * factor,
    use: v.use * (factor + 0.003 * w),
    wear:
      v.wear *
      (1 +
        0.045 * s +
        0.032 * p * p +
        0.018 * b * b -
        0.018 * w +
        ballast / v.mass),
    warm: 1 + 0.09 * s - 0.11 * p,
    dirty: (v.f1 ? 0.68 : v.proto ? 0.4 : 0.22) * v.aero * (1 + 0.1 * w),
  };
}
export function settings(p) {
  const v = vehicle(p);
  const hours = v.f1
    ? 0
    : v.wec
      ? 6
      : p.track === 3
        ? 24
        : p.year === "2026"
          ? 6
          : 160 / 60;
  return {
    id: p.id,
    hours,
    grid: 8,
    position: 3,
    seed: 42,
    start: p.track === 3 ? 13.5 : 13,
    temp: p.temp ?? 32,
    rain: 0,
    hazard: 0,
    tune: { ...defaultTune },
    capacity: v.fuel,
    initial: v.fuel,
    rate: v.flow,
    burn: v.burn,
    energy: v.energy,
    use: v.use,
    lane: v.lane,
    service: v.service,
    overlap: !v.wec,
    drivers: v.f1 ? 1 : hours >= 24 && !v.wec ? 4 : hours <= 3 ? 2 : 3,
    limit: v.f1 ? 0 : 240,
    rotation: v.f1 ? 0 : 100,
    sets: v.f1 ? 6 : Math.max(2, Math.ceil(hours * 1.35)),
    tireStints: 2,
    compound: v.f1 ? "M" : "Slick",
    pace: "normal",
    reserve: v.f1 ? 0.9 : 1,
    scenario: "",
  };
}
export function verify(c, v) {
  if (!v || v.p.id !== c.id || !v.compounds.includes(c.compound))
    throw Error("Select a matching car and tire.");
  const check = (x, l, h, integer = false) => {
    if (
      !Number.isFinite(x) ||
      x < l ||
      x > h ||
      (integer && !Number.isInteger(x))
    )
      throw Error("Check race settings and limits.");
  };
  for (const [key, l, h] of [
    ["grid", 2, c.classes ? 24 : 16],
    ["position", 1, c.grid],
    ["seed", 0, 999999],
    ["sets", 2, 100],
    ["drivers", 1, 4],
    ["tireStints", 1, 3],
  ])
    check(c[key], l, h, true);
  for (const [key, l, h] of [
    ["start", 0, 23.99],
    ["temp", 5, 60],
    ["rain", 0, 100],
    ["hazard", 0, 25],
    ["capacity", 20, 150],
    ["initial", 1, c.capacity],
    ["burn", 0.1, 8],
    ["lane", 5, 100],
    ["service", 1, 60],
    ["reserve", 0, 10],
  ])
    check(c[key], l, h);
  for (const k of Object.keys(defaultTune))
    check(c.tune[k], k === "ballast" ? 0 : -2, k === "ballast" ? 80 : 2);
  if (v.f1) {
    if (c.hours || c.rate || c.drivers !== 1 || c.capacity > v.fuel)
      throw Error("Formula 1 uses fixed laps, one driver and no refueling.");
  } else {
    if (![1, 160 / 60, 3, 6, 12, 24].includes(c.hours))
      throw Error("Select a supported race duration.");
    check(c.rate, 0.25, 5);
    check(c.limit, 60, 240);
    check(c.rotation, 30, c.limit);
    if (
      c.drivers < 2 ||
      c.hours * 60 > c.limit * c.drivers * Math.ceil(c.hours / 6)
    )
      throw Error("Increase driver count or driving limit.");
    if (c.hours >= 12 && c.drivers < 3)
      throw Error("Choose at least three drivers for a long race.");
  }
  if (v.energy) {
    check(c.energy, 200, 1500);
    check(c.use, 5, 100);
  } else if (c.energy || c.use)
    throw Error("This class has no modeled stint energy limit.");
  if (v.bop?.litres && c.capacity > v.fuel)
    throw Error("Above the Daytona bulletin capacity.");
  if (v.bop?.energy && c.energy > v.energy)
    throw Error("Above the Spa bulletin energy limit.");
}
