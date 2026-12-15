import {
  draw,
  initialWeather,
  lapConditions,
  evolve,
  controls,
} from "./conditions.js";
import { driveLap } from "./lap.js";
import { simulate } from "./simulation.js";
import {
  tireAt,
  compounds,
  allCodes,
  crossover,
  surface,
  tires,
} from "./tires.js";

const names =
  "ALV BEN CHA DIA ELL FAL GRA HAN ITO JON KIM LEI MOL NOV ORT PAT QIN RUI SEN TAN URB VAN WIL XU".split(
    " ",
  );
// Synthetic passing difficulty in circuit preset order, 0 (open) to 1 (tight).
export const difficulty = [0.66, 0.37, 0.32, 0.4, 0.45, 0.85, 0.48, 0.74];

export function createRace(
  r,
  plans,
  {
    conditions = null,
    grid = 12,
    position = 6,
    reference = 0,
    seed = 42,
    traffic = 1,
    passing = difficulty[r.track],
  } = {},
) {
  if (
    !Number.isInteger(grid) ||
    grid < 2 ||
    grid > 24 ||
    !Number.isInteger(position) ||
    position < 1 ||
    position > grid
  )
    throw new Error(
      "Choose 2–24 cars and a starting position within the field.",
    );
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 999999 ||
    !(traffic >= 0 && traffic <= 2) ||
    !(passing >= 0 && passing <= 1)
  )
    throw new Error("Check seed, traffic and passing difficulty.");
  if (!Number.isInteger(reference) || !plans[reference])
    throw new Error("Create a feasible strategy in the lab first.");
  const pool = plans.map((p) => {
    simulate(r, p);
    return { codes: [...p.codes], stops: [...p.stops] };
  });
  const cars = Array.from({ length: grid }, (_, id) => {
    const me = id === position - 1;
    const ref =
      pool[me ? reference : Math.floor(draw(seed, 0, id, 0) * pool.length)];
    // Vary rival pit windows only when the alternative is feasible.
    let plan = ref;
    if (!me) {
      const trial = {
        codes: ref.codes,
        stops: ref.stops.map(
          (n, i) => n + Math.floor(draw(seed, 0, id, i + 1) * 7) - 3,
        ),
      };
      try {
        simulate(r, trial);
        plan = trial;
      } catch {
        /* keep verified original */
      }
    }
    const code = plan.codes[0],
      offset =
        r.spa && position === 4
          ? [0, 3, 6, ...Array.from({ length: grid }, (_, i) => 17 + 4 * i)][id]
          : id * (r.done ? 1.15 : 0.38);
    return {
      id,
      me,
      name: me ? "YOU" : names[id],
      plan,
      bias: me
        ? 0
        : (id - position + 1) * 0.046 + (draw(seed, 0, id, 6) - 0.5) * 0.68,
      offset,
      time: offset,
      code,
      age: r.done,
      load: r.done,
      remaining: r.fuel,
      condition: tireAt(code, r.done, r.severity).condition,
      used: [code],
      rows: [],
    };
  });
  return {
    r: { ...r, ...(conditions ? { I: 3, W: 3 } : {}) },
    weather: conditions ? initialWeather(conditions) : null,
    retired: [],
    seed,
    traffic,
    passing,
    lap: r.done,
    cars,
    events: [],
    start: position,
  };
}
export const player = (s) => s.cars.find((c) => c.me);
export const place = (s) => s.cars.findIndex((c) => c.me) + 1;
export const stock = (s, code) =>
  s.r[code] - player(s).used.filter((c) => c === code).length;
export const nextPit = (c, lap) => c.plan.stops.find((n) => n >= lap);

function checkChoice(s, change) {
  const c = player(s);
  if (change) {
    if (!s.lap) throw new Error("Complete a lap before pitting.");
    if (
      !(s.weather ? allCodes : compounds).includes(change) ||
      stock(s, change) < 1
    )
      throw new Error("No fresh set available.");
  }
  if (
    s.r.rule &&
    new Set(change ? [...c.used, change] : c.used).size < 2 &&
    s.lap === s.r.laps - 1
  )
    throw new Error(
      "Pit for a different compound to meet the two-compound rule.",
    );
}

// Resolve only the non-pitting group, from front to back. An attacker may
// clear one original rival but cannot jump a queue or pass a car twice.
function resolve(s, field) {
  const order = [];
  for (const item of field) {
    const { car, row } = item;
    const ahead = order.at(-1);
    if (!ahead) {
      order.push(item);
      continue;
    }
    const gap = car.time - ahead.car.time;
    const dirty =
      s.traffic * (0.22 + 0.32 * s.passing) * Math.max(0, 1 - gap / 1.6);
    item.end += dirty;
    row.dirty = dirty;
    const advantage = ahead.row.pace - row.pace - dirty;
    const chance =
      (1 - s.passing) * (1 - Math.exp(-Math.max(0, advantage) / 0.55));
    const barrier = order.at(-2)?.end ?? -Infinity;
    const passed =
      item.end < ahead.end &&
      !ahead.passedBy &&
      barrier + 0.06 < ahead.end &&
      draw(s.seed, s.lap, car.id, 8) < chance;
    if (passed) {
      item.end = Math.max(item.end, barrier + 0.03);
      ahead.passedBy = car.id + 1;
      order.splice(order.length - 1, 0, item);
    } else {
      item.end = Math.max(item.end, ahead.end + 0.03);
      order.push(item);
    }
  }
}

// Estimate rivals' weather decisions solely from observed wetness.
// Recover from changed pit schedules using stock and actual tire life.
function rivalAction(s, car, env) {
  const scheduled = car.plan.stops.indexOf(s.lap);
  if (!s.weather) return scheduled < 0 ? null : car.plan.codes[scheduled + 1];
  if (!s.lap) return null;
  const fresh = allCodes.filter(
    (c) => s.r[c] > car.used.filter((k) => k === c).length,
  );
  const dry = fresh.filter((c) => compounds.includes(c));
  const w = s.weather.wet,
    best = crossover(w);
  const fallback = dry.includes("H") ? "H" : dry[0];
  const switchTo = best === "M" ? fallback : best;
  const left = s.r.laps - s.lap;
  const changeDue = s.r.rule && new Set(car.used).size === 1 && left === 1;
  if (changeDue) return fresh.find((c) => c !== car.code);
  const planning = car.plan.codes[scheduled + 1];
  const isWet = !compounds.includes(car.code);
  const cost = (c) => tires[c].offset + surface(c, w);
  if (
    fresh.includes(switchTo) &&
    switchTo !== car.code &&
    (isWet || best !== "M") &&
    (cost(car.code) - cost(switchTo)) * Math.min(8, left) >
      s.r.transit * env.transit + s.r.service
  )
    return switchTo;
  const urgent = car.condition < 8 && left > 1;
  const cheap = env.flag !== "green" && car.condition < 38 && left > 4;
  if ((urgent || cheap) && fresh.length)
    return fresh.includes(switchTo) ? switchTo : fresh[0];
  if (
    scheduled >= 0 &&
    !isWet &&
    best === "M" &&
    car.age >= 3 &&
    fresh.includes(planning)
  )
    return planning;
  return null;
}

// The control car sets a common lap delta. Only SC closes existing gaps,
// bounded to avoid an impossible catch-up lap. Service remains stationary.
function neutralize(s, field, env) {
  const lead = s.cars[0].time;
  const delta = s.r.base * (1 + env.slow) + 5 * env.wet;
  for (const item of field) {
    const gap = item.car.time - lead;
    const compress =
      env.flag === "SC" ? Math.min(gap * 0.55, s.r.base * 0.24) : 0;
    const x = item.row;
    x.control = delta - compress - x.pace;
    x.pace += x.control;
    x.lapTime = x.pace + x.loss;
    item.end = item.car.time + x.lapTime;
  }
}

export function step(s, { mode = "balanced", change = null } = {}) {
  if (s.lap >= s.r.laps) throw new Error("Race complete.");
  checkChoice(s, change);
  const lap = s.lap + 1;
  const weather = s.weather ? evolve(s.weather, s.seed) : null;
  const env = weather ? lapConditions(s.weather, weather) : null;
  const events = [],
    retired = [...s.retired],
    field = [];
  if (weather) {
    if (weather.flag !== s.weather.flag)
      events.push(controls[weather.flag].label + " next lap");
    if (weather.rain !== s.weather.rain)
      events.push(weather.rain ? "Rain started" : "Rain stopped");
    if (crossover(weather.wet) !== crossover(s.weather.wet))
      events.push("Crossover to " + tires[crossover(weather.wet)].name);
  }
  for (const car of s.cars) {
    let pit = car.me ? change : rivalAction(s, car, env);
    let row;
    const drive = (code) =>
      driveLap(
        s.r,
        car,
        lap,
        code,
        car.me ? mode : s.r.spa ? "save" : "balanced",
        env,
      );
    if (car.me || !env) row = drive(pit);
    else {
      for (const choice of new Set([pit, null, ...allCodes])) {
        if (
          choice &&
          (!s.lap || car.used.filter((k) => k === choice).length >= s.r[choice])
        )
          continue;
        if (
          s.r.rule &&
          lap === s.r.laps &&
          new Set([...car.used, choice || car.code]).size < 2
        )
          continue;
        try {
          row = drive(choice);
          pit = choice;
          break;
        } catch (err) {
          if (!/exhausted|Insufficient/.test(err.message)) throw err;
        }
      }
      if (!row) {
        retired.push(car.name);
        events.push(car.name + " retired");
        continue;
      }
    }
    row.pit = !!pit;
    if (env?.restart) {
      row.control = 0.35;
      row.pace += 0.35;
      row.lapTime += 0.35;
    }
    field.push({ car, row, end: car.time + row.lapTime });
  }
  if (env?.slow) neutralize(s, field, env);
  else
    resolve(
      s,
      field.filter((f) => !f.row.pit),
    );
  field.sort((a, b) => a.end - b.end);

  const cars = field.map(({ car, row, end }, i) => {
    row.traffic = Math.max(0, end - car.time - row.lapTime);
    row.pace += row.traffic;
    row.lapTime = row.pace + row.loss;
    row.corrected = row.pace - row.mass;
    row.time = end - car.offset;
    row.gap = end - field[0].end;
    row.position = i + 1;
    if (row.pit) events.push(`${car.name} fitted ${row.code}`);
    const { age, load, remaining, code, condition } = row;
    return {
      ...car,
      temperature: row.temperature,
      damage: row.damage,
      age,
      load,
      remaining,
      code,
      condition,
      time: end,
      used: row.pit ? [...car.used, code] : car.used,
      rows: [...car.rows, row],
    };
  });
  const next = { ...s, cars, lap, weather, retired };
  const me = player(next);
  if (place(next) !== place(s))
    events.unshift(`P${place(s)} → P${place(next)}`);
  if (me.condition <= 25 && player(s).condition > 25)
    events.push("Tires at the wear cliff");
  if (lap === s.r.laps) events.unshift(`Finished P${place(next)}`);
  else if (nextPit(me, lap) === lap) events.unshift("Planned pit window");
  if (
    me.remaining + 1e-8 < (s.r.laps - lap) * s.r.burn &&
    player(s).remaining + 1e-8 >= (s.r.laps - s.lap) * s.r.burn
  )
    events.push("Below balanced fuel target");
  next.events = events.length
    ? [{ lap, text: events.join(" · ") }, ...s.events]
    : s.events;
  return next;
}

// All decisions are taken at the line after s.lap. Fast-forward never pits
// the player or skips over the next scheduled decision point.
export function advance(s, mode, count, untilEvent = false) {
  if (!Number.isInteger(count) || count < 1 || count > 150)
    throw new Error("Enter a positive whole lap count.");
  let state = s;
  for (let n = 0; n < count && state.lap < state.r.laps; n++) {
    try {
      const next = step(state, { mode });
      const event = next.events !== state.events;
      state = next;
      if (
        (event && untilEvent) ||
        (event &&
          state.weather &&
          /Crossover|next lap|Rain started/.test(state.events[0].text)) ||
        nextPit(player(state), state.lap) === state.lap ||
        (player(state).condition <= 25 && player(s).condition > 25)
      )
        break;
    } catch (e) {
      return { state, warning: e.message };
    }
  }
  return { state };
}

// Both branches use the same laps, target driver and random draws. The
// target is kept by ID even if the two cars swap places.
export function compare(s, { mode, change, delay, target }) {
  if (s.weather) throw new Error("Use forecast estimates for dynamic races.");
  if (!Number.isInteger(delay) || delay < 1 || delay > 10)
    throw new Error("Use a delay of 1–10 laps.");
  const rival = s.cars.find((c) => !c.me && c.id === target);
  if (!rival) throw new Error("Choose a rival.");
  const stop = nextPit(rival, s.lap);
  const rivalWindow = stop != null && stop - s.lap <= 10 ? stop - s.lap : 0;
  const horizon = Math.min(s.r.laps - s.lap, Math.max(delay, rivalWindow) + 3);
  function branch(at) {
    if (!change) return { error: "Select a fresh set." };
    if (at >= horizon) return { error: "Stop falls after the finish." };
    let state = s;
    try {
      for (let k = 0; k < horizon; k++)
        state = step(state, { mode, change: k === at ? change : null });
    } catch (e) {
      return { error: e.message };
    }
    const car = player(state);
    const rows = car.rows.slice(-horizon);
    const sum = (k) => rows.reduce((a, row) => a + row[k], 0);
    return {
      duration: sum("lapTime"),
      traffic: sum("traffic"),
      loss: sum("loss"),
      tire: sum("tire"),
      mass: sum("mass"),
      position: place(state),
      condition: car.condition,
      margin: state.cars.find((c) => c.id === target).time - car.time,
    };
  }
  return { now: branch(0), later: branch(delay), lap: s.lap + horizon };
}

// Only flag a retirement when no combination can complete the very next lap.
export function retirement(s) {
  if (s.lap === s.r.laps) return "";
  const c = player(s);
  const env = s.weather
    ? lapConditions(s.weather, evolve(s.weather, s.seed))
    : null;
  if (c.remaining + 1e-8 < s.r.burn * 0.92 * (env?.burn ?? 1))
    return "Insufficient fuel even in Save fuel.";
  for (const change of [null, ...(s.weather ? allCodes : compounds)]) {
    for (const mode of ["save", "preserve"]) {
      try {
        checkChoice(s, change);
        driveLap(s.r, c, s.lap + 1, change, mode, env);
        return "";
      } catch {
        /* try other legal combinations */
      }
    }
  }
  return "No legal tire and pace combination can complete the next lap.";
}
