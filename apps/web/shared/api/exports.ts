import type { ClassroomExportProfile, ClassroomExportRequest, ReportExportProgress } from "@deeix/api-contract";
import { authedFetch, authedRequest } from "@/shared/api/authed-client";
import type { GradePreviewResponse, GradeRecordResponse, GradeRecordListResponse, LabAnalysisPreview } from "@deeix/api-contract";
import { ApiError, ApiNetworkError, pathParam } from "@/shared/api/http-client";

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

type ReportProgressHandler = (progress: ReportExportProgress) => void;

async function downloadReportExport(accessToken: string, path: string, signal?: AbortSignal, onProgress?: ReportProgressHandler) {
  let failures = 0;
  let ready = false;
  while (true) {
    signal?.throwIfAborted();
    try {
      if (!ready) {
        const progress = await authedRequest<ReportExportProgress>(`${path}/progress`, { accessToken, signal });
        if (progress.status === "missing") throw new Error("errors.exports.reportExpired");
        if (progress.status === "failed") throw new Error("errors.exports.reportFailed");
        onProgress?.(progress);
        ready = progress.status === "ready";
        failures = 0;
      }
      if (ready) {
        const response = await authedFetch(`${path}/download`, { accessToken, signal });
        return await response.blob();
      }
    } catch (error) {
      // Retry only reads of this job. Reposting could start another round of reviews.
      const transient = error instanceof ApiNetworkError || error instanceof ApiError && [502, 503, 504, 524].includes(error.status);
      if (!transient || ++failures > 2) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

export async function exportClassroom(accessToken: string, id: string, options: ClassroomExportRequest, signal?: AbortSignal, onProgress?: ReportProgressHandler): Promise<Blob> {
  const path = `/api/v1/classrooms/${pathParam(id)}/exports`;
  const response = await authedFetch(path, {
    accessToken, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(options), signal,
  });
  if (response.status === 202 && options.progressId) {
    return downloadReportExport(accessToken, `${path}/${pathParam(options.progressId)}`, signal, onProgress);
  }
  return response.blob();
}
