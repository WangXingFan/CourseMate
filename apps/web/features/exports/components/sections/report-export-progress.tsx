import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/ui/spinner";
import { useExportReportProgress } from "../../hooks/use-export-report-progress";

type Props = { accessToken: string; classroomID: string; progressID?: string };

export function ReportExportProgress({ accessToken, classroomID, progressID }: Props) {
  const t = useTranslations("classrooms.exports");
  const reducedMotion = useReducedMotion();
  const { progress, elapsed } = useExportReportProgress(accessToken, classroomID, progressID);
  const packing = progress && progress.completed === progress.total;
  const title = t(!progressID ? "reportsDownloading" : packing ? "reportsPacking" : "reportsGenerating");
  const count = progress && t("reportsCount", { completed: progress.completed, total: progress.total });
  const time = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <div className="shrink-0 border-t border-border bg-card px-5 py-4 md:px-8">
      <div className="mx-auto grid max-w-5xl gap-3 text-sm">
        <div role="status" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="flex items-center gap-2 font-medium">
            <Spinner className="size-4 text-primary" strokeWidth={1.6} />
            {title}
          </span>
          {progress && <span className="flex items-center gap-3 font-mono">
            {count}
            <span className="font-medium text-primary">{Math.floor(100 * progress.completed / progress.total)}%</span>
          </span>}
        </div>
        <div role="progressbar" aria-label={title} aria-valuenow={progress?.completed} aria-valuemax={progress?.total}
          aria-valuetext={count} className="h-2 overflow-hidden rounded-md bg-primary/15">
          {progress ? (
            <motion.div key="completed" className="h-full origin-left rounded-md bg-primary" initial={false}
              animate={{ scaleX: progress.completed / progress.total }} transition={{ duration: reducedMotion ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }} />
          ) : !reducedMotion && (
            <motion.div key="waiting" className="h-full w-1/3 rounded-md bg-primary" initial={{ x: "-100%" }}
              animate={{ x: "300%" }} transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }} />
          )}
        </div>
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-muted-foreground">
          {progressID && !packing && <p>{t("reportsPreparing")}</p>}
          <span className="font-mono">{t("reportsElapsed", { time })}</span>
        </div>
      </div>
    </div>
  );
}
