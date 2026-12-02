"use client";

import { useTeachingMutations, useTeachingProject, useTeachingProjects } from "../hooks/use-teaching-workflows";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { TeachingClassroom, TeachingProject, ProjectSubmission, ProjectCriterion } from "@/shared/api/teaching";

import { TeachingReadouts, TeachingStatus } from "./teaching-shared";
import { CriterionInputs, projectFields } from "./student-project";

export function ProjectAnalytics({ token, classrooms }: { token: string; classrooms: TeachingClassroom[] }) {
  const t = useTranslations("teaching");
  const model = useTeachingProjects(token);
  const action = useTeachingMutations(token);
  const [draft, setDraft] = useState<TeachingProject>();
  const [classID, setClassID] = useState("");
  const [targets, setTargets] = useState<number[]>([]);
  const [id, setId] = useState("");
  const classroom = classrooms.find((c) => String(c.id) === classID);
  return <section className="space-y-6">
    <TeachingStatus error={model.error || action.error} loading={model.loading} />
    <div className="flex flex-wrap gap-3">{model.data?.templates.map((template) => <Button key={template.title} variant="outline" onClick={() => setDraft(structuredClone(template))}>{template.title}</Button>)}</div>
    {draft && <form className="space-y-4 border-y border-border py-6" onSubmit={(e) => { e.preventDefault(); if (!classroom) return; void action.createProject({ ...draft, classroomId: classroom.id, members: classroom.members.filter((m) => targets.includes(m.userId)), deadline: new Date(draft.deadline).toISOString() }, (project) => {
      setId(project.id); setDraft(undefined); model.refresh();
    }); }}>
      <div className="flex flex-wrap items-end gap-4"><label className="grid gap-2 text-sm">{t("classroom")}<select required className="h-9 rounded-md border border-input bg-background px-3" value={classID} onChange={(e) => { setClassID(e.target.value); setTargets([]); }}><option value="">{t("classroom")}</option>{classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="grid gap-2 text-sm">{t("term")}<Input required value={draft.term} onChange={(e) => setDraft({ ...draft, term: e.target.value })} /></label><label className="grid gap-2 text-sm">{t("deadline")}<Input required type="datetime-local" value={draft.deadline} onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} /></label></div>
      <label className="grid gap-2 text-sm">{t("title")}<Input required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
      <label htmlFor="project-instructions" className="grid gap-2 text-sm">{t("instructions")}<Textarea id="project-instructions" required rows={5} value={draft.instructions} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} /></label>
      <details><summary className="cursor-pointer py-3 text-sm">{t("selectStudents")}</summary><div className="grid gap-3 sm:grid-cols-3">{classroom?.members.map((m) => <label key={m.userId} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={targets.includes(m.userId)} onChange={(e) => setTargets(e.target.checked ? [...targets, m.userId] : targets.filter((v) => v !== m.userId))} />{m.number} {m.name}</label>)}</div></details>
      <details><summary className="cursor-pointer py-3 text-sm">{t("criteria")}</summary>{draft.criteria.map((c, index) => <fieldset className="my-3 grid gap-3 sm:grid-cols-3" key={c.id}><label className="grid gap-2 text-sm">{t("title")}<Input required value={c.title} onChange={(e) => setDraft({ ...draft, criteria: draft.criteria.map((v, i) => index === i ? { ...v, title: e.target.value } : v) })} /></label><label className="grid gap-2 text-sm">{t("description")}<Input required value={c.description} onChange={(e) => setDraft({ ...draft, criteria: draft.criteria.map((v, i) => index === i ? { ...v, description: e.target.value } : v) })} /></label><label className="grid gap-2 text-sm">{t("score")}<Input required type="number" min="1" max="100" value={c.maximum} onChange={(e) => setDraft({ ...draft, criteria: draft.criteria.map((v, i) => index === i ? { ...v, maximum: Number(e.target.value) } : v) })} /></label></fieldset>)}</details>
      <p className="text-sm text-muted-foreground">{t("instructionsFrozen")}</p><div className="flex gap-3"><Button type="submit" disabled={action.busy}>{t("assign")}</Button><Button type="button" variant="outline" onClick={() => setDraft(undefined)}>{t("cancel")}</Button></div>
    </form>}
    <div className="flex flex-wrap gap-3">{model.data?.projects.map((p) => <Button key={p.id} variant={id === p.id ? "default" : "outline"} onClick={() => setId(p.id)}>{p.term} · {p.title}</Button>)}</div>
    {!model.loading && !model.data?.projects.length && <p className="text-sm">{t("noProjects")}</p>}
    {id && <ProjectDetail key={id} token={token} id={id} />}
  </section>;
}
function ProjectDetail({ token, id }: { token: string; id: string }) {
  const t = useTranslations("teaching");
  const model = useTeachingProject(token, id);
  const data = model.data;
  return <section className="space-y-5"><TeachingStatus error={model.error} loading={model.loading} />{data && <>
    <h2 className="font-display text-2xl">{data.project.title}</h2><TeachingReadouts values={[{ label: t("expected"), value: data.project.members.length }, { label: t("submitted"), value: data.submissions.length }, { label: t("graded"), value: data.graded }, ...data.project.criteria.map((c, i) => ({ label: c.title, value: data.criterionMeans[i]?.toFixed(2) ?? "—" }))]} />
    {data.submissions.map((answer) => <details key={answer.id} className="border-t border-border"><summary className="cursor-pointer py-4 text-base">{data.project.members.find((m) => m.userId === answer.userId)?.name} · {new Date(answer.submittedAt).toLocaleString()}</summary>
      <ProjectGrading token={token} id={id} answer={answer} criteria={data.project.criteria} refresh={model.refresh} />
      {data.reviews.filter((r) => r.targetId === answer.userId).map((r) => <p className="mb-4 text-sm" key={r.id}>{t("peerReview")}　{r.grade.scores.join(" / ")}　{r.grade.comment}</p>)}
    </details>)}
  </>}</section>;
}
function ProjectGrading({ token, id, answer, criteria, refresh }: { token: string; id: string; answer: ProjectSubmission; criteria: ProjectCriterion[]; refresh: () => void }) {
  const t = useTranslations("teaching");
  const action = useTeachingMutations(token);
  const [scores, setScores] = useState(answer.grades.at(-1)?.scores ?? criteria.map(() => 0));
  const [comment, setComment] = useState(answer.grades.at(-1)?.comment ?? "");
  return <form className="space-y-4 pb-5" onSubmit={(e) => { e.preventDefault(); void action.gradeProject(id, answer.id, { scores, comment, at: new Date().toISOString(), authorId: 0 }, refresh); }}>
    {projectFields.map((f) => <p key={f} className="whitespace-pre-wrap text-sm leading-7"><strong>{t(f)}</strong>　{answer[f]}</p>)}
    <p className="text-sm">{t("selfScores")}　{answer.selfScores.join(" / ")}</p>
    <details><summary className="cursor-pointer text-sm">{t("gradeHistory")}</summary>{answer.grades.map((g) => <p key={g.at} className="py-2 text-sm">{new Date(g.at).toLocaleString()} · {g.scores.join(" / ")} · {g.comment}</p>)}</details>
    <CriterionInputs criteria={criteria} scores={scores} setScores={setScores} label={t("teacherGrade")} />
    <label htmlFor={`${answer.id}-comment`} className="grid gap-2 text-sm">{t("comment")}<Textarea id={`${answer.id}-comment`} required value={comment} onChange={(e) => setComment(e.target.value)} /></label>
    <TeachingStatus error={action.error} /><Button type="submit" disabled={action.busy}>{t("saveGrade")}</Button>
  </form>;
}
