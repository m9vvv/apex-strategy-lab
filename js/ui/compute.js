import { batch, analyze } from "../engine/analysis.js";
import { candidates } from "../engine/policies.js";
import { copySession } from "../engine/endurance.js";

// Jobs have stable trial indices. Discard incomplete results on cancellation.
export function compute(s, { seed, total, objective }, progress, done, fail) {
  const options = candidates(s),
    session = copySession(s, true);
  const groups = options.map(() => new Array(total));
  const workers = [];
  let cursor = 0,
    finished = 0,
    stopped = false,
    timer,
    local = false;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    for (const w of workers) w.terminate();
  };
  function accept({ start, count, groups: part }) {
    if (stopped) return;
    part.forEach((rows, i) => {
      rows.forEach((row, j) => {
        groups[i][start + j] = row;
      });
    });
    finished += count;
    progress(finished, options.length, local);
    if (finished === total) {
      stop();
      done(analyze(s, options, groups, objective));
    }
  }
  function dispatch(worker, initial = false) {
    if (cursor === total || stopped) return;
    const start = cursor,
      count = Math.min(total - cursor, total >= 1000 ? 10 : 2);
    cursor += count;
    worker.postMessage({
      ...(initial ? { session, options, seed } : {}),
      start,
      count,
    });
  }
  function fallback() {
    if (stopped || local) return;
    local = true;
    for (const w of workers) w.terminate();
    finished = 0;
    function step() {
      try {
        accept({
          start: finished,
          count: 1,
          groups: batch(session, options, seed, finished, 1),
        });
        if (!stopped) timer = setTimeout(step, 0);
      } catch (e) {
        stop();
        fail(e);
      }
    }
    timer = setTimeout(step, 0);
  }
  progress(0, options.length, false);
  try {
    const size = Math.min(
      4,
      Math.max(1, (navigator.hardwareConcurrency || 3) - 1),
    );
    for (let i = 0; i < size; i++) {
      const w = new Worker(
        new URL("../engine/forecast-worker.js", import.meta.url),
        { type: "module" },
      );
      workers.push(w);
      w.onmessage = ({ data }) => {
        if (!local && !stopped) {
          accept(data);
          dispatch(w);
        }
      };
      w.onerror = fallback;
      dispatch(w, true);
    }
  } catch {
    fallback();
  }
  return stop;
}
