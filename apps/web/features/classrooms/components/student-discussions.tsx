"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/ui/spinner";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { ClassroomDiscussions } from "./sections/classroom-discussions";

export function StudentDiscussionsEntry() {
  const { accessToken, user, userStatus } = useAuthSession();
  const t = useTranslations("classrooms.activities.student");
  return <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
    {userStatus === "loading" ? <Spinner className="m-auto size-5" /> : user?.role === "student" ?
      <ClassroomDiscussions key={user.publicID} token={accessToken} /> :
      <Link className="m-auto text-primary" href="/classrooms">{t("goToClassrooms")}</Link>}
  </main>;
}
