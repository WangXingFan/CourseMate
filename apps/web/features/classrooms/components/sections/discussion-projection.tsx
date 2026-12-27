"use client";

import type { DiscussionSummary } from "@deeix/api-contract";
import { Dices, MonitorUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { type DiscussionStats, shuffled } from "../../model/discussions";

export function DiscussionMetrics({ stats }: { stats: DiscussionStats }) {
  const t = useTranslations("classrooms.discussion");
  return <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
    <span>{t("participated")} <strong className="font-mono font-medium">{stats.active}/{stats.members.length} · {Math.round(100 * stats.active / stats.members.length)}%</strong></span>
    {stats.needsConclusion && <span>{t("submitted")} <strong className="font-mono font-medium">{stats.submitted}/{stats.groups.length}</strong></span>}
  </div>;
}

type ProjectionProps = { stats: DiscussionStats; discussion: DiscussionSummary; time: string };

export function DiscussionProjection(props: ProjectionProps) {
  const t = useTranslations("classrooms.discussion");
  return <Dialog>
    <DialogTrigger asChild><Button type="button"><MonitorUp aria-hidden className="size-4" />{t("project")}</Button></DialogTrigger>
    <DialogContent aria-describedby={undefined} className="h-dvh max-h-dvh max-w-full content-start gap-6 rounded-none border-0 bg-background p-5 sm:max-w-full md:p-12">
      <Board {...props} />
    </DialogContent>
  </Dialog>;
}

function Board({ discussion, stats, time }: ProjectionProps) {
  const t = useTranslations("classrooms.discussion");
  const [reveal, setReveal] = useState(false);
  const [pool, setPool] = useState<number[]>([]);
  const [team, setTeam] = useState<number>();
  const [speaker, setSpeaker] = useState("");
  const individual = discussion.mode === "individual";
  const selected = individual ? stats.groups[0] : stats.groups.find((g) => g.number === team);
  function draw() {
    const [next, ...rest] = pool.length ? pool : shuffled(stats.groups.map((g) => g.number));
    setTeam(next);
    setPool(rest);
    setSpeaker("");
  }
  return <>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <span className="font-mono text-3xl text-primary md:text-5xl">{time}</span>
      <DialogClose asChild><Button type="button" variant="outline">{t("exit")}</Button></DialogClose>
    </div>
    <DialogTitle className="font-display text-3xl font-normal leading-tight wrap-anywhere md:text-5xl">{discussion.title}</DialogTitle>
    {discussion.topic && <p className="text-xl leading-relaxed whitespace-pre-wrap wrap-anywhere md:text-2xl">{discussion.topic}</p>}
    <div className="border-y py-5 text-xl md:text-3xl"><DiscussionMetrics stats={stats} /></div>
    <div className="flex flex-wrap items-center gap-3">
      {!individual && <Button type="button" size="lg" onClick={draw}><Dices aria-hidden className="size-5" />{t("drawTeam")}</Button>}
      <Button type="button" size="lg" variant="outline" disabled={!selected} onClick={() => selected && setSpeaker(shuffled(selected.members)[0].name)}>{t("drawSpeaker")}</Button>
      {stats.needsConclusion && <Button type="button" size="lg" variant="outline" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>{t(reveal ? "hide" : "reveal")}</Button>}
      <p role="status" className="ml-auto font-display text-3xl text-primary wrap-anywhere">{team && t("team", { n: team })} {speaker}</p>
    </div>
    {!individual && <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      {stats.groups.map((g) => <section key={g.number} className={team === g.number ? "rounded-lg border-2 border-primary bg-accent p-5" : "rounded-lg border bg-card p-5"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl font-normal">{t("team", { n: g.number })}</h3>
          <span className="font-mono text-xl">{g.active}/{g.members.length}</span>
          {stats.needsConclusion && <span className={g.conclusion ? "text-success" : "text-muted-foreground"}>{t(g.conclusion ? "done" : "waiting")}</span>}
        </div>
        {reveal && g.conclusion && <p className="mt-4 border-t pt-4 text-xl leading-relaxed whitespace-pre-wrap wrap-anywhere">{g.conclusion.text}</p>}
      </section>)}
    </div>}
  </>;
}
