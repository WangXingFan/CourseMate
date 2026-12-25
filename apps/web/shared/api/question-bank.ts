import { pathParam } from "./http-client";
import type { QuestionBankUpdateRequest, QuestionBankResponse, QuestionBankItemResponse, QuestionBankPartResponse } from "@deeix/api-contract";
import { authedRequest } from "@/shared/api/authed-client";

export type QuestionBankData = QuestionBankResponse;
export type QuestionBankItem = QuestionBankItemResponse;
export type QuestionBankPart = QuestionBankPartResponse;

export function getQuestionBank(accessToken: string, filters: { category: string; query: string; page: number; pageSize?: number; locale: string }, signal?: AbortSignal): Promise<QuestionBankData> {
  const query = new URLSearchParams({ category: filters.category, q: filters.query, page: String(filters.page), pageSize: String(filters.pageSize ?? 20), locale: filters.locale });
  return authedRequest<QuestionBankData>(`/api/v1/learning/question-bank?${query}`, { accessToken, signal });
}

export function updateQuestionBankItem(accessToken: string, item: QuestionBankItem): Promise<QuestionBankItem> {
  const { prompt, explanation, formula, parts, translation } = item;
  const body: QuestionBankUpdateRequest = {
    language: item.language === "en-US" ? "en-US" : "zh-CN",
    prompt, explanation, formula, parts, translation,
  };
  return authedRequest(`/api/v1/learning/question-bank/${pathParam(item.id)}`, { method: "PUT", accessToken, body });
}
