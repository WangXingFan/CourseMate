import type { Attainment, ClassroomMasteryResponse, EntrySurveyReportResponse, GoalArchiveResponse, GoalEvidence } from "@deeix/api-contract";

export type SurveyOutcomeMember = { id: string; name: string; username: string; attainment: Attainment; evidence: GoalEvidence[] };
export type SurveyOutcomeSource = { id: string; members: SurveyOutcomeMember[]; cutoff?: string };
export const outcomeGoals = ["knowledge", "skill", "quality", "overall"] as const;

export function liveSurveyOutcomes(report: ClassroomMasteryResponse): SurveyOutcomeSource {
  return { id: "live", members: report.students.map((s) => ({ ...s, evidence: s.goalEvidence })) };
}

export function archivedSurveyOutcomes(archive: GoalArchiveResponse): SurveyOutcomeSource {
  const evidence = new Map(archive.report.students.map((s) => [s.username, s.evidence]));
  const { createdAt, endAt } = archive.header;
  return {
    id: archive.header.id, cutoff: endAt && Date.parse(endAt) < Date.parse(createdAt) ? endAt : createdAt,
    members: archive.roster.map((s) => ({ ...s, evidence: evidence.get(s.username) ?? [] })),
  };
}

function attainmentRate(attainment: Attainment | undefined, goal: typeof outcomeGoals[number]) {
  if (!attainment) return null;
  if (goal === "overall") return attainment.overall ?? null;
  const score = attainment.scores.find((s) => s.goal === goal);
  return score && score.possible > 0 ? 100 * score.earned / score.possible : null;
}

// Only explicit original/retest IDs are paired; never infer a pair from a
// similar prompt or a shared knowledge point. Each student has equal weight.
function retestPairs(evidence: GoalEvidence[]) {
  const originals = new Map(evidence.map((e) => [`${e.stage}:${e.questionId}`, e]));
  return evidence.flatMap((after) => {
    if (!after.questionId.startsWith("obj-") || !after.questionId.endsWith("-r")) return [];
    const before = originals.get(`${after.stage}:${after.questionId.slice(0, -2)}`);
    if (!before || before.missing || after.missing || before.possible <= 0 || after.possible <= 0 ||
      before.pointId !== after.pointId || before.goal !== after.goal || Date.parse(after.at) <= Date.parse(before.at)) return [];
    return [{ before: 100 * before.earned / before.possible, after: 100 * after.earned / after.possible }];
  });
}

const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

export function surveyOutcomeAnalysis(survey: EntrySurveyReportResponse, source: SurveyOutcomeSource) {
  const questionnaires = new Map(survey.students.map((s) => [s.student.id, s]));
  const outcomes = new Map(source.members.map((s) => [s.id, s]));
  const ids = new Set([...questionnaires.keys(), ...outcomes.keys()]);
  const rows = [...ids].map((id) => {
    const entry = questionnaires.get(id);
    const result = outcomes.get(id);
    const submission = entry?.submission;
    const late = !!submission && !!source.cutoff && Date.parse(submission.submittedAt) >= Date.parse(source.cutoff);
    const answers = submission?.answers ?? {};
    const answered = survey.diagnostics.filter((d) => answers[d.questionId]?.choices?.[0] !== undefined).length;
    const baselineStatus = !entry ? "noSurveyRecord" : !submission ? "noSurvey" : late ? "lateSurvey" :
      !survey.diagnostics.length || answered !== survey.diagnostics.length ? "incompleteSurvey" : "baselineReady";
    const correct = baselineStatus === "baselineReady" ? survey.diagnostics.filter((d) => answers[d.questionId]?.choices?.[0] === d.correctIndex).length : null;
    const evidence = result?.evidence ?? [];
    const assessed = !!result?.attainment.scores.some((s) => s.possible > 0);
    const submitted = evidence.some((e) => e.possible > 0 && !e.missing);
    const allMissing = assessed && !submitted;
    const rates = Object.fromEntries(outcomeGoals.map((g) => [g, attainmentRate(result?.attainment, g)]));
    const pairs = retestPairs(evidence);
    return {
      id, name: result?.name ?? entry?.student.displayName ?? "", username: result?.username ?? entry?.student.username ?? "",
      correct, baselineStatus, assessed, submitted, allMissing, rates, pairs,
      currentOnly: !!entry && !result, archiveOnly: !entry && !!result,
      before: mean(pairs.map((p) => p.before)), after: mean(pairs.map((p) => p.after)),
    };
  });
  const cohorts = [...Array.from({ length: survey.diagnostics.length + 1 }, (_, i) => i), null].map((correct) => {
    const members = rows.filter((r) => r.correct === correct);
    const matched = members.filter((r) => r.assessed);
    const averages = outcomeGoals.map((goal) => {
      const values = matched.flatMap((r) => r.rates[goal] == null ? [] : [r.rates[goal]]);
      return { goal, n: values.length, value: mean(values) };
    });
    const paired = members.filter((r) => r.before != null && r.after != null);
    return {
      correct, total: members.length, assessed: matched.length, missing: members.length - matched.length,
      allMissing: members.filter((r) => r.allMissing).length, averages,
      paired: paired.length, pairs: paired.reduce((sum, r) => sum + r.pairs.length, 0),
      before: mean(paired.flatMap((r) => r.before == null ? [] : [r.before])),
      after: mean(paired.flatMap((r) => r.after == null ? [] : [r.after])),
    };
  });
  return {
    rows, cohorts, paired: rows.filter((r) => r.correct != null && r.assessed).length,
    baseline: rows.filter((r) => r.correct != null).length, noOutcome: rows.filter((r) => !r.assessed).length,
    noBaseline: rows.filter((r) => r.correct == null).length,
    late: rows.filter((r) => r.baselineStatus === "lateSurvey").length,
  };
}

export function surveyOutcomeCSV(rows: (string | number)[][]) {
  const content = rows.map((row) => row.map((value) => {
    if (typeof value === "number") return String(Number(value.toFixed(4)));
    const safe = /^\s*[=+@-]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
  return `\uFEFF${content}`;
}
