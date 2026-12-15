export const tires = {
  S: {
    name: "Soft",
    offset: -0.9,
    linear: 0.051,
    quadratic: 0.0023,
    wear: 4.0,
    warm: 0.45,
  },
  M: {
    name: "Medium",
    offset: 0,
    linear: 0.032,
    quadratic: 0.00098,
    wear: 42 / 18,
    warm: 0.85,
  },
  H: {
    name: "Hard",
    offset: 0.45,
    linear: 0.022,
    quadratic: 0.00052,
    wear: 1.72,
    warm: 1.35,
  },
};
export const compounds = Object.keys(tires);

// Effective age scales with circuit severity. The cliff begins at 75% wear.
export function tireAt(code, age, severity, load = age) {
  const t = tires[code],
    x = load * severity,
    wear = x * t.wear;
  const degradation =
    t.linear * x + t.quadratic * x * x + 0.006 * Math.max(0, wear - 75) ** 2;
  const warm = t.warm * (age === 0 ? 1 : age === 1 ? 0.3 : 0);
  return {
    condition: 100 - wear < 1e-9 ? 0 : 100 - wear,
    degradation,
    warm,
    penalty: t.offset + degradation + warm,
  };
}

// Keep the dry search domain separate from the live wet-weather stock.
tires.I = {
  name: "Intermediate",
  offset: 0.65,
  linear: 0.033,
  quadratic: 0.001,
  wear: 2.65,
  warm: 0.6,
};
tires.W = {
  name: "Wet",
  offset: 1.25,
  linear: 0.028,
  quadratic: 0.0009,
  wear: 2.25,
  warm: 0.7,
};
export const allCodes = [...compounds, "I", "W"];
export const optimum = { S: 98, M: 100, H: 103, I: 78, W: 66 };
export function surface(code, w) {
  const mismatch =
    code === "W"
      ? 17 * (1 - w) ** 2
      : code === "I"
        ? 20 * (w - 0.43) ** 2
        : 27 * w * w;
  return 5 * w + mismatch;
}
export function crossover(w) {
  return ["M", "I", "W"].reduce((a, b) =>
    surface(b, w) + tires[b].offset < surface(a, w) + tires[a].offset ? b : a,
  );
}

// Treat physical wear, permanent heat damage and reversible temperature
// loss separately. Initial fit deficit produces the reference cold penalty.
export function response(code, age, car, env, mode, meanMass) {
  const target = optimum[code];
  const start = age ? (car.temperature ?? target) : target - 20;
  const weatherTire = code === "W" || code === "I";
  const error = weatherTire
    ? Math.max(0, (code === "I" ? 0.32 : 0.6) - env.wet)
    : env.wet;
  const equilibrium =
    target +
    0.42 * (env.temp - 35) +
    (mode === "push"
      ? 8
      : mode === "preserve"
        ? -5
        : mode === "save"
          ? -3
          : 0) +
    (weatherTire ? 30 * error : -16 * env.wet) -
    28 * (1 - env.wear);
  const temperature = start + 0.55 * (equilibrium - start);
  const cold = tires[code].warm * (Math.max(0, target - start) / 20) ** 2;
  const hot = 0.009 * Math.max(0, start - target - 4) ** 2;
  const damage = age ? (car.damage ?? 0) : 0;
  const heat = damage + 0.002 * Math.max(0, temperature - target - 7) ** 2;
  const factor =
    (1 + 0.0015 * (meanMass - 50)) *
    (1 + 0.006 * (env.temp - 35)) *
    (1 + (weatherTire ? 2 * error : 0));
  return { temperature, cold, hot, damage, heat, factor };
}
