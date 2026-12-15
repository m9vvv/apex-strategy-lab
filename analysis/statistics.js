// Shared by the printable browser report and the Markdown generator.
export const names = [
  "Catalunya dry",
  "Catalunya cautions",
  "Silverstone rain",
  "Spa GT3",
];
export const actions = ["now", "later", "hold", "rain"];
export const label = {
  now: "Pit now",
  later: "Extend four",
  hold: "Stay out",
  rain: "Wait for wet",
};
export const pool = (scenario, full) =>
  full
    ? actions
    : scenario === names[3]
      ? ["now", "hold", "rain"]
      : ["now", "later"];
export function parse(csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const keys = header.split(",");
  return lines.map((line) =>
    Object.fromEntries(
      line.split(",").map((v, i) => [keys[i], isNaN(+v) ? v : +v]),
    ),
  );
}
export const mean = (values) =>
  values.reduce((a, x) => a + x, 0) / values.length;
export function wilson(hits, n) {
  const p = hits / n,
    z = 1.96,
    d = 1 + (z * z) / n,
    mid = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [mid - half, mid + half];
}
export function score(r, full = false) {
  const candidates = pool(r.scenario, full);
  const choice = full ? r.panel : r.choice;
  const t = (a) => r[a + "_time"];
  const best = Math.min(...candidates.map(t));
  const winners = candidates.filter((a) => t(a) - best <= 0.01000001);
  return {
    r,
    choice,
    winners,
    regret: t(choice) - best,
    saving: t("now") - t(choice),
    hit: winners.includes(choice),
    base: winners.includes("now"),
    position: r.now_pos - r[choice + "_pos"],
    error: Math.abs(r[choice + "_forecast"] - t(choice)),
  };
}
export function stats(rows) {
  const n = rows.length,
    hits = rows.filter((x) => x.hit).length;
  const avg = (key) => mean(rows.map((x) => +x[key]));
  const saving = avg("saving"),
    se = Math.sqrt(
      rows.reduce((a, x) => a + (x.saving - saving) ** 2, 0) / (n * (n - 1)),
    );
  const sorted = rows.map((x) => x.regret).sort((a, b) => a - b);
  return {
    n,
    hits,
    rate: hits / n,
    ci: wilson(hits, n),
    base: avg("base"),
    within: sorted.filter((x) => x <= 1).length / n,
    regret: avg("regret"),
    p95: sorted[Math.ceil(n * 0.95) - 1],
    ties: rows.filter((x) => x.winners.length > 1).length,
    saving,
    interval: [saving - 1.96 * se, saving + 1.96 * se],
    position: avg("position"),
    mae: avg("error"),
  };
}
