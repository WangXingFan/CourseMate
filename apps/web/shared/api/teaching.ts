import type {
  CourseGraph, GraphResponse, HistoryResponse, TeachingClassroomsResponse,
  StudiesResponse, Study, StudyResponse, StudyGrade, StudyAnswer,
  StudentStudiesResponse, ProjectsResponse, TeachingProject, ProjectReport,
  ProjectSubmission, ProjectReview, ProjectGrade, StudentProjectsResponse,
  PortfoliosResponse, TeachingPortfolio, MissingReasonRequest,
} from "@deeix/api-contract";
import { authedFetch, authedRequest } from "@/shared/api/authed-client";
import { pathParam } from "@/shared/api/http-client";

export type {
  CourseGraph, GraphNode, GraphEdge, GraphResource, HistoryResponse,
  HistoricalCohort, HistoricalStudent, HistoricalAssessment, HistoricalCohortSummary, TeachingClassroom,
  StudiesResponse, Study, StudyResponse, StudyGrade, StudyAnswer, StudyReport,
  StudyStudentView, StudyForm, StudyQuestion, TeachingProject, ProjectReport,
  ProjectSubmission, ProjectReview, ProjectGrade, ProjectView, ProjectCriterion,
  TeachingPortfolio, QualityEntry, MissingReasonRequest,
} from "@deeix/api-contract";

const root = "/api/v1/teaching";
export function getTeachingHistory(token: string, query: string, signal?: AbortSignal) {
  return authedRequest<HistoryResponse>(`${root}/history?${query}`, { accessToken: token, signal });
}
export function getTeachingGraph(token: string, signal?: AbortSignal) {
  return authedRequest<GraphResponse>(`${root}/graph`, { accessToken: token, signal });
}
export function saveTeachingGraph(token: string, graph: CourseGraph) {
  return authedRequest<GraphResponse>(`${root}/graph`, { accessToken: token, method: "PUT", body: graph });
}
export function getTeachingClassrooms(token: string, signal?: AbortSignal) {
  return authedRequest<TeachingClassroomsResponse>(`${root}/classrooms`, { accessToken: token, signal });
}
export function getTeachingStudies(token: string, signal?: AbortSignal) {
  return authedRequest<StudiesResponse>(`${root}/studies`, { accessToken: token, signal });
}
export function createTeachingStudy(token: string, body: Study) {
  return authedRequest<Study>(`${root}/studies`, { accessToken: token, method: "POST", body });
}
export function getTeachingStudy(token: string, id: string, signal?: AbortSignal) {
  return authedRequest<StudyResponse>(`${root}/studies/${pathParam(id)}`, { accessToken: token, signal });
}
export function setTeachingStudyPhase(token: string, study: Study, phase: string) {
  return authedRequest<Study>(`${root}/studies/${pathParam(study.id)}/phase`, { accessToken: token, method: "PUT", body: { phase, version: study.version } });
}
export function gradeTeachingStudy(token: string, study: string, answer: string, body: StudyGrade) {
  return authedRequest(`${root}/studies/${pathParam(study)}/grades/${pathParam(answer)}`, { accessToken: token, method: "POST", body });
}
export function saveStudyMissingReason(token: string, study: string, body: MissingReasonRequest) {
  return authedRequest(`${root}/studies/${pathParam(study)}/missing`, { accessToken: token, method: "PUT", body });
}
export function getStudentStudies(token: string, signal?: AbortSignal) {
  return authedRequest<StudentStudiesResponse>(`${root}/student/studies`, { accessToken: token, signal });
}
export function submitTeachingStudy(token: string, body: StudyAnswer) {
  return authedRequest(`${root}/student/studies/answers`, { accessToken: token, method: "POST", body });
}
export function getTeachingProjects(token: string, signal?: AbortSignal) {
  return authedRequest<ProjectsResponse>(`${root}/projects`, { accessToken: token, signal });
}
export function createTeachingProject(token: string, body: TeachingProject) {
  return authedRequest<TeachingProject>(`${root}/projects`, { accessToken: token, method: "POST", body });
}
export function getTeachingProject(token: string, id: string, signal?: AbortSignal) {
  return authedRequest<ProjectReport>(`${root}/projects/${pathParam(id)}`, { accessToken: token, signal });
}
export function gradeTeachingProject(token: string, id: string, answer: string, body: ProjectGrade) {
  return authedRequest(`${root}/projects/${pathParam(id)}/grades/${pathParam(answer)}`, { accessToken: token, method: "POST", body });
}
export function getStudentProjects(token: string, signal?: AbortSignal) {
  return authedRequest<StudentProjectsResponse>(`${root}/student/projects`, { accessToken: token, signal });
}
export function submitTeachingProject(token: string, body: ProjectSubmission) {
  return authedRequest(`${root}/student/projects/answers`, { accessToken: token, method: "POST", body });
}
export function reviewTeachingProject(token: string, body: ProjectReview) {
  return authedRequest(`${root}/student/projects/reviews`, { accessToken: token, method: "POST", body });
}
export function getTeachingPortfolios(token: string, signal?: AbortSignal) {
  return authedRequest<PortfoliosResponse>(`${root}/portfolios`, { accessToken: token, signal });
}
export function saveTeachingPortfolio(token: string, body: TeachingPortfolio) {
  return authedRequest<TeachingPortfolio>(`${root}/portfolios`, { accessToken: token, method: "PUT", body });
}
export async function downloadTeaching(token: string, path: string, name: string) {
  const response = await authedFetch(`${root}/${path}`, { accessToken: token });
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
