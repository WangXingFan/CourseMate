import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const source = resolve(process.argv[2] || join(root, ".cache/course-video"));
const out = join(root, "apps/web/public/course-videos/v1");
const data = join(root, "backend/internal/domain/learning/content");
const { lessons } = JSON.parse(readFileSync(join(data, "course.json"), "utf8"));
const durations = {};
mkdirSync(out, { recursive: true });
for (const { id } of lessons) {
  const chapter = { "1": "01", "2": "02", "3": "03", "5": "04", a: "A", b: "B" }[id.split("-")[1]];
  const folder = join(source, "chapter-" + chapter, id);
  const storyboard = JSON.parse(readFileSync(join(folder, "storyboard.json"), "utf8"));
  const last = storyboard.shots.at(-1);
  const ms = Math.round((last.end + last.hold) * 1000);
  if (storyboard.lesson_id !== id || !(ms > 0) || !statSync(join(folder, "lesson.mp4")).size) throw new Error("Invalid video for " + id);
  durations[id] = ms;
  const target = join(out, id);
  copyFileSync(join(folder, "lesson.mp4"), target + ".mp4");
  copyFileSync(join(folder, "preview.png"), target + ".png");
  const srt = readFileSync(join(folder, "subtitles.srt"), "utf8");
  const cues = srt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  writeFileSync(target + ".vtt", "WEBVTT\n\n" + cues);
}
writeFileSync(join(data, "video-durations.json"), JSON.stringify(durations, null, 2) + "\n");
console.log("Prepared", lessons.length, "lesson videos in", out);
