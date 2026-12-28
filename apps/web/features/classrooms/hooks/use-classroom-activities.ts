"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import { toast } from "sonner";

import type { QuizDraft } from "@/features/classrooms/types/classrooms";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import {
  closeClassroomQuiz,
  createClassroomQuiz,
  createClassroomQuizFollowup,
  deleteClassroomQuiz,
  getClassroomQuizReport,
  listClassroomQuizzes,
  listClassroomQuizLessons,
  openClassroomQuiz,
  withdrawClassroomQuiz,
} from "@/shared/api/classrooms";
import type {
  ClassroomQuizDTO,
  ClassroomQuizLessonDTO,
  ClassroomQuizReportDTO,
  ClassroomStudentDTO,
} from "@/shared/api/classroom-types";

const QUIZ_TITLE_MAX_LENGTH = 120;
const QUIZ_MAX_QUESTIONS = 10;

const quizActions = {
  open: { request: openClassroomQuiz, success: "toast.opened" },
  close: { request: closeClassroomQuiz, success: "toast.closed" },
  withdraw: { request: withdrawClassroomQuiz, success: "toast.withdrawn" },
  delete: { request: deleteClassroomQuiz, success: "toast.deleted" },
} as const;
export type QuizAction = keyof typeof quizActions;

function emptyDraft(): QuizDraft {
  return {
    title: "",
    phase: "pre_class",
    lessonIds: [],
  };
}

export function useClassroomActivities(accessToken: string, classroomID: string, initialTaskID = "") {
  const t = useTranslations("classrooms.activities");
  const resolveErrorMessage = useLocalizedErrorMessage();
  const [quizzes, setQuizzes] = React.useState<ClassroomQuizDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [reloadVersion, setReloadVersion] = React.useState(0);
  const [draft, setDraft] = React.useState<QuizDraft | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [lessons, setLessons] = React.useState<ClassroomQuizLessonDTO[]>([]);
  const [lessonsLoading, setLessonsLoading] = React.useState(false);
  const [lessonsError, setLessonsError] = React.useState("");
  const [lessonSearch, setLessonSearch] = React.useState("");
  const [lessonReload, setLessonReload] = React.useState(0);
  const [busyQuizID, setBusyQuizID] = React.useState("");
  const [report, setReport] = React.useState<ClassroomQuizReportDTO | null>(null);
  const [reportLoading, setReportLoading] = React.useState(false);
  const reportRequest = React.useRef(0);
  const scope = React.useRef(`${accessToken}:${classroomID}`);
  scope.current = `${accessToken}:${classroomID}`;
  const [picked, setPicked] = React.useState<ClassroomStudentDTO | null>(null);

  React.useEffect(() => {
    reportRequest.current += 1;
    setReport(null); setReportLoading(false); setDraft(null); setBusyQuizID("");
  }, [accessToken, classroomID]);

  React.useEffect(() => {
    if (!classroomID) {
      setQuizzes([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const data = await listClassroomQuizzes(accessToken, classroomID, controller.signal);
        if (!cancelled) setQuizzes(data.quizzes ?? []);
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        toast.error(t("loadFailed"), { description: resolveErrorMessage(error) });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [accessToken, classroomID, reloadVersion, resolveErrorMessage, t]);

  const refresh = React.useCallback(() => {
    setReloadVersion((current) => current + 1);
  }, []);

  const openCreate = React.useCallback(() => {
    setDraft(emptyDraft());
    setLessonSearch("");
  }, []);

  const closeCreate = React.useCallback(() => {
    if (!saving) setDraft(null);
  }, [saving]);

  const editorOpen = draft !== null;
  const phase = draft?.phase ?? "pre_class";
  React.useEffect(() => {
    if (!editorOpen) return;
    const controller = new AbortController();
    setLessons([]);
    setLessonsLoading(true);
    setLessonsError("");
    void (async () => {
      try {
        const data = await listClassroomQuizLessons(accessToken, classroomID, phase, controller.signal);
        if (!controller.signal.aborted) setLessons(data.lessons);
      } catch (error) {
        if (!controller.signal.aborted) setLessonsError(resolveErrorMessage(error));
      } finally {
        if (!controller.signal.aborted) setLessonsLoading(false);
      }
    })();
    return () => controller.abort();
  }, [accessToken, classroomID, editorOpen, phase, lessonReload, resolveErrorMessage]);

  const toggleLesson = React.useCallback((lessonID: string) => {
    setDraft((current) => {
      if (!current) return current;
      if (current.lessonIds.includes(lessonID)) {
        return { ...current, lessonIds: current.lessonIds.filter((id) => id !== lessonID) };
      }
      if (current.lessonIds.length >= QUIZ_MAX_QUESTIONS) return current;
      return { ...current, lessonIds: [...current.lessonIds, lessonID] };
    });
  }, []);

  const saveDraft = React.useCallback(async () => {
    if (!draft || saving || lessonsLoading || lessonsError) return;
    const title = draft.title.trim();
    const valid =
      title.length > 0 &&
      title.length <= QUIZ_TITLE_MAX_LENGTH &&
      draft.lessonIds.length > 0 &&
      draft.lessonIds.length <= QUIZ_MAX_QUESTIONS &&
      draft.lessonIds.every((id) => lessons.some((lesson) => lesson.id === id));
    if (!valid) {
      toast.error(t("createDialog.invalid"));
      return;
    }
    setSaving(true);
    try {
      await createClassroomQuiz(accessToken, classroomID, { title, lessonIds: draft.lessonIds, phase: draft.phase });
      toast.success(t("toast.created"));
      setDraft(null);
      refresh();
    } catch (error) {
      toast.error(t("toast.createFailed"), { description: resolveErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }, [accessToken, classroomID, draft, lessons, lessonsError, lessonsLoading, refresh, resolveErrorMessage, saving, t]);

  const runQuizAction = React.useCallback(
    async (quiz: ClassroomQuizDTO, action: QuizAction) => {
      if (busyQuizID) return false;
      const identity = scope.current;
      setBusyQuizID(quiz.id);
      try {
        const { request, success } = quizActions[action];
        await request(accessToken, quiz.id);
        if (scope.current !== identity) return false;
        toast.success(t(success));
        refresh();
        return true;
      } catch (error) {
        if (scope.current !== identity) return false;
        toast.error(t(`toast.${action}Failed`), {
          description: resolveErrorMessage(error),
        });
        return false;
      } finally {
        if (scope.current === identity) setBusyQuizID("");
      }
    },
    [accessToken, busyQuizID, refresh, resolveErrorMessage, t],
  );

  const openReport = React.useCallback(
    async (quiz: Pick<ClassroomQuizDTO, "id">) => {
      const request = ++reportRequest.current;
      setReportLoading(true);
      setReport(null);
      setPicked(null);
      try {
        const data = await getClassroomQuizReport(accessToken, quiz.id);
        if (request === reportRequest.current) setReport(data);
      } catch (error) {
        if (request !== reportRequest.current) return;
        toast.error(t("reportLoadFailed"), { description: resolveErrorMessage(error) });
      } finally {
        if (request === reportRequest.current) setReportLoading(false);
      }
    },
    [accessToken, resolveErrorMessage, t],
  );

  React.useEffect(() => { if (initialTaskID) void openReport({ id: initialTaskID }); }, [initialTaskID, openReport]);

  const createFollowup = React.useCallback(async (quiz: ClassroomQuizDTO) => {
    if (busyQuizID) return;
    const identity = scope.current;
    setBusyQuizID(quiz.id);
    try {
      const data = await createClassroomQuizFollowup(accessToken, quiz.id);
      if (scope.current !== identity) return;
      refresh();
      toast.success(t("toast.followupCreated"));
      await openReport(data.quiz);
    } catch (error) {
      if (scope.current === identity) toast.error(t("toast.followupFailed"), { description: resolveErrorMessage(error) });
    } finally {
      if (scope.current === identity) setBusyQuizID("");
    }
  }, [accessToken, busyQuizID, openReport, refresh, resolveErrorMessage, t]);

  const closeReport = React.useCallback(() => {
    if (!reportLoading) {
      setReport(null);
      setPicked(null);
    }
  }, [reportLoading]);

  const pickStudent = React.useCallback(() => {
    if (!report) return;
    const pool = report.missing.length > 0 ? report.missing : report.students;
    if (pool.length === 0) {
      setPicked(null);
      return;
    }
    setPicked(pool[Math.floor(Math.random() * pool.length)] ?? null);
  }, [report]);

  return {
    context: { accessToken, classroomID },
    list: { quizzes, loading, refresh },
    createDialog: {
      draft,
      saving,
      open: openCreate,
      close: closeCreate,
      change: setDraft,
      lessons: lessons.filter((lesson) => `${lesson.number} ${lesson.title} ${lesson.chapter} ${lesson.prompt}`.toLowerCase().includes(lessonSearch.toLowerCase())),
      lessonsLoading,
      lessonsError,
      lessonSearch,
      searchLessons: setLessonSearch,
      reloadLessons: () => setLessonReload((value) => value + 1),
      toggleLesson,
      save: saveDraft,
      maxQuestions: QUIZ_MAX_QUESTIONS,
    },
    actions: {
      busyQuizID,
      runQuizAction,
      openReport,
      createFollowup,
    },
    reportDialog: {
      report,
      loading: reportLoading,
      picked,
      close: closeReport,
      pick: pickStudent,
    },
  };
}

export type ClassroomActivitiesModel = ReturnType<typeof useClassroomActivities>;
