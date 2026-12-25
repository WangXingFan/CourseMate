"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { goals, useLearningCourse } from "@/features/learning";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { TeacherQuestionRequest, TeacherPaperRequest } from "@/shared/api/homework-authoring";
import type { HomeworkPaperResponse, HomeworkQuestionResponse } from "@/shared/api/homeworks";

export function TeacherQuestionForm({ initial, pending, onSave }: { initial: TeacherQuestionRequest; pending: boolean; onSave: (value: TeacherQuestionRequest) => void }) {
  const t = useTranslations("classrooms.authoring");
  const [value, setValue] = useState(initial);
  const { data, error } = useLearningCourse();
  const g = useTranslations("learning.goals");
  const a = useTranslations("learning.attainment");
  return <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); onSave(value); }}>
    <label className="block space-y-2"><span>{t("kind")}</span><select aria-label={t("kind")} className="h-10 w-full rounded-md border border-input bg-background px-3" value={value.kind} onChange={(e) => setValue({ ...value, kind: e.target.value === "blank" ? "blank" : "single", options: e.target.value === "single" ? ["", "", "", ""] : [], answer: "" })}><option value="single">{t("single")}</option><option value="blank">{t("numeric")}</option></select></label>
    <label className="grid gap-2">{a("point")}
      <select className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3" value={value.pointId ?? ""}
        onChange={(event) => {
          const pointId = event.target.value;
          setValue({ ...value, pointId, goal: pointId ? value.goal || "knowledge" : "", difficulty: pointId ? value.difficulty || "medium" : "" });
        }}>
        <option value="">{g("unlinked")}</option>
        {data?.lessons.filter((lesson) => lesson.points.length).map((lesson) => <optgroup key={lesson.id} label={lesson.title}>
          {lesson.points.map((point) => <option key={point.id} value={point.id}>{point.kind === "extension" ? g("extension") : point.id.slice(6)} · {point.title}</option>)}
        </optgroup>)}
      </select>
    </label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {value.pointId && <div className="grid grid-cols-2 gap-3">
      <label className="grid gap-2">{a("objective")}
        <select className="h-10 rounded-md border border-input bg-background px-3" value={value.goal} onChange={(e) => setValue({ ...value, goal: e.target.value })}>
          {goals.map((key) => <option key={key} value={key}>{g(key)}</option>)}
        </select>
      </label>
      <label className="grid gap-2">{a("level")}
        <select className="h-10 rounded-md border border-input bg-background px-3" value={value.difficulty} onChange={(e) => setValue({ ...value, difficulty: e.target.value })}>
          {["easy", "medium", "applied"].map((key) => <option key={key} value={key}>{g(key)}</option>)}
        </select>
      </label>
    </div>}
    <label htmlFor="authored-prompt" className="block space-y-2"><span>{t("prompt")}</span><Textarea aria-label={t("prompt")} id="authored-prompt" required maxLength={6000} rows={4} value={value.prompt} onChange={(e) => setValue({ ...value, prompt: e.target.value })} /></label>
    {value.kind === "single" && <fieldset className="space-y-3"><legend className="mb-2">{t("options")}</legend>{value.options.map((option, index) => <label key={index} className="flex items-center gap-3"><span className="font-mono">{String.fromCharCode(65 + index)}</span><Input required maxLength={2000} value={option} onChange={(e) => setValue({ ...value, options: value.options.map((v, i) => i === index ? e.target.value : v) })} /></label>)}<div className="flex gap-3"><Button type="button" variant="outline" disabled={value.options.length >= 8} onClick={() => setValue({ ...value, options: [...value.options, ""] })}>{t("addOption")}</Button><Button type="button" variant="ghost" disabled={value.options.length <= 2} onClick={() => setValue({ ...value, options: value.options.slice(0, -1), answer: "" })}>{t("removeOption")}</Button></div></fieldset>}
    <label htmlFor="authored-answer" className="block space-y-2"><span>{t("answer")}</span>{value.kind === "single" ? <select aria-label={t("answer")} id="authored-answer" required className="h-10 w-full rounded-md border border-input bg-background px-3" value={value.answer} onChange={(e) => setValue({ ...value, answer: e.target.value })}><option value="">{t("selectAnswer")}</option>{value.options.map((_, index) => <option key={index} value={String(index)}>{String.fromCharCode(65 + index)}</option>)}</select> : <Input id="authored-answer" required maxLength={200} placeholder={t("numericHint")} value={value.answer} onChange={(e) => setValue({ ...value, answer: e.target.value })} />}</label>
    <label htmlFor="authored-explanation" className="block space-y-2"><span>{t("explanation")}</span><Textarea aria-label={t("explanation")} id="authored-explanation" maxLength={6000} rows={4} value={value.explanation} onChange={(e) => setValue({ ...value, explanation: e.target.value })} /></label>
    <Button disabled={pending}>{t("saveQuestion")}</Button>
  </form>;
}

export function TeacherPaperForm({ initial, questions, pending, onSave }: { initial?: HomeworkPaperResponse; questions: HomeworkQuestionResponse[]; pending: boolean; onSave: (value: TeacherPaperRequest) => void }) {
  const t = useTranslations("classrooms.authoring");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [selected, setSelected] = useState((initial?.questions ?? []).map((q) => ({ id: q.id, points: q.points ?? 1 })));
  const [query, setQuery] = useState("");
  const missing = selected.some((q) => !questions.some((entry) => entry.id === q.id));
  const total = selected.reduce((sum, q) => sum + q.points, 0);
  function move(index: number, direction: number) {
    const next = [...selected]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; setSelected(next);
  }
  return <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); onSave({ title, questionIds: selected.map((q) => q.id), points: selected.map((q) => q.points) }); }}>
    <label className="block space-y-2"><span>{t("paperTitle")}</span><Input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
    <p className="text-sm text-muted-foreground">{t("snapshotHint")}</p>
    {missing && <p role="alert" className="text-sm text-destructive">{t("missingQuestion")}</p>}
    <ol className="divide-y divide-border">{selected.map((q, index) => <li key={q.id} className="space-y-3 py-4"><p className="line-clamp-3 break-words">{index + 1}. {questions.find((entry) => entry.id === q.id)?.prompt ?? initial?.questions.find((entry) => entry.id === q.id)?.prompt}</p><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2"><span className="text-sm">{t("points")}</span><Input className="w-20" type="number" required min={1} max={100} value={q.points} onChange={(e) => setSelected(selected.map((entry) => entry.id === q.id ? { ...entry, points: Number(e.target.value) } : entry))} /></label><Button type="button" variant="ghost" disabled={index === 0} onClick={() => move(index, -1)}>{t("up")}</Button><Button type="button" variant="ghost" disabled={index === selected.length - 1} onClick={() => move(index, 1)}>{t("down")}</Button><Button type="button" variant="ghost" onClick={() => setSelected(selected.filter((entry) => entry.id !== q.id))}>{t("remove")}</Button></div></li>)}</ol>
    <label className="block space-y-2"><span>{t("selectQuestions")}</span><Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} /></label>
    <div className="max-h-64 overflow-y-auto divide-y divide-border border-y border-border">{questions.filter((q) => !selected.some((entry) => entry.id === q.id) && q.prompt.toLowerCase().includes(query.toLowerCase())).map((q) => <div key={q.id} className="flex items-center gap-3 py-3"><p className="min-w-0 flex-1 line-clamp-2 break-words text-sm">{q.prompt}</p><Button type="button" variant="outline" disabled={selected.length >= 40} onClick={() => setSelected([...selected, { id: q.id, points: 10 }])}>{t("add")}</Button></div>)}</div>
    <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm">{t("paperMeta", { count: selected.length, total })}</span><Button disabled={pending || !selected.length || missing || total > 1000}>{t("savePaper")}</Button></div>
  </form>;
}
