import type { TeacherHomeworkLibraryResponse, TeacherQuestionRequest, TeacherPaperRequest, HomeworkQuestionResponse, HomeworkPaperResponse } from "@deeix/api-contract";
import { authedRequest } from "./authed-client";
import { pathParam } from "./http-client";
export type { TeacherQuestionRequest, TeacherPaperRequest } from "@deeix/api-contract";

export function getTeacherLibrary(accessToken: string, signal?: AbortSignal): Promise<TeacherHomeworkLibraryResponse> {
  return authedRequest("/api/v1/teacher/homework-library", { accessToken, signal });
}
export function saveTeacherQuestion(accessToken: string, id: string, body: TeacherQuestionRequest): Promise<HomeworkQuestionResponse> {
  return authedRequest(`/api/v1/teacher/homework-questions${id ? `/${pathParam(id)}` : ""}`, { accessToken, method: id ? "PUT" : "POST", body });
}
export function saveTeacherPaper(accessToken: string, id: string, body: TeacherPaperRequest): Promise<HomeworkPaperResponse> {
  return authedRequest(`/api/v1/teacher/homework-papers${id ? `/${pathParam(id)}` : ""}`, { accessToken, method: id ? "PUT" : "POST", body });
}
export function deleteTeacherMaterial(accessToken: string, id: string, paper: boolean): Promise<void> {
  return authedRequest(`/api/v1/teacher/homework-${paper ? "papers" : "questions"}/${pathParam(id)}`, { accessToken, method: "DELETE" });
}
