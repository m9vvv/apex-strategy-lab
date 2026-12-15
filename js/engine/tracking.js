import { layouts } from "../data/layouts.js";
import { lengthKm } from "../data/circuits.js";
import { reference } from "./history.js";
import { controls } from "./conditions.js";
import { player } from "./live.js";

// Piecewise linear interpolation, including the exact end of a lap.
function interpolate(xs, ys, x) {
  let lo = 0,
    hi = xs.length - 1;
  while (hi - lo > 1) {
    const i = (lo + hi) >> 1;
    if (xs[i] > x) hi = i;
    else lo = i;
  }
  const slope = (ys[hi] - ys[lo]) / (xs[hi] - xs[lo]);
  return { value: ys[lo] + slope * (x - xs[lo]), slope };
}
export function point(points, distance) {
  const n = points.length;
  const f = (((distance % 1) + 1) % 1) * n,
    i = Math.floor(f) % n;
  return points[i].map(
    (v, j) => v + (points[(i + 1) % n][j] - v) * (f - Math.floor(f)),
  );
}
export const pitEnd = 0.035;
export function lane(points, x) {
  const p = point(points, x);
  const [dx, dy] = point(points, 0.006).map((v, j) => v - points[0][j]);
  const shift = (25 * Math.sin((Math.PI * x) / pitEnd)) / Math.hypot(dx, dy);
  return [p[0] - dy * shift, p[1] + dx * shift];
}
function cornerWeights(points) {
  const angle = points.map(([x, y], i) => {
    const [a, b] = points[(i + 5) % points.length];
    return Math.atan2(b - y, a - x);
  });
  const bend = angle.map((a, i) =>
    Math.acos(Math.cos(a - angle[(i + angle.length - 5) % angle.length])),
  );
  const sum = [0];
  for (let i = 0; i < points.length; i++) {
    let slow = 0;
    for (let j = -8; j <= 8; j++)
      slow +=
        (Math.min(1.6, bend[(i + j + points.length) % points.length]) *
          (9 - Math.abs(j))) /
        81;
    sum.push(sum.at(-1) + 1 + 2.2 * slow);
  }
  return sum.map((t) => t / sum.at(-1));
}
const boundaries = [
  [0.29, 0.67],
  [0.315, 0.735],
  [0.35, 0.655],
  [0.18, 0.64],
  [0.129, 0.733],
  [0.33, 0.62],
  [0.3, 0.705],
  [0.335, 0.79],
];
export function motion(r) {
  const ref = reference(r),
    { points, turns } = layouts[r.track];
  const times = ref?.timeline?.map((t) => t / 10000) ?? cornerWeights(points);
  const distance = times.map((_, i) => i / (times.length - 1));
  let cuts = boundaries[r.track];
  if (ref) {
    const [a, b, c] = ref.sectors,
      marks = [0, a / (a + b + c), (a + b) / (a + b + c), 1];
    if (ref.timeline)
      cuts = marks
        .slice(1, 3)
        .map((t) => interpolate(times, distance, t).value);
    else {
      // Endurance timing sheets report splits only. Fit each sector independently.
      const knots = [
        0,
        ...cuts.map((x) => interpolate(distance, times, x).value),
        1,
      ];
      // Add the exact cut points, even between geometry samples.
      for (let j = 1; j <= 2; j++) {
        const i = distance.findIndex((x) => x >= cuts[j - 1]);
        if (distance[i] !== cuts[j - 1]) {
          distance.splice(i, 0, cuts[j - 1]);
          times.splice(i, 0, knots[j]);
        }
      }
      for (let i = 0; i < times.length; i++)
        times[i] = interpolate(knots, marks, times[i]).value;
    }
  }
  return {
    points,
    turns,
    cuts,
    km: lengthKm(r),
    at: (t) => interpolate(times, distance, t),
    time: (d) => interpolate(distance, times, d).value,
  };
}

// Clock zero is the first grid crossing. All cars share a clock, including
// those still on a prior lap when the leader triggers the next decision.
export function locate(m, car, clock, r) {
  const rows = car.rows;
  let row = rows.at(-1);
  if (clock < car.time) row = rows.find((x) => x.time + car.offset > clock);
  if (clock < car.offset || !row || clock >= car.time) {
    const t = (clock - (clock < car.offset ? car.offset : car.time)) / r.base;
    return {
      distance: t < 0 ? m.at(1 + (t % 1)).value % 1 : 0,
      lap: t >= 0 && rows.length ? r.done + rows.length : r.done + 1,
      code: t < 0 ? car.plan.codes[0] : car.code,
      speed: 0,
      pit: false,
    };
  }
  const elapsed = Math.max(0, clock - car.offset - row.time + row.lapTime);
  const exit = row.loss + row.pace * m.time(pitEnd);
  const pit = row.pit && elapsed < exit;
  let speed, distance;
  if (pit) {
    const run = exit - r.service;
    const travel =
      Math.min(elapsed, run / 2) + Math.max(0, elapsed - run / 2 - r.service);
    distance = (pitEnd * travel) / run;
    speed =
      elapsed >= run / 2 && elapsed < run / 2 + r.service
        ? 0
        : (3.6 * 1000 * m.km * pitEnd) / run;
  } else {
    const sample = m.at(Math.min(1, (elapsed - row.loss) / row.pace));
    distance = sample.value;
    speed = (3600 * m.km * sample.slope) / row.pace;
  }
  return { distance, speed, lap: row.lap, code: row.code, pit };
}
export function rejoin(s) {
  const car = player(s);
  const loss =
    s.r.transit * controls[s.weather?.flag ?? "green"].transit + s.r.service;
  const rank =
    1 + s.cars.filter((x) => !x.me && x.time < car.time + loss).length;
  return { loss, rank };
}
