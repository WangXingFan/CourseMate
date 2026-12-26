import type { RemediationBankResponse, RemediationRequest, CopyQuizRequest, QuizDataResponse } from "@deeix/api-contract";
import { authedRequest } from "@/shared/api/authed-client";
import { pathParam } from "@/shared/api/http-client";
import type { QuizBatchCopyRequest, QuizBatchCopyResponse, QuizDraftRequest } from "@deeix/api-contract";
export type { QuizBatchCopyResponse, QuizCopyTargetRequest, QuizDraftRequest } from "@deeix/api-contract";

export function copyClassroomQuizzes(accessToken: string, id: string, body: QuizBatchCopyRequest): Promise<QuizBatchCopyResponse> {
  return authedRequest(`/api/v1/quizzes/${pathParam(id)}/copies`, { accessToken, method: "POST", body });
}
export function updateClassroomQuizDraft(accessToken: string, id: string, body: QuizDraftRequest): Promise<void> {
  return authedRequest(`/api/v1/quizzes/${pathParam(id)}/draft`, { accessToken, method: "PATCH", body });
}

export function getRemediationBank(accessToken: string, classroomID: string, conceptID: string, goal: RemediationRequest["goal"], signal?: AbortSignal): Promise<RemediationBankResponse> {
  const query = new URLSearchParams({ conceptId: conceptID });
  if (goal) query.set("goal", goal);
  return authedRequest(`/api/v1/classrooms/${pathParam(classroomID)}/remediation-bank?${query}`, { accessToken, signal });
}
export function createRemediation(accessToken: string, classroomID: string, body: RemediationRequest): Promise<QuizDataResponse> {
  return authedRequest(`/api/v1/classrooms/${pathParam(classroomID)}/remediations`, { accessToken, method: "POST", body });
}
export function copyClassroomQuiz(accessToken: string, id: string, body: CopyQuizRequest): Promise<QuizDataResponse> {
  return authedRequest(`/api/v1/quizzes/${pathParam(id)}/copy`, { accessToken, method: "POST", body });
}
