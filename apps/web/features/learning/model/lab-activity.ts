import type { LabAttemptResponse, LabReportResponse } from "@deeix/api-contract";

export function attemptMs(attempt: LabAttemptResponse) {
  if (!attempt.submittedAt || !attempt.result || attempt.reset || attempt.disqualified) return null;
  const start = Date.parse(attempt.startedAt);
  const elapsed = Date.parse(attempt.submittedAt) - start;
  return start > 0 && elapsed >= 0 ? elapsed : null;
}

export function formatLabTime(ms: number | null) {
  if (ms === null) return "—";
  const seconds = Math.round(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${minutes >= 60 ? `${Math.floor(minutes / 60)}:` : ""}${pad(minutes % 60)}:${pad(seconds % 60)}`;
}

export function questionRows(attempt: LabAttemptResponse) {
  let previous = Date.parse(attempt.startedAt);
  return attempt.paper.fields.map((field, index) => {
    const activity = attempt.questionActivity?.find((item) => item.fieldId === field.id);
    const saved = activity ? Date.parse(activity.firstSavedAt) : NaN;
    // A gap in a legacy draft cannot be attributed to the next question.
    const elapsed = previous > 0 && saved >= previous ? saved - previous : null;
    previous = saved;
    return { field, index, elapsed, activity };
  });
}

function mean(times: number[]) {
  return times.length ? times.reduce((sum, ms) => sum + ms, 0) / times.length : null;
}

function taskSummary(attempts: LabAttemptResponse[]) {
  const times = attempts.map(attemptMs).filter((ms) => ms !== null).sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const median = times.length ? (times[mid] + times[Math.floor((times.length - 1) / 2)]) / 2 : null;
  // Equal times share the upper rank, so ties cannot flag a whole group as fastest.
  const ranks = new Map(times.map((ms, i) => [ms, (i + 1) / times.length]));
  const fields = new Map<string, { label: string; correct: number; count: number }>();
  for (const attempt of attempts) {
    for (const field of attempt.result?.fields ?? []) {
      const label = attempt.paper.fields.find((item) => item.id === field.id)?.label ?? field.id;
      const key = `${field.id}:${label}`;
      const entry = fields.get(key) ?? { label, correct: 0, count: 0 };
      entry.count++;
      if (field.correct) entry.correct++;
      fields.set(key, entry);
    }
  }
  return { times, ranks, median, average: mean(times), fields };
}

export function summarizeLabActivity(report: LabReportResponse) {
  const entries = report.students.map((student) => {
    const attempts = student.grade.tasks.flatMap((task) => task.attempts);
    const lastReview = attempts.flatMap((attempt) => attempt.oralReviews ?? []).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
    const first = student.grade.tasks.map((task) => task.attempts.find((a) => a.submittedAt && a.result && !a.reset && !a.disqualified));
    const times = first.map((a) => a ? attemptMs(a) : null);
    const total = times.length === 4 && times.every((time) => time !== null) ? times.reduce((sum, ms) => sum + ms, 0) : null;
    const leaves = attempts.reduce((sum, a) => sum + (a.focusCount ?? 0), 0);
    let samples = 0, untrusted = 0, rapid = 0, webDriver = false;
    for (const attempt of attempts) {
      if (attempt.reset || attempt.disqualified) continue;
      for (const item of attempt.questionActivity ?? []) {
        const sample = item.interaction;
        if (!sample) continue;
        samples++;
        webDriver ||= sample.webDriver;
        if (sample.untrusted) untrusted++;
        if (sample.inputCount === 1 && sample.saveDelayMs <= 250 && !item.lastEditedAt &&
          attempt.paper.fields.some((f) => f.id === item.fieldId && f.kind !== "choice") &&
          (attempt.answers[item.fieldId]?.trim().length ?? 0) >= 3) rapid++;
      }
    }
    return { student, first, times, total, leaves, samples, webDriver, untrusted, rapid, lastReview };
  });
  const tasks = [0, 1, 2, 3].map((index) => taskSummary(entries.flatMap(({ first }) => first[index] ?? [])));
  const rows = entries.map((entry) => {
    const fastTasks: number[] = [];
    const percentiles = entry.times.map((ms, index) => {
      const { times, ranks, median } = tasks[index];
      const rank = ms === null ? undefined : ranks.get(ms);
      if (ms === null || median === null || rank === undefined) return null;
      if (times.length >= 10 && rank <= 0.1 && ms < median / 2 && entry.first[index]?.result?.score === 20) fastTasks.push(index + 1);
      return Math.ceil(rank * 100);
    });
    const review = entry.webDriver || entry.untrusted >= 2 || entry.rapid >= 3 || fastTasks.length >= 2;
    return { ...entry, review, fastTasks, percentiles };
  });
  const totals = rows.map(({ total }) => total).filter((ms) => ms !== null);
  const fullScores = rows.flatMap(({ student, total }) => student.grade.total === 100 && total !== null ? [total] : []);
  return {
    rows, tasks, average: mean(totals), fastest: totals.length ? Math.min(...totals) : null,
    complete: totals.length, reviewCount: rows.filter((row) => row.review).length,
    fullScores: fullScores.sort((a, b) => a - b),
  };
}

export type LabActivitySummary = ReturnType<typeof summarizeLabActivity>;
