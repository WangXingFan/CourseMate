"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useClassroomQuizDraft } from "@/features/classrooms/hooks/use-classroom-quiz-draft";
import type { ClassroomQuizDTO } from "@/shared/api/classroom-types";

function localTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16);
}
export function QuizDraftDialog({ accessToken, quiz, onClose }: { accessToken: string; quiz: ClassroomQuizDTO; onClose: () => void }) {
  const t = useTranslations("classrooms.batchCopy");
  const model = useClassroomQuizDraft(accessToken, quiz.id);
  const [title, setTitle] = useState(quiz.title), [startsAt, setStartsAt] = useState(localTime(quiz.startsAt)), [deadline, setDeadline] = useState(localTime(quiz.deadline));
  const valid = !startsAt && !deadline || !!startsAt && !!deadline && Date.parse(deadline) > Math.max(Date.parse(startsAt), Date.now());
  return <Dialog open onOpenChange={(open) => { if (!open && !model.pending) onClose(); }}><DialogContent aria-describedby={undefined}><DialogHeader><DialogTitle>{t("editDraft")}</DialogTitle></DialogHeader><form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void model.save({ title, startsAt: startsAt ? new Date(startsAt).toISOString() : null, deadline: deadline ? new Date(deadline).toISOString() : null }).then((ok) => { if (ok) onClose(); }); }}>
    <fieldset disabled={model.pending} className="space-y-5"><label className="grid gap-2 text-sm"><span>{t("title")}</span><Input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></label><label className="grid gap-2 text-sm"><span>{t("startsAt")}</span><Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></label><label className="grid gap-2 text-sm"><span>{t("deadline")}</span><Input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></label><Button type="button" variant="ghost" onClick={() => { setStartsAt(""); setDeadline(""); }}>{t("manual")}</Button></fieldset>
    {!valid && <p role="alert" className="text-sm text-destructive">{t("invalidWindow")}</p>}{model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}<Button disabled={model.pending || !title.trim() || !valid}>{t("save")}</Button>
  </form></DialogContent></Dialog>;
}
