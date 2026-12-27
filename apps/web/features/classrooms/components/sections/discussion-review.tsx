"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DiscussionModel } from "../../hooks/use-classroom-discussions";
import type { DiscussionStats } from "../../model/discussions";

type Group = DiscussionStats["groups"][number];
type Props = { group: Group; model: DiscussionModel; graded: boolean };

export function DiscussionReport({ stats, graded }: { stats: DiscussionStats; graded: boolean }) {
  const t = useTranslations("classrooms.discussion");
  const silent = stats.members.filter((m) => !m.count);
  const waiting = stats.groups.filter((g) => !g.conclusion);
  const scores = stats.members.filter((m) => m.review?.score !== undefined);
  const groupGraded = stats.groups.some((g) => g.grade);
  return <details className="border-b pb-4 text-sm">
    <summary className="cursor-pointer font-medium">{t("summary")} · {t("silent", { n: silent.length })}</summary>
    <div className="mt-4 space-y-3">
      {silent.length > 0 && <p className="leading-relaxed wrap-anywhere">{t("silent", { n: silent.length })}　{silent.map((m) => m.name).join(" · ")}</p>}
      {stats.needsConclusion && waiting.length > 0 && <p className="leading-relaxed">{t("missingGroups")}　{waiting.map((g) => t("team", { n: g.number })).join(" · ")}</p>}
      {graded && <p>{t("marked", { n: scores.length, total: stats.members.length })}</p>}
      <div className="max-h-80 overflow-auto rounded-md border">
        <table className="w-full text-left whitespace-nowrap">
          <thead className="sticky top-0 bg-card text-muted-foreground">
            <tr>
              {stats.groups.length > 1 && <th className="p-3 font-medium">{t("groupLabel")}</th>}
              <th className="p-3 font-medium">{t("student")}</th>
              <th className="p-3 font-medium">{t("posts")}</th>
              <th className="p-3 font-medium">{t("progress")}</th>
              {graded && <th className="p-3 font-medium">{t("points")}</th>}
              {groupGraded && <th className="p-3 font-medium">{t("groupTotal")}</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {stats.groups.flatMap((g) => g.members.map((m) => <tr key={m.id}>
              {stats.groups.length > 1 && <td className="px-3 py-2">{t("team", { n: g.number })}</td>}
              <td className="px-3 py-2">{m.name}</td>
              <td className="px-3 py-2 font-mono">{m.count}</td>
              <td className="px-3 py-2">{t(m.complete ? "complete" : "incomplete")}</td>
              {graded && <td className="px-3 py-2 font-mono">{m.review?.score ?? "—"}</td>}
              {groupGraded && <td className="px-3 py-2 font-mono">{g.grade?.total?.toFixed(1) ?? "—"}</td>}
            </tr>))}
          </tbody>
        </table>
      </div>
    </div>
  </details>;
}

export function DiscussionReview({ group, model, graded }: Props) {
  const t = useTranslations("classrooms.discussion");
  const [target, setTarget] = useState("");
  const member = group.members.find((m) => m.id === target);
  const absent = group.members.filter((m) => !m.count);
  return <section className="rounded-lg border bg-card p-4">
    <h4 className="font-display text-xl font-normal">{t("report")}</h4>
    {absent.length > 0 && <p className="mt-3 text-sm leading-6 wrap-anywhere text-muted-foreground">
      {t("silent", { n: absent.length })}　{absent.map((m) => m.name).join(" · ")}
    </p>}
    <ul className="mt-3 divide-y">
      {group.members.map((m) => <li key={m.id} className="flex items-center gap-3 py-3 text-sm">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="wrap-anywhere">{m.name}</p>
          <p className="text-muted-foreground">{t("postCount", { n: m.count })} · {t(m.complete ? "complete" : "incomplete")}</p>
        </div>
        {m.review?.score !== undefined && <span className="font-mono text-base">{m.review.score}</span>}
        <Button type="button" size="sm" variant="outline" onClick={() => setTarget(m.id)}>{t(m.review ? "edited" : "evaluate")}</Button>
      </li>)}
    </ul>
    {member && <ReviewEditor member={member} group={group} model={model} graded={graded} close={() => setTarget("")} />}
  </section>;
}

function ReviewEditor({ member, group, model, graded, close }: Props & { member: Group["members"][number]; close: () => void }) {
  const t = useTranslations("classrooms.discussion");
  const [text, setText] = useState(member.review?.text ?? "");
  const [score, setScore] = useState(member.review?.score?.toString() ?? "");
  const points = score === "" ? undefined : Number(score);
  const valid = points === undefined ? !!text.trim() : Number.isInteger(points) && points >= 0 && points <= 100;
  async function save() {
    if (await model.post({ group: group.number, kind: "review", target: member.id, text, score: points })) {
      toast.success(t("reviewSaved"));
      close();
    }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !model.busy) close(); }}>
    <DialogContent aria-describedby={undefined}>
      <DialogHeader><DialogTitle className="font-display text-2xl font-normal">{member.name} · {t("evaluate")}</DialogTitle></DialogHeader>
      <div className="max-h-48 space-y-3 overflow-y-auto">
        {group.messages.filter((p) => p.author === member.id).map((p) => <p key={p.id} className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">
          <span className="mr-3 text-muted-foreground">{t(p.kind)}</span>{p.text}
        </p>)}
      </div>
      <label htmlFor="discussion-review" className="grid gap-2 text-sm">{t("private")}
        <Textarea id="discussion-review" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
      </label>
      {graded && <label className="grid gap-2 text-sm">{t("score")}
        <Input value={score} type="number" min={0} max={100} onChange={(e) => setScore(e.target.value)} />
      </label>}
      <div className="flex items-center justify-end gap-2">
        <Button type="button" disabled={model.busy} variant="ghost" onClick={close}>{t("cancel")}</Button>
        <Button type="button" disabled={model.busy || !valid} onClick={save}>{t("saveReview")}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
