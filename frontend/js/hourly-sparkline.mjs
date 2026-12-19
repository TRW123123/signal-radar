import { historyTimeline } from './signal-history.js';
import { hourlyHistoryGaps } from './measurement-window.js';

export function hourlySparklineSegments(signal) {
  if (!signal?.id?.startsWith('blackout.')) return null;
  const timeline = historyTimeline(signal, signal?.spark?.length);
  if (!timeline) return null;
  const gaps = hourlyHistoryGaps(signal.id, timeline.times);
  if (!gaps) return null;
  const runs = [];
  for (let i=0;i<timeline.times.length;i++) {
    if (gaps.starts.has(i)) runs.push([]);
    runs.at(-1).push(i);
  }
  return {positions:timeline.positions,runs,missingHours:gaps.missingHours};
}
