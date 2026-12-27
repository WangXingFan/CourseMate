"use client";

import type { DiscussionCreateRequest, DiscussionListResponse, DiscussionPostRequest, DiscussionRoomResponse, DiscussionUpdateRequest } from "@deeix/api-contract";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { getDiscussion, listDiscussions, postDiscussion, publishDiscussion, updateDiscussion } from "@/shared/api/discussions";
import { ApiError } from "@/shared/api/http-client";

export function useClassroomDiscussions(token: string, classID?: string, taskID = "") {
  const resolve = useLocalizedErrorMessage();
  const [id, setID] = useState(taskID);
  const [list, setList] = useState<DiscussionListResponse>();
  const [room, setRoom] = useState<DiscussionRoomResponse>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const classroom = id ? classID || list?.classroomId : undefined;
  const refresh = () => setRevision((v) => v + 1);

  useEffect(() => {
    if (classID) { setID(taskID); return; }
    const read = () => setID(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [classID, taskID]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number;
    setError("");
    async function load() {
      let interval = 15000;
      try {
        if (id && classroom) {
          const result = await getDiscussion(token, classroom, id, signal);
          if (signal.aborted) return;
          setRoom(result);
          if (result.discussion.open) interval = 4000;
        } else {
          const result = await listDiscussions(token, classID, signal);
          if (signal.aborted) return;
          setList(result);
        }
        setError("");
      } catch (cause) {
        if (signal.aborted) return;
        setError(resolve(cause));
        if (cause instanceof ApiError && [401, 403, 404].includes(cause.status)) {
          setRoom(undefined);
          if (!id) setList(undefined);
          return;
        }
      }
      if (!signal.aborted) timer = window.setTimeout(load, interval);
    }
    void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [token, classID, classroom, id, revision, resolve]);

  function select(next: string) {
    setRoom(undefined);
    setID(next);
    if (!classID) window.history.replaceState(null, "", next ? `#${next}` : window.location.pathname);
  }
  async function mutate(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      return true;
    } catch (cause) {
      toast.error(resolve(cause));
      return false;
    } finally {
      setBusy(false);
      refresh();
    }
  }
  return {
    id, list, room: room?.discussion.id === id ? room : undefined, error, busy, select, refresh,
    publish: (body: DiscussionCreateRequest) => mutate(async () => {
      if (classID) select((await publishDiscussion(token, classID, body)).id);
    }),
    post: (body: DiscussionPostRequest) => classroom && id ? mutate(() => postDiscussion(token, classroom, id, body)) : Promise.resolve(false),
    update: (body: DiscussionUpdateRequest) => classroom && id ? mutate(() => updateDiscussion(token, classroom, id, body)) : Promise.resolve(false),
  };
}

export type DiscussionModel = ReturnType<typeof useClassroomDiscussions>;
