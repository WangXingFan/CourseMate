"use client";

import { useTeachingMutations, useTeachingPortfolios } from "../hooks/use-teaching-workflows";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { TeachingClassroom, TeachingPortfolio } from "@/shared/api/teaching";
import { createSecureUUID } from "@/shared/lib/secure-id";

import { TeachingReadouts, TeachingStatus } from "./teaching-shared";

export function PortfolioAnalytics({ token, classrooms }: { token: string; classrooms: TeachingClassroom[] }) {
  const t = useTranslations("teaching");
  const model = useTeachingPortfolios(token);
  const action = useTeachingMutations(token);
  const [draft, setDraft] = useState<TeachingPortfolio>();
  const [weightName, setWeightName] = useState("");
  const kinds = ["student_feedback", "peer_observation", "improvement", "grading_before", "grading_after", "ai_draft", "ai_review", "resource"];
  function perItem(kind: string) {
    const entries = draft?.entries.filter((e) => e.kind === kind) ?? [];
    const count = entries.reduce((sum, e) => sum + e.count, 0);
    return count ? (entries.reduce((sum, e) => sum + e.minutes, 0) / count).toFixed(2) : "—";
  }
  return <section className="space-y-6">
    <details><summary className="cursor-pointer text-sm">{t("weights")}</summary><p className="py-3 text-sm leading-7">{t("portfolioHint")}</p></details>
    <TeachingStatus error={action.error || model.error} loading={model.loading} />
    <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => setDraft({ id: "", version: 0, classroomId: 0, term: "", threshold: 0.6, rulesLocked: false, weights: { "课堂任务": 10, "作业订正": 15, "实验验收": 20, "工程解释": 10, "AI核验": 5, "期末独立考核": 40 }, entries: [], resources: [] })}>{t("newPortfolio")}</Button>{model.data?.portfolios.map((p) => <Button key={p.id} variant={draft?.id === p.id ? "default" : "outline"} onClick={() => setDraft(structuredClone(p))}>{p.term} · {classrooms.find((c) => c.id === p.classroomId)?.name}</Button>)}</div>
    {draft && <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); void action.savePortfolio(draft, (saved) => { setDraft(saved); model.refresh(); }); }}>
      <div className="flex flex-wrap gap-4"><label className="grid gap-2 text-sm">{t("classroom")}<select required className="h-9 rounded-md border border-input bg-background px-3" disabled={!!draft.id} value={draft.classroomId || ""} onChange={(e) => setDraft({ ...draft, classroomId: Number(e.target.value) })}><option value="">{t("classroom")}</option>{classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="grid gap-2 text-sm">{t("term")}<Input required disabled={draft.rulesLocked} value={draft.term} onChange={(e) => setDraft({ ...draft, term: e.target.value })} /></label><label className="grid gap-2 text-sm">{t("threshold")}<Input required disabled={draft.rulesLocked} className="w-28" type="number" min="0.01" max="1" step="0.01" value={draft.threshold} onChange={(e) => setDraft({ ...draft, threshold: Number(e.target.value) })} /></label></div>
      <fieldset className="flex flex-wrap gap-4"><legend className="mb-3 text-sm">{t("weights")}</legend>{Object.entries(draft.weights).map(([name, value]) => <label key={name} className="grid gap-2 text-sm">{name}<Input required disabled={draft.rulesLocked} type="number" min="0" max="100" step="0.5" value={value} onChange={(e) => setDraft({ ...draft, weights: { ...draft.weights, [name]: Number(e.target.value) } })} /></label>)}</fieldset>
      {!draft.rulesLocked && <div className="flex flex-wrap gap-3"><Input className="max-w-xs" aria-label={t("weightName")} value={weightName} onChange={(e) => setWeightName(e.target.value)} /><Button type="button" variant="outline" disabled={!weightName.trim() || weightName in draft.weights} onClick={() => { setDraft({ ...draft, weights: { ...draft.weights, [weightName.trim()]: 0 } }); setWeightName(""); }}>{t("newWeight")}</Button></div>}
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" disabled={model.data?.portfolios.find((p) => p.id === draft.id)?.rulesLocked} checked={draft.rulesLocked} onChange={(e) => setDraft({ ...draft, rulesLocked: e.target.checked })} />{t("rulesLocked")}</label>
      {draft.rulesLocked && <p className="text-sm">{t("lockRulesNote")}</p>}
      <details><summary className="cursor-pointer py-3 text-base">{t("resources")}</summary>
        {draft.resources.map((resource, index) => <fieldset key={index} className="grid gap-3 border-t border-border py-4 sm:grid-cols-3">{(["title", "url", "source"] as const).map((field) => <label key={field} className="grid gap-2 text-sm">{t(field)}<Input required value={resource[field]} onChange={(e) => setDraft({ ...draft, resources: draft.resources.map((r, i) => i === index ? { ...r, [field]: e.target.value } : r) })} /></label>)}<Button type="button" variant="ghost" onClick={() => setDraft({ ...draft, resources: draft.resources.filter((_, i) => i !== index) })}>{t("remove")}</Button></fieldset>)}
        <Button type="button" variant="outline" onClick={() => setDraft({ ...draft, resources: [...draft.resources, { title: "", url: "", source: "" }] })}>{t("add")} {t("resource")}</Button>
      </details>
      <TeachingReadouts values={[{ label: t("teacherMinutesBefore"), value: perItem("grading_before") }, { label: t("teacherMinutesAfter"), value: perItem("grading_after") }]} />
      {draft.entries.map((entry, index) => {
        const update = (patch: Partial<typeof entry>) => setDraft({ ...draft, entries: draft.entries.map((v, i) => i === index ? { ...v, ...patch } : v) });
        return <fieldset key={entry.id} className="space-y-4 border-t border-border pt-5"><div className="flex flex-wrap gap-4"><label className="grid gap-2 text-sm">{t("kind")}<select className="h-9 rounded-md border border-input bg-background px-3" value={entry.kind} onChange={(e) => update({ kind: e.target.value })}>{kinds.map((kind) => <option key={kind} value={kind}>{t(kind === "resource" ? "resourceEntry" : kind)}</option>)}</select></label><label className="grid gap-2 text-sm">{t("date")}<Input required type="date" value={entry.date} onChange={(e) => update({ date: e.target.value })} /></label><label className="grid gap-2 text-sm">{t("lesson")}<Input value={entry.lessonId} onChange={(e) => update({ lessonId: e.target.value })} /></label></div>
          <label className="grid gap-2 text-sm">{t("title")}<Input required value={entry.title} onChange={(e) => update({ title: e.target.value })} /></label>
          {(["evidence", "action", "followup"] as const).map((field) => <label htmlFor={`${entry.id}-${field}`} key={field} className="grid gap-2 text-sm">{t(field)}<Textarea id={`${entry.id}-${field}`} value={entry[field]} onChange={(e) => update({ [field]: e.target.value })} /></label>)}
          <div className="flex flex-wrap gap-4">{(["count", "minutes"] as const).map((field) => <label key={field} className="grid gap-2 text-sm">{t(field)}<Input type="number" min="0" step={field === "count" ? "1" : "0.1"} value={entry[field]} onChange={(e) => update({ [field]: Number(e.target.value) })} /></label>)}<Button type="button" variant="ghost" onClick={() => setDraft({ ...draft, entries: draft.entries.filter((e) => e.id !== entry.id) })}>{t("remove")}</Button></div>
        </fieldset>;
      })}
      <Button type="button" variant="outline" onClick={() => setDraft({ ...draft, entries: [...draft.entries, { id: createSecureUUID(), kind: "improvement", lessonId: "", title: "", evidence: "", action: "", followup: "", date: new Date().toISOString().slice(0, 10), count: 0, minutes: 0 }] })}>{t("newEntry")}</Button>
      <div className="flex gap-3"><Button type="submit" disabled={action.busy}>{t("save")}</Button>{draft.id && <Button type="button" variant="outline" disabled={action.busy} onClick={() => void action.download(`portfolios/${draft.id}/export`, "semester-report.xlsx")}>{t("exportReport")}</Button>}</div>
    </form>}
  </section>;
}
