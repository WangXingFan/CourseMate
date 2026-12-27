"use client";

import type { DiscussionRoomResponse } from "@deeix/api-contract";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DiscussionModel } from "../../hooks/use-classroom-discussions";
import { type DiscussionStats, localDeadline, roomStats } from "../../model/discussions";
import { DiscussionMetrics, DiscussionProjection } from "./discussion-projection";
import { DiscussionReport, DiscussionReview } from "./discussion-review";
import { DiscussionGroupGrade, GradeEditor } from "./discussion-grading";

type RoomProps = { room: DiscussionRoomResponse; model: DiscussionModel };
type Group = DiscussionStats["groups"][number];

export function DiscussionRoom({ room, model }: RoomProps) {
  const t = useTranslations("classrooms.discussion");
  const locale = useLocale();
  const { discussion: d, studentId, serverTime } = room;
  const [number, setNumber] = useState(room.groups[0].number);
  const stats = useMemo(() => roomStats(room), [room]);
  const group = stats.groups.find((g) => g.number === number) ?? stats.groups[0];
  const own = group.members.find((m) => m.id === studentId);
  const team = d.mode !== "individual";
  const [now, setNow] = useState(() => Date.parse(serverTime));
  useEffect(() => {
    const offset = Date.parse(serverTime) - Date.now();
    setNow(Date.parse(serverTime));
    if (!d.open) return;
    const timer = window.setInterval(() => setNow(Date.now() + offset), 1000);
    return () => window.clearInterval(timer);
  }, [serverTime, d.open]);
  const left = Math.ceil((Date.parse(d.deadline) - now) / 1000);
  const open = d.open && left > 0;
  const time = !open ? t("ended") : d.phase === "in_class"
    ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`
    : new Date(d.deadline).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
  const shared = room.posts.filter((p) => p.group !== group.number && p.kind === "conclusion");
  return <article className="space-y-5">
    <header className="space-y-4 border-b pb-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <span>{t(d.phase)} · {t(d.mode)}</span>
        {(d.graded || d.peerGrading || d.groupGrading) && <span>{t("graded")}</span>}
        {studentId && <span className="text-primary">{t(d.complete ? "complete" : "incomplete")}</span>}
        <span className="ml-auto font-mono text-lg font-medium text-foreground">{open && t(d.phase === "in_class" ? "remaining" : "end")} {time}</span>
      </div>
      <h2 className="font-display text-3xl font-normal leading-tight wrap-anywhere">{d.title}</h2>
      {d.topic && <p className="leading-relaxed whitespace-pre-wrap wrap-anywhere">{d.topic}</p>}
      {!studentId && <div className="flex flex-wrap items-center justify-between gap-4">
        <DiscussionMetrics stats={stats} />
        <div className="flex flex-wrap gap-2">
          <Timing model={model} open={open} />
          <DiscussionProjection discussion={d} time={time} stats={stats} />
        </div>
      </div>}
    </header>
    {!studentId && <DiscussionReport stats={stats} graded={d.graded} />}
    {!studentId && team && <div className="flex flex-wrap gap-2">
      {stats.groups.map((g) => <Button key={g.number} type="button" variant={g.number === number ? "default" : "outline"} aria-pressed={g.number === number} onClick={() => setNumber(g.number)}>
        {t("team", { n: g.number })} <span className="font-mono">{g.active}/{g.members.length}</span> {g.conclusion && t("done")}
      </Button>)}
    </div>}
    {team && <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 text-sm">
      <h3 className="font-display text-xl font-normal">{t("team", { n: group.number })}</h3>
      {group.members.map((m, i) => <span key={m.id} className="wrap-anywhere">{m.name}{i === 0 && <span className="ml-1 text-primary">· {t("leader")}</span>}</span>)}
    </div>}
    {own?.review && <section className="space-y-2 rounded-lg border bg-card p-4">
      <h3 className="font-display text-lg font-normal">{t("review")} {own.review.score !== undefined && <span className="ml-3 font-mono">{own.review.score}/100</span>}</h3>
      <p className="whitespace-pre-wrap wrap-anywhere">{own.review.text}</p>
    </section>}
    {studentId && <DiscussionGroupGrade room={room} group={group} model={model} open={open} />}
    <div className={studentId ? "space-y-5" : "grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]"}>
      <div className="min-w-0 space-y-4">
        {studentId && d.blind && !own?.opinion && <p className="text-sm text-muted-foreground">{t(open ? "blind" : "locked")}</p>}
        {studentId && open && stats.needsConclusion && !group.conclusion && <p className="text-sm leading-relaxed text-muted-foreground">
          {t("representative")} {d.share && t("share")}
        </p>}
        {(!studentId || open) && <PostEditor key={group.number} model={model} room={room} group={group} />}
        {group.conclusion && <section className="rounded-lg border border-primary/30 bg-primary/5 p-4">
          <h4 className="mb-2 font-display text-lg font-normal">{t("conclusion")}</h4>
          <p className="leading-relaxed whitespace-pre-wrap wrap-anywhere">{group.conclusion.text}</p>
        </section>}
        <ol className="divide-y border-y">
          {group.messages.filter((p) => p.kind !== "conclusion").map((p) => <li key={p.id} className="space-y-2 py-4">
            <div className="flex flex-wrap items-baseline gap-3 text-sm">
              <span className="font-medium wrap-anywhere">{p.kind === "comment" ? t("comment") : group.members.find((m) => m.id === p.author)?.name}</span>
              {p.kind !== "comment" && <span className="text-muted-foreground">{t(p.kind)}</span>}
              <time dateTime={p.createdAt} className="ml-auto font-mono text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleString(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
            </div>
            <p className="leading-relaxed whitespace-pre-wrap wrap-anywhere">{p.text}</p>
          </li>)}
        </ol>
        {!group.messages.length && <p className="text-sm text-muted-foreground">{t("quiet")}</p>}
      </div>
      {!studentId && <div className="space-y-5">
        <DiscussionGroupGrade room={room} group={group} model={model} open={open} />
        <DiscussionReview key={group.number} group={group} model={model} graded={d.graded} />
      </div>}
      {studentId && shared.length > 0 && <section className="space-y-4">
        <h3 className="font-display text-xl font-normal">{t("others")}</h3>
        {shared.map((p) => <article key={p.id} className="space-y-3 border-t pt-4">
          <h4 className="font-display text-lg font-normal">{t("team", { n: p.group })}</h4>
          <p className="leading-relaxed whitespace-pre-wrap wrap-anywhere">{p.text}</p>
          {d.peerGrading && <GradeEditor room={room} number={p.group} model={model} disabled={model.busy || !open} />}
        </article>)}
      </section>}
    </div>
  </article>;
}

function PostEditor({ room, model, group }: RoomProps & { group: Group }) {
  const t = useTranslations("classrooms.discussion");
  const { studentId, discussion: d } = room;
  const [text, setText] = useState("");
  const [conclusion, setConclusion] = useState(false);
  const opinion = group.members.find((m) => m.id === studentId)?.opinion;
  const canConclude = !!studentId && (d.mode === "both" || d.mode === "group") && !group.conclusion && (!d.blind || !!opinion);
  const kind = !studentId ? "comment" : conclusion ? "conclusion" : !opinion && d.mode !== "group" ? "opinion" : "reply";
  async function submit() {
    if (await model.post({ kind, group: group.number, text })) {
      setText("");
      setConclusion(false);
    }
  }
  return <div className="space-y-3">
    <label htmlFor="discussion-post" className="grid gap-2 text-sm">{t(kind)}
      <Textarea id="discussion-post" className="max-h-56 min-h-24" disabled={model.busy} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
    </label>
    <div className="flex flex-wrap items-center gap-3">
      {(canConclude || conclusion) && <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={conclusion} onChange={(e) => setConclusion(e.target.checked)} />
        {t(canConclude ? "asConclusion" : "already")}
      </label>}
      <Button className="ml-auto" type="button" disabled={!text.trim() || model.busy || (conclusion && !canConclude)} onClick={submit}>{t(`send.${kind}`)}</Button>
    </div>
  </div>;
}

function Timing({ open, model }: { open: boolean; model: DiscussionModel }) {
  const t = useTranslations("classrooms.discussion");
  const [date, setDate] = useState(localDeadline);
  const [action, setAction] = useState<"close" | "extend">();
  async function confirm() {
    if (!action) return;
    if (await model.update({ action, deadline: action === "extend" ? new Date(date).toISOString() : undefined })) setAction(undefined);
  }
  return <>
    {open && <Button type="button" variant="ghost" onClick={() => setAction("close")}>{t("close")}</Button>}
    <Button type="button" variant="outline" onClick={() => setAction("extend")}>{t("extend")}</Button>
    {action && <Dialog open onOpenChange={(value) => { if (!value) setAction(undefined); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle className="font-display text-2xl font-normal">{t(action)}</DialogTitle></DialogHeader>
        {action === "extend" ? <label className="grid gap-2 text-sm">{t("end")}
          <Input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
        </label> : <p>{t("closeHint")}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setAction(undefined)}>{t("cancel")}</Button>
          <Button type="button" disabled={model.busy || (action === "extend" && !(Date.parse(date) > Date.now()))} onClick={confirm}>{t("confirm")}</Button>
        </div>
      </DialogContent>
    </Dialog>}
  </>;
}
