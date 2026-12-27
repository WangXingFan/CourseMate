"use client";

import { ArrowLeft, ArrowRight, Plus, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useClassroomDiscussions } from "../../hooks/use-classroom-discussions";
import { DiscussionComposer } from "./discussion-composer";
import { DiscussionRoom } from "./discussion-room";

type Props = { token: string; classID?: string; taskID?: string; grades?: boolean };

export function ClassroomDiscussions({ token, classID, taskID, grades }: Props) {
  const t = useTranslations("classrooms.discussion");
  const locale = useLocale();
  const model = useClassroomDiscussions(token, classID, taskID);
  const [composer, setComposer] = useState(false);
  const [filter, setFilter] = useState(grades ? "graded" : "all");
  const items = model.list?.items.filter((d) => filter === "all" || d.phase === filter || (filter === "graded" && (d.graded || d.peerGrading || d.groupGrading)));
  return <section className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8">
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {model.id ? <Button type="button" variant="ghost" disabled={model.busy} onClick={() => model.select("")}>
          <ArrowLeft className="size-4" aria-hidden />{t("back")}
        </Button> : <h2 className="font-display text-2xl font-normal">{t("title")}</h2>}
        <div className="flex items-center gap-2">
          <Button aria-label={t("refresh")} type="button" size="icon" variant="outline" onClick={model.refresh}><RefreshCw className="size-4" aria-hidden /></Button>
          {classID && !model.id && <Button type="button" onClick={() => setComposer(true)}><Plus aria-hidden className="size-4" />{t("create")}</Button>}
        </div>
      </div>
      {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
      {!model.error && (model.id ? !model.room : !items) && <Spinner className="size-5" />}
      {model.id ? model.room && <DiscussionRoom key={model.id} room={model.room} model={model} /> : <>
        <div className="flex flex-wrap gap-1">
          {["all", "in_class", "after_class", "graded"].map((key) => <Button type="button" key={key} size="sm" variant={filter === key ? "secondary" : "ghost"} aria-pressed={filter === key} onClick={() => setFilter(key)}>{t(key)}</Button>)}
        </div>
        {filter === "graded" && <p className="text-sm text-muted-foreground">{t("separateScores")}</p>}
        {items?.length === 0 && <p className="border-t py-10 text-center text-muted-foreground">{t("empty")}</p>}
        {items && [true, false].map((open) => {
          const rows = items.filter((d) => d.open === open);
          return rows.length > 0 && <section key={String(open)}>
            <h3 className="mb-3 font-display text-xl font-normal">{t(open ? "ongoing" : "ended")} <span className="ml-2 font-mono text-sm text-muted-foreground">{rows.length}</span></h3>
            <ul className="divide-y border-y">
              {rows.map((d) => <li key={d.id}>
                <button type="button" className="flex w-full cursor-pointer items-center gap-4 px-2 py-5 text-left hover:bg-accent" onClick={() => model.select(d.id)}>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="font-display text-xl font-normal wrap-anywhere">{d.title}</p>
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 text-sm text-muted-foreground">
                      <span>{t(d.phase)} · {t(d.mode)}</span>
                      {(d.graded || d.peerGrading || d.groupGrading) && <span>{t("graded")}</span>}
                      <time dateTime={d.deadline}>{t("end")} {new Date(d.deadline).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</time>
                      {!classID && <span className="text-primary">{t(d.complete ? "complete" : "incomplete")}</span>}
                    </div>
                  </div>
                  <ArrowRight aria-hidden className="size-4 shrink-0" />
                </button>
              </li>)}
            </ul>
          </section>;
        })}
      </>}
      {composer && classID && <DiscussionComposer model={model} classID={classID} token={token} close={() => setComposer(false)} />}
    </div>
  </section>;
}
