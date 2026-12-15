import { fuelAfter } from "./fuel.js";
import { driveLap } from "./lap.js";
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
  if (
    r.gains !== undefined &&
    (!Array.isArray(r.gains) ||
      r.gains.length !== 3 ||
      r.gains.some((n) => !Number.isFinite(n) || n < 0 || n > 1))
  )
    throw new Error("Set each sector gain between 0 and 1 second.");
  if (r.km !== undefined && (!Number.isFinite(r.km) || r.km < 0.1 || r.km > 50))
    throw new Error("Check the circuit length.");
  if (!Number.isInteger(r.done) || r.done < 0 || r.done >= r.laps)
    throw new Error("Distance must exceed laps completed.");
  if (r.done && tireAt("M", r.done, r.severity).condition <= 0)
    throw new Error(
      "Degradation would exhaust the starting medium before this scenario. Reduce it.",
    );
  if (
    fuelAfter(r.spa ? { ...r, burn: r.burn * 0.92 } : r, r.laps - r.done) <
    -1e-8
  )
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
    time = 0;
  let car = { code: codes[0], age: r.done, load: r.done, remaining: r.fuel };
  for (let lap = r.done + 1; lap <= r.laps; lap++) {
    const change = stops[stint] === lap - 1 ? codes[++stint] : null;
    car = driveLap(r, car, lap, change, r.spa ? "save" : "balanced");
    time += car.lapTime;
    totals.base += r.base + car.evolution;
    totals.tires += car.tire;
    totals.fuel += car.mass;
    totals.pits += car.loss;
    rows.push({ ...car, time });
  }
  return { ...plan, rows, time, totals, finish: rows.at(-1) };
}
