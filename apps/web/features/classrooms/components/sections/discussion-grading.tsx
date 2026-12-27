"use client";

import type { DiscussionGroup, DiscussionRoomResponse } from "@deeix/api-contract";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DiscussionModel } from "../../hooks/use-classroom-discussions";

type Props = { room: DiscussionRoomResponse; group: DiscussionGroup; model: DiscussionModel; open: boolean };

export function DiscussionGroupGrade({ room, group, model, open }: Props) {
  const t = useTranslations("classrooms.discussion");
  const { discussion: d, studentId, posts } = room;
  const grade = group.grade;
  if (!grade) return null;
  const reviews = posts.filter((p) => p.group === group.number && p.kind === "peer_review");
  const teacher = posts.find((p) => p.group === group.number && p.kind === "group_review");
  const hasConclusion = posts.some((p) => p.group === group.number && p.kind === "conclusion");
  return <section className="space-y-4 rounded-lg border bg-card p-4">
    <h3 className="font-display text-xl font-normal">{t("groupResult")}</h3>
    <dl className="grid grid-cols-2 gap-4 text-sm">
      {d.peerGrading && <div><dt>{t("peerAverage", { n: grade.peerCount })}</dt><dd className="mt-1 font-mono text-lg">{grade.peerAverage?.toFixed(1) ?? "—"}</dd></div>}
      {d.groupGrading && <div><dt>{t("teacherScore")}</dt><dd className="mt-1 font-mono text-lg">{grade.teacherScore ?? "—"}</dd></div>}
      <div className="border-l-2 border-primary pl-3"><dt>{t("groupTotal")}</dt><dd className="mt-1 font-mono text-lg">{grade.total?.toFixed(1) ?? t("pendingGrade")}</dd></div>
      {d.peerGrading && d.groupGrading && <div>{t("weightRule", { teacher: d.teacherWeight, peer: 100 - d.teacherWeight })}</div>}
    </dl>
    {teacher?.text && <p className="leading-relaxed whitespace-pre-wrap wrap-anywhere">{teacher.text}</p>}
    {!studentId && d.groupGrading && hasConclusion && <GradeEditor key={group.number} room={room} number={group.number} model={model} disabled={model.busy} />}
    {d.peerGrading && reviews.length > 0 && <details>
      <summary className="cursor-pointer text-sm">{t(studentId ? "anonymousReviews" : "peerDetails")}</summary>
      <ul className="mt-3 divide-y">
        {reviews.map((p, i) => <li key={p.id} className="space-y-2 py-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span>{studentId ? t("anonymous", { n: i + 1 }) : room.groups.flatMap((g) => g.members).find((m) => m.id === p.author)?.name}</span>
            <span className="font-mono">{p.score}/100</span>
          </div>
          {p.text && <p className="whitespace-pre-wrap wrap-anywhere">{p.text}</p>}
        </li>)}
      </ul>
      {!studentId && <dl className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-sm">
        {[0, 60, 80].map((min, i) => <div key={min}><dt>{min}–{[59, 79, 100][i]}</dt><dd className="font-mono text-lg">{reviews.filter((p) => p.score != null && p.score >= min && p.score <= [59, 79, 100][i]).length}</dd></div>)}
      </dl>}
    </details>}
    {studentId && open && <p className="text-sm">{t("sharedGroupScore")}</p>}
  </section>;
}

export function GradeEditor({ room, number, model, disabled }: { room: DiscussionRoomResponse; number: number; model: DiscussionModel; disabled: boolean }) {
  const t = useTranslations("classrooms.discussion");
  const kind = room.studentId ? "peer_review" : "group_review";
  const existing = room.posts.find((p) => p.kind === kind && p.group === number && (!room.studentId || p.author === room.studentId));
  const [editing, setEditing] = useState(false);
  const [score, setScore] = useState("");
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const valid = score !== "" && Number.isInteger(Number(score)) && Number(score) >= 0 && Number(score) <= 100;
  function edit() {
    setScore(existing?.score?.toString() ?? "");
    setText(existing?.text ?? "");
    setSaved(false);
    setEditing(true);
  }
  async function submit() {
    if (await model.post({ kind, group: number, score: Number(score), text })) {
      setEditing(false);
      setSaved(true);
    }
  }
  return <div className="space-y-3">
    {!!room.studentId && existing?.score !== undefined && <p className="text-sm">{t("myPeerScore")} <span className="font-mono">{existing.score}/100</span></p>}
    {saved && <p role="status" className="text-sm">{t("reviewSaved")}</p>}
    {!editing ? <Button type="button" variant="outline" disabled={disabled} onClick={edit}>{t(existing ? "editGrade" : room.studentId ? "rateGroup" : "gradeGroup")}</Button> : <>
      <label className="grid gap-2 text-sm">{t("requiredScore")}
        <Input type="number" min={0} max={100} value={score} onChange={(e) => setScore(e.target.value)} />
      </label>
      <label htmlFor={`group-feedback-${number}`} className="grid gap-2 text-sm">{t("groupFeedback")}
        <Textarea id={`group-feedback-${number}`} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="flex gap-2">
        <Button type="button" disabled={disabled || !valid} onClick={submit}>{t("saveReview")}</Button>
        <Button type="button" variant="ghost" disabled={disabled} onClick={() => setEditing(false)}>{t("cancel")}</Button>
      </div>
    </>}
  </div>;
}
