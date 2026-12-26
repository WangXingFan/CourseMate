import type { ClassroomMasteryData, LearningMasteryData, MasteryConcept } from "@/shared/api/learning-mastery";

export const goals = ["knowledge", "skill", "quality"] as const;
export type Goal = typeof goals[number];
type Evidence = LearningMasteryData["goalEvidence"][number];
export type GoalWeights = LearningMasteryData["weights"];

export function percentage(score: { earned: number; possible: number }) {
  return score.possible > 0 ? score.earned * 100 / score.possible : null;
}

export function percent(value?: number | null, missing = "—") {
  return value == null ? missing : `${Number(value.toFixed(1))}%`;
}

export function grade(value: number) {
  return value >= 90 ? "grade4" : value >= 80 ? "grade3" : value >= 70 ? "grade2" : value >= 60 ? "grade1" : "grade0";
}

export function studentsByGoal(students: ClassroomMasteryData["students"], pointID: string, goal: Goal) {
  const rows = students.map((student) => {
    const evidence = student.goalEvidence.filter((item) => item.pointId === pointID && item.goal === goal && item.possible > 0);
    let earned = 0, possible = 0, missing = 0;
    for (const item of evidence) {
      if (item.missing) {
        missing++;
      } else {
        earned += item.earned;
        possible += item.possible;
      }
    }
    return { student, evidence, missing, earned, possible, submittedRate: percentage({ earned, possible }) };
  });
  // A student can need both a make-up and practice. Missing work still counts
  // toward formal attainment, but cannot make an otherwise strong answer weak.
  return {
    unassessed: rows.filter((row) => !row.evidence.length),
    missing: rows.filter((row) => row.missing > 0),
    weak: rows.filter((row) => row.submittedRate !== null && grade(row.submittedRate) === "grade0"),
  };
}

export function groupGoals(group: string, concepts: MasteryConcept[], evidence: Evidence[], weights: GoalWeights) {
  const rows = new Map<string, Evidence[]>();
  const names = new Map<string, string>();
  const pointKeys = new Map<string, string>();
  if (group === "stage") {
    for (const stage of ["pre_class", "in_class", "after_class", "homework", "lab"]) rows.set(stage, []);
  } else if (group === "lab") {
    for (let l = 1; l <= 3; l++) for (let i = 1; i <= 4; i++) rows.set(`L${l}-${i}`, []);
  } else {
    for (const point of concepts) {
      const section = point.id.slice(6).split(".").slice(0, 2).join(".");
      const key = group === "chapter" ? point.chapter : group === "section" ? section : point.id;
      rows.set(key, []);
      names.set(key, group === "point" ? point.title : key);
      pointKeys.set(point.id, key);
    }
  }
  for (const item of evidence) {
    const key = group === "stage" ? item.stage : group === "lab" ? item.questionId.slice(0, 4) : pointKeys.get(item.pointId);
    if (key) rows.get(key)?.push(item);
  }
  return Array.from(rows, ([key, items]) => {
    const scores = goals.map((goal) => {
      let earned = 0;
      let possible = 0;
      for (const item of items) {
        if (item.goal !== goal) continue;
        earned += item.earned;
        possible += item.possible;
      }
      return { goal, earned, possible };
    });
    const overall = scores.some((item) => weights[item.goal] && !item.possible) ? null
      : scores.reduce((total, item) => total + weights[item.goal] * item.earned / (item.possible || 1), 0);
    return { key, name: names.get(key) ?? key, scores, overall, items };
  });
}
