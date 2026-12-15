import { circuits } from "./circuits.js";
export const plan = (name, sequence, ...stops) => ({
  name,
  codes: [...sequence],
  stops,
});
export function setup(track = 0, scenario = false) {
  const { laps, base, burn, transit, severity } = circuits[track];
  const done = scenario ? 18 : 0;
  const race = {
    track,
    laps,
    done,
    base,
    burn,
    transit,
    severity,
    service: 2.5,
    fuel: Math.ceil((laps - done) * burn + 1),
    weight: 0.032,
    S: 2,
    M: 2,
    H: 2,
    rule: true,
  };
  const split = (x) => Math.round((laps * x) / 66);
  const plans = scenario
    ? [
        plan("Pit now", "MH", 18),
        plan("Extend", "MH", 27),
        plan("Two stops", "MMS", 24, 48),
      ]
    : [
        plan("Plan A", "MH", split(24)),
        plan("Plan B", "HMS", split(30), split(51)),
      ];
  return { race, plans };
}

// A 14-lap proxy for the closing 34 minutes. The absolute lap index here
// is local to the current 18-lap stint plus the remaining distance.
export function spa() {
  const race = {
    ...setup(1).race,
    done: 18,
    laps: 32,
    spa: true,
    rule: false,
    base: 142,
    burn: 2.6,
    fuel: 34,
    transit: 25.5,
    service: 2.5,
    severity: 0.92,
    profile: "Spa · GT3 rain exercise",
  };
  return {
    race,
    plans: [
      plan("Hold", "M"),
      plan("Fresh slicks", "MM", 18),
      plan("Late slicks", "MM", 26),
    ],
  };
}
export const spaForecast = {
  rain: 0.6,
  early: 7,
  late: 9,
  duration: 8,
  temp: 24,
  intensity: 0.59,
  drain: 0.048,
  hazard: 0,
};
