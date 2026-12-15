import { sessions } from "../data/sessions.js";
import { profiles } from "../data/profiles.js";
import { circuits, lengthKm } from "../data/circuits.js";
import { tireAt } from "./tires.js";
import { setup } from "../data/scenarios.js";

const revisions = {
  2022: "df396d091c4a40a3a6b733631da3497f8c91d89f",
  2023: "737c84d3ae14b9883a671ca248d015b69cf1cb58",
  2024: "d1543a71370d9b617b627319f8ad80b2f85dfd5e",
  2025: "dfb3ea3f50b69857fe8e40cabe5e899743c59f6a",
  2026: "c630979ebb5a7ecf58baf0dcb36641a2a89fe509",
};
export const references = profiles.map((p) => {
  const { track, series, date, path } = sessions[p.event],
    year = date.slice(0, 4);
  const group = series === "F1" ? "Formula 1" : series + " · " + p.category;
  const label = year + " · " + group + " · " + p.model;
  const id = [track, date, series, p.category, p.model].join("|");
  const url =
    "https://github.com/" +
    (series === "F1"
      ? "TracingInsights/" + year + "/blob/" + revisions[year]
      : "tobi/imsa_data/blob/1d7cee75654db2e22d7abf46fbb66ddfb1ae7439") +
    "/" +
    path;
  // Use a fixed synthetic reference so adjusting fuel or wear remains meaningful.
  const { fuel, weight, severity } = setup(track).race;
  const base = +(
    p.median -
    (fuel / 2) * weight -
    tireAt("M", 8, severity).penalty
  ).toFixed(2);
  return { ...p, track, series, year, date, id, label, group, url, base };
});
const index = new Map(references.map((p) => [p.id, p]));
export function reference(r) {
  const p = index.get(r.reference);
  if (
    p &&
    p.track === r.track &&
    !r.profile &&
    !r.done &&
    lengthKm(r) === circuits[p.track].km &&
    r.base === p.base
  )
    return p;
}
export function applyReference(r, p) {
  if (
    p.track !== r.track ||
    r.profile ||
    r.done ||
    lengthKm(r) !== circuits[r.track].km ||
    index.get(p.id) !== p
  )
    throw Error("Use a matching full-race circuit preset.");
  return { ...r, reference: p.id, base: p.base, rule: p.series === "F1" };
}
