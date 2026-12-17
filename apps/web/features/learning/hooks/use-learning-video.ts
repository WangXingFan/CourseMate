"use client";

import type { LearningVideoProgressResponse, LearningVideoProgressRequest } from "@deeix/api-contract";
import { useEffect, useRef, useState } from "react";

import { playbackSnapshot } from "@/features/learning/model/course-videos";
import { getVideoProgress, saveVideoProgress } from "@/shared/api/learning-video";

export function useLearningVideo(accessToken: string, lesson: string) {
  const player = useRef<HTMLVideoElement>(null);
  const [progress, setProgress] = useState<LearningVideoProgressResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const video = player.current;
    if (!video || !accessToken) return;
    const controller = new AbortController();
    let durationMs = 0;
    let resume = 0;
    let pending: LearningVideoProgressRequest | null = null;
    let saving = false;
    let lastSaved = "";

    const restore = () => {
      if (resume && video.readyState >= 1 && video.paused && !video.currentTime && !video.played.length) {
        video.currentTime = resume / 1000;
        resume = 0;
      }
    };

    // A snapshot contains every range played during this visit. A later one
    // can safely replace a queued snapshot while the previous PUT is in flight.
    const save = async () => {
      if (saving) return;
      saving = true;
      while (pending) {
        const snapshot = pending;
        pending = null;
        const key = JSON.stringify(snapshot);
        if (key === lastSaved) continue;
        try {
          const data = await saveVideoProgress(accessToken, lesson, snapshot);
          lastSaved = key;
          if (!controller.signal.aborted) { setProgress(data); setFailed(false); }
        } catch {
          if (!controller.signal.aborted) setFailed(true);
        }
      }
      saving = false;
    };

    const flush = () => {
      if (!durationMs) return;
      const snapshot = playbackSnapshot(video.played, video.currentTime, durationMs);
      if (!snapshot.ranges.length) return;
      pending = snapshot;
      void save();
    };
    const hide = () => { if (document.hidden) flush(); };
    void getVideoProgress(accessToken, lesson, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      durationMs = data.durationMs;
      if (data.positionMs < durationMs - 1000) resume = data.positionMs;
      setProgress(data);
      setFailed(false);
      restore();
      flush();
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });

    const timer = window.setInterval(() => { if (!video.paused) flush(); }, 10000);
    video.addEventListener("loadedmetadata", restore);
    video.addEventListener("pause", flush);
    video.addEventListener("ended", flush);
    video.addEventListener("seeked", flush);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.clearInterval(timer);
      video.removeEventListener("loadedmetadata", restore);
      video.removeEventListener("pause", flush);
      video.removeEventListener("ended", flush);
      video.removeEventListener("seeked", flush);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hide);
      flush();
      controller.abort();
    };
  }, [accessToken, lesson, retry]);

  return { player, progress, failed, retry: () => setRetry((n) => n + 1) };
}
