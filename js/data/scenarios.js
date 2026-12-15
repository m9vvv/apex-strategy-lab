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
