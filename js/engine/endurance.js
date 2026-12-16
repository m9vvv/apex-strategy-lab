import { jitter } from "./uncertainty.js";
import { gridEntries, sameClass, encounters } from "./multiclass.js";
import { references } from "./history.js";
import {
  clamp,
  vehicle,
  tune,
  settings,
  verify,
  defaultTune,
} from "./vehicle.js";
import { draw } from "./conditions.js";
import { circuits } from "../data/circuits.js";
import { surface } from "./tires.js";

export const modes4 = {
  normal: [1, 1, 0],
  push: [1.045, 1.15, -0.38],
  save: [0.936, 0.95, 0.72],
  protect: [0.99, 0.84, 0.44],
};
const wet = (t) => ["I", "W", "Wet"].includes(t);
const dryCode = (v) => (v.f1 ? "H" : "Slick");
const sum = (a) => a.reduce((s, x) => s + x, 0);
export function conditions(s, time = s.time) {
  if (time < s.observeUntil) return s.observed;
  const c = s.c,
    hour = (c.start + time / 3600) % 24;
  const sun = Math.cos(((hour - 14) * Math.PI) / 12);
  const slot = Math.floor(time / 120);
  const caution = [slot, slot - 1].some(
    (i) =>
      i >= 0 &&
      (i === s.knownSlot
        ? s.carryCaution
        : draw(s.seed, i, 0, 72) < c.hazard / 100),
  );
  const block = Math.floor(time / 3600);
  const rain = block === s.currentRain?.block ? s.currentRain : null;
  const onset =
    rain?.onset ?? block * 3600 + draw(s.seed, block, 0, 73) * 2200 + 200;
  const dt = time - onset;
  const shower = rain
    ? Number.isFinite(onset)
    : draw(s.seed, block, 0, 74) < c.rain / 100;
  const peak = rain?.peak ?? 0.48 + draw(s.seed, block, 0, 75) * 0.52;
  const water = shower
    ? clamp(Math.min(dt / 440, (1450 - dt) / 650), 0, 1) * peak
    : 0;
  const damp =
    c.scenario === "damp" ? clamp(1 - (time - s.startTime) / 1050, 0, 1) : 0;
  const sectors = [0.08, 0.45, 0.62].map((w) => Math.max(w * damp, water));
  const moisture = sum(sectors) / 3;
  return {
    hour,
    night: hour < 6 || hour >= 19,
    temp: clamp(c.temp - 7 * (1 - sun) - 8 * moisture, 4, 65),
    sectors,
    moisture,
    rainAge: water > 0 ? dt : null,
    water,
    caution,
    flag: caution ? (s.v.f1 ? "VSC" : s.v.wec ? "FCY" : "SC") : "Green",
  };
}
export function createSession(c) {
  const p = references.find((p) => p.id === c.id);
  if (!p) throw Error("Unknown vehicle or season.");
  const v = vehicle(p);
  verify(c, v);
  const cars = [];
  for (const [id, { me, model, slot }] of gridEntries(c, p).entries()) {
    const spec = me ? v : vehicle(model);
    const cfg = me
      ? c
      : {
          ...settings(model),
          hours: c.hours,
          drivers: c.drivers,
          rotation: c.rotation,
          limit: c.limit,
          sets: c.sets,
          overlap: c.overlap,
          reserve: c.reserve,
        };
    const perf = tune(spec, me ? c.tune : defaultTune);
    perf.burn *= cfg.burn / spec.burn;
    if (spec.energy) perf.use *= cfg.use / spec.use;
    const offset = id * 0.44;
    cars.push({
      id,
      me,
      slot,
      v: spec,
      cfg,
      perf,
      offset,
      time: offset,
      lap: 0,
      code: cfg.compound,
      age: 0,
      life: 100,
      heat: 0,
      temp: null,
      fuel: cfg.initial,
      energy: cfg.energy,
      sets: cfg.sets - 1,
      used: [cfg.compound],
      driver: 0,
      duties: [],
      drive: 0,
      stops: 0,
      tireRuns: 0,
      bias: me ? 0 : (draw(c.seed, 0, id, 21) - 0.5) * 0.7,
      rows: [],
      pending: null,
      finished: false,
    });
  }
  const s = {
    c,
    v,
    cars,
    playerId: cars.findIndex((a) => a.me),
    seed: c.seed,
    limit: c.hours * 3600,
    laps: v.f1 ? circuits[p.track].laps : 0,
    time: 0,
    flagAt: null,
    done: false,
    startTime: 0,
    events: [],
  };
  if (c.scenario) {
    const road = c.scenario === "road";
    s.startTime = s.time = road ? 9300 : 8100;
    for (const car of cars) {
      car.lap = road ? 74 : 85;
      if (sameClass(car, you(s))) {
        car.time =
          s.startTime +
          (road ? [0, 2.2, 6, 9] : [0, 1.7, 3.2, 4.3])[car.slot - 1];
      } else {
        car.lap = Math.floor((car.lap * p.median) / car.v.p.median);
        car.time = s.startTime - (car.id + 1) * 2;
      }
      car.offset = car.time;
      car.fuel = car.me
        ? road
          ? 15.6
          : car.perf.burn * 5
        : car.cfg.capacity * (car.id === 0 ? 1 : 0.54);
      car.energy = (car.cfg.energy * car.fuel) / car.cfg.capacity;
      car.age = car.me ? (road ? 28 : 50) : car.id === 0 ? 0 : 18;
      car.life = car.me ? (road ? 65 : 22) : car.id === 0 ? 100 : 76;
      car.drive = car.id ? 2550 : 0;
      car.stops = road ? 2 : 1;
    }
    s.time = you(s).time;
  }
  return s;
}
export const you = (s) => s.cars[s.playerId];
export const order = (s) =>
  [...s.cars].sort(
    (a, b) =>
      Number(!!a.dnf) - Number(!!b.dnf) || b.lap - a.lap || a.time - b.time,
  );
export const classOrder = (s, car = you(s)) =>
  order(s).filter((b) => sameClass(b, car));
export const classRank = (s, car = you(s)) =>
  classOrder(s, car).findIndex((b) => b.id === car.id) + 1;
export const rank = (s) => order(s).findIndex((x) => x.me) + 1;
export function copySession(s, forecast = false) {
  return {
    ...s,
    events: forecast ? [] : [...s.events],
    forecast,
    cars: s.cars.map((a) => ({
      ...a,
      rows: forecast ? [] : [...a.rows],
      duties: [...a.duties],
      used: [...a.used],
    })),
  };
}
export function range(a) {
  return Math.max(
    0,
    Math.floor(
      Math.min(
        (a.fuel - a.cfg.reserve) / a.perf.burn,
        a.perf.use ? a.energy / a.perf.use : Infinity,
      ) + 1e-8,
    ),
  );
}
export function remaining(s, a) {
  if (s.flagAt !== null) return 1;
  if (s.laps) return s.laps - a.lap;
  return Math.max(1, Math.ceil((s.limit - a.time) / a.v.p.median) + 1);
}
export function duty(a, driver, end = a.time) {
  const since = end - 21600;
  let total = 0;
  for (const d of a.duties)
    if (d.driver === driver)
      total += Math.max(0, d.end - Math.max(d.start, since));
  if (a.driver === driver) total += Math.min(a.drive, 21600);
  return total;
}
function relief(a) {
  const options = Array.from({ length: a.cfg.drivers }, (_, i) => i).filter(
    (i) => i !== a.driver,
  );
  return options.sort((i, j) => duty(a, i) - duty(a, j))[0];
}
const legalDry = (a) => a.used.some(wet) || new Set(a.used).size >= 2;
function bestTire(a, w) {
  if (a.v.f1)
    return w > 0.72 ? "W" : w > 0.24 ? "I" : a.code === "H" ? "M" : "H";
  return w > 0.43 ? "Wet" : "Slick";
}
function gapToCar(s, a) {
  let nearest = Infinity;
  for (const other of s.cars) {
    if (a === other || other.finished || !sameClass(a, other)) continue;
    const dt = a.time - other.time;
    // Most recent crossing or the already scheduled end of the preceding lap.
    const ahead = other.pending?.end <= a.time ? other.pending.end : other.time;
    if (dt >= 0 && a.time - ahead < nearest) nearest = a.time - ahead;
  }
  return nearest;
}
export function pitPlan(s, a = you(s), force = false) {
  if (!a.lap) return {};
  const { cfg, v, perf } = a;
  const left = remaining(s, a),
    n = range(a);
  const w = conditions(s, a.time).moisture,
    target = bestTire(a, w);
  const weather =
    wet(target) !== wet(a.code) || (wet(target) && target !== a.code);
  const changeDriver =
    !v.f1 &&
    (a.drive >= cfg.rotation * 60 ||
      duty(a, a.driver) + v.p.median * 1.9 >= cfg.limit * 60);
  const rule =
    v.f1 &&
    !legalDry(a) &&
    left <= Math.ceil((a.stopFraction ?? 0.47) * s.laps);
  const wear = a.life < perf.wear * 2.8 || (a.life < 18 && left > 7);
  const refuel = !v.f1 && n < 1 + (a.margin ?? 0) && n < left;
  if (!force && !rule && !changeDriver && !wear && !refuel && !weather)
    return {};
  const plan = {};
  if (!v.f1) {
    const tank = Math.min(
      cfg.capacity,
      Math.max(a.fuel, left * perf.burn * 1.025 + cfg.reserve),
    );
    plan.add = tank - a.fuel;
    if (cfg.energy)
      plan.charge = Math.min(
        cfg.energy - a.energy,
        Math.max(0, left * perf.use * 1.03 - a.energy),
      );
    if (
      changeDriver ||
      a.drive +
        Math.min(left, Math.max(1, n + plan.add / perf.burn)) * v.p.median >
        cfg.rotation * 60
    )
      plan.driver = relief(a);
  }
  if (
    (weather ||
      wear ||
      rule ||
      (force && v.f1) ||
      a.tireRuns + 1 >= cfg.tireStints ||
      a.life < perf.wear * Math.min(left, v.range) * 1.26) &&
    (wet(target) || a.sets > 0)
  )
    plan.tire = target;
  return plan;
}
export function service(a, plan, env) {
  const { v, cfg } = a;
  const add = plan.add ?? 0,
    charge = plan.charge ?? 0,
    repair = plan.repair ?? 0;
  const swap = plan.driver != null && plan.driver !== a.driver;
  const pit = !!(add || charge || plan.tire || swap || repair);
  if (pit && !a.lap) throw Error("Complete the opening lap before pitting.");
  if (v.f1 && (add || charge || swap))
    throw Error("F1 prohibits refueling and driver swaps.");
  if (!Number.isFinite(add) || add < 0 || a.fuel + add > cfg.capacity + 1e-6)
    throw Error("Reduce fuel to fit the tank.");
  if (
    !Number.isFinite(charge) ||
    charge < 0 ||
    a.energy + charge > cfg.energy + 1e-6
  )
    throw Error("Stint energy exceeds the limit.");
  if (!Number.isFinite(repair) || repair < 0 || repair > 300)
    throw Error("Check repair duration.");
  if (
    swap &&
    (!Number.isInteger(plan.driver) ||
      plan.driver < 0 ||
      plan.driver >= cfg.drivers)
  )
    throw Error("Choose an available driver.");
  if (
    plan.tire &&
    (!v.compounds.includes(plan.tire) || (!wet(plan.tire) && a.sets <= 0))
  )
    throw Error("No legal set available.");
  const pumping = add
    ? Math.max(add / cfg.rate, ((v.bop?.minFill ?? 0) * add) / cfg.capacity)
    : 0;
  const energyTime = charge ? (charge / cfg.energy) * (v.wec ? 38 : 40) : 0;
  const fill =
    Math.max(pumping, energyTime) + (add || charge ? (v.bop?.dock ?? 0) : 0);
  const rubber = plan.tire ? cfg.service : 0;
  const stationary =
    Math.max(
      swap ? 22 : 0,
      cfg.overlap ? Math.max(fill, rubber) : fill + rubber,
    ) + repair;
  const transit = pit
    ? env.caution
      ? cfg.scenario === "road"
        ? 14
        : cfg.lane * (v.wec ? 0.55 : 0.43)
      : cfg.lane
    : 0;
  return {
    pit,
    swap,
    add,
    charge,
    fill,
    rubber,
    stationary,
    transit,
    loss: transit + stationary,
  };
}
function tireEffect(a, code, env, mode, fresh, mass) {
  const { v, perf } = a;
  const rain = wet(code);
  const target = rain ? 70 : v.f1 ? 100 : 88;
  const start =
    fresh || a.temp == null ? (v.f1 ? target - 18 : env.temp + 6) : a.temp;
  const life = fresh ? 100 : a.life;
  const desired =
    target +
    0.38 * (env.temp - 32) +
    (mode === "push" ? 6 : mode === "protect" ? -5 : 0) +
    (rain ? 16 * (1 - env.moisture) : -17 * env.moisture) -
    (env.caution ? 22 : 0);
  const temp = start + clamp(0.58 * perf.warm, 0.35, 0.82) * (desired - start);
  const warm =
    (Math.max(0, target - (start + temp) / 2) / 30) ** 2 * (v.f1 ? 1.1 : 0.91);
  const heat =
    (fresh ? 0 : a.heat) + 0.003 * Math.max(0, temp - target - 7) ** 2;
  const compound = {
    S: 1.55,
    M: 1,
    H: 0.73,
    I: 1.12,
    W: 1.18,
    Slick: 1,
    Wet: 1.22,
  }[code];
  const wear =
    perf.wear *
    modes4[mode][1] *
    compound *
    (env.caution ? 0.55 : 1) *
    (1 + 0.003 * (mass - v.fuel / 2)) *
    (1 + 0.006 * (env.temp - 32) + 0.02 * Math.max(0, temp - target - 4)) *
    (rain ? 1 + 1.8 * (1 - env.moisture) : 1);
  const worn = (100 - life) / 100;
  const degrade =
    (0.9 + v.trend * 5) * worn +
    1.21 * worn * worn +
    30 * Math.max(0, worn - 0.74) ** 2;
  const weather =
    sum(env.sectors.map((x) => surface(code === "Wet" ? "W" : code, x))) / 3;
  const penalty =
    { S: -0.82, M: 0, H: 0.45, Slick: 0, I: 0.65, W: 1.2, Wet: 0.75 }[code] +
    warm +
    heat +
    degrade +
    weather;
  return { life: life - wear, temp, heat, penalty, warm, degrade, weather };
}
function schedule(s, a, action) {
  const { v, perf, cfg } = a,
    lap = a.lap + 1;
  const env = conditions(s, a.time),
    plan = action ?? pitPlan(s, a),
    pit = service(a, plan, env);
  if (pit.pit && a.noise) jitter(s, a, pit);
  let mode = plan.mode ?? "normal";
  if (!Object.hasOwn(modes4, mode)) throw Error("Unknown pace mode.");
  if (!plan.mode && v.f1 && a.fuel < cfg.reserve + perf.burn * remaining(s, a))
    mode = "save";
  const driver = plan.driver ?? a.driver,
    code = plan.tire || a.code;
  const use =
    modes4[mode][0] * (env.caution ? 0.62 : 1) * (1 - 0.09 * env.moisture);
  const burn = perf.burn * use,
    spent = perf.use * use;
  const fuel = a.fuel + pit.add - burn,
    energy = a.energy + pit.charge - spent;
  if (fuel < -1e-6)
    throw Error(
      v.f1
        ? "Not enough fuel. Save fuel or restart with more."
        : "Insufficient fuel. Add fuel before leaving the pits.",
    );
  if (energy < -1e-6)
    throw Error("Stint energy exhausted. Replenish at this stop.");
  if (v.f1 && lap === s.laps && !legalDry(a) && code === a.code)
    throw Error("Use a second dry compound on the final lap.");
  const mass = fuel + burn / 2;
  const tire = tireEffect(a, code, env, mode, !!plan.tire, mass);
  if (tire.life <= 0) throw Error("Tires exhausted. Choose a fresh set.");
  const gap = gapToCar(s, a);
  let traffic =
    gap < 2 && !pit.pit && !env.caution ? (1 - gap / 2) * perf.dirty : 0;
  const massLoss = (mass - v.fuel / 2) * v.weight;
  const noise = (draw(s.seed, lap, a.id, 16) - 0.5) * 0.58 * (a.noise ?? 1);
  const evolution =
    (s.evolution ?? 0) * Math.min(1, s.laps ? lap / s.laps : a.time / s.limit);
  traffic *= a.trafficScale ?? 1;
  let pace =
    (v.p.median +
      perf.delta +
      massLoss +
      tire.penalty -
      0.55 +
      traffic +
      a.bias +
      driver * 0.085 +
      noise +
      evolution +
      modes4[mode][2] +
      (env.night ? 0.28 : 0)) *
    (env.caution ? 1.48 : 1);
  const hits =
    env.caution || !s.c.classes ? [] : encounters(s, a, pace, pit.loss);
  const passing =
    hits.reduce((cost, x) => cost + x.cost, 0) * (a.trafficScale ?? 1);
  pace += passing;
  traffic += passing;
  const end = a.time + pace + pit.loss;
  const drive = (pit.swap ? 0 : a.drive) + pace + pit.transit;
  if (!v.f1 && duty(a, driver) + pace + pit.transit > cfg.limit * 60 + 1e-6)
    throw Error("Driver time limit. Change driver.");
  return {
    end,
    lap,
    driver,
    drive,
    code,
    age: plan.tire ? 1 : a.age + 1,
    mode,
    pace,
    fuel,
    energy,
    burn,
    spent,
    life: tire.life,
    temp: tire.temp,
    heat: tire.heat,
    lapTime: pace + pit.loss,
    traffic,
    passing,
    hits,
    wearLoss: tire.degrade,
    weather: tire.weather,
    massLoss,
    warm: tire.warm,
    flag: env.flag,
    trackTemp: env.temp,
    fresh: !!plan.tire,
    ...pit,
  };
}
function complete(s, a) {
  const x = a.pending;
  if (x.swap) {
    a.duties.push({ driver: a.driver, start: a.time - a.drive, end: a.time });
    a.duties = a.duties.filter((d) => d.end > x.end - 21600);
  }
  if (x.fresh) {
    a.used.push(x.code);
    if (!wet(x.code)) a.sets--;
  }
  if (x.pit) a.stops++;
  a.tireRuns = x.fresh ? 0 : a.tireRuns + (x.add > 0 || x.charge > 0 ? 1 : 0);
  if (!s.forecast) a.rows.push(x);
  for (const k of [
    "lap",
    "driver",
    "drive",
    "code",
    "age",
    "life",
    "temp",
    "fuel",
    "energy",
    "heat",
  ])
    a[k] = x[k];
  a.time = x.end;
  a.pending = null;
  if (
    s.flagAt === null &&
    (s.laps ? x.lap >= s.laps : x.end >= s.limit) &&
    s.cars.every((b) => b.dnf || b === a || b.lap < x.lap)
  )
    s.flagAt = x.end;
  if (s.flagAt !== null && a.time >= s.flagAt) a.finished = true;
}
function queue(s, a, action) {
  try {
    a.pending = schedule(s, a, action);
  } catch (err) {
    if (action != null) throw err;
    // If a scheduled stop conflicts with a limit, attempt a legal recovery.
    const safe = pitPlan(s, a, true);
    if (a.lap) {
      if (!a.v.f1) {
        safe.driver = relief(a);
        safe.add = a.cfg.capacity - a.fuel;
        safe.charge = a.cfg.energy - a.energy;
      }
      if (a.sets > 0) safe.tire = dryCode(a.v);
    }
    safe.mode = "save";
    try {
      a.pending = schedule(s, a, safe);
    } catch {
      if (a.me) throw err;
      a.finished = true;
      a.dnf = err.message;
    }
  }
}
// Mutates a private session. Schedule decisions only when a car reaches the
// line, and finish every runner at its first crossing after the leader.
export function advanceLap(s, action = null) {
  if (s.done) throw Error("Race complete.");
  const me = you(s);
  queue(s, me, action);
  const row = me.pending;
  for (const a of s.cars) if (!a.finished && !a.pending) queue(s, a, null);
  for (;;) {
    let first = null;
    for (const a of s.cars)
      if (a.pending && (!first || a.pending.end < first.pending.end)) first = a;
    if (!first) break;
    complete(s, first);
    if (first.me) {
      if (!first.finished) break;
      s.done = true;
    } else if (!first.finished) queue(s, first, null);
  }
  s.time = me.time;
  if (!s.forecast && (row.pit || s.done || row.flag !== me.rows.at(-2)?.flag)) {
    s.events.unshift({
      lap: me.lap,
      flag: row.flag,
      loss: row.loss,
      driver: row.driver,
      add: row.add,
      code: row.code,
    });
  }
  return row;
}
export function scenario(kind) {
  const road = kind === "road";
  const p = references.find(
    (x) =>
      x.year === "2026" &&
      x.track === 4 &&
      x.category === (road ? "GTP" : "GTDPRO"),
  );
  const c = settings(p);
  return {
    ...c,
    scenario: kind,
    classes: road
      ? { GTP: 4, LMP2: 1, GTDPRO: 1, GTD: 2 }
      : { GTP: 2, LMP2: 1, GTDPRO: 4, GTD: 1 },
    position: road ? 2 : 3,
    hours: road ? 6 : 160 / 60,
    ...(road
      ? {
          capacity: 90,
          initial: 90,
          burn: 2.6,
          rate: 2.5,
          lane: 38,
          hazard: 100 * (1 - 0.82 ** 0.25),
        }
      : { rain: 55 }),
  };
}
