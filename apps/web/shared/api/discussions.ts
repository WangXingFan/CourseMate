import type {
  ClassroomGroupPlan, ClassroomMutationResponse, DiscussionCreated, DiscussionCreateRequest,
  DiscussionListResponse, DiscussionPostRequest, DiscussionRoomResponse, DiscussionUpdateRequest, GroupPlansResponse,
} from "@deeix/api-contract";
import { authedRequest } from "./authed-client";
import { pathParam } from "./http-client";

const classroom = (id: string) => `/api/v1/classrooms/${pathParam(id)}`;
const room = (classID: string, id: string) => `${classroom(classID)}/discussions/${pathParam(id)}`;

export function listGroupPlans(accessToken: string, classID: string, signal?: AbortSignal) {
  return authedRequest<GroupPlansResponse>(`${classroom(classID)}/group-plans`, { accessToken, signal });
}
export function saveGroupPlan(accessToken: string, classID: string, body: ClassroomGroupPlan) {
  return authedRequest<ClassroomMutationResponse>(`${classroom(classID)}/group-plans`, { accessToken, method: "PUT", body });
}
export function listDiscussions(accessToken: string, classID?: string, signal?: AbortSignal) {
  return authedRequest<DiscussionListResponse>(`${classID ? classroom(classID) : "/api/v1/student"}/discussions`, { accessToken, signal });
}
export function publishDiscussion(accessToken: string, classID: string, body: DiscussionCreateRequest) {
  return authedRequest<DiscussionCreated>(`${classroom(classID)}/discussions`, { accessToken, method: "POST", body });
}
export function getDiscussion(accessToken: string, classID: string, id: string, signal?: AbortSignal) {
  return authedRequest<DiscussionRoomResponse>(room(classID, id), { accessToken, signal });
}
export function postDiscussion(accessToken: string, classID: string, id: string, body: DiscussionPostRequest) {
  return authedRequest<ClassroomMutationResponse>(`${room(classID, id)}/posts`, { accessToken, method: "POST", body });
}
export function updateDiscussion(accessToken: string, classID: string, id: string, body: DiscussionUpdateRequest) {
  return authedRequest<ClassroomMutationResponse>(room(classID, id), { accessToken, method: "PATCH", body });
}
