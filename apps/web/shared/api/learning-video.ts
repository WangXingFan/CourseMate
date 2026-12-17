import type { ClassroomVideoReportResponse, LearningVideoProgressRequest, LearningVideoProgressResponse } from "@deeix/api-contract";
import { authedRequest } from "@/shared/api/authed-client";
import { pathParam } from "@/shared/api/http-client";

function progressPath(lesson: string) {
  return `/api/v1/learning/lessons/${pathParam(lesson)}/video-progress`;
}

export function getVideoProgress(accessToken: string, lesson: string, signal: AbortSignal): Promise<LearningVideoProgressResponse> {
  return authedRequest(progressPath(lesson), { accessToken, signal });
}

export function saveVideoProgress(accessToken: string, lesson: string, body: LearningVideoProgressRequest): Promise<LearningVideoProgressResponse> {
  return authedRequest(progressPath(lesson), { method: "PUT", accessToken, body, keepalive: true });
}

export function getVideoReport(accessToken: string, classroom: string, lesson: string, signal: AbortSignal): Promise<ClassroomVideoReportResponse> {
  return authedRequest(`/api/v1/classrooms/${pathParam(classroom)}/video-progress/${pathParam(lesson)}`, { accessToken, signal });
}
