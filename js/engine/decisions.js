import { forecast } from "./conditions.js";
import { step, place, player } from "./live.js";
import { crossover } from "./tires.js";

// A strategy branches on observed information only. Pit timing is relative
// to the current line. "rain" takes one set at the first wet crossover.
export function replay(s, action, { change, delay, mode, horizon, target }) {
  const origin = player(s).time;
  let stopped = false,
    rain = false,
    cautions = 0,
    pitCost = 0;
  for (let i = 0; i < horizon; i++) {
    const wet = crossover(s.weather.wet);
    let pit = null;
    if ((action === "now" && i === 0) || (action === "later" && i === delay))
      pit = change;
    if (
      action === "rain" &&
      !stopped &&
      wet !== "M" &&
      !["I", "W"].includes(player(s).code)
    )
      pit = wet;
    if (pit) stopped = true;
    if (s.weather.flag !== "green") cautions++;
    s = step(s, { mode, change: pit });
    rain ||= !!s.weather.rain;
    pitCost += player(s).rows.at(-1).loss;
  }
  const c = player(s),
    rival = s.cars.find((c) => c.id === target);
  return {
    duration: c.time - origin,
    place: place(s),
    life: c.condition,
    pitCost,
    margin: rival ? rival.time - c.time : null,
    rain,
    cautions,
  };
}

export const pathCount = 12;
export function estimate(s, actions, options) {
  const { prob, first, last } = forecast(s.weather);
  const { horizon, delay } = options;
  if (
    !Number.isInteger(horizon) ||
    horizon < 1 ||
    horizon > s.r.laps - s.lap ||
    !Number.isInteger(delay) ||
    delay < 1
  )
    throw new Error("Invalid comparison window.");
  // Stratify onset across the conditional distribution. Simulated cautions
  // and passing use fixed, separate streams outside the playable seed range.
  const paths = Array.from({ length: pathCount }, (_, i) => {
    const q = (i + 0.5) / pathCount;
    const onset =
      q < prob ? first + Math.floor((q / prob) * (last - first + 1)) : 0;
    return {
      ...s,
      seed: 10000000 + s.lap * pathCount + i,
      weather: { ...s.weather, onset },
    };
  });
  return actions.map((action) => {
    if (action === "later" && delay >= horizon)
      return { action, error: "Beyond finish" };
    if (["now", "later"].includes(action) && !options.change)
      return { action, error: "No fresh set" };
    try {
      const outcomes = paths.map((p) => replay(p, action, options));
      const mean = (k) =>
        outcomes.some((x) => x[k] == null)
          ? null
          : outcomes.reduce((a, x) => a + x[k], 0) / pathCount;
      return {
        action,
        duration: mean("duration"),
        place: mean("place"),
        life: mean("life"),
        margin: mean("margin"),
        pitCost: mean("pitCost"),
      };
    } catch (e) {
      if (
        !/Tire exhausted|Insufficient fuel|different compound|fresh set|before pitting/.test(
          e.message,
        )
      )
        throw e;
      return { action, error: e.message };
    }
  });
}
