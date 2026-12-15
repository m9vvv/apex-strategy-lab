import { validateRace, legalSequence, simulate } from "./simulation.js";
import { tireAt, compounds } from "./tires.js";

// With fixed burn and stop count, baseline, mass and pit costs are invariant.
// Prefix sums make each possible split a constant-time comparison.
export function optimize(r, count) {
  validateRace(r);
  if (count !== 1 && count !== 2) throw new Error("Select one or two stops.");
  const cost = {};
  for (const c of compounds) {
    cost[c] = [0];
    for (let i = 1; i <= r.laps; i++) {
      cost[c][i] =
        tireAt(c, i, r.severity).condition > 0
          ? cost[c][i - 1] + tireAt(c, i - 1, r.severity).penalty
          : Infinity;
    }
  }
  let best = null,
    score = Infinity;
  for (const a of compounds)
    for (const b of compounds)
      for (const c of count === 2 ? compounds : [null]) {
        const codes = c ? [a, b, c] : [a, b];
        if (!legalSequence(r, codes)) continue;
        for (let i = r.done || 1; i <= r.laps - count; i++) {
          const start = cost[a][i] - cost[a][r.done];
          if (!Number.isFinite(start)) continue;
          for (
            let j = c ? i + 1 : r.laps;
            j <= (c ? r.laps - 1 : r.laps);
            j++
          ) {
            const s = start + cost[b][j - i] + (c ? cost[c][r.laps - j] : 0);
            if (s < score - 1e-9) {
              score = s;
              best = { codes, stops: c ? [i, j] : [i] };
            }
          }
        }
      }
  return best ? simulate(r, best) : null;
}
