// Stateless draws prevent a pit choice from shifting all subsequent random numbers.
export function draw(seed, lap, id, channel) {
  let x =
    (seed ^
      Math.imul(lap + 1, 0x9e3779b9) ^
      Math.imul(id + 1, 0x85ebca6b) ^
      Math.imul(channel + 1, 0xc2b2ae35)) >>>
    0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export const controls = {
  green: { label: "Green flag", burn: 1, wear: 1, transit: 1, slow: 0 },
  SC: {
    label: "Safety car",
    burn: 0.55,
    wear: 0.42,
    transit: 0.42,
    slow: 0.56,
  },
  VSC: {
    label: "Virtual safety car",
    burn: 0.69,
    wear: 0.62,
    transit: 0.62,
    slow: 0.36,
  },
  FCY: {
    label: "Full-course yellow",
    burn: 0.61,
    wear: 0.5,
    transit: 0.51,
    slow: 0.47,
  },
};
export const cumulative = (p, n) => 1 - (1 - p) ** n;
const clamp = (x) => Math.max(0, Math.min(1, x));
export const defaults = {
  rain: 0.35,
  early: 5,
  late: 12,
  intensity: 0.68,
  duration: 7,
  wet: 0,
  temp: 35,
  drain: 0.085,
  hazard: 0.018,
  kind: "mixed",
  length: 3,
};

export function initialWeather(config) {
  const cfg = { ...defaults, ...config };
  const {
    rain,
    early,
    late,
    intensity,
    duration,
    wet,
    temp,
    drain,
    hazard,
    kind,
    length,
  } = cfg;
  for (const [x, lo, hi] of [
    [rain, 0, 1],
    [early, 1, 150],
    [late, early, 150],
    [intensity, 0.1, 1],
    [duration, 1, 150],
    [wet, 0, 1],
    [temp, 5, 65],
    [drain, 0.01, 0.3],
    [hazard, 0, 1],
    [length, 1, 15],
  ]) {
    if (!Number.isFinite(x) || x < lo || x > hi)
      throw new Error("Check rain window, track and caution settings.");
  }
  if (
    ![early, late, duration, length].every(Number.isInteger) ||
    !["mixed", "VSC", "SC", "FCY"].includes(kind)
  )
    throw new Error("Invalid event settings.");
  return {
    cfg,
    n: 0,
    wet,
    temp: temp - 8 * wet,
    rain: 0,
    started: 0,
    flag: "green",
    left: 0,
    restart: false,
  };
}

// A single shower has uniform onset conditional on occurring. Update the
// forecast given all dry observations so far. n is the last observed step.
export function forecast(w) {
  const { early, late, rain, duration } = w.cfg;
  if (w.started)
    return {
      prob: 0,
      first: 0,
      last: 0,
      active: Math.max(0, w.started + duration - 1 - w.n),
    };
  const first = Math.max(w.n + 1, early),
    last = late;
  const pending = (rain * Math.max(0, last - first + 1)) / (late - early + 1);
  return {
    prob: pending ? pending / (1 - rain + pending) : 0,
    first,
    last,
    active: 0,
  };
}
export function wetStep(wet, intensity, cfg) {
  return clamp(
    wet +
      0.24 * intensity * (1 - 0.46 * wet) -
      cfg.drain * (1 + 0.012 * (cfg.temp - 35)) * (1 - 0.8 * intensity),
  );
}

// Rain is observed over the lap. The new control signal applies at the
// following decision line, so the player knows the price of pitting now.
export function evolve(w, seed) {
  const cfg = w.cfg,
    n = w.n + 1,
    f = forecast(w);
  const start =
    w.onset !== undefined
      ? n === w.onset
      : n >= f.first &&
        n <= f.last &&
        draw(seed, n, 0, 21) < f.prob / (f.last - f.first + 1);
  const started = w.started || (start ? n : 0);
  const rain = started && n < started + cfg.duration ? cfg.intensity : 0;
  const wet = wetStep(w.wet, rain, cfg);
  let left = Math.max(0, w.left - 1),
    flag = left ? w.flag : "green";
  if (w.flag === "green" && draw(seed, n, 0, 22) < cfg.hazard) {
    flag =
      cfg.kind === "mixed"
        ? ["SC", "VSC", "FCY"][Math.floor(draw(seed, n, 0, 23) * 3)]
        : cfg.kind;
    left = cfg.length;
  }
  return {
    ...w,
    n,
    rain,
    started,
    wet,
    temp: cfg.temp - 8 * wet,
    flag,
    left,
    restart: w.flag !== "green" && !left,
  };
}
export function stateName(w) {
  if (w.rain >= 0.75) return "Heavy rain";
  if (w.rain) return w.wet >= 0.32 ? "Steady rain" : "Light rain";
  if (w.wet < 0.01) return "Dry";
  return w.started ? "Drying" : "Damp";
}
export function lapConditions(w, next) {
  return {
    ...controls[w.flag],
    flag: w.flag,
    restart: w.restart,
    wet: (w.wet + next.wet) / 2,
    temp: (w.temp + next.temp) / 2,
  };
}
export function opportunity(w, n, transit) {
  const cfg = w.cfg;
  const fraction =
    cfg.kind === "mixed"
      ? (0.42 + 0.62 + 0.51) / 3
      : controls[cfg.kind].transit;
  const chance = cumulative(cfg.hazard, n);
  return { chance, saving: chance * transit * (1 - fraction) };
}
