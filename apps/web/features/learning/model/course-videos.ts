export function videoPath(id: string, base: string) {
  return `${base.replace(/\/+$/, "")}/v1/${encodeURIComponent(id)}`;
}

export function videoTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function playbackSnapshot(played: TimeRanges, position: number, durationMs: number) {
  const milliseconds = (time: number) => Math.min(durationMs, Math.max(0, Math.round(time * 1000)));
  const ranges = [];
  for (let index = 0; index < played.length; index++) {
    const startMs = milliseconds(played.start(index));
    const endMs = milliseconds(played.end(index));
    if (endMs > startMs) ranges.push({ startMs, endMs });
  }
  return { positionMs: milliseconds(position), ranges };
}
