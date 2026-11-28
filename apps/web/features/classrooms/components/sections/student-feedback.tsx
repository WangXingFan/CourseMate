"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SpinnerLabel } from "@/components/ui/spinner";
import { useClassroomFeedback } from "@/features/classrooms/hooks/use-classroom-feedback";

export function StudentFeedback({ accessToken, refreshVersion }: { accessToken: string; refreshVersion: number }) {
  const t = useTranslations("classrooms.feedback");
  const locale = useLocale();
  const model = useClassroomFeedback(accessToken, refreshVersion);
  return <section aria-labelledby="student-feedback" className="mt-8 border-y border-border py-6" data-student-feedback>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 id="student-feedback" className="font-display text-2xl font-normal">{t("title")} <span className="font-mono text-base">{model.data?.unreadCount ?? 0}</span></h2>
      <label className="flex items-center gap-3 text-sm">{t("filter")}<select className="h-9 rounded-md border border-input bg-background px-3" value={model.unread ? "unread" : "all"} onChange={(event) => model.filter(event.target.value === "unread")}><option value="unread">{t("unread")}</option><option value="all">{t("all")}</option></select></label>
    </div>
    {model.error && <p role="alert" className="mt-4 text-sm text-destructive">{model.error}</p>}
    {model.loading ? <div className="mt-4" role="status"><SpinnerLabel>{t("loading")}</SpinnerLabel></div> : <>
      {model.data?.items.map((item) => <article key={item.id} className="flex flex-wrap items-center gap-4 border-b border-border py-5 last:border-0">
        <div className="min-w-0 flex-1 space-y-2"><p className="text-sm">{t(`kinds.${item.kind}`)} · {t(item.readAt ? "read" : "unread")}</p><h3 className="break-words font-display text-xl font-normal">{item.title}</h3><time className="text-xs text-muted-foreground" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(locale)}</time></div>
        {item.targetKind !== "lab_report" ? <Button asChild variant="outline"><Link href={`${item.targetKind === "homework" ? "/homeworks" : "/learn/experiments/assessment"}?message=${encodeURIComponent(item.id)}#${encodeURIComponent(item.targetId)}`}>{t(item.kind === "makeup_opened" || item.kind === "deadline_changed" ? "homework" : "view")}<ArrowRight className="size-4" strokeWidth={1.6} aria-hidden /></Link></Button> : <Button variant="outline" disabled={model.pending} onClick={() => void model.openReport(item)}>{t("view")}<ArrowRight className="size-4" strokeWidth={1.6} aria-hidden /></Button>}
      </article>)}
      {!model.data?.items.length && !model.error && <p className="pt-5 text-sm">{t("empty")}</p>}
      {(model.offset > 0 || model.data?.items.length === 30) && <div className="mt-4 flex justify-end gap-3"><Button variant="ghost" disabled={!model.offset} onClick={() => model.setOffset(Math.max(0, model.offset - 30))}>{t("previous")}</Button><Button variant="ghost" disabled={model.data?.items.length !== 30} onClick={() => model.setOffset(model.offset + 30)}>{t("next")}</Button></div>}
    </>}
    <Dialog open={!!model.report || model.pending} onOpenChange={(open) => { if (!open) model.close(); }}><DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{model.report?.project ?? t("loading")}</DialogTitle></DialogHeader>
      {model.pending && <SpinnerLabel>{t("loading")}</SpinnerLabel>}
      {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
      {model.report && <><h3 className="font-display text-xl font-normal">{t("comment")}</h3><p className="whitespace-pre-wrap text-base leading-7">{model.report.comment}</p>{model.report.snapshot && <details className="border-t border-border pt-4"><summary className="cursor-pointer text-sm">{t("report")}</summary><article className="mt-4 whitespace-pre-wrap text-sm leading-7">{model.report.snapshot.content}</article></details>}</>}
    </DialogContent></Dialog>
  </section>;
}
