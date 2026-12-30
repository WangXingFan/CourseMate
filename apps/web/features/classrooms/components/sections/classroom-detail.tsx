"use client";

import Link from "next/link";
import { Archive, ArchiveRestore, ArrowLeft, BarChart3, FileUp, GraduationCap, Pencil, Trash2, UserPlus, UserRoundPlus, Users, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CenteredEmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { GradeRecords } from "@/features/exports";
import { ClassroomActivitiesSection } from "@/features/classrooms/components/sections/classroom-activities";
import { ClassroomPerformance } from "@/features/classrooms/components/sections/classroom-performance";
import { ClassroomAIActivity } from "@/features/classrooms/components/sections/classroom-ai-activity";
import { ClassroomMastery } from "@/features/classrooms/components/sections/classroom-mastery";
import { ClassroomAttendance } from "@/features/classrooms/components/sections/classroom-attendance";
import { ClassroomHomeworks } from "@/features/classrooms/components/sections/classroom-homeworks";
import { ClassroomDiscussions } from "./classroom-discussions";
import { ClassroomGroups } from "./classroom-groups";
import { ClassroomOverview } from "./classroom-overview";
import { ClassroomEntrySurvey } from "./classroom-entry-survey";
import { ClassroomPracticeAssignments } from "./classroom-practice-assignments";
import { ClassroomStudentPasswordDialog } from "./classroom-student-password-dialog";
import type { ClassroomDetailTab } from "@/features/classrooms/types/classrooms";
import { cn } from "@/lib/utils";
import type { ClassroomDTO, ClassroomStudentDTO } from "@/shared/api/classroom-types";

type ClassroomDetailProps = {
  accessToken: string;
  selected: ClassroomDTO | null;
  students: ClassroomStudentDTO[];
  studentsLoading: boolean;
  mobileView: "list" | "detail";
  canManage: boolean;
  removingStudentID: string;
  onBack: () => void;
  onEdit: (item: ClassroomDTO) => void;
  onArchive: (item: ClassroomDTO) => void;
  onDelete: (item: ClassroomDTO) => void;
  onAddStudent: () => void;
  onCreateStudent: () => void;
  onImportStudents: () => void;
  onRemoveStudent: (studentID: string) => Promise<void>;
};

export function ClassroomDetail({
  accessToken,
  selected,
  students,
  studentsLoading,
  mobileView,
  canManage: isTeacher,
  removingStudentID,
  onBack,
  onEdit,
  onArchive,
  onDelete,
  onAddStudent,
  onCreateStudent,
  onImportStudents,
  onRemoveStudent,
}: ClassroomDetailProps) {
  const canManage = isTeacher && !selected?.archived;
  const archived = isTeacher && selected?.archived;
  const t = useTranslations("classrooms");
  const activitiesT = useTranslations("classrooms.activities");
  const locale = useLocale();
  const [tab, setTab] = React.useState<ClassroomDetailTab>(archived ? "students" : "overview");
  const [groupView, setGroupView] = React.useState(false);
  const [grades, setGrades] = React.useState(false);
  const [taskID, setTaskID] = React.useState("");
  const [passwordTarget, setPasswordTarget] = React.useState<{ classroomID: string; student: ClassroomStudentDTO } | null>(null);
  const navigate = (next: ClassroomDetailTab, id = "") => {
    setGroupView(false);
    setGrades(false);
    setTaskID(id);
    setTab(next);
  };
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("tab");
    setTaskID("");
    if ((!archived || next === "mastery") && params.get("classroom") === selected?.id && (next === "homeworks" || next === "activities" || next === "discussions" || next === "survey" || next === "attendance" || next === "practice" || next === "mastery")) {
      setTab(next); setTaskID(params.get("task") ?? "");
    }
  }, [selected?.id, archived]);

  return (
    <section
      className={cn(
        "relative min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:flex",
        mobileView === "detail" ? "flex" : "hidden",
      )}
    >
      {selected ? (
        <>
          <header className="flex min-w-0 shrink-0 flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:py-5 md:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-ml-1 size-8 shrink-0 rounded-md text-muted-foreground md:hidden"
                onClick={onBack}
                aria-label={t("back")}
              >
                <ArrowLeft className="size-4" strokeWidth={1.6} />
              </Button>
              <div className="hidden size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary md:flex">
                <GraduationCap className="size-5" strokeWidth={1.5} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <h2 className="truncate font-display text-2xl font-normal leading-tight text-foreground">{selected.name}</h2>
                  {!canManage ? (
                    <Badge variant="outline" className="h-5 rounded-md px-1.5 text-2xs font-normal">
                      {t(selected.archived ? "archive.history" : "readOnly")}
                    </Badge>
                  ) : null}
                </div>
                {selected.description ? (
                  <p className="mt-1 truncate text-sm text-muted-foreground">{selected.description}</p>
                ) : null}
              </div>
            </div>
            {isTeacher ? (
              <div className="flex shrink-0 items-center justify-end gap-1">
                <Button type="button" variant="outline" size="sm" onClick={() => onArchive(selected)}>
                  {archived ? <ArchiveRestore className="size-4" strokeWidth={1.6} aria-hidden /> : <Archive className="size-4" strokeWidth={1.6} aria-hidden />}
                  {t(archived ? "archive.restore" : "archive.archive")}
                </Button>
                {canManage && <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-3"
                    aria-label={t("edit")}
                    onClick={() => onEdit(selected)}
                  >
                    <Pencil className="size-4" strokeWidth={1.6} />
                    <span className="sm:hidden lg:inline">{t("edit")}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={t("delete")}
                    onClick={() => onDelete(selected)}
                  >
                    <Trash2 className="size-4" strokeWidth={1.6} />
                    <span className="sm:hidden lg:inline">{t("delete")}</span>
                  </Button>
                </>}
              </div>
            ) : null}
          </header>

          <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 text-sm text-muted-foreground md:px-8">
            {selected.academicTerm ? <span>{selected.academicTerm}</span> : null}
            {selected.courseName ? <span>{selected.courseName}</span> : null}
            <span>{t("teacher")}: {selected.teacherName || "-"}</span>
            <span>{t("studentCount", { count: selected.studentCount })}</span>
            <span>{t("createdAt", { date: formatDate(selected.createdAt, locale) })}</span>
          </div>

          {canManage ? (
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-4 md:px-8">
              <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto">
                <TabButton active={tab === "overview"} onClick={() => navigate("overview")}>{t("overview.title")}</TabButton>
                <TabButton active={tab === "students"} onClick={() => navigate("students")}>
                  <Users className="size-4" strokeWidth={1.6} />
                  {activitiesT("tabStudents")}
                </TabButton>
                <TabButton active={tab === "activities"} onClick={() => navigate("activities")}>
                  <BarChart3 className="size-4" strokeWidth={1.6} />
                  {activitiesT("tabActivities")}
                </TabButton>
                <TabButton active={tab === "discussions"} onClick={() => navigate("discussions")}>{t("discussion.title")}</TabButton>
                <TabButton active={tab === "survey"} onClick={() => navigate("survey")}>{t("survey.title")}</TabButton>
                <TabButton active={tab === "performance"} onClick={() => navigate("performance")}>{t("performance.title")}</TabButton>
                <TabButton active={tab === "ai_activity"} onClick={() => navigate("ai_activity")}>{t("aiActivity.title")}</TabButton>
                <TabButton active={tab === "mastery"} onClick={() => navigate("mastery")}>{t("masteryTab")}</TabButton>
                <TabButton active={tab === "practice"} onClick={() => navigate("practice")}>{t("practice.title")}</TabButton>
                <TabButton active={tab === "homeworks"} onClick={() => navigate("homeworks")}>{t("homework.tab")}</TabButton>
                <TabButton active={tab === "attendance"} onClick={() => navigate("attendance")}>{t("attendance.title")}</TabButton>
              </div>
              {tab === "students" && !groupView ? (
                <div className="flex items-center gap-1">
                  <Button type="button" variant="outline" size="sm" className="h-8 px-3" onClick={onAddStudent}>
                    <UserPlus className="size-4" strokeWidth={1.6} />
                    <span className="hidden sm:inline">{t("addStudent")}</span>
                  </Button>
                  <Button type="button" size="sm" className="h-8 px-3" onClick={onCreateStudent}>
                    <UserRoundPlus className="size-4" strokeWidth={1.6} />
                    <span className="hidden sm:inline">{t("createStudent")}</span>
                  </Button>
                  <Button type="button" variant="ghost" size="icon-sm" className="size-8" onClick={onImportStudents} aria-label={t("importStudents")} title={t("importStudents")}>
                    <FileUp className="size-4" strokeWidth={1.6} />
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-1 md:px-8">
              {archived ? <>
                <div className="flex flex-wrap items-center gap-1">
                  <TabButton active={tab === "students"} onClick={() => navigate("students")}>{t("students")}</TabButton>
                  <TabButton active={tab === "mastery"} onClick={() => navigate("mastery")}>{t("masteryTab")}</TabButton>
                  <TabButton active={tab === "ai_activity"} onClick={() => navigate("ai_activity")}>{t("aiActivity.title")}</TabButton>
                </div>
                <Button asChild size="sm" variant="outline" className="sm:ml-auto"><Link href={`/exports?classroom=${encodeURIComponent(selected.id)}`}>{t("overview.exports")}</Link></Button>
              </> : <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Users className="size-4" strokeWidth={1.6} />
                {t("students")}
              </span>}
              <Dialog key={selected.id}>
                <DialogTrigger asChild><Button variant="outline" size="sm"><BarChart3 aria-hidden className="size-4" />{t("gradeRecords.title")}</Button></DialogTrigger>
                <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
                  <DialogHeader><DialogTitle>{selected.name}</DialogTitle></DialogHeader>
                  <GradeRecords accessToken={accessToken} classroomID={selected.id} />
                </DialogContent>
              </Dialog>
            </div>
          )}

          {canManage && tab === "students" && <div className="flex shrink-0 gap-1 border-b px-4 py-2 md:px-8">
            <TabButton active={!groupView} onClick={() => setGroupView(false)}>{activitiesT("tabStudents")}</TabButton>
            <TabButton active={groupView} onClick={() => setGroupView(true)}>{t("discussion.manage")}</TabButton>
          </div>}
          {canManage && <div className={tab === "overview" ? "flex min-h-0 flex-1 flex-col" : "hidden"}><ClassroomOverview visible={tab === "overview"} accessToken={accessToken} classroomID={selected.id} studentCount={selected.studentCount} onNavigate={navigate} /></div>}
          {canManage && tab !== "overview" && taskID && <div className="px-4 py-2 md:px-8"><Button variant="ghost" onClick={() => navigate("overview")}><ArrowLeft className="size-4" aria-hidden />{t("overview.back")}</Button></div>}
          {canManage && tab === "overview" ? null : canManage && tab === "practice" ? (
            <ClassroomPracticeAssignments taskID={taskID} accessToken={accessToken} classroomID={selected.id} onCreate={() => navigate("mastery")} />
          ) : isTeacher && tab === "ai_activity" ? (
            <ClassroomAIActivity key={`${accessToken}:${selected.id}`} accessToken={accessToken} classroomID={selected.id} />
          ) : canManage && tab === "performance" ? (
            <ClassroomPerformance onDiscussions={() => { navigate("discussions"); setGrades(true); }} key={`${accessToken}:${selected.id}`} accessToken={accessToken} classroomID={selected.id} />
          ) : canManage && tab === "attendance" ? (
            <ClassroomAttendance taskID={taskID} key={`${accessToken}:${selected.id}`} accessToken={accessToken} classroomID={selected.id} />
          ) : canManage && tab === "homeworks" ? (
            <ClassroomHomeworks taskID={taskID} key={`${accessToken}:${selected.id}`} accessToken={accessToken} classroomID={selected.id} />
          ) : isTeacher && tab === "mastery" ? (
            <ClassroomMastery key={`${accessToken}:${selected.id}`} accessToken={accessToken} classroom={selected} />
          ) : canManage && tab === "survey" ? (
            <ClassroomEntrySurvey key={selected.id} accessToken={accessToken} classroomID={selected.id} />
          ) : canManage && tab === "activities" ? (
            <ClassroomActivitiesSection taskID={taskID} accessToken={accessToken} classroomID={selected.id} />
          ) : canManage && tab === "discussions" ? (
            <ClassroomDiscussions key={selected.id} token={accessToken} classID={selected.id} taskID={taskID} grades={grades} />
          ) : canManage && tab === "students" && groupView ? (
            <ClassroomGroups key={selected.id} token={accessToken} classID={selected.id} />
          ) : studentsLoading && students.length === 0 ? (
            <div className="flex min-h-0 flex-1 items-center justify-center text-muted-foreground">
              <Spinner className="size-4" />
            </div>
          ) : students.length > 0 ? (
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-8">
              <div className="space-y-0.5">
                {students.map((student) => (
                  <StudentRow
                    key={student.id}
                    student={student}
                    canManage={canManage}
                    removing={removingStudentID === student.id}
                    onRemove={onRemoveStudent}
                    onResetPassword={() => setPasswordTarget({ classroomID: selected.id, student })}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="pointer-events-none absolute inset-x-0 top-28 bottom-0">
              <CenteredEmptyState
                title={t("noStudents")}
              />
            </div>
          )}
        </>
      ) : (
        <CenteredEmptyState title={t("selectHint")} />
      )}
      {canManage && selected && passwordTarget?.classroomID === selected.id && <ClassroomStudentPasswordDialog key={`${accessToken}:${selected.id}:${passwordTarget.student.id}`} accessToken={accessToken} classroomID={selected.id} student={passwordTarget.student} onClose={() => setPasswordTarget(null)} />}
    </section>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm font-medium transition-colors",
        active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function StudentRow({
  student,
  canManage,
  removing,
  onRemove,
  onResetPassword,
}: {
  student: ClassroomStudentDTO;
  canManage: boolean;
  removing: boolean;
  onRemove: (studentID: string) => Promise<void>;
  onResetPassword: () => void;
}) {
  const t = useTranslations("classrooms");
  const name = student.displayName.trim() || student.username.trim() || t("studentFallback");

  return (
    <div className="group flex min-h-10 items-center gap-2.5 rounded-md px-2 py-1 transition-colors hover:bg-muted/40">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-medium text-background">
        {name.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-foreground">{name}</p>
        <p className="truncate text-xs text-muted-foreground">@{student.username}</p>
      </div>
      {canManage ? (
        <div className="flex shrink-0 items-center gap-1">
          <Button type="button" variant="ghost" size="sm" disabled={removing} onClick={onResetPassword} aria-label={t("studentPassword.actionAria", { name })}>
            {t("studentPassword.action")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-8 shrink-0 text-muted-foreground opacity-100 hover:bg-destructive/10 hover:text-destructive md:opacity-0 md:group-hover:opacity-100"
            disabled={removing}
            onClick={() => void onRemove(student.id)}
            aria-label={t("removeStudentAria", { name })}
            title={t("removeStudent")}
          >
            {removing ? <Spinner className="size-3.5" /> : <X className="size-4" strokeWidth={1.6} />}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function formatDate(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
