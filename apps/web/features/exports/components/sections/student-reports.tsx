import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { REPORT_COURSES, type ExportKind, type useExportCenter } from "../../hooks/use-export-center";

type Props = {
  model: ReturnType<typeof useExportCenter>;
  disabled: boolean;
  downloadButton: (kind: ExportKind, invalid?: boolean) => ReactNode;
};

export function StudentReports({ model: m, disabled, downloadButton }: Props) {
  const t = useTranslations("classrooms.exports");
  const format = useFormatter();
  return <Tabs defaultValue={m.pending === "homework_reports" ? "homework_reports" : "reports"} className="gap-6">
    <TabsList aria-label={t("sections.reportKind")} className="grid w-full grid-cols-2">
      <TabsTrigger value="reports" className="min-h-9 min-w-0 whitespace-normal text-center">{t("items.reports")}</TabsTrigger>
      <TabsTrigger value="homework_reports" className="min-h-9 min-w-0 whitespace-normal text-center">{t("items.homework_reports")}</TabsTrigger>
    </TabsList>
    <TabsContent forceMount value="reports" className="data-[state=inactive]:hidden">
      <section aria-labelledby="export-reports" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4"><h2 id="export-reports" className="font-display text-2xl font-normal">{t("items.reports")}</h2>{downloadButton("reports", !m.validTemplate)}</div>
        <label className="grid gap-2 text-sm"><span>{t("course")}</span><select className="h-9 w-full rounded-md border border-input bg-background px-3" value={m.courseID} disabled={!!m.pending} onChange={(event) => m.setCourseID(event.target.value)}>{REPORT_COURSES.map((item) => <option key={item.id} value={item.id}>{t(`courses.${item.id}`)}</option>)}</select></label>
        <label className="grid gap-2 text-sm"><span>{t("filename")}</span><Input value={m.template} maxLength={120} disabled={!!m.pending} onChange={(event) => m.setTemplate(event.target.value)} /></label>
        <div role="group" className="flex flex-wrap gap-2" aria-label={t("tokens")}>{["班级", "学号", "姓名", "实验", "日期"].map((token) => <Button key={token} variant="ghost" size="sm" disabled={!!m.pending} onClick={() => m.setTemplate((value) => `${value}{${token}}`)}>{`{${token}}`}</Button>)}</div>
        <dl className="grid gap-2 text-sm"><dt>{t("preview")}</dt><dd className="break-all border-l-2 border-primary pl-4 font-mono">{m.preview}</dd></dl>
        {!m.validTemplate && <p role="status" className="text-sm text-destructive">{t("invalidTemplate")}</p>}
      </section>
    </TabsContent>
    <TabsContent forceMount value="homework_reports" className="data-[state=inactive]:hidden">
      <section aria-labelledby="export-homework-reports" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4"><h2 id="export-homework-reports" className="font-display text-2xl font-normal">{t("items.homework_reports")}</h2>{downloadButton("homework_reports", !m.homework || m.homeworkLoading || !!m.homeworkError || !m.validHomeworkTemplate)}</div>
        <label className="grid min-w-0 gap-2 text-sm"><span>{t("homework")}</span><select className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3" value={m.homework?.id ?? ""} disabled={disabled || m.homeworkLoading || !!m.homeworkError || !m.homeworks.length} onChange={(event) => m.setHomeworkID(event.target.value)}>
          {!m.homeworks.length && <option value="">{t(m.homeworkLoading ? "loading" : "noHomeworks")}</option>}
          {m.homeworks.map((item) => <option key={item.id} value={item.id}>{t("homeworkOption", { title: item.title, date: format.dateTime(new Date(item.startsAt), { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Shanghai" }), status: t(`homeworkStatus.${item.status}`) })}</option>)}
        </select></label>
        {m.homeworkError && <p role="alert" className="text-sm text-destructive">{m.homeworkError}</p>}
        {m.homework && <p className="text-sm">{t("homeworkSubmissions", { count: m.homework.submissionCount })}</p>}
        <label className="grid gap-2 text-sm"><span>{t("filename")}</span><Input value={m.homeworkTemplate} maxLength={120} disabled={!!m.pending} onChange={(event) => m.setHomeworkTemplate(event.target.value)} /></label>
        <div role="group" className="flex flex-wrap gap-2" aria-label={t("tokens")}>{["班级", "学号", "姓名", "作业", "日期"].map((token) => <Button key={token} variant="ghost" size="sm" disabled={!!m.pending} onClick={() => m.setHomeworkTemplate((value) => `${value}{${token}}`)}>{`{${token}}`}</Button>)}</div>
        <dl className="grid gap-2 text-sm"><dt>{t("preview")}</dt><dd className="break-all border-l-2 border-primary pl-4 font-mono">{m.homeworkPreview}</dd></dl>
        {!m.validHomeworkTemplate && <p role="status" className="text-sm text-destructive">{t("invalidHomeworkTemplate")}</p>}
      </section>
    </TabsContent>
  </Tabs>;
}
