"use client";

import { useTeachingMutations, useTeachingStudies, useTeachingStudy } from "../hooks/use-teaching-workflows";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Study, StudyAnswer, TeachingClassroom } from "@/shared/api/teaching";

import { formatScore, TeachingReadouts, TeachingStatus, TeachingTable } from "./teaching-shared";

export function StudyAnalytics({ token, classrooms }: { token: string; classrooms: TeachingClassroom[] }) {
  const t = useTranslations("teaching");
  const list = useTeachingStudies(token);
  const action = useTeachingMutations(token);
  const [id, setId] = useState("");
  const [classID, setClassID] = useState("");
  const [term, setTerm] = useState("");
  const [title, setTitle] = useState("");
  const [threshold, setThreshold] = useState("0.60");
  async function create() {
    const input: Study = { id: "", version: 0, classroomId: Number(classID), title, term, threshold: Number(threshold), phase: "draft", aiEnabledAt: "", delayedAt: "", rubricVersion: "", members: [], changes: [], missingReasons: {} };
    await action.createStudy(input, (study) => { setId(study.id); list.refresh(); });
  }
  return <section className="space-y-6">
    <details className="border-b border-border pb-5"><summary className="cursor-pointer py-3 text-base">{t("createStudy")}</summary><form className="mt-3 flex flex-wrap items-end gap-4" onSubmit={(e) => { e.preventDefault(); void create(); }}>
      <label className="grid gap-2 text-sm">{t("classroom")}<select required value={classID} onChange={(e) => setClassID(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3"><option value="">{t("classroom")}</option>{classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="grid gap-2 text-sm">{t("term")}<Input required value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t("termPlaceholder")} /></label>
      <label className="grid gap-2 text-sm">{t("title")}<Input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="grid gap-2 text-sm">{t("threshold")}<Input required type="number" step="0.01" min="0.01" max="1" className="w-28" value={threshold} onChange={(e) => setThreshold(e.target.value)} /></label>
      <Button type="submit" disabled={action.busy}>{t("create")}</Button>
    </form></details>
    <TeachingStatus error={action.error || list.error} loading={list.loading} />
    <div className="flex flex-wrap gap-3">{list.data?.studies.map((study) => <Button key={study.id} variant={id === study.id ? "default" : "outline"} onClick={() => setId(study.id)}>{study.term} · {study.title}</Button>)}</div>
    {!list.loading && !list.data?.studies.length && <p className="text-sm">{t("noStudies")}</p>}
    {id && <StudyDetail key={id} token={token} id={id} />}
  </section>;
}
function StudyDetail({ token, id }: { token: string; id: string }) {
  const t = useTranslations("teaching");
  const model = useTeachingStudy(token, id);
  const action = useTeachingMutations(token);
  const data = model.data;
  const phases: Record<string, string> = { draft: "pre", pre: "learning", learning: "post", post: "delayed", delayed: "closed" };
  return <section className="space-y-6">
    <TeachingStatus error={model.error || action.error} loading={model.loading} />
    {data && <>
      <div className="flex flex-wrap items-center gap-4"><h2 className="font-display text-2xl">{data.study.title}</h2><span className="text-sm">{t(data.study.phase)}</span><Button variant="outline" disabled={action.busy} onClick={() => void action.download(`studies/${id}/export`, "paired-evidence.xlsx")}>{t("exportEvidence")}</Button></div>
      {phases[data.study.phase] && <details><summary className="cursor-pointer py-3 text-sm">{t("advance")} · {t(phases[data.study.phase])}</summary><p className="my-3 text-sm">{t("confirmPhase")}</p><Button disabled={action.busy} onClick={() => void action.studyPhase(data.study, phases[data.study.phase], model.refresh)}>{t("advance")} · {t(phases[data.study.phase])}</Button></details>}
      <p className="text-sm leading-7 text-muted-foreground">{t("measurementNote")}</p>
      <TeachingReadouts values={(["registered", "preSubmitted", "postSubmitted", "delayedSubmitted", "learningSubmitted", "preCount", "postCount", "delayedCount", "paired", "triple", "improved", "same", "declined"] as const).map((key) => ({ label: t(key), value: data.report[key] }))} />
      <TeachingReadouts values={(["preMean", "postMean", "difference", "triplePostMean", "delayedMean"] as const).map((key) => ({ label: t(key), value: formatScore(data.report[key]) }))} />
      <TeachingTable headers={[t("anonymous"), t("order"), t("pre"), t("post"), t("difference"), t("delayed"), t("days")]}>{data.report.pairs.map((p) => <tr key={p.anonymousId}><td>{p.anonymousId}</td><td>{p.order}</td><td>{formatScore(p.pre)}</td><td>{formatScore(p.post)}</td><td>{formatScore(p.difference)}</td><td>{formatScore(p.delayed)}</td><td>{formatScore(p.delayedDays)}</td></tr>)}</TeachingTable>
      <TeachingTable headers={[t("ability"), t("paired"), t("pre"), t("post"), t("difference")]}>{data.report.metrics.map((m) => <tr key={m.name}><td>{m.name}</td><td>{m.paired}</td><td>{formatScore(m.preMean)}</td><td>{formatScore(m.postMean)}</td><td>{formatScore(m.difference)}</td></tr>)}</TeachingTable>
      <details><summary className="cursor-pointer py-3 text-base">{t("missingReasons")}</summary>
        {data.study.members.flatMap((member) => ["pre", "post", "delayed"].filter((stage) => !data.answers.some((a) => a.userId === member.userId && a.stage === stage)).map((stage) => <MissingReason key={member.anonymousId + stage + data.study.version} token={token} study={data.study} anonymousId={member.anonymousId} name={member.name} stage={stage} refresh={model.refresh} />))}
      </details>
      {data.answers.map((answer) => <details key={answer.id} className="border-t border-border"><summary className="cursor-pointer py-4 text-sm">{data.study.members.find((m) => m.userId === answer.userId)?.name} · {t(answer.stage)} · {answer.formCode} · {new Date(answer.submittedAt).toLocaleString()}</summary><StudyGrading token={token} studyID={id} answer={answer} refresh={model.refresh} /></details>)}
    </>}
  </section>;
}
function StudyGrading({ token, studyID, answer, refresh }: { token: string; studyID: string; answer: StudyAnswer; refresh: () => void }) {
  const t = useTranslations("teaching");
  const latest = answer.grades?.at(-1);
  const [scores, setScores] = useState(latest?.scores.map(String) ?? ["", "", "", "", ""]);
  const [rubric, setRubric] = useState(latest?.rubric.map((v) => v.score == null ? "" : String(v.score)) ?? ["", "", "", "", ""]);
  const [reason, setReason] = useState(latest?.reason ?? "");
  const action = useTeachingMutations(token);
  return <div className="space-y-4 pb-6">
    {answer.answers.map((text, i) => <p key={i} className="whitespace-pre-wrap text-sm leading-7">Q{i + 1}　{text}</p>)}
    {(["originalAttempt", "aiAdvice", "verification", "source", "externalAi", "feedback"] as const).map((field) => answer[field] && <p key={field} className="whitespace-pre-wrap text-sm leading-7"><strong>{t(field === "source" ? "reference" : field)}</strong>　{answer[field]}</p>)}
    <details><summary className="cursor-pointer text-sm">{t("gradeHistory")}</summary>{answer.grades?.map((g) => <p key={g.gradedAt} className="py-2 text-sm">{new Date(g.gradedAt).toLocaleString()} · {g.scores.join(" / ")} · {g.reason}</p>)}</details>
    {<form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void action.gradeStudy(studyID, answer.id, { scores: answer.stage === "learning" ? [] : scores.map(Number), rubric: rubric.map((v) => ({ score: v === "" ? null : Number(v) })), reason, gradedBy: 0, gradedAt: new Date().toISOString() }, refresh); }}>
      {answer.stage !== "learning" && <div className="flex flex-wrap gap-3">{[3, 4, 4, 5, 4].map((maximum, i) => <label key={i} className="grid gap-2 text-sm">Q{i + 1} / {maximum}<Input className="w-24" required type="number" step="0.1" min="0" max={maximum} value={scores[i]} onChange={(e) => setScores(scores.map((v, j) => i === j ? e.target.value : v))} /></label>)}</div>}
      <details><summary className="cursor-pointer text-sm">{t("rubricGuide")}</summary><p className="py-3 text-sm leading-7">{t("gradingGuidance")}</p></details><fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-3 text-sm">{t("rubric")}</legend>{rubric.map((value, i) => <label key={i} className="grid gap-2 text-sm">{t(`rubric${i}`)}<Input type="number" step="1" min="0" max="4" value={value} onChange={(e) => setRubric(rubric.map((v, j) => i === j ? e.target.value : v))} /></label>)}</fieldset>
      <label htmlFor={`${answer.id}-reason`} className="grid gap-2 text-sm">{t("reason")}<Textarea id={`${answer.id}-reason`} required value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      <TeachingStatus error={action.error} /><Button type="submit" disabled={action.busy}>{t("saveGrade")}</Button>
    </form>}
  </div>;
}

function MissingReason({ token, study, anonymousId, name, stage, refresh }: { token: string; study: Study; anonymousId: string; name: string; stage: string; refresh: () => void }) {
  const t = useTranslations("teaching");
  const [reason, setReason] = useState(study.missingReasons?.[`${anonymousId}:${stage}`] ?? "");
  const action = useTeachingMutations(token);
  return <form className="flex flex-wrap items-end gap-3 border-t border-border py-3" onSubmit={(e) => { e.preventDefault(); void action.missingReason(study.id, { anonymousId, stage, reason, version: study.version }, refresh); }}>
    <label className="grid gap-2 text-sm">{name} · {t(stage)}<Input value={reason} onChange={(e) => setReason(e.target.value)} /></label><Button type="submit" variant="outline" disabled={action.busy}>{t("save")}</Button><TeachingStatus error={action.error} />
  </form>;
}
