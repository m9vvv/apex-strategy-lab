// Always derive from the starting mass to avoid repeated subtraction drift.
export function fuelAfter(r, n) {
  return r.fuel - n * r.burn;
}
export function fuelPenalty(r, n) {
  const mass = fuelAfter(r, n);
  if (mass < -1e-8) throw new Error("Insufficient fuel for this lap.");
  return (mass + r.burn / 2) * r.weight;
}
