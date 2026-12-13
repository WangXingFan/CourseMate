"use client";

import { ArrowRight, ArrowUpRight, BookOpen, Calculator, Code2, ChartNoAxesCombined, Gamepad2, Lightbulb, SlidersHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { LEARNING_TOPICS, type LearningTopic } from "@/features/learning/model/learning-topics";
import { cn } from "@/lib/utils";
import { FourierCanvas } from "@/shared/components/fourier-canvas";
import { useTheme } from "@/shared/components/theme-provider";
import { ContinueLearning } from "./shared/continue-learning";

type LearningPath = "concepts" | "practice" | "tools";

const PATHS = [
  { id: "concepts", icon: Lightbulb },
  { id: "practice", icon: Calculator },
  { id: "tools", icon: SlidersHorizontal },
] as const;

const PRACTICE_LINKS = [
  { id: "mastery", href: "/learn/mastery", icon: Lightbulb },
  { id: "quiz", href: "/learn/quiz", icon: Gamepad2 },
  { id: "progress", href: "/learn/progress", icon: ChartNoAxesCombined },
] as const;

const TOOL_LINKS = [
  { id: "workbench", href: "/learn/workbench", icon: SlidersHorizontal },
  { id: "python", href: "/learn/python", icon: Code2 },
] as const;

export function LearningHub() {
  const t = useTranslations("learning");
  const classic = useTheme().interfaceStyle === "classic";
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activePath, setActivePath] = useState<LearningPath>("concepts");
  const concepts = LEARNING_TOPICS.filter((topic) => topic.group === "concept");

  return (
    <div
      ref={scrollRef}
      className="campus h-full min-h-0 w-full overflow-y-auto bg-background"
    >
      <div className="mx-auto max-w-6xl px-4 pt-3 pb-10 md:px-5 md:pt-7 xl:px-7 classic:max-w-5xl classic:px-5 classic:pt-10 classic:md:px-10 classic:md:pt-16">
        <header className="space-y-4 border-b border-border classic:space-y-8">
          <div className="relative isolate flex min-h-44 flex-col justify-center gap-5 overflow-hidden rounded-lg bg-campus-sky p-5 sm:min-h-48 sm:px-9 lg:min-h-56 classic:min-h-0 classic:flex-row classic:flex-wrap classic:items-center classic:justify-between classic:overflow-visible classic:bg-transparent classic:p-0">
            {!classic && <div aria-hidden className="absolute right-0 bottom-0 -z-10 h-[55%] w-[45%] [mask-image:linear-gradient(to_right,transparent,black_38%)] sm:h-full sm:w-[53%]">
              <div className="absolute inset-0 opacity-10 [background-image:linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] [background-size:32px_32px]" />
              <FourierCanvas />
            </div>}
            <h1 className="font-display text-2xl font-semibold tracking-[-0.025em] sm:max-w-[70%] sm:text-3xl xl:text-4xl classic:max-w-none classic:text-3xl classic:font-normal classic:md:text-4xl">
              {t("hub.title")}
            </h1>
            <div className="flex max-w-[65%] flex-wrap items-center gap-3 classic:contents">
              <Link href="/learn/preview" prefetch={false} className="inline-flex min-h-9 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-ring classic:border classic:bg-transparent classic:text-primary classic:hover:bg-accent">
                <BookOpen className="size-4" strokeWidth={1.6} aria-hidden />{t("preview.title")}<ArrowRight className="size-4" strokeWidth={1.6} aria-hidden />
              </Link>
              <ContinueLearning />
            </div>
          </div>
          <div role="tablist" aria-label={t("hub.paths.label")} className="flex justify-between gap-2 sm:justify-start sm:gap-8">
            {PATHS.map((path) => {
              const Icon = path.icon;
              const active = activePath === path.id;
              return (
                <button
                  key={path.id}
                  id={`learning-path-${path.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`learning-panel-${path.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => {
                    setActivePath(path.id);
                    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onKeyDown={(event) => {
                    const index = PATHS.findIndex((item) => item.id === path.id);
                    const next = event.key === "ArrowRight" ? (index + 1) % PATHS.length
                      : event.key === "ArrowLeft" ? (index + PATHS.length - 1) % PATHS.length
                      : event.key === "Home" ? 0 : event.key === "End" ? PATHS.length - 1 : -1;
                    if (next < 0) return;
                    event.preventDefault();
                    setActivePath(PATHS[next].id);
                    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#learning-path-${PATHS[next].id}`)?.focus();
                  }}
                  className={cn(
                    "group relative -mb-px py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35",
                    "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:bg-primary after:transition-transform after:duration-300",
                    active ? "text-primary after:scale-x-100" : "text-muted-foreground after:scale-x-0 hover:text-foreground",
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold sm:text-base">
                    <Icon className="hidden size-4.5 sm:block" strokeWidth={1.6} aria-hidden />
                    {t(`hub.paths.${path.id}.title`)}
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        <div
          key={activePath}
          id={`learning-panel-${activePath}`}
          role="tabpanel"
          aria-labelledby={`learning-path-${activePath}`}
          className="animate-in fade-in-0 slide-in-from-bottom-1 duration-300"
        >
          {activePath === "concepts" ? <ConceptPanel concepts={concepts} /> : activePath === "practice" ? <PracticePanel /> : <ToolsPanel />}
        </div>
      </div>
    </div>
  );
}

function ConceptPanel({ concepts }: { concepts: LearningTopic[] }) {
  const t = useTranslations("learning");

  return (
    <>
      <SectionHeader title={t("hub.sections.concepts")} count={concepts.length} />
      <ol className="grid gap-3 xl:grid-cols-2 xl:gap-4 classic:block classic:border-t">
        {concepts.map((topic, index) => (
          <TopicRow
            key={topic.id}
            index={index + 1}
            topic={topic}
            title={t(`topics.${topic.id}.title`)}
            tag={t(`topics.${topic.id}.tag`)}
          />
        ))}
      </ol>
    </>
  );
}

function ToolsPanel() {
  const t = useTranslations("learning");

  return (
    <>
      <SectionHeader title={t("hub.sections.tools")} count={TOOL_LINKS.length} />
      <div className="grid gap-3 sm:grid-cols-2">
        {TOOL_LINKS.map((link) => (
          <EntryCard
            key={link.id}
            href={link.href}
            icon={link.icon}
            title={t(`hub.quick.${link.id}.title`)}
          />
        ))}
      </div>
    </>
  );
}

function PracticePanel() {
  const t = useTranslations("learning");

  return (
    <>
      <SectionHeader title={t("hub.sections.practice")} count={PRACTICE_LINKS.length} />
      <div className="grid gap-3 sm:grid-cols-2">
        {PRACTICE_LINKS.map((link) => (
          <EntryCard
            key={link.id}
            href={link.href}
            icon={link.icon}
            title={t(`hub.quick.${link.id}.title`)}
          />
        ))}
      </div>
    </>
  );
}

function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="mt-6 mb-4 flex items-center gap-2 classic:mt-12 classic:justify-between">
      <h2 className="font-display text-xl font-semibold text-foreground classic:text-2xl classic:font-normal">{title}</h2>
      {typeof count === "number" ? (
        <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-sm text-primary tabular-nums classic:bg-transparent classic:text-muted-foreground">{count}</span>
      ) : null}
    </div>
  );
}
function TopicRow({
  index,
  topic,
  title,
  tag,
}: {
  index: number;
  topic: LearningTopic;
  title: string;
  tag: string;
}) {
  const Icon = topic.icon;
  return (
    <li className="min-w-0">
      <Link
        href={topic.href}
        prefetch={false}
        className="group flex h-full items-center gap-3 rounded-lg border border-border bg-card px-4 py-4 shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-primary/40 hover:shadow-md focus-visible:outline-ring sm:gap-4 sm:px-5 sm:py-5 classic:rounded-none classic:border-x-0 classic:border-t-0 classic:bg-transparent classic:px-0 classic:py-5 classic:shadow-none classic:md:py-6"
      >
        <span className="font-mono text-sm text-muted-foreground tabular-nums classic:w-8 classic:md:w-12">
          {String(index).padStart(2, "0")}
        </span>
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground sm:size-11 classic:hidden">
          <Icon className="size-6" strokeWidth={1.6} aria-hidden />
        </span>
        <span className="min-w-0 flex-1 text-base font-semibold wrap-anywhere transition-colors group-hover:text-primary classic:font-display classic:text-xl classic:font-normal">
          {title}
        </span>
        <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex classic:w-32">
          <Icon className="hidden size-4 shrink-0 classic:block" strokeWidth={1.5} aria-hidden />
          {tag}
        </span>
        <ArrowRight
          aria-hidden
          strokeWidth={1.6}
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary"
        />
      </Link>
    </li>
  );
}

function EntryCard({
  href,
  icon: Icon,
  title,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="group flex items-center gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
    >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">
          <Icon className="size-4.5" strokeWidth={1.6} aria-hidden />
        </span>
        <h3 className="min-w-0 flex-1 text-base font-medium text-foreground">{title}</h3>
        <ArrowUpRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
    </Link>
  );
}
