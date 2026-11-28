import type { LabReportSnapshot, LabReportReviewResponse, LabReportReviewsResponse, LabReportCommentRequest } from "@deeix/api-contract";
import { authedRequest } from "@/shared/api/authed-client";
import { pathParam } from "@/shared/api/http-client";
export type { LabReportSnapshot, LabReportReviewResponse } from "@deeix/api-contract";

const root = (classroomID?: string) => classroomID ? `/api/v1/classrooms/${pathParam(classroomID)}/lab-reports` : "/api/v1/learning/lab-reports";
export function createLabReport(accessToken: string, body: LabReportSnapshot, signal?: AbortSignal): Promise<LabReportReviewResponse> {
  return authedRequest(root(), { accessToken, method: "POST", body, signal });
}
export type LabReportFilters = { search: string; courseId: string; unreviewed: boolean };
export function listLabReports(accessToken: string, classroomID?: string, offset = 0, signal?: AbortSignal, filters?: LabReportFilters): Promise<LabReportReviewsResponse> {
  const query = new URLSearchParams({ offset: String(offset), search: filters?.search ?? "", courseId: filters?.courseId ?? "", unreviewed: String(filters?.unreviewed ?? false) });
  return authedRequest(`${root(classroomID)}?${query}`, { accessToken, signal });
}
export function readLabReport(accessToken: string, id: string, classroomID?: string, signal?: AbortSignal): Promise<LabReportReviewResponse> {
  return authedRequest(`${root(classroomID)}/${pathParam(id)}`, { accessToken, signal });
}
export function editLabReportComment(accessToken: string, classroomID: string, id: string, body: LabReportCommentRequest, signal?: AbortSignal): Promise<LabReportReviewResponse> {
  return authedRequest(`${root(classroomID)}/${pathParam(id)}/comment`, { accessToken, method: "PATCH", body, signal });
}
