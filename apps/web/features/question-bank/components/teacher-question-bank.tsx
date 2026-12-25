"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { QuestionContent } from "@/shared/components/question-content";
import type { TeacherQuestionRequest } from "@/shared/api/homework-authoring";
import type { HomeworkPaperResponse } from "@/shared/api/homeworks";
import type { QuestionBankItem } from "@/shared/api/question-bank";
import { useQuestionBankTeacherLibrary } from "../hooks/use-question-bank-teacher-library";
import { QuestionBankContent } from "./question-bank-content";
import { TeacherQuestionForm, TeacherPaperForm } from "./teacher-library-forms";

const emptyQuestion: TeacherQuestionRequest = { kind: "single", prompt: "", options: ["", "", "", ""], answer: "", explanation: "" };
export function TeacherQuestionBank({ accessToken, embedded }: { accessToken: string; embedded: boolean }) {
  const t = useTranslations("classrooms.authoring");
  const g = useTranslations("learning.goals");
  const model = useQuestionBankTeacherLibrary(accessToken);
  const [tab, setTab] = useState("builtin"), [query, setQuery] = useState("");
  const [question, setQuestion] = useState<{ id: string; value: TeacherQuestionRequest }>();
  const [paper, setPaper] = useState<{ value?: HomeworkPaperResponse }>();
  const [removing, setRemoving] = useState<{ id: string; paper: boolean }>();
  function copy(item: QuestionBankItem) {
    const part = item.parts[0];
    const answer = part.options.length ? String(part.answers[0].charCodeAt(0) - 65) : part.answers[0];
    const formula = item.formula && ["preview", "in_class", "after_class", "preview_retest", "in_class_retest"].includes(item.category) ? `$$${item.formula}$$` : item.formula;
    setQuestion({ id: "", value: { pointId: part.alignment.pointId, goal: part.alignment.goal, difficulty: part.alignment.difficulty, kind: part.options.length ? "single" : "blank", prompt: [item.prompt, formula, part.label].filter(Boolean).join("\n\n"), options: part.options, answer, explanation: [part.explanation, item.explanation].filter(Boolean).join("\n\n") } });
  }
  return <div className={embedded ? "min-w-0" : "h-full min-h-0 flex-1 overflow-y-auto"}>
    <nav aria-label={t("library")} className="mx-auto flex max-w-6xl flex-wrap gap-2 border-b border-border px-5 py-4 md:px-10">{["builtin", "questions", "papers"].map((key) => <Button key={key} variant={tab === key ? "default" : "ghost"} aria-pressed={tab === key} onClick={() => setTab(key)}>{t(key)}</Button>)}</nav>
    {tab === "builtin" ? <QuestionBankContent accessToken={accessToken} embedded={embedded} onCopy={copy} /> : <section className="mx-auto max-w-6xl space-y-6 px-5 py-8 md:px-10" data-teacher-library>
      <header className="flex flex-wrap items-center justify-between gap-4"><h1 className="font-display text-3xl font-normal">{t(tab)}</h1><div className="flex flex-wrap gap-2"><Button variant="ghost" disabled={model.loading} onClick={model.refresh}>{t("refresh")}</Button><Button onClick={() => tab === "questions" ? setQuestion({ id: "", value: emptyQuestion }) : setPaper({})}>{t(tab === "questions" ? "newQuestion" : "newPaper")}</Button></div></header>
      {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
      {tab === "questions" && <Input aria-label={t("search")} type="search" placeholder={t("search")} value={query} onChange={(e) => setQuery(e.target.value)} />}
      {model.loading ? <p role="status">{t("loading")}</p> : tab === "questions" ? <div className="divide-y divide-border">{model.questions.filter((q) => `${q.prompt} ${q.alignment.title}`.toLowerCase().includes(query.toLowerCase())).map((q) => {
        const value: TeacherQuestionRequest = { pointId: q.alignment.pointId, goal: q.alignment.goal, difficulty: q.alignment.difficulty, kind: q.kind === "single" ? "single" : "blank", prompt: q.prompt, options: q.options ?? [], answer: q.accepted?.[0]?.[0] ?? "", explanation: q.explanation ?? "" };
        return <article key={q.id} className="space-y-4 py-6"><span className="text-sm text-muted-foreground">{t(q.kind === "single" ? "single" : "numeric")} · {q.alignment.pointId ? `${q.alignment.title} · ${g(q.alignment.goal)} · ${g(q.alignment.difficulty)}` : g("unlinked")}</span><QuestionContent content={q.prompt} /><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setQuestion({ id: q.id, value })}>{t("edit")}</Button><Button variant="ghost" onClick={() => setQuestion({ id: "", value })}>{t("copy")}</Button><Button variant="ghost" onClick={() => setRemoving({ id: q.id, paper: false })}>{t("delete")}</Button></div></article>;
      })}{!model.questions.length && <p className="py-12 text-muted-foreground">{t("emptyQuestions")}</p>}</div> : <div className="divide-y divide-border">{model.papers.map((p) => <article key={p.id} className="space-y-4 py-6"><h2 className="font-display text-2xl">{p.title}</h2><p className="text-sm">{t("paperMeta", { count: p.questions.length, total: p.total })}</p><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setPaper({ value: p })}>{t("edit")}</Button><Button asChild variant="outline"><Link href="/classrooms">{t("publish")}</Link></Button><Button variant="ghost" onClick={() => setRemoving({ id: p.id, paper: true })}>{t("delete")}</Button></div></article>)}{!model.papers.length && <p className="py-12 text-muted-foreground">{t("emptyPapers")}</p>}</div>}
    </section>}
    <Dialog open={!!question || !!paper} onOpenChange={(open) => { if (!open && !model.pending) { setQuestion(undefined); setPaper(undefined); } }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" aria-describedby={undefined}><DialogHeader><DialogTitle>{t(question ? "editQuestion" : "editPaper")}</DialogTitle></DialogHeader>{model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}{question && <TeacherQuestionForm initial={question.value} pending={model.pending} onSave={(value) => void model.saveQuestion(question.id, value).then((ok) => { if (ok) { setQuestion(undefined); setTab("questions"); } })} />}{paper && <TeacherPaperForm initial={paper.value} questions={model.questions} pending={model.pending} onSave={(value) => void model.savePaper(paper.value?.id ?? "", value).then((ok) => { if (ok) setPaper(undefined); })} />}</DialogContent></Dialog>
    <Dialog open={!!removing} onOpenChange={(open) => { if (!open && !model.pending) setRemoving(undefined); }}><DialogContent><DialogHeader><DialogTitle>{t("delete")}</DialogTitle><DialogDescription>{t("deleteHint")}</DialogDescription></DialogHeader>{model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}<DialogFooter><Button variant="ghost" disabled={model.pending} onClick={() => setRemoving(undefined)}>{t("cancel")}</Button><Button disabled={model.pending} onClick={() => { if (removing) void model.remove(removing.id, removing.paper).then((ok) => { if (ok) setRemoving(undefined); }); }}>{t("delete")}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
