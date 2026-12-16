import { batch } from "./analysis.js";
let state;
self.onmessage = ({ data }) => {
  if (data.session) state = data;
  const { session, options, seed } = state;
  const { start, count } = data;
  self.postMessage({
    start,
    count,
    groups: batch(session, options, seed, start, count),
  });
};
