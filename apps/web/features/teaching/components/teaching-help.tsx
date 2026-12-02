"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { createSecureUUID } from "@/shared/lib/secure-id";
import { saveLearningHandoff } from "@/shared/lib/learning-handoff";
import { useTeachingAction } from "../hooks/use-teaching-query";
import { TeachingStatus } from "./teaching-shared";

export function TeachingHelp({ title, context }: { title: string; context: string }) {
  const { user } = useAuthSession();
  const router = useRouter();
  const t = useTranslations("teaching");
  const action = useTeachingAction();
  return <div><Button type="button" variant="outline" disabled={action.busy} onClick={() => void action.run(async () => {
    if (!user) return;
    const id = createSecureUUID();
    saveLearningHandoff(user.publicID, id, { title, returnHref: "/learn/teaching", prompt: `${title}\n${context}\n${t("aiPrompt")}` });
    router.push(`/chat?learning=${id}`);
  })}>{t("help")}</Button><TeachingStatus error={action.error} /></div>;
}
