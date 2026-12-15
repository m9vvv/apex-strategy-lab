import { setup, plan, spa, spaForecast } from "../js/data/scenarios.js";
import { createRace } from "../js/engine/live.js";
import { optimize } from "../js/engine/optimizer.js";

export const exercises = [
  "Catalunya dry",
  "Catalunya cautions",
  "Silverstone rain",
  "Spa GT3",
];
export function exercise(index, seed) {
  const isSpa = index === 3;
  const { race, plans } = isSpa ? spa() : setup(0, true);
  if (index === 2) {
    Object.assign(race, setup(6).race, { done: 18, fuel: 70 });
    plans.splice(
      0,
      plans.length,
      plan("Early", "MH", 18),
      plan("Late", "MH", 25),
    );
  }
  if (!isSpa) plans.unshift(optimize(race, 1), optimize(race, 2));
  const conditions = [
    { rain: 0, hazard: 0, temp: 45 },
    { rain: 0, temp: 45, hazard: 0.12, kind: "mixed" },
    {
      rain: 0.65,
      early: 1,
      late: 4,
      wet: 0.21,
      intensity: 0.88,
      temp: 22,
      drain: 0.06,
      hazard: 0.015,
    },
    spaForecast,
  ][index];
  const s = createRace(race, plans, {
    seed,
    conditions,
    position: isSpa ? 4 : 6,
  });
  const actions = isSpa ? ["now", "hold", "rain"] : ["now", "later"];
  const options = {
    change: isSpa ? "M" : index === 2 ? "I" : "H",
    delay: 4,
    horizon: isSpa ? 14 : 10,
    mode: isSpa ? "save" : "balanced",
    target: isSpa ? 2 : 4,
  };
  return { s, actions, options };
}
