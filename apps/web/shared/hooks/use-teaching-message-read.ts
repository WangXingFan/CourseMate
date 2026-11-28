"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { readTeachingMessage } from "@/shared/api/teaching-messages";

export function useTeachingMessageRead(accessToken: string, loadedTargetID?: string) {
  const resolveError = useLocalizedErrorMessage();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const messageID = params.get("message");
    if (!messageID || !loadedTargetID || window.location.hash.slice(1) !== loadedTargetID) return;
    const controller = new AbortController();
    void readTeachingMessage(accessToken, messageID, controller.signal).catch((cause) => {
      if (!controller.signal.aborted) toast.error(resolveError(cause));
    });
    return () => controller.abort();
  }, [accessToken, loadedTargetID, resolveError]);
}
