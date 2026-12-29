// One local timestamp per step. No identifiers, network calls or persistent data.
const seen = new Set();
export function mark(step) {
  if (seen.has(step)) return;
  seen.add(step);
  try { performance.mark('game:' + step); } catch { /* optional on older webviews */ }
}
