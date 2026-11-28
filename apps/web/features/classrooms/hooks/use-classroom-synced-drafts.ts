"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { ApiError } from "@/shared/api/http-client";
import { listStudentHomeworks, saveHomeworkDraft, type HomeworkResponse } from "@/shared/api/homeworks";
import { useClassroomAnswerDrafts } from "./use-classroom-answer-drafts";

type DraftStatus = "synced" | "saving" | "local" | "conflict" | "failed" | "";
type Draft = { answers: string[][]; revision: number; dirty: boolean; status: DraftStatus; error: string; editedAt: number; deadline: number; writable: boolean; saving?: Promise<void> };
const same = (a: string[][], b: string[][]) => JSON.stringify(a) === JSON.stringify(b);

export function useClassroomSyncedDrafts(accessToken: string, owner: string) {
  const { readDraft, writeDraft, clearDraft } = useClassroomAnswerDrafts(owner, "homework");
  const resolveError = useLocalizedErrorMessage();
  const entries = useRef<Record<string, Draft>>({});
  const mounted = useRef(true);
  const [answers, setAnswers] = useState<Record<string, string[][]>>({});
  const [statuses, setStatuses] = useState<Record<string, { status: DraftStatus; error: string }>>({});
  const publish = useCallback(() => {
    if (!mounted.current) return;
    setAnswers(Object.fromEntries(Object.entries(entries.current).map(([id, entry]) => [id, entry.answers])));
    setStatuses(Object.fromEntries(Object.entries(entries.current).map(([id, entry]) => [id, { status: entry.status, error: entry.error }])));
  }, []);
  const persist = useCallback((id: string, entry: Draft) => writeDraft(id, { kind: "homework", answers: entry.answers, revision: entry.revision, dirty: entry.dirty }), [writeDraft]);
  const hydrate = useCallback((items: HomeworkResponse[], serverTime: string) => {
    const now = Date.parse(serverTime);
    for (const item of items) {
      if (!item.questions.length) continue;
      const current = entries.current[item.id];
      if (item.submission) {
        clearDraft(item.id);
        entries.current[item.id] = { answers: item.submission.answers, revision: 0, dirty: false, status: "", error: "", editedAt: 0, deadline: 0, writable: false };
        continue;
      }
      const writable = !item.feedbackReleased && now >= Date.parse(item.startsAt) && now < Date.parse(item.deadline);
      const deadline = Date.now() + Date.parse(item.deadline) - now;
      if (current?.saving) { current.writable = writable; current.deadline = deadline; continue; }
      const local = current ? undefined : readDraft(item.id);
      const saved = local?.kind === "homework" && local.answers.length === item.questions.length && local.answers.every((row, i) => row.length === item.questions[i].blankCount) ? local : undefined;
      const remoteAnswers = item.draft?.answers ?? item.questions.map((q) => Array.from({ length: q.blankCount }, () => ""));
      const remoteRevision = item.draft?.revision ?? 0;
      // A refresh started before a save may return an older draft. Never regress it.
      if (current && remoteRevision < current.revision) continue;
      const candidate = current?.dirty ? current : saved && saved.dirty !== false ? { ...saved, revision: saved.revision ?? 0 } : undefined;
      const dirty = !!candidate && !same(candidate.answers, remoteAnswers);
      const conflict = dirty && candidate.revision !== remoteRevision;
      const entry: Draft = { answers: dirty ? candidate.answers : remoteAnswers, revision: dirty ? candidate.revision : remoteRevision, dirty, writable, deadline, status: conflict ? "conflict" : dirty ? "local" : item.draft ? "synced" : "", error: "", editedAt: Date.now() };
      entries.current[item.id] = entry;
      if (dirty || item.draft) persist(item.id, entry);
    }
    const ids = new Set(items.map((item) => item.id));
    for (const id of Object.keys(entries.current)) if (!ids.has(id)) delete entries.current[id];
    publish();
  }, [clearDraft, readDraft, persist, publish]);

  const save = useCallback((id: string, entry: Draft) => {
    if (entry.saving || !entry.dirty || !entry.writable || Date.now() >= entry.deadline || entry.status === "conflict") return entry.saving;
    const snapshot = entry.answers;
    entry.status = "saving"; entry.error = ""; publish();
    entry.saving = saveHomeworkDraft(accessToken, id, { answers: snapshot, revision: entry.revision }).then((result) => {
      if (entries.current[id] !== entry || !mounted.current) return;
      entry.revision = result.revision; entry.dirty = !same(entry.answers, snapshot); entry.status = entry.dirty ? "local" : "synced";
      persist(id, entry);
    }).catch((cause: unknown) => {
      if (entries.current[id] !== entry || !mounted.current) return;
      entry.status = cause instanceof ApiError && cause.errorCode === "classroom.draft_conflict" ? "conflict" : "failed";
      entry.error = resolveError(cause);
    }).finally(() => { entry.saving = undefined; publish(); });
    return entry.saving;
  }, [accessToken, persist, publish, resolveError]);
  useEffect(() => {
    mounted.current = true;
    const timer = window.setInterval(() => {
      for (const [id, entry] of Object.entries(entries.current)) if (entry.status === "local" && Date.now() - entry.editedAt >= 800) void save(id, entry);
    }, 400);
    return () => { mounted.current = false; window.clearInterval(timer); };
  }, [save]);
  function setAnswer(id: string, question: number, blank: number, value: string) {
    const entry = entries.current[id];
    if (!entry?.writable) return;
    entry.answers = entry.answers.map((row, i) => i === question ? row.map((answer, j) => j === blank ? value : answer) : row);
    entry.dirty = true; entry.editedAt = Date.now();
    if (entry.status !== "conflict" && !entry.saving) entry.status = "local";
    persist(id, entry); publish();
  }
  async function resolveConflict(id: string, useLocal: boolean) {
    const entry = entries.current[id]; if (!entry || entry.saving) return;
    try {
      const data = await listStudentHomeworks(accessToken);
      if (!mounted.current || entries.current[id] !== entry) return;
      const item = data.items.find((value) => value.id === id);
      if (!item || item.submission) { hydrate(data.items, data.serverTime); return; }
      entry.revision = item.draft?.revision ?? 0;
      if (!useLocal) entry.answers = item.draft?.answers ?? item.questions.map((q) => Array.from({ length: q.blankCount }, () => ""));
      entry.dirty = useLocal; entry.status = useLocal ? "local" : item.draft ? "synced" : ""; entry.error = "";
      entry.deadline = Date.now() + Date.parse(item.deadline) - Date.parse(data.serverTime);
      entry.writable = !item.feedbackReleased && Date.parse(data.serverTime) < Date.parse(item.deadline);
      persist(id, entry); publish();
      if (useLocal) await save(id, entry);
    } catch (cause) { entry.error = resolveError(cause); publish(); }
  }
  function submitted(id: string, values: string[][]) {
    entries.current[id] = { answers: values, revision: 0, dirty: false, writable: false, status: "", error: "", editedAt: 0, deadline: 0 };
    clearDraft(id); publish();
  }
  return { answers, statuses, hydrate, setAnswer, resolveConflict, submitted, hasConflict: (id: string) => entries.current[id]?.status === "conflict", waitForSave: (id: string) => entries.current[id]?.saving };
}
