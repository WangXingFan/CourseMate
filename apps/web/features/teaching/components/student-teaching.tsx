"use client";

import { useTeachingMutations, useTeachingStudentProjects, useTeachingStudentStudies } from "../hooks/use-teaching-workflows";

import Link from "next/link";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { StudyAnswer, StudyStudentView } from "@/shared/api/teaching";
import { createSecureUUID } from "@/shared/lib/secure-id";

import { useTeachingDraft } from "../hooks/use-teaching-draft";
import { TeachingStatus } from "./teaching-shared";
import { TeachingHelp } from "./teaching-help";
import { StudentProject } from "./student-project";

export function StudentTeachingPage() {
  const { user, accessToken } = useAuthSession();
  const t = useTranslations("teaching");
  const studies = useTeachingStudentStudies(accessToken);
  const projects = useTeachingStudentProjects(accessToken);
  return <main className="h-full min-h-0 overflow-y-auto bg-background"><div className="mx-auto max-w-5xl space-y-6 px-5 py-8 md:px-8">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-8"><h1 className="font-display text-3xl md:text-4xl">{t("studentTasks")}</h1><Button variant="outline" onClick={() => { studies.refresh(); projects.refresh(); }}>{t("refresh")}</Button></header>
    {user && user.role !== "student" && <Button asChild><Link href="/analytics">{t("teaching")}</Link></Button>}
    <TeachingStatus loading={studies.loading || projects.loading} error={studies.error || projects.error} />
    {!studies.loading && !projects.loading && !studies.data?.studies.length && !projects.data?.projects.length && <p>{t("noTasks")}</p>}
    {studies.data?.studies.map((view) => <section key={view.study.id + view.study.phase} className="space-y-5 border-b border-border py-6"><h2 className="font-display text-2xl">{view.study.title}</h2><p className="text-sm">{view.study.term} · {t(view.study.phase)} · {view.anonymousId}</p>
      {view.answer ? <p className="text-sm">{t("submittedHint")}</p> : view.study.phase === "closed" ? <p>{t("closed")}</p> : <StudentStudy key={view.study.id + view.study.phase + user?.publicID} token={accessToken} owner={user?.publicID ?? ""} view={view} refresh={studies.refresh} />}
    </section>)}
    {projects.data?.projects.map((view) => <StudentProject key={view.project.id + user?.publicID} token={accessToken} owner={user?.publicID ?? ""} view={view} refresh={projects.refresh} />)}
  </div></main>;
}
function StudentStudy({ token, owner, view, refresh }: { token: string; owner: string; view: StudyStudentView; refresh: () => void }) {
  const t = useTranslations("teaching");
  const action = useTeachingMutations(token);
  const learning = view.study.phase === "learning";
  const [draft, setDraft] = useTeachingDraft<StudyAnswer>(`${owner}:${view.study.id}:${view.study.phase}`, {
    id: createSecureUUID(), studyId: view.study.id, userId: 0, stage: view.study.phase, formCode: view.form?.code ?? "", answers: ["", "", "", "", ""],
    startedAt: new Date().toISOString(), submittedAt: new Date().toISOString(), independent: false, originalAttempt: "", aiAdvice: "", verification: "", source: "", externalAi: "", feedback: "", grades: [],
  });
  return <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void action.submitStudy(draft, refresh); }}>
    {view.form && <><p className="text-base leading-8">{view.form.context}</p>{view.form.questions.map((question, i) => <label htmlFor={`${draft.id}-${question.id}`} key={question.id} className="grid gap-3 border-t border-border pt-5 text-sm"><span className="font-medium">{question.title} · {question.maximum}</span><span className="leading-7">{question.prompt}</span><Textarea id={`${draft.id}-${question.id}`} required rows={4} value={draft.answers[i]} onChange={(e) => setDraft({ ...draft, answers: draft.answers.map((v, j) => i === j ? e.target.value : v) })} /></label>)}</>}
    {learning && <>
      {(["originalAttempt", "aiAdvice", "verification", "source", "externalAi", "feedback"] as const).map((field) => <label htmlFor={`${draft.id}-${field}`} key={field} className="grid gap-2 text-sm">{t(field === "source" ? "reference" : field)}<Textarea id={`${draft.id}-${field}`} required={field === "originalAttempt" || field === "verification"} rows={3} value={draft[field]} onChange={(e) => setDraft({ ...draft, [field]: e.target.value })} /></label>)}
      <TeachingHelp title={view.study.title} context={draft.originalAttempt} />
    </>}
    {!learning && <label className="flex items-center gap-3 text-sm"><input type="checkbox" required checked={draft.independent} onChange={(e) => setDraft({ ...draft, independent: e.target.checked })} />{t("independent")}</label>}
    <TeachingStatus error={action.error} /><Button type="submit" disabled={action.busy}>{t("submit")}</Button>
  </form>;
}
