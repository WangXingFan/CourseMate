import type { TeachingMessagesResponse } from "@deeix/api-contract";
import { authedRequest } from "@/shared/api/authed-client";
import { pathParam } from "@/shared/api/http-client";

export function listTeachingMessages(accessToken: string, unread: boolean, offset: number, signal?: AbortSignal) {
  return authedRequest<TeachingMessagesResponse>(`/api/v1/student/teaching-messages?unread=${unread}&offset=${offset}`, { accessToken, signal });
}

export function readTeachingMessage(accessToken: string, id: string, signal?: AbortSignal) {
  return authedRequest(`/api/v1/student/teaching-messages/${pathParam(id)}/read`, { accessToken, method: "POST", signal });
}
