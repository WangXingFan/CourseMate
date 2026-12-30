"use client";

import {
  ArrowRight, BookOpen, BrainCircuit, CalendarDays, CalendarCheck, ChartNoAxesCombined, ChevronRight,
  ClipboardList, Clock3, FlaskConical, ListChecks, MessagesSquare, NotebookPen, RefreshCw, RotateCcw, Target, Video,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SpinnerLabel } from "@/components/ui/spinner";
import { StudentFeedback } from "./sections/student-feedback";
import { useClassroomDashboard } from "@/features/classrooms/hooks/use-classroom-dashboard";
import { useTheme } from "@/shared/components/theme-provider";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { ContinueLearning, RecommendedPractice } from "@/features/learning";

const taskKinds = {
  attendance: { icon: CalendarCheck, color: "bg-seal/10 text-seal" },
  homework: { icon: NotebookPen, color: "bg-primary/10 text-primary" },
  lab: { icon: FlaskConical, color: "bg-success/10 text-success" },
  quiz: { icon: ClipboardList, color: "bg-primary/10 text-primary" },
  discussion: { icon: MessagesSquare, color: "bg-primary/10 text-primary" },
  survey: { icon: ListChecks, color: "bg-primary/10 text-primary" },
  practice: { icon: Target, color: "bg-success/10 text-success" },
  review: { icon: RotateCcw, color: "bg-primary/10 text-primary" },
};

const stateColors = {
  open: "text-primary",
  inProgress: "text-success",
  scheduled: "text-muted-foreground",
  overdue: "text-destructive",
};

const resources = [
  { key: "knowledge", href: "/learn/knowledge", icon: BookOpen },
  { key: "preview", href: "/learn/preview", icon: Video },
  { key: "experiments", href: "/learn/experiments", icon: FlaskConical },
  { key: "mastery", href: "/learn/mastery", icon: BrainCircuit },
  { key: "chat", href: "/chat", icon: MessagesSquare },
  { key: "studentTasks", href: "/learn/teaching", icon: ChartNoAxesCombined },
] as const;

export function StudentDashboardEntry() {
  const { user, userStatus, accessToken, refreshUser } = useAuthSession();
  const t = useTranslations("classrooms.dashboard");
  const router = useRouter();
  useEffect(() => {
    if (userStatus === "ready" && user && user.role !== "student") router.replace(user.role === "teacher" ? "/classrooms" : "/chat");
  }, [user, userStatus, router]);
  if (userStatus === "failed") return <main className="m-auto space-y-4 p-6"><p role="alert">{t("profileError")}</p><Button variant="outline" onClick={() => void refreshUser()}>{t("refresh")}</Button></main>;
  if (user?.role !== "student") return <div className="m-auto"><SpinnerLabel /></div>;
  return <StudentDashboard key={user.publicID} accessToken={accessToken} owner={user.publicID} />;
}

function StudentDashboard({ accessToken, owner }: { accessToken: string; owner: string }) {
  const t = useTranslations("classrooms.dashboard");
  const locale = useLocale();
  const classic = useTheme().interfaceStyle === "classic";
  const model = useClassroomDashboard(accessToken, owner);
  const [filter, setFilter] = useState("all");
  const visible = model.tasks.filter((item) => filter === "all" || (item.state ?? "open") === filter);
  const groups = [
    { key: "actionable", items: visible.filter((item) => item.state !== "scheduled" && item.state !== "overdue") },
    { key: "scheduled", items: visible.filter((item) => item.state === "scheduled") },
    { key: "overdue", items: visible.filter((item) => item.state === "overdue") },
  ];
  const date = (value: string) => new Date(value).toLocaleString(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const feedback = <StudentFeedback accessToken={accessToken} refreshVersion={model.revision} />;
  const refresh = (
    <Button variant="ghost" size={classic ? "default" : "icon"} aria-label={t("refresh")} title={t("refresh")} onClick={model.refresh} disabled={model.loading} className="text-muted-foreground">
      <RefreshCw className="size-4" strokeWidth={1.6} aria-hidden />
      {classic && t("refresh")}
    </Button>
  );
  return (
    <main className="campus h-full min-h-0 flex-1 overflow-y-auto bg-background">
      <div className={classic ? "mx-auto max-w-5xl space-y-8 px-5 py-8 md:px-10 md:py-10" : "mx-auto max-w-6xl space-y-5 px-4 pt-3 pb-10 md:px-5 md:pt-7 xl:space-y-6 xl:px-7"}>
        {classic ? (
          <>
            <header className="flex items-center justify-between gap-4 border-b pb-8">
              <h1 className="font-display text-3xl font-normal tracking-[-0.015em] md:text-4xl">{t("title")}</h1>
              {refresh}
            </header>
            {feedback}
            <ContinueLearning />
          </>
        ) : (
          <header className="relative isolate flex min-h-40 flex-col items-start justify-center overflow-hidden rounded-lg bg-campus-sky px-5 py-6 sm:min-h-48 sm:px-9 lg:min-h-60">
            <div
              aria-hidden
              className="absolute inset-y-0 right-0 -z-10 w-[66%] bg-[url('/campus/quad-day.webp')] bg-cover bg-[position:65%_top] [mask-image:linear-gradient(to_right,transparent_18%,black_65%)] sm:[mask-image:linear-gradient(to_right,transparent,black_38%)] dark:bg-[url('/campus/quad-night.webp')]"
            />
            <div className="flex items-center gap-2 text-sm font-medium text-foreground/80">
              <CalendarDays className="size-4" strokeWidth={1.6} aria-hidden />
              {new Date().toLocaleDateString(locale, { month: "short", day: "numeric", weekday: "long" })}
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] md:text-4xl">{t("title")}</h1>
            <div className="mt-5 flex max-w-[65%] sm:max-w-[45%]">
              <ContinueLearning startLabel={t("start")} />
            </div>
          </header>
        )}

        <div className={cn("grid items-start", classic ? "gap-10 lg:grid-cols-[minmax(0,1fr)_13rem]" : "gap-5 xl:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,34%)]")}>
          <section aria-labelledby="dashboard-tasks" className={cn("min-w-0", !classic && "rounded-lg border bg-card px-4 pt-4 pb-2 shadow-sm sm:px-6 sm:pt-5")}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 id="dashboard-tasks" className="font-display text-lg font-semibold sm:text-xl classic:text-2xl classic:font-normal">{t("tasks")}</h2>
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-sm font-medium text-primary classic:bg-transparent classic:text-foreground">{visible.length}</span>
              </div>
              <div className="flex items-center gap-1">
                {model.tasks.length > 0 && (
                  <select
                    aria-label={t("filter")}
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    className="h-9 max-w-32 cursor-pointer rounded-md border border-border bg-card px-2 text-sm focus-visible:outline-ring sm:max-w-44"
                  >
                    {["all", "open", "inProgress", "scheduled", "overdue"].map((key) => (
                      <option key={key} value={key}>{t(`states.${key}`)}</option>
                    ))}
                  </select>
                )}
                {!classic && refresh}
              </div>
            </div>
            {model.errors.map((item) => <p key={item.kind} role="alert" className="my-4 text-sm text-destructive">{t(`kinds.${item.kind}`)}：{item.error}</p>)}
            {model.loading && <div role="status" className="py-5 text-sm"><SpinnerLabel>{t("loading")}</SpinnerLabel></div>}
            {!model.loading && model.courseEnded && <p className="my-5 border-l-2 border-primary pl-4 text-sm leading-7">{t("courseEnded")}</p>}
            {!model.loading && model.notJoined && !model.courseEnded && <p className="my-5 border-l-2 border-primary pl-4 text-sm leading-7">{t("notJoined")} <Link prefetch={false} href="/activities" className="text-primary underline">{t("joinClass")}</Link></p>}
            {!model.loading && model.tasks.length === 0 && (
              <p className="flex flex-col items-center gap-4 py-12 text-center text-base text-muted-foreground">
                <ListChecks className="size-9 text-primary" strokeWidth={1.5} aria-hidden />
                {t(model.errors.length ? "unavailable" : model.notJoined ? "selfStudy" : model.hasAssignments ? "empty" : "unassigned")}
              </p>
            )}
            {!model.loading && model.tasks.length > 0 && !visible.length && <p className="py-5 text-sm">{t("filteredEmpty")}</p>}
            {groups.filter((group) => group.items.length).map((group) => (
              <section key={group.key}>
                <h3 className={classic ? "mt-6 border-b pb-3 font-display text-xl" : group.key === "actionable" ? "sr-only" : "mt-2 border-t pt-4 pb-1 text-sm font-medium text-muted-foreground"}>
                  {t(`groups.${group.key}`)}
                </h3>
                <ol className="divide-y divide-border/75">
                  {group.items.map((item, index) => {
                    const { icon: Icon, color } = taskKinds[item.kind];
                    const status = item.state ?? "open";
                    return (
                      <li key={`${item.kind}:${item.id}`}>
                        <Link prefetch={false} href={item.href} className="group flex items-center gap-3 rounded-md py-4 transition-colors duration-200 hover:bg-accent/50 focus-visible:outline-ring sm:gap-4 classic:py-6 classic:hover:bg-transparent">
                          {classic ? (
                            <span className="w-7 shrink-0 self-start pt-1 font-mono text-sm text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                          ) : (
                            <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg sm:size-11", color)}>
                              <Icon className="size-5 sm:size-6" strokeWidth={1.6} aria-hidden />
                            </span>
                          )}
                          <div className="min-w-0 flex-1 classic:flex classic:flex-col-reverse classic:gap-2">
                            <h4 className="text-base font-semibold wrap-anywhere transition-colors group-hover:text-primary classic:font-display classic:text-xl classic:font-normal classic:md:text-2xl">{item.title}</h4>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              <span>{t(`kinds.${item.kind}`)}</span>
                              {classic && <span className={stateColors[status]}>{t(`states.${status}`)}</span>}
                              {(item.startsAt || item.deadline) && (
                                <time dateTime={item.startsAt || item.deadline} className="inline-flex items-center gap-1.5">
                                  <Clock3 className="hidden size-4 shrink-0 sm:block classic:hidden" strokeWidth={1.5} aria-hidden />
                                  {item.startsAt ? t("startsAt", { time: date(item.startsAt) }) : item.deadline && t("deadline", { time: date(item.deadline) })}
                                </time>
                              )}
                            </div>
                          </div>
                          {classic ? (
                            <ArrowRight className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                          ) : (
                            <>
                              <span className={cn("inline-flex max-w-[27%] items-center gap-1.5 text-xs font-medium", stateColors[status])}>
                                <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
                                {t(`states.${status}`)}
                              </span>
                              <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary sm:block" strokeWidth={1.6} aria-hidden />
                            </>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </section>

          <div className="grid min-w-0 gap-5 xl:gap-6 classic:border-t classic:pt-5 classic:lg:border-t-0 classic:lg:border-l classic:lg:pt-0 classic:lg:pl-6">
            <nav aria-label={t("resources")} className={classic ? undefined : "rounded-lg border bg-card p-5 shadow-sm"}>
              <h2 className="font-display text-lg font-semibold classic:text-xl classic:font-normal">{t("resources")}</h2>
              <div className="mt-3 grid grid-cols-3 gap-2 classic:block">
                {resources.filter(({ key }) => !model.courseEnded || key === "knowledge" || key === "preview" || key === "mastery").map(({ key, href, icon: Icon }) => (
                  <Link key={key} prefetch={false} href={href} className="group flex flex-col items-center gap-2 rounded-md py-2 text-center text-sm font-medium wrap-anywhere transition-colors hover:bg-accent/60 hover:text-primary focus-visible:outline-ring classic:min-h-11 classic:flex-row classic:justify-between classic:rounded-none classic:border-b classic:py-3 classic:text-left classic:font-normal classic:hover:bg-transparent">
                    <span className="grid size-11 place-items-center rounded-lg bg-primary/9 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground classic:hidden">
                      <Icon className="size-6" strokeWidth={1.6} aria-hidden />
                    </span>
                    {t(key)}
                    {classic && <ArrowRight className="size-4 shrink-0" strokeWidth={1.5} aria-hidden />}
                  </Link>
                ))}
              </div>
            </nav>
            {!classic && feedback}
            <RecommendedPractice />
          </div>
        </div>
      </div>
    </main>
  );
}
