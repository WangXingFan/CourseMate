"use client";

import { ArrowRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/shared/components/theme-provider";
import { useLearningReading } from "@/features/learning/hooks/use-learning-reading";

export function ContinueLearning({ startLabel }: { startLabel?: string }) {
  const t = useTranslations("learning.continuity");
  const classic = useTheme().interfaceStyle === "classic";
  const { data } = useLearningReading();
  if (!data.last && !startLabel) return null;
  const href = data.last ? `/learn/knowledge?lesson=${encodeURIComponent(data.last)}` : "/learn/knowledge";
  if (classic) {
    return (
      <Link href={href} prefetch={false} className="block w-full border-b py-5 text-base wrap-anywhere hover:text-primary focus-visible:outline-ring">
        {data.last ? `${t("resume")} · ${data.title}` : startLabel}
      </Link>
    );
  }
  return (
    <Button asChild variant={startLabel ? "default" : "outline"} className="min-w-0 max-w-full">
      <Link href={href} prefetch={false} title={data.last ? data.title : undefined}>
        <BookOpen className="size-4" strokeWidth={1.6} aria-hidden />
        <span className="truncate">
          {data.last ? <>{t("resume")}<span className="sr-only sm:not-sr-only"> · {data.title}</span></> : startLabel}
        </span>
        <ArrowRight className="hidden size-4 sm:block" strokeWidth={1.6} aria-hidden />
      </Link>
    </Button>
  );
}
