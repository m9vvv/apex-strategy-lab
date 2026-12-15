const paths = {
  flag: "M5 22V3m0 1q4-3 8 0t8 0v10q-4 3-8 0t-8 0",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  layers: "m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  folder: "M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z",
  book: "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14",
  save: "M4 3h12l5 5v13H3V3h1M8 3v6h8V3M7 21v-8h10v8",
  play: "M6 4v16l13-8z",
  settings:
    "M3 6h3m4 0h11M3 12h10m4 0h4M3 18h5m4 0h9M6 4v4h4V4zM13 10v4h4v-4zM8 16v4h4v-4z",
  reset: "M3 4v6h6M4 9a8.5 8.5 0 1 1 0 7",
  down: "m6 9 6 6 6-6",
  split: "M3 5h7v5H3zM13 5h8v5h-8zM3 14h12v5H3zM18 14h3v5h-3z",
  plus: "M5 12h14M12 5v14",
  x: "M6 6l12 12M18 6 6 18",
  chart: "M2 19h20M3 15l5-6 4 4 9-10",
  clock: "M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0M10 1h4M12 13l3-4",
  edit: "m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  auto: "M13 2 4 14h7l-1 8 10-13h-8z",
};
export function icon(key) {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="${key === "play" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
export function initIcons() {
  document
    .querySelectorAll("[data-i]")
    .forEach((i) => (i.outerHTML = icon(i.dataset.i)));
}
