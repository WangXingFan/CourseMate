"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAdminKnowledgeBasesDefaults } from "@/features/admin/hooks/use-admin-knowledge-bases-defaults";

type DefaultKnowledgeBasesPickerProps = {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
};

export function DefaultKnowledgeBasesPicker({ value, disabled, onChange }: DefaultKnowledgeBasesPickerProps) {
  const t = useTranslations("knowledgeBases.defaultPicker");
  const model = useAdminKnowledgeBasesDefaults();
  const selected = value.split(",").map((id) => id.trim()).filter(Boolean);
  return <div className="min-w-0 space-y-3" data-default-knowledge-picker>
    <p className="text-sm font-medium">{t("title", { count: selected.length })}</p>
    <Input aria-label={t("search")} placeholder={t("search")} value={model.query} onChange={(event) => model.search(event.target.value)} disabled={disabled} />
    <div className="max-h-64 divide-y divide-border overflow-y-auto rounded-md border border-border">
      {model.items.map((item) => <label key={item.publicID} className="flex cursor-pointer items-center gap-3 px-3 py-3 text-sm">
        <Checkbox
          aria-label={item.name}
          checked={selected.includes(item.publicID)}
          disabled={disabled || (!selected.includes(item.publicID) && selected.length >= 8)}
          onCheckedChange={(checked) => onChange((checked === true ? [...selected, item.publicID] : selected.filter((id) => id !== item.publicID)).join(","))}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{item.name}</span>
          <span className="block truncate font-mono text-xs text-muted-foreground" title={item.publicID}>{item.publicID}</span>
        </span>
        <span className="shrink-0 text-sm text-muted-foreground">{t(item.scope === "builtin" ? "platform" : "teacher")}</span>
      </label>)}
      {!model.loading && !model.items.length && <p className="px-3 py-4 text-sm text-muted-foreground">{t("empty")}</p>}
    </div>
    {selected.filter((id) => !model.items.some((item) => item.publicID === id)).map((id) => <div key={id} className="flex items-center justify-between gap-2 text-sm"><span className="break-all font-mono">{id}</span><Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => onChange(selected.filter((item) => item !== id).join(","))}>{t("remove")}</Button></div>)}
    {model.loading && <Spinner className="size-4" />}
    {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
    {model.hasMore && <Button type="button" variant="ghost" disabled={model.loading} onClick={model.loadMore}>{t("more")}</Button>}
  </div>;
}
