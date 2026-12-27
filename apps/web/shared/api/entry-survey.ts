import type {
  ClassroomMutationResponse, EntrySurveyReportResponse, EntrySurveyStatusRequest,
  EntrySurveySubmission, StudentEntrySurveyResponse, SubmitEntrySurveyRequest,
} from "@deeix/api-contract";
import { authedRequest } from "@/shared/api/authed-client";
import { pathParam } from "@/shared/api/http-client";

export function getEntrySurveyReport(accessToken: string, classroomID: string, signal?: AbortSignal) {
  return authedRequest<EntrySurveyReportResponse>(`/api/v1/classrooms/${pathParam(classroomID)}/entry-survey`, { accessToken, signal });
}

export function setEntrySurveyStatus(accessToken: string, classroomID: string, body: EntrySurveyStatusRequest) {
  return authedRequest<ClassroomMutationResponse>(`/api/v1/classrooms/${pathParam(classroomID)}/entry-survey`, { accessToken, method: "PUT", body });
}

export function getStudentEntrySurvey(accessToken: string, signal?: AbortSignal) {
  return authedRequest<StudentEntrySurveyResponse>("/api/v1/student/entry-survey", { accessToken, signal });
}

export function submitEntrySurvey(accessToken: string, body: SubmitEntrySurveyRequest) {
  return authedRequest<EntrySurveySubmission>("/api/v1/student/entry-survey", { accessToken, method: "POST", body });
}
