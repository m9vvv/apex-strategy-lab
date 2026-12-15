import { fuelAfter, fuelPenalty } from "./fuel.js";
import { pitLoss } from "./pitstops.js";
import { tireAt, compounds } from "./tires.js";

export const limits = {
  laps: [3, 150, 1],
  base: [20, 600, 0.01],
  fuel: [0.1, 250, 0.01],
  burn: [0.01, 10, 0.01],
  weight: [0, 0.2, 0.001],
  transit: [0, 120, 0.1],
  service: [0, 60, 0.1],
  severity: [0.1, 3, 0.01],
  S: [0, 4, 1],
  M: [0, 4, 1],
  H: [0, 4, 1],
};
export function validateRace(r) {
  for (const [key, [min, max, step]] of Object.entries(limits)) {
    if (
      !Number.isFinite(r[key]) ||
      r[key] < min ||
      r[key] > max ||
      (step === 1 && !Number.isInteger(r[key]))
    )
      throw new Error(`Check ${key} (${min}–${max}).`);
  }
  if (!Number.isInteger(r.done) || r.done < 0 || r.done >= r.laps)
    throw new Error("Distance must exceed laps completed.");
  if (r.done && tireAt("M", r.done, r.severity).condition <= 0)
    throw new Error(
      "Degradation would exhaust the starting medium before this scenario. Reduce it.",
    );
  if (fuelAfter(r, r.laps - r.done) < -1e-8)
    throw new Error(
      `Not enough fuel. Set at least ${((r.laps - r.done) * r.burn).toFixed(2)} kg or reduce consumption or distance.`,
    );
}
export function legalSequence(r, codes) {
  return (
    (!r.done || codes[0] === "M") &&
    (!r.rule || new Set(codes).size >= 2) &&
    compounds.every((c) => codes.filter((x) => x === c).length <= r[c])
  );
}
export function simulate(r, plan) {
  validateRace(r);
  const { codes, stops } = plan;
  if (
    !Array.isArray(codes) ||
    !Array.isArray(stops) ||
    codes.length !== stops.length + 1 ||
    stops.length > 3 ||
    codes.some((c) => !compounds.includes(c))
  )
    throw new Error("Choose a compound for each stint.");
  if (!legalSequence(r, codes))
    throw new Error(
      "Check available sets, starting tire and the two-compound rule.",
    );
  if (
    stops.some(
      (n, i) =>
        !Number.isInteger(n) ||
        n >= r.laps ||
        n < (i ? stops[i - 1] + 1 : Math.max(1, r.done)),
    )
  )
    throw new Error(
      `Pit laps must increase from ${r.done || 1} to ${r.laps - 1}.`,
    );
  const rows = [],
    totals = { base: 0, fuel: 0, tires: 0, pits: 0 };
  let stint = 0,
    age = r.done,
    time = 0;
  for (let lap = r.done + 1; lap <= r.laps; lap++) {
    const pit = stops[stint] === lap - 1;
    if (pit) {
      stint++;
      age = 0;
    }
    const code = codes[stint],
      tire = tireAt(code, age, r.severity).penalty;
    const condition = tireAt(code, ++age, r.severity).condition;
    if (condition <= 0)
      throw new Error(
        `Tire exhausted on lap ${lap}. Shorten stint ${stint + 1} or reduce degradation.`,
      );
    const n = lap - r.done,
      fuel = fuelPenalty(r, n),
      loss = pit ? pitLoss(r) : 0;
    const pace = r.base + tire + fuel;
    time += pace + loss;
    totals.base += r.base;
    totals.tires += tire;
    totals.fuel += fuel;
    totals.pits += loss;
    rows.push({
      lap,
      pace,
      lapTime: pace + loss,
      time,
      condition,
      code,
      remaining: Math.max(0, fuelAfter(r, n)),
    });
  }
  return { ...plan, rows, time, totals, finish: rows.at(-1) };
}
