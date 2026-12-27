import type { DiscussionRoomResponse, EntrySurveyReportResponse } from "@deeix/api-contract";

export function shuffled<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Spread students with simulation experience first, then alternate the
// direction of each pass through the groups to balance the foundations.
export function makeGroups(ids: string[], size: number, survey?: EntrySurveyReportResponse) {
  if (!ids.length) return [];
  const groups = Array.from({ length: Math.ceil(ids.length / size) }, (): string[] => []);
  const order = shuffled(ids);
  if (survey) {
    const experienced = new Set<string>();
    const strength = new Map<string, number>();
    for (const { student, submission } of survey.students) {
      if (!submission) continue;
      const answer = (id: string) => submission.answers[id]?.choices?.[0];
      const tools = submission.answers.tools?.choices ?? [];
      if (tools.some((index) => index !== 5) || (answer("simulation-experience") ?? 0) > 0) experienced.add(student.id);
      const basics = ["period", "complex", "integral", "ode", "circuit", "simulation-experience"]
        .reduce((sum, id) => sum + (answer(id) ?? 0), 0);
      const checks = survey.diagnostics.filter((d) => answer(d.questionId) === d.correctIndex).length;
      strength.set(student.id, basics + 3 * checks);
    }
    order.sort((a, b) => Number(experienced.has(b)) - Number(experienced.has(a)) || (strength.get(b) ?? -1) - (strength.get(a) ?? -1));
  }
  order.forEach((id, index) => {
    const slot = index % groups.length;
    const reverse = Math.floor(index / groups.length) % 2;
    groups[reverse ? groups.length - slot - 1 : slot].push(id);
  });
  // The leader should not reveal the sorting order of survey responses.
  return groups.map(shuffled);
}

export function moveMember(groups: string[][], id: string, target: number, leader = false) {
  const next = groups.map((members) => members.filter((member) => member !== id));
  if (!next[target]) next.push([]);
  if (leader) next[target].unshift(id);
  else next[target].push(id);
  return next.filter((members) => members.length);
}

export function roomStats(room: DiscussionRoomResponse) {
  const { discussion, posts } = room;
  const needsConclusion = discussion.mode === "both" || discussion.mode === "group";
  const groups = room.groups.map((group) => {
    const messages = posts.filter((p) => p.group === group.number && ["opinion", "reply", "conclusion", "comment"].includes(p.kind));
    const conclusion = messages.find((p) => p.kind === "conclusion");
    const members = group.members.map((member) => {
      const personal = messages.filter((p) => p.author === member.id);
      const opinion = personal.find((p) => p.kind === "opinion");
      const review = posts.find((p) => p.kind === "review" && p.target === member.id);
      const complete = (discussion.mode === "group" || !!opinion) && (!needsConclusion || !!conclusion);
      return { ...member, count: personal.length, opinion, review, complete };
    });
    return { ...group, messages, members, conclusion, active: members.filter((m) => m.count).length };
  });
  const members = groups.flatMap((g) => g.members);
  const active = members.filter((m) => m.count > 0).length;
  return { groups, members, active, needsConclusion, submitted: groups.filter((g) => g.conclusion).length };
}

export type DiscussionStats = ReturnType<typeof roomStats>;

export function localDeadline() {
  const date = new Date(Date.now() + 86400000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
