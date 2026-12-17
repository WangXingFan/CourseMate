import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

const source = readFileSync(new URL("../features/learning/model/course-videos.ts", import.meta.url), "utf8");
const { playbackSnapshot, videoPath, videoTime } = await import(
  `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`
);
const content = new URL("../../../backend/internal/domain/learning/content/", import.meta.url);
const course = JSON.parse(readFileSync(new URL("course.json", content), "utf8"));
const durations = JSON.parse(readFileSync(new URL("video-durations.json", content), "utf8"));

test("all published lessons have video durations and stable paths, including chapter four and appendices", () => {
  assert.deepEqual(Object.keys(durations).sort(), course.lessons.map((lesson) => lesson.id).sort());
  for (const { id } of course.lessons) {
    assert.ok(durations[id] > 0);
    assert.equal(videoPath(id, "/course-videos"), `/course-videos/v1/${id}`);
  }
  assert.equal(videoPath("ss-5-3", "https://cdn.example.org/media/"), "https://cdn.example.org/media/v1/ss-5-3");
  assert.equal(videoTime(95264), "1:35");
});

test("resume position is independent of played intervals and overshoot is clamped", () => {
  const played = { length: 2, start: (i) => [0, 70][i], end: (i) => [4.5, 95.3][i] };
  assert.deepEqual(playbackSnapshot(played, 95.3, 95264), {
    positionMs: 95264, ranges: [{ startMs: 0, endMs: 4500 }, { startMs: 70000, endMs: 95264 }],
  });
  assert.deepEqual(playbackSnapshot({ length: 0 }, 91, 95264).ranges, []);
});
