import { neighborsByDistance, construct } from "./science.mjs";
let sorted;
self.onmessage = ({ data: { pairs, n, k, mode, id } }) => {
  if (pairs) sorted = neighborsByDistance(pairs, n);
  self.postMessage({ ...construct(sorted, k, mode), id, k, mode });
};
