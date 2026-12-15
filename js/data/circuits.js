// Synthetic dry Formula profiles.
// Name, country, km, laps, baseline seconds, kg/lap, lane delta, wear multiplier
export const circuits = [
  ["Barcelona-Catalunya", "ES", 4.657, 66, 77.5, 1.6, 19.9, 1],
  ["Spa-Francorchamps", "BE", 7.004, 44, 104, 2.35, 20, 1.08],
  ["Monza", "IT", 5.793, 53, 80, 1.92, 21, 0.72],
  ["Daytona Road Course", "US", 5.729, 54, 93, 1.92, 25, 0.82],
  ["Road America", "US", 6.515, 47, 101, 2.21, 28, 1],
  ["Mount Panorama", "AU", 6.213, 50, 103, 2, 24, 1.04],
  ["Silverstone", "GB", 5.891, 52, 86, 1.97, 20.6, 1.06],
  ["Suzuka", "JP", 5.807, 53, 89, 1.95, 20, 1.11],
].map(([name, country, km, laps, base, burn, transit, severity]) => ({
  name,
  country,
  km,
  laps,
  base,
  burn,
  transit,
  severity,
}));

// A named profile reuses an existing preset as an editable starting point.
export function circuitName(race) {
  return race.profile || circuits[race.track].name;
}
export function lengthKm(race) {
  return race.km ?? circuits[race.track].km;
}
