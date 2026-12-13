"use client";

import Link from "next/link";
import { ArrowRight, Inbox } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SpinnerLabel } from "@/components/ui/spinner";
import { useClassroomFeedback } from "@/features/classrooms/hooks/use-classroom-feedback";

export function StudentFeedback({ accessToken, refreshVersion }: { accessToken: string; refreshVersion: number }) {
  const t = useTranslations("classrooms.feedback");
  const locale = useLocale();
  const model = useClassroomFeedback(accessToken, refreshVersion);
  return <section aria-labelledby="student-feedback" className="min-w-0 rounded-lg border bg-card p-5 shadow-sm classic:rounded-none classic:border-x-0 classic:bg-transparent classic:px-0 classic:py-6 classic:shadow-none" data-student-feedback>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="student-feedback" className="flex items-center gap-2 font-display text-lg font-semibold classic:text-2xl classic:font-normal">
        {t("title")}
        <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-sm font-medium text-secondary-foreground classic:bg-transparent classic:text-base">{model.data?.unreadCount ?? 0}</span>
      </h2>
      <select aria-label={t("filter")} className="h-9 cursor-pointer rounded-md border bg-card px-2 text-sm focus-visible:outline-ring" value={model.unread ? "unread" : "all"} onChange={(event) => model.filter(event.target.value === "unread")}>
        <option value="unread">{t("unread")}</option>
        <option value="all">{t("all")}</option>
      </select>
    </div>
    {model.error && <p role="alert" className="mt-4 text-sm text-destructive">{model.error}</p>}
    {model.loading ? <div className="mt-4" role="status"><SpinnerLabel>{t("loading")}</SpinnerLabel></div> : <>
      {model.data?.items.map((item) => <article key={item.id} className="flex flex-wrap items-center gap-3 border-b py-4 last:border-0 last:pb-0">
        <div className="min-w-0 basis-44 grow space-y-1"><p className="text-sm text-primary">{t(`kinds.${item.kind}`)} · {t(item.readAt ? "read" : "unread")}</p><h3 className="font-display text-base font-semibold wrap-anywhere">{item.title}</h3><time className="text-xs text-muted-foreground" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(locale)}</time></div>
        {item.targetKind !== "lab_report" ? <Button asChild variant="outline"><Link prefetch={false} href={`${item.targetKind === "homework" ? "/homeworks" : "/learn/experiments/assessment"}?message=${encodeURIComponent(item.id)}#${encodeURIComponent(item.targetId)}`}>{t(item.kind === "makeup_opened" || item.kind === "deadline_changed" ? "homework" : "view")}<ArrowRight className="size-4" strokeWidth={1.6} aria-hidden /></Link></Button> : <Button variant="outline" disabled={model.pending} onClick={() => void model.openReport(item)}>{t("view")}<ArrowRight className="size-4" strokeWidth={1.6} aria-hidden /></Button>}
      </article>)}
      {!model.data?.items.length && !model.error && <p className="flex items-center justify-center gap-2 pt-5 pb-2 text-sm text-muted-foreground classic:justify-start"><Inbox className="size-5 classic:hidden" strokeWidth={1.5} aria-hidden />{t("empty")}</p>}
      {(model.offset > 0 || model.data?.items.length === 30) && <div className="mt-4 flex justify-end gap-3"><Button variant="ghost" disabled={!model.offset} onClick={() => model.setOffset(Math.max(0, model.offset - 30))}>{t("previous")}</Button><Button variant="ghost" disabled={model.data?.items.length !== 30} onClick={() => model.setOffset(model.offset + 30)}>{t("next")}</Button></div>}
    </>}
    <Dialog open={!!model.report || model.pending} onOpenChange={(open) => { if (!open) model.close(); }}><DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{model.report?.project ?? t("loading")}</DialogTitle></DialogHeader>
      {model.pending && <SpinnerLabel>{t("loading")}</SpinnerLabel>}
      {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
      {model.report && <><h3 className="font-display text-xl font-normal">{t("comment")}</h3><p className="whitespace-pre-wrap text-base leading-7">{model.report.comment}</p>{model.report.snapshot && <details className="border-t border-border pt-4"><summary className="cursor-pointer text-sm">{t("report")}</summary><article className="mt-4 whitespace-pre-wrap text-sm leading-7">{model.report.snapshot.content}</article></details>}</>}
    </DialogContent></Dialog>
  </section>;
}
