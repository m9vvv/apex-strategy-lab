import { samplesByCar, cautionHistory } from "../data/calibration.js";
import { draw } from "./conditions.js";
import { clamp } from "./vehicle.js";

export function evidenceFor(p) {
  const [pits, slopes, near, delay] = samplesByCar[p.id];
  const [events = 0, episodes, slots] = cautionHistory[p.event] || [];
  return {
    pits,
    slopes,
    near,
    delay,
    events,
    episodes,
    hazard: events ? (100 * episodes) / slots : null,
  };
}
const cache = new Map();
function distribution(v) {
  if (cache.has(v.p.id)) return cache.get(v.p.id);
  const { pits, slopes, near, delay } = evidenceFor(v.p);
  const offsets = pits.map((t) =>
    clamp(t - v.stats.loss, v.f1 ? -2 : -9, v.f1 ? 4 : 12),
  );
  const center = offsets.reduce((a, b) => a + b, 0) / (offsets.length || 1);
  const result = {
    stops: offsets.length >= 4 ? offsets.map((x) => x - center) : null,
    wear:
      slopes.length >= 3
        ? slopes.map((x) => clamp((x - v.stats.drift) * 1.5, -0.14, 0.14))
        : null,
    traffic:
      1 + (near / (near + 80)) * clamp((delay - 0.25) * 1.25, -0.35, 0.35),
  };
  cache.set(v.p.id, result);
  return result;
}
// Private projections share a future by trial index, independent of worker order.
export function sampleFuture(s, seed) {
  s.seed = seed;
  // Given a yellow in either of the last two slots, the probability it
  // started this slot is p / (1 - (1-p)^2). A known green cannot carry.
  s.knownSlot = Math.floor(s.time / 120);
  s.carryCaution =
    s.observed.caution &&
    (s.knownSlot === 0 || draw(seed, 0, 0, 103) < 1 / (2 - s.c.hazard / 100));
  const block = Math.floor(s.time / 3600);
  const age = s.observed.rainAge;
  if (age != null) {
    // Continue the measured shower using time since first rain.
    const peak =
      s.observed.water / clamp(Math.min(age / 440, (1450 - age) / 650), 0, 1);
    s.currentRain = { block, onset: s.time - age, peak };
  } else {
    // Given a dry observation, remove all onsets that imply active rain.
    const first = block * 3600 + 200,
      last = first + 2200,
      p = s.c.rain / 100;
    const excluded = Math.max(
      0,
      Math.min(last, s.time) - Math.max(first, s.time - 1450),
    );
    const future = Math.max(0, last - Math.max(first, s.time));
    const chance = (p * future) / (2200 - p * excluded);
    const onset =
      draw(seed, block, 0, 74) < chance
        ? last - future + draw(seed, block, 0, 73) * future
        : Infinity;
    s.currentRain = { block, onset };
  }
  s.evolution = (draw(seed, 0, 0, 91) - 0.65) * 0.9;
  for (const a of s.cars) {
    const d = distribution(a.v),
      u = (k) => draw(seed, 0, a.id, k),
      z = (k) => 2 * u(k) - 1;
    const wear = d.wear
      ? d.wear[Math.floor(u(92) * d.wear.length)]
      : 0.13 * z(92);
    a.noise = 1 + 0.45 * z(93);
    a.stopsSample = d.stops;
    a.trafficScale = d.traffic * (1 + 0.35 * z(94));
    a.perf = {
      ...a.perf,
      wear: a.perf.wear * (1 + wear + 0.04 * z(95)),
      burn: a.perf.burn * (1 + 0.03 * z(96)),
      use: a.perf.use * (1 + 0.025 * z(97)),
    };
    if (!a.me) {
      a.cfg = {
        ...a.cfg,
        rotation: a.cfg.rotation * (0.85 + 0.15 * u(98)),
        tireStints: 1 + Math.floor(3 * u(99)),
      };
      if (a.v.f1) a.stopFraction = 0.37 + 0.2 * u(104);
      a.margin = Math.floor(3 * u(100));
      a.bias += 0.3 * z(101);
    }
  }
}
export function jitter(s, a, pit) {
  const u = draw(s.seed, a.stops + 1, a.id, 102);
  const residual =
    a.stopsSample?.[Math.floor(u * a.stopsSample.length)] ??
    (u - 0.5) * (a.v.f1 ? 1.4 : 5);
  pit.stationary = Math.max(0, pit.stationary + residual);
  pit.loss = pit.transit + pit.stationary;
}
