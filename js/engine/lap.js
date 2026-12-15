import { tireAt } from "./tires.js";
import { fuelPenalty, fuelAfter } from "./fuel.js";
import { pitLoss } from "./pitstops.js";

export const modes = {
  balanced: { label: "Balanced", seconds: 0, burn: 1, wear: 1 },
  push: { label: "Push", seconds: -0.45, burn: 1.06, wear: 1.16 },
  save: { label: "Save fuel", seconds: 0.65, burn: 0.92, wear: 0.94 },
  preserve: { label: "Preserve tires", seconds: 0.48, burn: 0.98, wear: 0.82 },
};

// Physical age determines warm-up. Accumulated equivalent laps determine wear.
// Recompute from mass entering this lap so mid-stint mode changes are local.
export function driveLap(r, car, lap, change = null, mode = "balanced") {
  const m = modes[mode];
  if (!Object.hasOwn(modes, mode)) throw new Error("Choose a valid pace.");
  const code = change || car.code;
  const age = change ? 0 : car.age,
    load = change ? 0 : car.load;
  const burn = r.burn * m.burn;
  const tank = { fuel: car.remaining, burn, weight: r.weight };
  const remaining = fuelAfter(tank, 1);
  if (remaining < -1e-8) throw new Error("Insufficient fuel. Try Save fuel.");
  const mass = fuelPenalty(tank, 1);
  const start = tireAt(code, age, r.severity, load);
  const end = tireAt(code, age + 1, r.severity, load + m.wear);
  if (end.condition <= 1e-9)
    throw new Error(`Tire exhausted on lap ${lap}. Pit or preserve tires.`);
  const loss = change ? pitLoss(r) : 0;
  const driver = (car.bias ?? 0) + m.seconds;
  const evolution =
    (-(r.gains ?? []).reduce((a, b) => a + b, 0) * (lap - 1)) / (r.laps - 1);
  const pace = r.base + evolution + mass + start.penalty + driver;
  return {
    lap,
    code,
    evolution,
    age: age + 1,
    load: load + m.wear,
    mode,
    burn,
    remaining: Math.max(0, remaining),
    condition: end.condition,
    wear: start.condition - end.condition,
    degradation: start.degradation,
    warm: start.warm,
    tire: start.penalty,
    mass,
    driver,
    loss,
    pace,
    traffic: 0,
    lapTime: pace + loss,
  };
}
