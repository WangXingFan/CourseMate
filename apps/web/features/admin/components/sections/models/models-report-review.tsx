"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAdminModelsReportReview } from "@/features/admin/hooks/use-admin-models-report-review";

function ReviewModelForm() {
  const t = useTranslations("learning.virtualLab.report.review");
  const model = useAdminModelsReportReview();
  return <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); void model.save(); }}>
    {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
    <label className="block space-y-2 text-sm" htmlFor="report-model-search"><span>{t("modelSearch")}</span><Input id="report-model-search" value={model.query} onChange={(event) => model.setQuery(event.target.value)} /></label>
    <label className="block space-y-2 text-sm" htmlFor="report-review-model"><span>{t("modelLabel")}</span><select id="report-review-model" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={model.loading || model.pending} value={model.value} onChange={(event) => model.setValue(event.target.value)}>
      <option value="">{t("modelDisabled")}</option>
      {model.value && !model.models.some((item) => item.platformModelName === model.value) && <option value={model.value}>{model.value}</option>}
      {model.models.map((item) => <option key={item.id} value={item.platformModelName}>{item.platformModelName}</option>)}
    </select></label>
    <p className="text-sm">{t("modelImageNote")}</p>
    <Button type="submit" disabled={model.loading || model.pending || model.saved === model.value}>{t("modelSave")}</Button>
    {model.didSave && model.saved === model.value && <p role="status" className="text-sm">{t("modelSaved")}</p>}
  </form>;
}

export function ModelsReportReview() {
  const t = useTranslations("learning.virtualLab.report.review");
  return <Dialog><DialogTrigger asChild><Button variant="outline">{t("modelTitle")}</Button></DialogTrigger><DialogContent aria-describedby={undefined}><DialogHeader><DialogTitle>{t("modelTitle")}</DialogTitle></DialogHeader><ReviewModelForm /></DialogContent></Dialog>;
}
