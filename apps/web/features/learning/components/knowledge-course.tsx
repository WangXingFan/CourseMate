"use client";

import { ArrowLeft, ArrowRight, BookOpen, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLearningCourse, useLearningCourseLesson } from "@/features/learning/hooks/use-learning-course";
import type { LearningCourseLessonData } from "@/shared/api/learning-types";
import { StreamdownRender } from "@/shared/components/markdown/streamdown-render";
import { LessonVideos } from "./shared/lesson-videos";
import { LearningHelp } from "./shared/learning-help";
import { useLearningReading, useLearningCourseSearch } from "@/features/learning/hooks/use-learning-reading";
import { courseDirectory } from "@/features/learning/model/course-directory";


export function KnowledgeCourse({ preview = false }: { preview?: boolean }) {
  const t = useTranslations("learning.knowledge");
  const teaching = useTranslations("teaching");
  const p = useTranslations("learning.preview");
  const params = useSearchParams();
  const c = useTranslations("learning.continuity");
  const reading = useLearningReading();
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const restored = React.useRef("");
  const [bookmarksOnly, setBookmarksOnly] = React.useState(false);
  const catalog = useLearningCourse();
  const [search, setSearch] = React.useState("");
  const [chapter, setChapter] = React.useState("");
  const searchResult = useLearningCourseSearch(search);
  const m = useTranslations("learning.mastery");
  const { sections, extensions, references } = courseDirectory(catalog.data?.lessons ?? []);
  const directory = [...sections, ...extensions, ...references];
  type Entry = (typeof directory)[number];
  const lessonHref = (id: string, point?: string) => `/learn/${preview ? "preview" : "knowledge"}?lesson=${encodeURIComponent(id)}${point ? `&point=${encodeURIComponent(point)}` : ""}`;
  const entryHref = (entry: Entry) => lessonHref(entry.id, entry.points[0]?.kind === "extension" ? entry.key : undefined);
  const requested = params.get("lesson")?.trim() || (!preview && reading.data.last);
  const selected = (requested && directory.some((entry) => entry.id === requested) ? requested : directory[0]?.id) ?? "";
  const detail = useLearningCourseLesson(selected);
  const pointId = params.get("point") || (!preview && !params.has("lesson") ? reading.data.point : "");
  const current = directory.find((entry) => entry.id === selected && entry.key === pointId) ?? directory.find((entry) => entry.id === selected);
  const active = current?.points.find((point) => point.id === pointId) ?? current?.points[0];
  const related = sections.flatMap((section) => section.points
    .filter((point) => active?.relatedIds.includes(point.id))
    .map((point) => ({ ...point, number: section.number, lessonId: section.id })));
  const chapters = [...new Set(sections.map((lesson) => lesson.chapter))];
  const readingKey = current?.key ?? selected;
  const matches = (entry: Entry) => (!chapter || entry.chapter === chapter)
    && (!bookmarksOnly || reading.data.bookmarks.includes(entry.key))
    && (!search.trim() || searchResult.matches.includes(entry.id));
  const filtered = sections.filter(matches);
  const extra = extensions.filter(matches);
  const resources = references.filter(matches);
  const siblings = !current?.points.length ? references : active?.kind === "extension" ? extensions : sections;
  const index = current ? siblings.indexOf(current) : -1;
  const previous = siblings[index - 1];
  const next = index >= 0 ? siblings[index + 1] : undefined;

  const catalogRef = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    const nav = catalogRef.current;
    const row = nav?.querySelector<HTMLElement>('[aria-current="location"]') ?? nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !row) return;
    const top = row.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    if (top < 0 || top + row.offsetHeight > nav.clientHeight) nav.scrollTop += top - nav.clientHeight / 3;
  }, [readingKey, active?.id]);

  function row(entry: Entry) {
    const open = entry.key === current?.key;
    return <div key={entry.key} className="border-b border-border">
      <Link href={entryHref(entry)} prefetch={false} aria-current={open ? "page" : undefined}
        className="flex gap-2 rounded-sm px-2 py-2.5 text-sm leading-5 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-accent aria-[current=page]:text-foreground">
        {entry.number && <span className="w-7 shrink-0 font-mono text-xs leading-5">{entry.number}</span>}
        <span>{entry.title}</span>
      </Link>
      {(open || !!search.trim()) && entry.points.length > 1 && <div className="my-1 ml-3 border-l border-border">
        {entry.points.filter((point) => open || [point.id, point.title, point.summary, point.formula, point.example, point.mistake, point.application, ...point.objectives].join(" ").toLowerCase().includes(search.trim().toLowerCase())).map((point) => <Link key={point.id} href={lessonHref(entry.id, point.id)} prefetch={false}
          aria-current={point.id === active?.id ? "location" : undefined}
          className="flex items-start justify-between gap-2 px-3 py-1.5 text-sm leading-5 text-muted-foreground hover:text-foreground aria-[current=location]:font-medium aria-[current=location]:text-primary aria-[current=location]:shadow-[inset_2px_0_0_var(--primary)]">
          <span>{point.title}</span>
          <span className="shrink-0 text-xs leading-5">{m(`kind.${point.kind}`)}</span>
        </Link>)}
      </div>}
    </div>;
  }

  React.useEffect(() => {
    if (!reading.ready || !detail.data || preview || restored.current === detail.ownerKey + pointId) return;
    const position = reading.data.positions[pointId || selected] ?? 0;
    const title = current?.title ?? detail.data.lesson.title;
    const frame = requestAnimationFrame(() => {
      restored.current = detail.ownerKey + pointId;
      const element = scrollRef.current;
      if (element) element.scrollTop = position;
      reading.remember(selected, title, position, pointId);
    });
    return () => cancelAnimationFrame(frame);
  }, [reading.ready, reading.data.positions, reading.remember, detail.data, detail.ownerKey, selected, preview, pointId, current?.title]);
  React.useEffect(() => {
    const element = scrollRef.current;
    if (!element || !detail.data || !reading.ready || preview) return;
    const title = current?.title ?? detail.data.lesson.title;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => reading.remember(selected, title, element.scrollTop, pointId);
    const onScroll = () => { clearTimeout(timer); timer = setTimeout(save, 250); };
    element.addEventListener("scroll", onScroll);
    return () => { clearTimeout(timer); element.removeEventListener("scroll", onScroll); };
  }, [detail.data, reading.ready, reading.remember, selected, preview, pointId, current?.title]);

  return (
    <div ref={scrollRef} className="h-full min-h-0 overflow-y-auto bg-background [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="mx-auto w-full max-w-5xl px-5 pt-6 pb-16 md:px-10 md:pt-10">
        <Link href="/learn" prefetch={false} className="inline-flex items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"><ArrowLeft className="size-4" strokeWidth={1.6} aria-hidden />{t("back")}</Link>
        <header className="mt-6 mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-border pb-8">
          <h1 className="font-display text-3xl leading-[1.12] font-normal tracking-[-0.015em] text-foreground md:text-4xl">{preview ? p("title") : t("title")}</h1>
          <div className="flex gap-3"><Button asChild variant="outline"><Link href="/learn/graph">{teaching("graph")}</Link></Button><Button asChild variant="outline"><Link href="/learn/teaching">{teaching("studentTasks")}</Link></Button></div>
        </header>

        {catalog.error && <ErrorNotice error={catalog.error} reload={catalog.reload} />}
        <div className="grid items-start gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="min-w-0 lg:sticky lg:top-4">
            <label htmlFor="knowledge-search" className="mb-2 flex items-center gap-2 text-sm font-medium"><Search className="size-4" strokeWidth={1.6} aria-hidden />{t("catalog")}</label>
            <Input id="knowledge-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={c("searchBody")} maxLength={100} />
            <label htmlFor="knowledge-chapter" className="sr-only">{t("chapter")}</label>
            <select id="knowledge-chapter" value={chapter} onChange={(event) => setChapter(event.target.value)} className="mt-2 h-9 w-full rounded-md border border-input/70 bg-background px-2 text-sm">
              <option value="">{t("chooseChapter")}</option>
              {chapters.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <Button variant="ghost" className="mt-3" aria-pressed={bookmarksOnly} onClick={() => setBookmarksOnly(!bookmarksOnly)}>{c(bookmarksOnly ? "allLessons" : "bookmarks")}</Button>
            {searchResult.loading && <p role="status" className="py-2 text-sm">{c("loading")}</p>}
            {searchResult.error && <p role="alert" className="py-2 text-sm text-destructive">{searchResult.error}</p>}
            <nav ref={catalogRef} aria-label={t("catalog")} className="mt-4 max-h-60 overflow-y-auto border-t border-border lg:max-h-[65vh]">
              {chapters.map((title) => {
                const rows = filtered.filter((entry) => entry.chapter === title);
                const optional = extra.filter((entry) => entry.chapter === title);
                if (!rows.length && !optional.length) return null;
                return <section key={title}>
                  <h2 className="bg-muted/60 px-2 py-2 text-sm font-medium">{title}</h2>
                  {rows.map(row)}
                  {!!optional.length && <details open={!!search || optional.some((entry) => entry.key === current?.key)}>
                    <summary className="cursor-pointer px-2 py-2 text-sm text-muted-foreground">{t("extensions")} · {optional.length}</summary>
                    {optional.map(row)}
                  </details>}
                </section>;
              })}
              {!!resources.length && <details open={!!search || !current?.points.length}>
                <summary className="cursor-pointer px-2 py-3 text-sm font-medium">{t("resources")} · {resources.length}</summary>
                {resources.map(row)}
              </details>}
              {catalog.data && !filtered.length && !extra.length && !resources.length && <p className="py-4 text-sm text-muted-foreground">{t("empty")}</p>}
            </nav>
          </aside>

          <main className="min-w-0">
            {reading.failed && <p role="alert" className="mb-4 text-sm text-destructive">{c("storageFailed")}</p>}
            {detail.data && <div className="mb-5 flex flex-wrap gap-3"><Button variant="outline" aria-pressed={reading.data.bookmarks.includes(readingKey)} onClick={() => reading.toggleBookmark(readingKey)}>{c(reading.data.bookmarks.includes(readingKey) ? "unbookmark" : "bookmark")}</Button>{active?.canPractice && <Button asChild variant="outline"><Link href={`/learn/practice?concept=${encodeURIComponent(active.id)}`}>{c("practice")}</Link></Button>}{active?.labTasks.map((task) => <Button key={task} asChild variant="ghost"><Link href={`/learn/experiments/workspace#task/${task}`}>{c("experiments")} · {task}</Link></Button>)}<LearningHelp title={active?.title ?? detail.data.lesson.title} context={active ? [active.summary, active.formula, active.example, active.application].join("\n") : detail.data.markdown} returnHref={lessonHref(selected, active?.id)} /></div>}
            {/* With an empty catalog there is no lesson to load; the sidebar already shows the empty state. */}
            {catalog.data && !selected ? null : detail.error ? <ErrorNotice error={detail.error} reload={detail.reload} /> : !detail.data ? <p role="status" className="py-12 text-sm text-muted-foreground">{t("loading")}</p> : <LessonContent key={`${detail.ownerKey}|${detail.data.version}|${active?.id}`} data={detail.data} preview={preview} point={active} />}
            {detail.data && related.length > 0 && <nav aria-label={t("related")} className="mt-6 flex flex-wrap items-baseline gap-x-5 gap-y-2 text-sm">
              <span className="text-muted-foreground">{t("related")}</span>
              {related.map((point) => <Link key={point.id} prefetch={false} className="text-primary hover:underline" href={lessonHref(point.lessonId, point.id)}>{point.number} · {point.title}</Link>)}
            </nav>}
            {detail.data && <nav aria-label={t("lessonNavigation")} className="mt-8 flex flex-wrap justify-between gap-3 border-t border-border pt-5">
              {previous ? <Link href={entryHref(previous)} prefetch={false} className="flex max-w-full items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4 shrink-0" strokeWidth={1.6} aria-hidden /><span className="font-mono text-xs">{previous.number}</span>{previous.title}</Link> : <span />}
              {next && <Link href={entryHref(next)} prefetch={false} className="flex max-w-full items-center gap-2 text-sm text-muted-foreground hover:text-primary"><span className="font-mono text-xs">{next.number}</span>{next.title}<ArrowRight className="size-4 shrink-0" strokeWidth={1.6} aria-hidden /></Link>}
            </nav>}
          </main>
        </div>
      </div>
    </div>
  );
}

function LessonContent({ data, preview, point }: { data: LearningCourseLessonData; preview: boolean; point?: LearningCourseLessonData["lesson"]["points"][number] }) {
  const m = useTranslations("learning.mastery");
  const t = useTranslations("learning.knowledge");
  const g = useTranslations("learning.goals");
  const [reading, setReading] = React.useState(!point);
  return <>
    <p className="text-xs text-muted-foreground">{data.lesson.chapter} · {point && point.kind !== "extension" && `${data.lesson.number} ${data.lesson.title} · `}{point ? m(`kind.${point.kind}`) : t("resources")}</p>
    <h2 className="mt-2 mb-4 font-display text-2xl font-normal text-foreground">
      {point && point.kind !== "extension" ? <><span className="mr-3 font-mono text-lg text-muted-foreground">{point.id.slice(6)}</span>{" "}{point.title}</> : point?.title ?? data.lesson.title}
    </h2>
    {point && <section className="mb-7 space-y-5 text-sm leading-7" lang="zh-CN">
      <p className="text-base leading-8">{point.summary}</p>
      {!!point.objectives.length && <dl className="space-y-2 border-l-2 border-primary pl-4">
        {point.objectives.map((value, i) => {
          const goal = ["knowledge", "skill", "quality"][i];
          return <div key={goal} className="grid items-baseline gap-x-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
            <dt className="font-medium text-primary">{g(goal)}</dt><dd>{value}</dd>
          </div>;
        })}
      </dl>}
      <div className="rounded-lg bg-muted/60 px-4 py-3">
        <h3 className="text-xs font-medium text-muted-foreground">{g("formula")}</h3>
        <p className="mt-1 font-mono text-base wrap-anywhere">{point.formula}</p>
      </div>
      {(["example", "mistake", "application"] as const).map((field) => point[field] && <div key={field}>
        <h3 className="mb-1 font-medium">{g(field)}</h3>
        <p className="whitespace-pre-line wrap-anywhere">{field === "mistake" && point.kind !== "extension" ? `“${point[field]}”` : point[field]}</p>
      </div>)}
      {point.kind === "extension" && <p className="mt-2 text-xs text-muted-foreground">{t("unscored")}</p>}
    </section>}
    {preview ? <LessonVideos lessonId={data.lesson.id} /> :
      <section className="min-w-0 rounded-lg border border-border bg-card p-5 md:p-6">
        <button type="button" aria-expanded={reading} aria-controls="lesson-reading" onClick={() => setReading((value) => !value)} className="flex w-full items-center justify-between gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"><span className="flex items-center gap-2 font-display text-xl text-foreground"><BookOpen className="size-4 text-primary" strokeWidth={1.6} aria-hidden />{point ? g("reference") : t("notes")}</span><span className="text-sm text-muted-foreground">{reading ? t("collapse") : t("expand")}</span></button>
        {reading && <div id="lesson-reading" lang="zh-CN" className="mt-5 min-w-0 overflow-x-auto text-sm leading-7"><StreamdownRender content={data.markdown} /></div>}
      </section>}
  </>;
}

function ErrorNotice({ error, reload }: { error: string; reload: () => void }) {
  const t = useTranslations("learning.knowledge");
  return <div role="alert" className="mb-4 rounded-lg border border-destructive/25 p-4 text-sm"><p className="text-destructive">{error}</p><Button type="button" size="sm" variant="outline" className="mt-3" onClick={reload}>{t("reload")}</Button></div>;
}
