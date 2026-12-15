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
