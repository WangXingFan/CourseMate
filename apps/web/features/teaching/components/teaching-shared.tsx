"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/ui/spinner";

export function TeachingStatus({ error, loading }: { error?: string; loading?: boolean }) {
  const t = useTranslations("teaching");
  if (error) return <p role="alert" className="py-4 text-sm text-destructive">{error}</p>;
  if (loading) return <div role="status" aria-label={t("loading")} className="flex min-h-32 items-center justify-center"><Spinner className="size-5" /></div>;
  return null;
}
export function TeachingTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_tr]:border-b [&_tr]:border-border"><thead><tr>{headers.map((label, index) => <th key={label + index} className="h-10 px-3 text-sm font-medium text-muted-foreground">{label}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
export function TeachingReadouts({ values }: { values: { label: string; value: number | string | null | undefined }[] }) {
  return <dl className="flex flex-wrap gap-6 py-4">{values.map((item) => <div key={item.label} className="border-l-2 border-primary pl-4"><dt className="text-sm text-muted-foreground">{item.label}</dt><dd className="mt-1 font-mono text-xl">{item.value ?? "—"}</dd></div>)}</dl>;
}
export function formatScore(value: number | null | undefined) {
  return value == null ? "—" : value.toFixed(2);
}
