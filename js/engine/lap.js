import { tireAt, response, surface } from "./tires.js";
import { fuelPenalty, fuelAfter } from "./fuel.js";
import { pitLoss } from "./pitstops.js";

export const modes = {
  balanced: { label: "Balanced", seconds: 0, burn: 1, wear: 1 },
  push: { label: "Push", seconds: -0.45, burn: 1.06, wear: 1.16 },
  save: { label: "Save fuel", seconds: 0.65, burn: 0.92, wear: 0.94 },
  preserve: { label: "Preserve tires", seconds: 0.48, burn: 0.98, wear: 0.82 },
};

export function driveLap(
  r,
  car,
  lap,
  change = null,
  mode = "balanced",
  env = null,
) {
  if (!Object.hasOwn(modes, mode)) throw new Error("Choose a valid pace.");
  const m = modes[mode],
    code = change || car.code;
  const age = change ? 0 : car.age,
    load = change ? 0 : car.load;
  const burn = r.burn * m.burn * (env?.burn ?? 1);
  const tank = { fuel: car.remaining, burn, weight: r.weight };
  const remaining = fuelAfter(tank, 1);
  if (remaining < -1e-8) throw new Error("Insufficient fuel. Try Save fuel.");
  const mass = fuelPenalty(tank, 1);
  const t = env
    ? response(code, age, car, env, mode, car.remaining - burn / 2)
    : null;
  const start = tireAt(code, age, r.severity, load);
  const nextLoad = load + m.wear * (env?.wear ?? 1) * (t?.factor ?? 1);
  const end = tireAt(code, age + 1, r.severity, nextLoad);
  if (end.condition <= 1e-9)
    throw new Error(`Tire exhausted on lap ${lap}. Pit or preserve tires.`);
  const loss = change
    ? env
      ? r.transit * env.transit + r.service
      : pitLoss(r)
    : 0;
  const driver = (car.bias ?? 0) + m.seconds;
  const evolution =
    (-(r.gains ?? []).reduce((a, b) => a + b, 0) * (lap - 1)) / (r.laps - 1);
  const warm = t?.cold ?? start.warm;
  const tire = start.penalty - start.warm + warm + (t ? t.hot + t.damage : 0);
  const weather = env ? surface(code, env.wet) : 0;
  const pace = r.base + evolution + mass + tire + driver + weather;
  return {
    lap,
    code,
    evolution,
    age: age + 1,
    load: nextLoad,
    mode,
    burn,
    remaining: Math.max(0, remaining),
    condition: end.condition,
    wear: start.condition - end.condition,
    degradation: start.degradation,
    warm,
    temperature: t?.temperature,
    damage: t?.heat,
    heatLoss: t ? t.hot + t.damage : 0,
    weather,
    wetness: 100 * (env?.wet ?? 0),
    control: 0,
    flag: env?.flag ?? "green",
    tire,
    mass,
    driver,
    loss,
    pace,
    traffic: 0,
    corrected: pace - mass,
    lapTime: pace + loss,
  };
}
