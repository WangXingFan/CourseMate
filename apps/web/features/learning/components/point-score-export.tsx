"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { type PointScoreScope, useLearningPointExport } from "../hooks/use-learning-point-export";

export function PointScoreExport({ disabled, ...scope }: PointScoreScope & { disabled?: boolean }) {
  const t = useTranslations("learning.attainment");
  const { pending, error, download } = useLearningPointExport(scope);
  return <div className="grid min-w-0 justify-items-start gap-2">
    <Button type="button" variant="outline" disabled={disabled || pending} onClick={() => void download()}>
      <Download className="size-4" strokeWidth={1.6} aria-hidden />
      {pending ? t("preparingScores") : t("pointScoresExcel")}
    </Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
