"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import { toast } from "sonner";

import type { ClassroomDraft, ClassroomMobileView } from "@/features/classrooms/types/classrooms";
import { academicTermOptions, classroomCourses, currentAcademicTerm, filterClassrooms } from "@/features/classrooms/model/classroom-filters";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import {
  addClassroomStudent,
  createClassroomStudentAccount,
  createClassroom,
  deleteClassroom,
  listClassroomStudents,
  listClassrooms,
  importClassroomStudentAccounts,
  removeClassroomStudent,
  setClassroomArchived,
  updateClassroom,
} from "@/shared/api/classrooms";
import type { ClassroomDTO, ClassroomStudentDTO, StudentCredentialDTO, StudentImportResultDTO } from "@/shared/api/classroom-types";

import { useAuthSession } from "@/shared/auth/auth-session-context";
import { resolveApiBaseURL } from "@/shared/api/http-client";

const CLASSROOM_NAME_MAX_LENGTH = 80;
const CLASSROOM_DESCRIPTION_MAX_LENGTH = 255;

export function useClassroomPage(accessToken: string, canManage: boolean) {
  const t = useTranslations("classrooms");
  const { user } = useAuthSession();
  const selectionKey = user?.publicID ? `coursemate.classroom.v1:${JSON.stringify([resolveApiBaseURL(), user.publicID])}` : "";
  const resolveErrorMessage = useLocalizedErrorMessage();
  const [items, setItems] = React.useState<ClassroomDTO[]>([]);
  const [archived, setArchived] = React.useState(false);
  const [archiveTarget, setArchiveTarget] = React.useState<ClassroomDTO | null>(null);
  const [archiveError, setArchiveError] = React.useState("");
  const [archiving, setArchiving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [selectedID, setSelectedID] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [academicTerm, setAcademicTerm] = React.useState<string | null>(null);
  const [courseName, setCourseName] = React.useState<string | null>(null);
  const [mobileView, setMobileView] = React.useState<ClassroomMobileView>("list");
  const [students, setStudents] = React.useState<ClassroomStudentDTO[]>([]);
  const [studentsLoading, setStudentsLoading] = React.useState(false);
  const [draft, setDraft] = React.useState<ClassroomDraft | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<ClassroomDTO | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [addStudentOpen, setAddStudentOpen] = React.useState(false);
  const [studentUsername, setStudentUsername] = React.useState("");
  const [addingStudent, setAddingStudent] = React.useState(false);
  const [removingStudentID, setRemovingStudentID] = React.useState("");
  const [createStudentOpen, setCreateStudentOpen] = React.useState(false);
  const [creatingStudent, setCreatingStudent] = React.useState(false);
  const [importStudentsOpen, setImportStudentsOpen] = React.useState(false);
  const [importingStudents, setImportingStudents] = React.useState(false);
  const [importStudentsResult, setImportStudentsResult] = React.useState<StudentImportResultDTO | null>(null);
  const [credentials, setCredentials] = React.useState<StudentCredentialDTO[]>([]);
  const [reloadVersion, setReloadVersion] = React.useState(0);

  const scopedItems = React.useMemo(() => items.filter((item) => Boolean(item.archived) === archived), [items, archived]);
  const terms = React.useMemo(
    () => [...new Set(scopedItems.map((item) => item.academicTerm ?? ""))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true })),
    [scopedItems],
  );
  const courses = React.useMemo(() => classroomCourses(scopedItems, academicTerm), [scopedItems, academicTerm]);
  const visibleItems = React.useMemo(() => filterClassrooms(scopedItems, academicTerm, courseName, query), [scopedItems, academicTerm, courseName, query]);
  const selected = visibleItems.find((item) => item.id === selectedID) ?? visibleItems[0] ?? null;
  const activeID = selected?.id ?? "";

  React.useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const data = await listClassrooms(accessToken, controller.signal);
        if (cancelled) return;
        const nextItems = data.classrooms ?? [];
        setItems(nextItems);
        const linkedID = new URLSearchParams(window.location.search).get("classroom");
        const linked = nextItems.find((item) => item.id === linkedID);
        if (linked && reloadVersion === 0) {
          setArchived(Boolean(linked.archived));
          setMobileView("detail");
        }
        let remembered = "";
        try { if (selectionKey) remembered = localStorage.getItem(selectionKey) ?? ""; } catch { /* Classroom selection still works without browser storage. */ }
        setSelectedID((current) => [current, linkedID, remembered].find((id) => nextItems.some((item) => item.id === id)) ?? nextItems[0]?.id ?? "");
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
  }, [accessToken, reloadVersion, resolveErrorMessage, selectionKey, t]);

  React.useEffect(() => {
    setStudents([]);
    if (!activeID) {
      setStudentsLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    setStudentsLoading(true);
    void (async () => {
      try {
        const data = await listClassroomStudents(accessToken, activeID, controller.signal);
        if (!cancelled) setStudents(data.students ?? []);
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        toast.error(t("studentsLoadFailed"), { description: resolveErrorMessage(error) });
      } finally {
        if (!cancelled) setStudentsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [accessToken, activeID, reloadVersion, resolveErrorMessage, t]);

  const refresh = React.useCallback(() => {
    setReloadVersion((current) => current + 1);
  }, []);

  const openCreate = React.useCallback(() => {
    setDraft({ name: "", description: "", academicTerm: academicTerm ?? currentAcademicTerm(), courseName: courseName ?? "" });
  }, [academicTerm, courseName]);

  const openEdit = React.useCallback((item: ClassroomDTO) => {
    setSelectedID(item.id);
    setDraft({ id: item.id, name: item.name, description: item.description, academicTerm: item.academicTerm ?? "", courseName: item.courseName ?? "" });
  }, []);

  const closeEditor = React.useCallback(() => {
    if (!saving) setDraft(null);
  }, [saving]);

  const saveDraft = React.useCallback(async () => {
    if (!draft || saving) return;
    const name = draft.name.trim();
    const description = draft.description.trim();
    const nextTerm = draft.academicTerm.trim();
    const nextCourse = draft.courseName.trim();
    if (!name || name.length > CLASSROOM_NAME_MAX_LENGTH || description.length > CLASSROOM_DESCRIPTION_MAX_LENGTH || nextTerm.length > 64 || nextCourse.length > 120) {
      toast.error(t("editor.invalid"));
      return;
    }
    setSaving(true);
    try {
      if (draft.id) {
        await updateClassroom(accessToken, draft.id, { name, description, academicTerm: nextTerm, courseName: nextCourse });
        toast.success(t("toast.updated"));
      } else {
        const data = await createClassroom(accessToken, { name, description, academicTerm: nextTerm, courseName: nextCourse });
        setArchived(false);
        setSelectedID(data.classroom.id);
        setMobileView("detail");
        toast.success(t("toast.created"));
      }
      setAcademicTerm(nextTerm);
      setCourseName(nextCourse || null);
      setQuery("");
      setDraft(null);
      refresh();
    } catch (error) {
      toast.error(t("toast.saveFailed"), { description: resolveErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }, [accessToken, draft, refresh, resolveErrorMessage, saving, t]);

  function changeArchiveView(value: boolean) {
    setArchived(value);
    setQuery("");
    setAcademicTerm(null);
    setCourseName(null);
  }

  async function confirmArchive() {
    if (!archiveTarget || archiving) return;
    const next = !archiveTarget.archived;
    setArchiveError("");
    setArchiving(true);
    try {
      await setClassroomArchived(accessToken, archiveTarget.id, { archived: next });
      setItems((current) => current.map((item) => item.id === archiveTarget.id ? { ...item, archived: next } : item));
      changeArchiveView(next);
      setSelectedID(archiveTarget.id);
      setArchiveTarget(null);
      toast.success(t(next ? "archive.archived" : "archive.restored", { name: archiveTarget.name }));
      refresh();
    } catch (error) {
      setArchiveError(resolveErrorMessage(error));
    } finally {
      setArchiving(false);
    }
  }

  const requestDelete = React.useCallback((item: ClassroomDTO) => {
    setDeleteTarget(item);
  }, []);

  const closeDelete = React.useCallback(() => {
    if (!deleting) setDeleteTarget(null);
  }, [deleting]);

  const confirmDelete = React.useCallback(async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteClassroom(accessToken, deleteTarget.id);
      toast.success(t("toast.deleted"));
      setDeleteTarget(null);
      setSelectedID("");
      setMobileView("list");
      refresh();
    } catch (error) {
      toast.error(t("toast.deleteFailed"), { description: resolveErrorMessage(error) });
    } finally {
      setDeleting(false);
    }
  }, [accessToken, deleteTarget, deleting, refresh, resolveErrorMessage, t]);

  const openAddStudent = React.useCallback(() => {
    setStudentUsername("");
    setAddStudentOpen(true);
  }, []);

  const openCreateStudent = React.useCallback(() => {
    setCredentials([]);
    setImportStudentsResult(null);
    setCreateStudentOpen(true);
  }, []);

  const openImportStudents = React.useCallback(() => {
    setCredentials([]);
    setImportStudentsResult(null);
    setImportStudentsOpen(true);
  }, []);

  const createStudent = React.useCallback(async (input: { username: string; displayName: string; email: string }) => {
    if (!selected || creatingStudent) return;
    setCreatingStudent(true);
    try {
      const credential = await createClassroomStudentAccount(accessToken, selected.id, input);
      setCredentials([credential]);
      setImportStudentsResult(null);
      setCreateStudentOpen(false);
      toast.success(t("toast.accountCreated"));
      refresh();
    } catch (error) {
      toast.error(t("toast.accountCreateFailed"), { description: resolveErrorMessage(error) });
    } finally {
      setCreatingStudent(false);
    }
  }, [accessToken, creatingStudent, refresh, resolveErrorMessage, selected, t]);

  const importStudents = React.useCallback(async (roster: string | File) => {
    if (!selected || importingStudents) return;
    setImportingStudents(true);
    try {
      const result = await importClassroomStudentAccounts(accessToken, selected.id, roster);
      setImportStudentsResult(result);
      setCredentials(result.credentials);
      setImportStudentsOpen(false);
      toast.success(t("toast.rosterImported", { created: result.created, skipped: result.skipped, failed: result.failed }));
      refresh();
    } catch (error) {
      toast.error(t("toast.rosterImportFailed"), { description: resolveErrorMessage(error) });
    } finally {
      setImportingStudents(false);
    }
  }, [accessToken, importingStudents, refresh, resolveErrorMessage, selected, t]);

  const closeAddStudent = React.useCallback(() => {
    if (!addingStudent) setAddStudentOpen(false);
  }, [addingStudent]);

  const confirmAddStudent = React.useCallback(async () => {
    if (!selected || addingStudent) return;
    const username = studentUsername.trim();
    if (!username) return;
    setAddingStudent(true);
    try {
      await addClassroomStudent(accessToken, selected.id, { username });
      toast.success(t("toast.studentAdded"));
      setAddStudentOpen(false);
      setStudentUsername("");
      refresh();
    } catch (error) {
      toast.error(t("toast.studentAddFailed"), { description: resolveErrorMessage(error) });
    } finally {
      setAddingStudent(false);
    }
  }, [accessToken, addingStudent, refresh, resolveErrorMessage, selected, studentUsername, t]);

  const removeStudent = React.useCallback(
    async (studentID: string) => {
      if (!selected || removingStudentID) return;
      setRemovingStudentID(studentID);
      try {
        await removeClassroomStudent(accessToken, selected.id, studentID);
        toast.success(t("toast.studentRemoved"));
        refresh();
      } catch (error) {
        toast.error(t("toast.studentRemoveFailed"), { description: resolveErrorMessage(error) });
      } finally {
        setRemovingStudentID("");
      }
    },
    [accessToken, refresh, removingStudentID, resolveErrorMessage, selected, t],
  );

  const selectClassroom = React.useCallback((id: string) => {
    setSelectedID(id);
    setMobileView("detail");
    try { if (selectionKey) localStorage.setItem(selectionKey, id); } catch { /* Selection remains usable when storage is unavailable. */ }
  }, [selectionKey]);

  return {
    canManage,
    list: {
      items: visibleItems,
      total: items.length,
      archived,
      archivedCount: items.filter((item) => item.archived).length,
      changeArchiveView,
      loading,
      query,
      changeQuery: setQuery,
      academicTerm,
      courseName,
      terms,
      courses,
      changeTerm: (value: string | null) => { setAcademicTerm(value); setCourseName(null); },
      changeCourse: setCourseName,
      selectedID: activeID,
      select: selectClassroom,
      create: openCreate,
      refresh,
    },
    detail: {
      selected,
      students,
      studentsLoading,
      mobileView,
      back: () => setMobileView("list"),
      edit: openEdit,
      remove: requestDelete,
      archive: (item: ClassroomDTO) => { setArchiveError(""); setArchiveTarget(item); },
      addStudent: openAddStudent,
      openCreateStudent,
      openImportStudents,
      removeStudent,
      removingStudentID,
    },
    archiveDialog: {
      target: archiveTarget,
      pending: archiving,
      error: archiveError,
      close: () => !archiving && setArchiveTarget(null),
      confirm: confirmArchive,
    },
    editor: {
      draft,
      terms: draft ? academicTermOptions(items) : [],
      courses: draft ? classroomCourses(items, draft.academicTerm).filter(Boolean) : [],
      saving,
      change: setDraft,
      close: closeEditor,
      save: saveDraft,
    },
    addStudentDialog: {
      open: addStudentOpen,
      username: studentUsername,
      adding: addingStudent,
      changeUsername: setStudentUsername,
      close: closeAddStudent,
      confirm: confirmAddStudent,
    },
    createStudentDialog: {
      open: createStudentOpen,
      pending: creatingStudent,
      close: () => !creatingStudent && setCreateStudentOpen(false),
      submit: createStudent,
    },
    importStudentsDialog: {
      open: importStudentsOpen,
      pending: importingStudents,
      result: importStudentsResult,
      close: () => !importingStudents && setImportStudentsOpen(false),
      submit: importStudents,
    },
    credentialsDialog: {
      credentials,
      result: importStudentsResult,
      close: () => { setCredentials([]); setImportStudentsResult(null); },
    },
    deleteDialog: {
      target: deleteTarget,
      deleting,
      close: closeDelete,
      confirm: confirmDelete,
    },
  };
}

export type ClassroomPageModel = ReturnType<typeof useClassroomPage>;
