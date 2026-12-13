"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useLearningMastery } from "@/features/learning/hooks/use-learning-mastery";

export function RecommendedPractice() {
  const t = useTranslations("learning.continuity");
  const topics = useTranslations("learningLabs.progress.topics");
  const model = useLearningMastery();
  const weak = model.data?.concepts.filter((concept) => concept.status === "weak" && concept.practiceHref).slice(0, 3) ?? [];
  const links = weak.length
    ? weak.map((concept) => ({ id: concept.id, href: concept.practiceHref, title: concept.title || topics(concept.topic) }))
    : [{ id: "practice", href: "/learn/practice", title: t("explorePractice") }];
  return (
    <section className="min-w-0 rounded-lg border bg-card p-5 shadow-sm classic:rounded-none classic:border-0 classic:border-t classic:bg-transparent classic:px-0 classic:shadow-none">
      <h2 className="font-display text-lg font-semibold classic:text-xl classic:font-normal">{t("recommendations")}</h2>
      {model.error ? <p role="alert" className="mt-3 text-sm text-destructive">{model.error}</p>
        : !model.data ? <p role="status" className="mt-3 text-sm">{t("loading")}</p>
        : links.map((link) => (
          <Link key={link.id} href={link.href} prefetch={false} className="mt-2 flex min-h-9 items-center justify-between gap-2 text-sm font-medium text-primary hover:underline focus-visible:outline-ring">
            {link.title}
            <ArrowUpRight className="size-4 shrink-0" strokeWidth={1.6} aria-hidden />
          </Link>
        ))}
    </section>
  );
}
