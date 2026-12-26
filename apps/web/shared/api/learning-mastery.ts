import type { ClassroomMasteryResponse, CreateGoalArchiveRequest, GoalArchiveListResponse, GoalArchiveResponse, Learning, LearningMasteryResponse, PointScoreReport, TeachingReportResponse } from "@deeix/api-contract";
import { authedFetch, authedRequest } from "@/shared/api/authed-client";
import { pathParam } from "@/shared/api/http-client";

export type LearningMasteryData = LearningMasteryResponse;
export type MasteryConcept = LearningMasteryData["concepts"][number];
export type ClassroomMasteryData = ClassroomMasteryResponse;
export type MasteryPeriod = Learning.MasteryList.RequestQuery;

function periodQuery(period: MasteryPeriod, studentID?: string): string {
  const query = new URLSearchParams();
  if (period.startAt) query.set("startAt", period.startAt);
  if (period.endAt) query.set("endAt", period.endAt);
  if (studentID) query.set("studentId", studentID);
  return query.size ? `?${query}` : "";
}

export async function downloadPointScores(accessToken: string, classroomID: string, period: MasteryPeriod, studentID: string, signal: AbortSignal) {
  const response = await authedFetch(`/api/v1/classrooms/${pathParam(classroomID)}/mastery/export${periodQuery(period, studentID)}`, { accessToken, signal });
  return response.blob();
}

export function getPointScores(accessToken: string, classroomID: string, period: MasteryPeriod, studentID: string, signal: AbortSignal): Promise<PointScoreReport> {
  return authedRequest(`/api/v1/classrooms/${pathParam(classroomID)}/mastery/point-scores${periodQuery(period, studentID)}`, { accessToken, signal });
}

export function getTeachingReport(accessToken: string, classroomID: string, period: MasteryPeriod, studentID: string, signal: AbortSignal): Promise<TeachingReportResponse> {
  return authedRequest(`/api/v1/classrooms/${pathParam(classroomID)}/mastery/teaching-report${periodQuery(period, studentID)}`, { accessToken, signal });
}

function archivesPath(classroomID: string) {
  return `/api/v1/classrooms/${pathParam(classroomID)}/mastery/archives`;
}

export function listGoalArchives(accessToken: string, classroomID: string, signal: AbortSignal): Promise<GoalArchiveListResponse> {
  return authedRequest(archivesPath(classroomID), { accessToken, signal });
}

export function getGoalArchive(accessToken: string, classroomID: string, id: string, signal: AbortSignal): Promise<GoalArchiveResponse> {
  return authedRequest(`${archivesPath(classroomID)}/${pathParam(id)}`, { accessToken, signal });
}

export function createGoalArchive(accessToken: string, classroomID: string, period: MasteryPeriod, body: CreateGoalArchiveRequest): Promise<GoalArchiveResponse> {
  return authedRequest(`${archivesPath(classroomID)}${periodQuery(period)}`, { accessToken, method: "POST", body });
}

export function getLearningMastery(accessToken: string, period: MasteryPeriod, signal?: AbortSignal): Promise<LearningMasteryData> {
  return authedRequest(`/api/v1/learning/mastery${periodQuery(period)}`, { accessToken, signal });
}
export function getClassroomMastery(accessToken: string, classroomID: string, period: MasteryPeriod, signal?: AbortSignal): Promise<ClassroomMasteryData> {
  return authedRequest(`/api/v1/classrooms/${pathParam(classroomID)}/mastery${periodQuery(period)}`, { accessToken, signal }, true);
}
export function saveGoalWeights(accessToken: string, classroomID: string, body: ClassroomMasteryData["weights"]): Promise<ClassroomMasteryData["weights"]> {
  return authedRequest(`/api/v1/classrooms/${pathParam(classroomID)}/mastery/weights`, { method: "PUT", accessToken, body });
}
export function getStudentMastery(accessToken: string, classroomID: string, studentID: string, period: MasteryPeriod, signal?: AbortSignal): Promise<LearningMasteryData> {
  return authedRequest(`/api/v1/classrooms/${pathParam(classroomID)}/students/${pathParam(studentID)}/mastery${periodQuery(period)}`, { accessToken, signal }, true);
}
