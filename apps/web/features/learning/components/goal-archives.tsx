"use client";

import type { GoalArchiveHeader, GoalArchiveResponse } from "@deeix/api-contract";
import { Archive, ArchiveRestore, Download, Printer, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { useLearningGoalArchives } from "../hooks/use-learning-goal-archives";
import type { PointScoreScope } from "../hooks/use-learning-point-export";
import { downloadTeachingReport, reportStyles } from "../model/teaching-report-document";
import { ArchiveComparison } from "./goal-archive-comparison";
import { useMasteryPeriodLabel } from "./shared/mastery-period-filter";
import { ReportBody } from "./teaching-report";

type View = "current" | "baseline" | "compare";
const selectClass = "h-9 w-full min-w-0 rounded-md border border-input bg-card px-2 text-sm";

export function GoalArchives({ disabled, ...scope }: PointScoreScope & { disabled?: boolean }) {
  const t = useTranslations("learning.archives");
  return <Dialog>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" disabled={disabled}>
        <Archive className="size-4" strokeWidth={1.6} aria-hidden />{t("open")}
      </Button>
    </DialogTrigger>
    <DialogContent data-teaching-dialog aria-describedby={undefined} className="flex max-h-[94svh] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-[1040px]">
      <ArchiveReader {...scope} />
    </DialogContent>
  </Dialog>;
}

function ArchiveReader(scope: PointScoreScope) {
  const t = useTranslations("learning.archives");
  const r = useTranslations("learning.teachingReport");
  const m = useTranslations("learning.mastery");
  const model = useLearningGoalArchives(scope);
  const { user } = useAuthSession();
  const locale = useLocale();
  const period = useMasteryPeriodLabel(scope.period);
  const [term, setTerm] = useState(scope.classroom.academicTerm || "");
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState<View>("current");
  const [success, setSuccess] = useState("");
  const article = useRef<HTMLElement>(null);
  const { current, baseline, saving, loading, error } = model;
  const active = view === "baseline" ? baseline : current;
  const ready = !loading && !error && active && (!model.baseID || baseline);
  const comparing = view === "compare" && baseline && current;
  const label = (header: GoalArchiveHeader) => [header.term, header.title, new Date(header.createdAt).toLocaleString(locale)].join(" · ");
  const showForm = user?.role === "teacher" && (creating || !model.headers.length);
  const filename = comparing ? `${baseline.header.classroomName}_${baseline.header.term}_${current.header.classroomName}_${current.header.term}_${t("compare")}`
    : active ? `${active.header.classroomName}_${active.header.term}_${active.header.title}` : "";

  return <>
    <style>{reportStyles}</style>
    <div data-report-toolbar className="flex flex-wrap items-center gap-2 border-b border-border bg-background px-4 py-3 sm:px-6">
      <DialogTitle className="mr-auto font-display text-xl font-normal">{t("open")}</DialogTitle>
      {user?.role === "teacher" && !!model.headers.length && <Button variant="outline" disabled={saving} onClick={() => setCreating(!creating)}>
        <ArchiveRestore className="size-4" strokeWidth={1.5} aria-hidden />{creating ? t("cancel") : t("new")}
      </Button>}
      <DialogClose asChild><Button size="icon" variant="ghost" aria-label={r("close")}><X className="size-5" strokeWidth={1.5} aria-hidden /></Button></DialogClose>
    </div>
    <div data-report-scroll className="min-h-0 overflow-y-auto">
      <div data-report-toolbar className="space-y-4 wrap-anywhere border-b border-border bg-background px-4 py-4 text-sm sm:px-6">
        {loading ? <p role="status" className="flex items-center gap-2"><Spinner />{t("loading")}</p> :
          error ? <div className="flex items-center gap-3"><p role="alert" className="text-destructive">{error}</p><Button variant="outline" onClick={() => { setView("current"); model.retry(); }}>{m("retry")}</Button></div> :
          <>
            {showForm && <form className="space-y-3" onSubmit={async (event) => {
              event.preventDefault();
              if (await model.save({ term, title })) {
                setCreating(false);
                setSuccess(title);
                setTitle("");
                setView("current");
              }
            }}>
              <h3 className="font-medium">{t("saveScope", { name: scope.classroom.name, period })}</h3>
              <fieldset disabled={saving} className="grid min-w-0 items-end gap-3 sm:grid-cols-[1fr_1.3fr_auto]">
                <label className="grid min-w-0 gap-1.5">{t("term")}<Input required maxLength={64} value={term} onChange={(e) => setTerm(e.target.value)} /></label>
                <label className="grid min-w-0 gap-1.5">{t("title")}<Input required maxLength={120} value={title} placeholder={t("example")} onChange={(e) => setTitle(e.target.value)} /></label>
                <Button type="submit" disabled={saving || !term.trim() || !title.trim()}>{saving && <Spinner />}{t("save")}</Button>
              </fieldset>
              <p>{t("preserve")}</p>
              {model.saveError && <p role="alert" className="text-destructive">{model.saveError}</p>}
            </form>}
            {!showForm && success && <p role="status">{t("saved", { title: success })}</p>}
            {!model.headers.length ? <p role="status">{t("empty")}</p> : <>
              <div className="grid min-w-0 gap-3 md:grid-cols-[1.1fr_0.7fr_1.1fr]">
                <label className="grid min-w-0 gap-1.5">{t("target", { name: scope.classroom.name })}
                  <select aria-label={t("current")} className={selectClass} value={model.id} onChange={(e) => { model.chooseArchive(e.target.value); setView(model.baseID && model.baseID !== e.target.value ? "compare" : "current"); setSuccess(""); }}>
                    {model.headers.map((h) => <option key={h.id} value={h.id}>{label(h)}</option>)}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1.5">{t("class")}
                  <select className={selectClass} value={model.otherID} onChange={(e) => { model.chooseClass(e.target.value); setView("current"); }}>
                    {model.classes.map((c) => <option key={c.id} value={c.id}>{c.name}{c.academicTerm && ` · ${c.academicTerm}`}</option>)}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1.5">{t("baseline")}
                  <select className={selectClass} value={model.baseID} disabled={model.loadingOther || !model.candidates.length}
                    onChange={(e) => { model.setBaseID(e.target.value); setView(e.target.value ? "compare" : "current"); }}>
                    <option value="">{t(model.loadingOther ? "loading" : model.candidates.length ? "choose" : "noOther")}</option>
                    {model.candidates.map((h) => <option key={h.id} value={h.id}>{label(h)}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {model.baseID && (["compare", "baseline", "current"] as const).map((tab) => <Button type="button" variant={view === tab ? "secondary" : "ghost"} key={tab} aria-pressed={view === tab} onClick={() => setView(tab)}>{t(tab)}</Button>)}
                <div className="ml-auto flex flex-wrap gap-2">
                  <Button variant="outline" disabled={!ready} onClick={() => window.print()}><Printer className="size-4" strokeWidth={1.5} aria-hidden />{r("print")}</Button>
                  <Button disabled={!ready} onClick={() => { if (article.current) downloadTeachingReport(article.current, locale, filename); }}>
                    <Download className="size-4" strokeWidth={1.5} aria-hidden />{r("download")}
                  </Button>
                </div>
              </div>
              {ready ? <p className="text-muted-foreground">{t("privacy")}</p> : <p role="status" className="flex items-center gap-2"><Spinner />{t("loading")}</p>}
            </>}
          </>}
      </div>
      {ready && active && <article ref={article} key={`${model.id}/${model.baseID}/${view}`} className="teaching-paper">
        {comparing ? <ArchiveComparison before={baseline} after={current} /> : <ArchiveReport item={active} />}
      </article>}
    </div>
  </>;
}

function ArchiveReport({ item }: { item: GoalArchiveResponse }) {
  const t = useTranslations("learning.archives");
  const a = useTranslations("learning.attainment");
  const locale = useLocale();
  const { header, report, roster } = item;
  const period = useMasteryPeriodLabel(header);
  return <>
    <h1>{header.classroomName} · {header.term} · {header.title}</h1>
    <div className="scope">
      <span>{period}</span><span>{t("created", { date: new Date(header.createdAt).toLocaleString(locale) })}</span>
      <span>{t("versions", { rules: header.rules, version: report.weights.version })}</span>
    </div>
    <details>
      <summary>{t("roster", { count: roster.length })}</summary>
      <table><thead><tr><th>{a("name")}</th><th>{a("user")}</th><th>{a("overall")}</th></tr></thead>
        <tbody>{roster.map((member) => <tr key={member.id}>
          <td>{member.name}</td><td>{member.username}</td>
          <td>{member.attainment.overall == null ? a("pending") : `${Number(member.attainment.overall.toFixed(2))}%`}</td>
        </tr>)}</tbody>
      </table>
    </details>
    <ReportBody data={report} />
  </>;
}
