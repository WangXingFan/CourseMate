"use client";

import { useTeachingMutations } from "../hooks/use-teaching-workflows";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectView, ProjectSubmission, ProjectCriterion } from "@/shared/api/teaching";
import { createSecureUUID } from "@/shared/lib/secure-id";
import { useTeachingDraft } from "../hooks/use-teaching-draft";

import { TeachingStatus } from "./teaching-shared";
import { TeachingHelp } from "./teaching-help";

export const projectFields = ["prediction", "parameters", "observations", "explanation", "revision", "aiAdvice", "verification", "evidenceUrl"] as const;

export function StudentProject({ token, owner, view, refresh }: { token: string; owner: string; view: ProjectView; refresh: () => void }) {
  const t = useTranslations("teaching");
  const action = useTeachingMutations(token);
  const project = view.project;
  const [draft, setDraft] = useTeachingDraft<ProjectSubmission>(`${owner}:${project.id}:project`, {
    id: createSecureUUID(), projectId: project.id, userId: 0, prediction: "", parameters: "", observations: "", explanation: "", revision: "", aiAdvice: "", verification: "", evidenceUrl: "", selfScores: project.criteria.map(() => 0), submittedAt: new Date().toISOString(), grades: [],
  });
  const [reviewScores, setReviewScores] = useState(project.criteria.map(() => 0));
  const [comment, setComment] = useState("");
  const [reviewID] = useState(createSecureUUID);
  return <section className="space-y-5 border-t border-border py-6">
    <h2 className="font-display text-2xl">{project.title}</h2><p className="text-sm">{project.term} · {t(project.level)} · {new Date(project.deadline).toLocaleString()}</p>
    <p className="whitespace-pre-wrap text-base leading-8">{project.instructions}</p>
    <div className="flex flex-wrap gap-4">{project.resources.map((r) => <a key={r.url} href={r.url} className="text-sm text-primary underline underline-offset-4">{r.title}</a>)}</div>
    {view.submission ? <div><p className="text-sm">{t("saved")}</p>{view.submission.grades.at(-1) && <p className="mt-3 text-sm">{t("teacherGrade")}　{view.submission.grades.at(-1)?.scores.join(" / ")}　{view.submission.grades.at(-1)?.comment}</p>}<details className="mt-4"><summary>{t("details")}</summary>{projectFields.map((f) => <p key={f} className="whitespace-pre-wrap py-2 text-sm">{t(f)}　{view.submission?.[f]}</p>)}</details></div> : Date.parse(project.deadline) > Date.now() && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void action.submitProject(draft, refresh); }}>
      {projectFields.map((field, i) => <label htmlFor={`${project.id}-${field}`} key={field} className="grid gap-2 text-sm">{t(field)}<Textarea id={`${project.id}-${field}`} rows={3} required={i < 4} value={draft[field]} onChange={(e) => setDraft({ ...draft, [field]: e.target.value })} /></label>)}
      <TeachingHelp title={project.title} context={`${project.instructions}\n${draft.prediction}\n${draft.observations}`} />
      <CriterionInputs criteria={project.criteria} scores={draft.selfScores} setScores={(selfScores) => setDraft({ ...draft, selfScores })} label={t("selfScores")} />
      <TeachingStatus error={action.error} /><Button type="submit" disabled={action.busy}>{t("submit")}</Button>
    </form>}
    {view.peer && <details className="border-t border-border pt-4"><summary className="cursor-pointer text-base">{t("peerWork")}</summary>{projectFields.map((field) => <p key={field} className="whitespace-pre-wrap py-3 text-sm leading-7"><strong>{t(field)}</strong>　{view.peer?.[field]}</p>)}
      {view.review ? <p className="text-sm">{t("saved")}　{view.review.grade.comment}</p> : <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!view.peer) return; void action.reviewProject({ id: reviewID, projectId: project.id, userId: 0, targetId: view.peer?.userId ?? 0, grade: { scores: reviewScores, comment, authorId: 0, at: new Date().toISOString() } }, refresh); }}>
        <CriterionInputs criteria={project.criteria} scores={reviewScores} setScores={setReviewScores} label={t("peerReview")} /><label htmlFor={`${project.id}-comment`} className="grid gap-2 text-sm">{t("comment")}<Textarea id={`${project.id}-comment`} required value={comment} onChange={(e) => setComment(e.target.value)} /></label><TeachingStatus error={action.error} /><Button type="submit" disabled={action.busy}>{t("submit")}</Button>
      </form>}
    </details>}
  </section>;
}
export function CriterionInputs({ criteria, scores, setScores, label }: { criteria: ProjectCriterion[]; scores: number[]; setScores: (value: number[]) => void; label: string }) {
  return <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-4 text-base">{label}</legend>{criteria.map((criterion, i) => <label key={criterion.id} className="grid gap-2 text-sm">{criterion.title} / {criterion.maximum}<span className="text-muted-foreground">{criterion.description}</span><Input required type="number" min="0" max={criterion.maximum} step="0.5" value={scores[i]} onChange={(e) => setScores(scores.map((v, j) => i === j ? Number(e.target.value) : v))} /></label>)}</fieldset>;
}
