import type { GoalArchiveResponse, GoalEvidence } from "@deeix/api-contract";

export function archiveScope(archive: GoalArchiveResponse) {
  const { report } = archive;
  const items = new Map<string, GoalEvidence>();
  const assessed = new Map(report.points.filter((point) => point.graded > 0).map((p) => [p.number, p.title]));
  const submitted = new Map<string, Set<string>>();
  for (const student of report.students) {
    const points = new Set<string>();
    for (const item of student.evidence) {
      const number = item.pointId.slice(6);
      if (!item.missing) points.add(number);
      // Preserve changes to the prompt, maximum or goal even when the ID is unchanged.
      const signature = JSON.stringify([item.pointId, item.stage, item.questionId, item.goal, item.possible, item.label]);
      items.set(signature, item);
    }
    submitted.set(student.username, points);
  }
  return { archive, items, assessed, submitted };
}

type Scope = ReturnType<typeof archiveScope>;

export function scopeDifferences(a: Scope, b: Scope) {
  return {
    points: [...a.assessed].filter(([number]) => !b.assessed.has(number)).map(([, name]) => name),
    items: [...a.items].filter(([key]) => !b.items.has(key)).map(([key, item]) => ({ key, item })),
  };
}

export function pointSample(scope: Scope, number: string) {
  const point = scope.archive.report.points.find((p) => p.number === number);
  const submissions = new Map<string, number>();
  for (const student of scope.archive.roster) {
    const value = student.rates[number];
    if (value != null && scope.submitted.get(student.username)?.has(number)) submissions.set(student.id, value);
  }
  const graded = point?.graded ?? 0;
  const noRecord = scope.archive.roster.length - graded;
  const misses = graded - submissions.size;
  const questions = new Set([...scope.items.values()].filter((item) => item.pointId === `point:${number}`).map((item) => item.questionId));
  return { point, graded, noRecord, misses, submissions, questions };
}

export function comparePoint(a: Scope, b: Scope, number: string) {
  const before = pointSample(a, number);
  const after = pointSample(b, number);
  let sumBefore = 0, sumAfter = 0, paired = 0;
  for (const [id, value] of before.submissions) {
    const next = after.submissions.get(id);
    if (next == null) continue;
    sumBefore += value;
    sumAfter += next;
    paired++;
  }
  return {
    before, after, paired,
    pairedBefore: paired ? sumBefore / paired : null,
    pairedAfter: paired ? sumAfter / paired : null,
    sharedQuestions: [...before.questions].filter((id) => after.questions.has(id)).length,
  };
}

export function percentagePointChange(before?: number | null, after?: number | null) {
  if (before == null || after == null) return "—";
  const delta = Number((after - before).toFixed(2));
  return `${delta > 0 ? "+" : ""}${delta}`;
}
