/**
 * Render observed history as separate steps. Missing coverage is never an invented quiet zero.
 * Entirely legacy sequences keep known numeric scores but carry no coverage claims.
 */
export function domainHistory(input, id, threshold) {
  const valid = input.filter((m) => Number.isFinite(Date.parse(m.t)));
  const known = valid.some((m) => Array.isArray(m.coveredDomains));
  const first = Date.parse(valid[0]?.t), last = Date.parse(valid.at(-1)?.t);
  const points = valid.map((m) => {
    if (known && (!Array.isArray(m.coveredDomains) || !m.coveredDomains.includes(id))) return null;
    const score = m.d?.[id];
    if (!Number.isFinite(score)) return null;
    const u = m.u?.[id];
    const x = last > first ? (Date.parse(m.t) - first) / (last - first) : 1;
    const v = Math.max(score, Number.isFinite(u) ? threshold * u : 0);
    const level = Number.isInteger(m.level) ? Math.min(4, Math.max(1, m.level)) : 1;
    return { x, score, v, level };
  });
  const pieces = [], islands = [];
  let count = 0;
  for (let i = 0; i < points.length; i++) {
    const at = points[i];
    if (!at) continue;
    count++;
    const next = points[i + 1];
    if (next && next.x > at.x) pieces.push({ from: at, to: next });
    if ((!next || next.x <= at.x) && (!points[i - 1] || points[i - 1].x >= at.x)) islands.push(at);
  }
  return { known, count, total: points.length, pieces, islands };
}
