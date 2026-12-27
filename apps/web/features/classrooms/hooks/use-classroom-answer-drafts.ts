"use client";

import { useCallback, useState } from "react";
import type { SurveyAnswers } from "../model/entry-survey";
import { resolveApiBaseURL } from "@/shared/api/http-client";
import { isRecord, isStringArray, parseJSON } from "@/shared/lib/type-guards";

type HomeworkDraft = { kind: "homework"; answers: string[][]; revision?: number; dirty?: boolean };
type QuizDraft = { kind: "quiz"; answers: number[]; fields: Record<string, Record<string, string>> };
type SurveyDraft = { kind: "survey"; answers: SurveyAnswers; page: number };
type AnswerDraft = HomeworkDraft | QuizDraft | SurveyDraft;

function isAnswerDraft(value: unknown): value is AnswerDraft {
  if (!isRecord(value)) return false;
  if (value.kind === "survey") {
    return Number.isInteger(value.page) && isRecord(value.answers) && Object.values(value.answers).every((answer) =>
      isRecord(answer) && (answer.text === undefined || typeof answer.text === "string") &&
      (answer.choices === undefined || (Array.isArray(answer.choices) && answer.choices.every(Number.isInteger))));
  }
  if (!Array.isArray(value.answers)) return false;
  if (value.kind === "homework") return value.answers.every(isStringArray);
  return value.kind === "quiz" && value.answers.every((item) => Number.isInteger(item)) &&
    isRecord(value.fields) && Object.values(value.fields).every((fields) =>
      isRecord(fields) && Object.values(fields).every((answer) => typeof answer === "string"));
}

export function useClassroomAnswerDrafts(owner: string, kind: AnswerDraft["kind"]) {
  const storage = useCallback(() => kind === "survey" ? window.sessionStorage : window.localStorage, [kind]);
  const [draftStatus, setDraftStatus] = useState<"saved" | "restored" | "unavailable" | "">("");
  const key = useCallback((id: string) => `coursemate.answers.v1:${JSON.stringify([resolveApiBaseURL(), owner, kind, id])}`, [owner, kind]);
  const readDraft = useCallback((id: string): AnswerDraft | undefined => {
    try {
      const value = parseJSON(storage().getItem(key(id)) ?? "");
      if (isAnswerDraft(value) && value.kind === kind) {
        setDraftStatus("restored");
        return value;
      }
    } catch {
      setDraftStatus("unavailable");
    }
    return undefined;
  }, [key, kind, storage]);
  const writeDraft = useCallback((id: string, draft: AnswerDraft) => {
    try {
      storage().setItem(key(id), JSON.stringify(draft));
      setDraftStatus("saved");
    } catch {
      setDraftStatus("unavailable");
    }
  }, [key, storage]);
  const clearDraft = useCallback((id: string) => {
    try { storage().removeItem(key(id)); }
    catch { setDraftStatus("unavailable"); }
  }, [key, storage]);
  return { draftStatus, readDraft, writeDraft, clearDraft };
}
