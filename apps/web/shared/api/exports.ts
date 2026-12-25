import type { ClassroomExportProfile, ClassroomExportRequest, ReportExportProgress } from "@deeix/api-contract";
import { authedFetch } from "@/shared/api/authed-client";
import { authedRequest } from "@/shared/api/authed-client";
import type { GradePreviewResponse, GradeRecordResponse, GradeRecordListResponse, LabAnalysisPreview } from "@deeix/api-contract";
import { pathParam } from "@/shared/api/http-client";

export type { LabAnalysisPreview };
export type AnalysisFormat = "effects" | "skills" | "data";
export function previewLabAnalysis(accessToken: string, classroom: string, body: FormData, signal: AbortSignal) {
  return authedRequest<LabAnalysisPreview>(`/api/v1/classrooms/${pathParam(classroom)}/lab-analysis/preview`, { accessToken, method: "POST", body, signal });
}
export async function downloadLabAnalysis(accessToken: string, classroom: string, body: FormData, format: AnalysisFormat, signal: AbortSignal) {
  const response = await authedFetch(`/api/v1/classrooms/${pathParam(classroom)}/lab-analysis/export?format=${format}`, { accessToken, method: "POST", body, signal });
  return response.blob();
}

export type { ClassroomExportProfile, ClassroomExportRequest, ReportExportProgress };
export type { GradePreviewResponse, GradeRecordResponse, GradeRecordInfoResponse } from "@deeix/api-contract";

export function getExportProfile(accessToken: string, id: string, signal?: AbortSignal) {
  return authedRequest<ClassroomExportProfile>(`/api/v1/classrooms/${pathParam(id)}/export-profile`, { accessToken, signal });
}
export function saveExportProfile(accessToken: string, id: string, profile: ClassroomExportProfile, signal?: AbortSignal) {
  return authedRequest<ClassroomExportProfile>(`/api/v1/classrooms/${pathParam(id)}/export-profile`, { accessToken, method: "PUT", body: profile, signal });
}

export function previewGrades(accessToken: string, id: string, options: ClassroomExportRequest, signal?: AbortSignal) {
  return authedRequest<GradePreviewResponse>(`/api/v1/classrooms/${pathParam(id)}/grade-preview`, { accessToken, method: "POST", body: options, signal });
}
export function finalizeGrades(accessToken: string, id: string, title: string, fingerprint: string, options: ClassroomExportRequest, signal?: AbortSignal) {
  return authedRequest<GradeRecordResponse>(`/api/v1/classrooms/${pathParam(id)}/grade-records`, { accessToken, method: "POST", body: { title, fingerprint, options }, signal });
}
export function listGradeRecords(accessToken: string, id: string, signal?: AbortSignal) {
  return authedRequest<GradeRecordListResponse>(`/api/v1/classrooms/${pathParam(id)}/grade-records`, { accessToken, signal });
}
export function getGradeRecord(accessToken: string, id: string, recordID: string, signal?: AbortSignal) {
  return authedRequest<GradeRecordResponse>(`/api/v1/classrooms/${pathParam(id)}/grade-records/${pathParam(recordID)}`, { accessToken, signal });
}
export async function downloadGradeRecord(accessToken: string, id: string, recordID: string, signal?: AbortSignal): Promise<Blob> {
  const response = await authedFetch(`/api/v1/classrooms/${pathParam(id)}/grade-records/${pathParam(recordID)}/export`, { accessToken, signal });
  return response.blob();
}

export function getReportExportProgress(accessToken: string, id: string, progressID: string, signal: AbortSignal) {
  return authedRequest<ReportExportProgress>(`/api/v1/classrooms/${pathParam(id)}/exports/${pathParam(progressID)}/progress`, { accessToken, signal });
}

export async function exportClassroom(accessToken: string, id: string, options: ClassroomExportRequest, signal?: AbortSignal, onDownload?: () => void): Promise<Blob> {
  const response = await authedFetch(`/api/v1/classrooms/${pathParam(id)}/exports`, {
    accessToken, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(options), signal,
  });
  onDownload?.();
  return response.blob();
}
