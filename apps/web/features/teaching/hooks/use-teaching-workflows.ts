"use client";

import { useCallback } from "react";
import * as api from "@/shared/api/teaching";
import { useTeachingAction, useTeachingQuery } from "./use-teaching-query";

export function useTeachingHistory(token: string, params: string) {
  const read = useCallback((accessToken: string, signal: AbortSignal) => api.getTeachingHistory(accessToken, params, signal), [params]);
  return useTeachingQuery(token, params, read);
}
export function useTeachingGraph(token: string) { return useTeachingQuery(token, "graph", api.getTeachingGraph); }
export function useTeachingClassrooms(token: string) { return useTeachingQuery(token, "classrooms", api.getTeachingClassrooms); }
export function useTeachingStudies(token: string) { return useTeachingQuery(token, "studies", api.getTeachingStudies); }
export function useTeachingStudy(token: string, id: string) {
  const read = useCallback((accessToken: string, signal: AbortSignal) => api.getTeachingStudy(accessToken, id, signal), [id]);
  return useTeachingQuery(token, id, read);
}
export function useTeachingProjects(token: string) { return useTeachingQuery(token, "projects", api.getTeachingProjects); }
export function useTeachingProject(token: string, id: string) {
  const read = useCallback((accessToken: string, signal: AbortSignal) => api.getTeachingProject(accessToken, id, signal), [id]);
  return useTeachingQuery(token, id, read);
}
export function useTeachingPortfolios(token: string) { return useTeachingQuery(token, "portfolios", api.getTeachingPortfolios); }
export function useTeachingStudentStudies(token: string) { return useTeachingQuery(token, "student-studies", api.getStudentStudies); }
export function useTeachingStudentProjects(token: string) { return useTeachingQuery(token, "student-projects", api.getStudentProjects); }

export function useTeachingMutations(token: string) {
  const action = useTeachingAction();
  function submit<T>(request: () => Promise<T>, done?: (value: T) => void) {
    return action.run(async () => { const value = await request(); done?.(value); });
  }
  return {
    busy: action.busy, error: action.error,
    missingReason: (study: string, input: api.MissingReasonRequest, done: () => void) => submit(() => api.saveStudyMissingReason(token, study, input), done),
    saveGraph: (graph: api.CourseGraph, done?: () => void) => submit(() => api.saveTeachingGraph(token, graph), done),
    createStudy: (input: api.Study, done: (value: api.Study) => void) => submit(() => api.createTeachingStudy(token, input), done),
    studyPhase: (study: api.Study, phase: string, done: () => void) => submit(() => api.setTeachingStudyPhase(token, study, phase), done),
    gradeStudy: (study: string, answer: string, grade: api.StudyGrade, done: () => void) => submit(() => api.gradeTeachingStudy(token, study, answer, grade), done),
    submitStudy: (answer: api.StudyAnswer, done: () => void) => submit(() => api.submitTeachingStudy(token, answer), done),
    createProject: (input: api.TeachingProject, done: (value: api.TeachingProject) => void) => submit(() => api.createTeachingProject(token, input), done),
    gradeProject: (id: string, answer: string, grade: api.ProjectGrade, done: () => void) => submit(() => api.gradeTeachingProject(token, id, answer, grade), done),
    submitProject: (answer: api.ProjectSubmission, done: () => void) => submit(() => api.submitTeachingProject(token, answer), done),
    reviewProject: (review: api.ProjectReview, done: () => void) => submit(() => api.reviewTeachingProject(token, review), done),
    savePortfolio: (portfolio: api.TeachingPortfolio, done: (value: api.TeachingPortfolio) => void) => submit(() => api.saveTeachingPortfolio(token, portfolio), done),
    download: (path: string, name: string) => submit(() => api.downloadTeaching(token, path, name)),
  };
}
