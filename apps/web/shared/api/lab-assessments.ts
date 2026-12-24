import type { LabGradeAdjustmentRequest, LabQuestionRequest, LabOralQuestionsResponse, LabOralReviewRequest, LabOralReviewResponse } from "@deeix/api-contract";
import type { LabAssessmentResponse, LabAssignmentsResponse, LabAssignmentResponse, LabAnswersRequest, LabFocusRequest, LabPublishRequest, LabReportResponse, LabPreviewResponse, LabResultResponse, LabQuestionResponse } from "@deeix/api-contract";
import { authedRequest } from "@/shared/api/authed-client";
import { pathParam } from "@/shared/api/http-client";
export type { LabAssessmentResponse, LabAssignmentsResponse, LabAssignmentResponse, LabReportResponse, LabPreviewResponse, LabPaperResponse, LabResultResponse, LabTaskResponse, LabCheckpointResponse, LabAttemptResponse, LabQuestionResponse, LabFocusRequest } from "@deeix/api-contract";

export function listLabAssessments(accessToken: string, classroomID?: string, signal?: AbortSignal): Promise<LabAssignmentsResponse> {
  return authedRequest(classroomID ? `/api/v1/classrooms/${pathParam(classroomID)}/lab-assessments` : "/api/v1/learning/lab-assessments", { accessToken, signal });
}
export function readLabAssessment(accessToken: string, id: string, signal?: AbortSignal): Promise<LabAssessmentResponse> {
  return authedRequest(`/api/v1/learning/lab-assessments/${pathParam(id)}`, { accessToken, signal });
}
export function mutateLabAssessment(accessToken: string, id: string, task: string, action: string, body?: LabAnswersRequest | LabFocusRequest): Promise<LabAssessmentResponse> {
  return authedRequest(`/api/v1/learning/lab-assessments/${pathParam(id)}/tasks/${pathParam(task)}/${action}`, { accessToken, method: "POST", body });
}
export function readLabAssessmentQuestion(accessToken: string, id: string, task: string, attempt: string, index: number): Promise<LabQuestionResponse> {
  return authedRequest(`/api/v1/learning/lab-assessments/${pathParam(id)}/tasks/${pathParam(task)}/attempts/${pathParam(attempt)}/questions/${index}`, { accessToken });
}
export function answerLabAssessmentQuestion(accessToken: string, id: string, task: string, attempt: string, body: LabQuestionRequest): Promise<LabAssessmentResponse> {
  return authedRequest(`/api/v1/learning/lab-assessments/${pathParam(id)}/tasks/${pathParam(task)}/attempts/${pathParam(attempt)}/questions`, { accessToken, method: "POST", body });
}
export function publishLabAssessment(accessToken: string, classroomID: string, body: Omit<LabPublishRequest, "deadline"> & { deadline?: string }): Promise<LabAssignmentResponse> {
  return authedRequest(`/api/v1/classrooms/${pathParam(classroomID)}/lab-assessments`, { accessToken, method: "POST", body });
}
export function setLabAssessmentOpen(accessToken: string, id: string, open: boolean): Promise<{ updated: boolean }> {
  return authedRequest(`/api/v1/lab-assessments/${pathParam(id)}`, { accessToken, method: "PATCH", body: { open } });
}
export function getLabReport(accessToken: string, id: string, signal?: AbortSignal): Promise<LabReportResponse> {
  return authedRequest(`/api/v1/lab-assessments/${pathParam(id)}/report`, { accessToken, signal });
}
function oralReviewPath(id: string, student: string) {
  return `/api/v1/lab-assessments/${pathParam(id)}/students/${pathParam(student)}/oral-reviews`;
}
export function getLabOralQuestions(accessToken: string, id: string, student: string): Promise<LabOralQuestionsResponse> {
  return authedRequest(oralReviewPath(id, student), { accessToken });
}
export function recordLabOralReview(accessToken: string, id: string, student: string, body: LabOralReviewRequest): Promise<LabOralReviewResponse> {
  return authedRequest(oralReviewPath(id, student), { accessToken, method: "POST", body });
}
export function getLabPreview(accessToken: string, id: string, task: string): Promise<LabPreviewResponse> {
  return authedRequest(`/api/v1/lab-assessments/${pathParam(id)}/preview?task=${pathParam(task)}`, { accessToken });
}
export function gradeLabPreview(accessToken: string, id: string, task: string, answers: Record<string, string>): Promise<LabResultResponse> {
  return authedRequest(`/api/v1/lab-assessments/${pathParam(id)}/preview?task=${pathParam(task)}`, { accessToken, method: "POST", body: { answers } });
}
export function correctLabGrade(accessToken: string, id: string, student: string, task: string, score: number, reason: string): Promise<{ updated: boolean }> {
  return authedRequest(`/api/v1/lab-assessments/${pathParam(id)}/students/${pathParam(student)}/tasks/${pathParam(task)}/correction`, { accessToken, method: "PUT", body: { score, reason } });
}
export function resetLabAttempts(accessToken: string, id: string, student: string, task: string): Promise<{ updated: boolean }> {
  return authedRequest(`/api/v1/lab-assessments/${pathParam(id)}/students/${pathParam(student)}/tasks/${pathParam(task)}/attempts/reset`, { accessToken, method: "POST" });
}
export function resetAllLabAttempts(accessToken: string, id: string, student: string): Promise<{ updated: boolean }> {
  return authedRequest(`/api/v1/lab-assessments/${pathParam(id)}/students/${pathParam(student)}/attempts/reset-all`, { accessToken, method: "POST" });
}
export function adjustLabClassGrades(accessToken: string, id: string, body: LabGradeAdjustmentRequest): Promise<{ updated: boolean }> {
  return authedRequest(`/api/v1/lab-assessments/${pathParam(id)}/grades/adjust`, { accessToken, method: "POST", body });
}
