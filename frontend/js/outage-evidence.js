// These sources observe network connectivity, not household electricity.
const CONNECTIVITY = new Set(['ioda', 'cloudflare-radar', 'ripe-atlas']);

/** Only make an "internet only" claim when every current input is a known proxy. */
export function electricityOutageEvidence(sc) {
  if (sc?.id !== 'blackout') return null;
  const rows = sc.domains?.find((d) => d.id === 'outages')?.signals;
  if (!Array.isArray(rows)) return null;
  const observed = rows.filter((s) => s.status === 'active' && s.fresh === true && Number.isFinite(s.value));
  if (!observed.length || !observed.every((s) => CONNECTIVITY.has(s.collector))) return null;
  return { measurements: observed.length };
}
