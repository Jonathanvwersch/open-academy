const minute = 60_000;
const retentionMinutes = 24 * 60;

function empty() {
  return { unauthorized401s: 0, protocolNoise: 0, livenessBots: 0 };
}

export function createMcpNoise() {
  const buckets = new Array<{ start: number; counts: ReturnType<typeof empty> }>(retentionMinutes);
  return {
    record(kind: keyof ReturnType<typeof empty>) {
      const now = Math.floor(Date.now() / minute);
      const index = now % retentionMinutes;
      let bucket = buckets[index];
      if (bucket?.start !== now) {
        bucket = { start: now, counts: empty() };
        buckets[index] = bucket;
      }
      bucket.counts[kind]++;
    },
    snapshot(since: Date, until: Date) {
      const counts = empty();
      const cutoff = Math.floor(Date.now() / minute) - retentionMinutes;
      for (const bucket of buckets) {
        if (!bucket || bucket.start <= cutoff) continue;
        const start = bucket.start * minute;
        if (start + minute <= +since || start > +until) continue;
        counts.unauthorized401s += bucket.counts.unauthorized401s;
        counts.protocolNoise += bucket.counts.protocolNoise;
        counts.livenessBots += bucket.counts.livenessBots;
      }
      return { ...counts, retentionMinutes };
    },
  };
}

export type McpNoise = ReturnType<typeof createMcpNoise>;
