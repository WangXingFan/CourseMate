"use client";

import { useTeachingClassrooms } from "../hooks/use-teaching-workflows";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";


import { StudyAnalytics } from "./study-analytics";
import { ProjectAnalytics } from "./project-analytics";
import { PortfolioAnalytics } from "./portfolio-analytics";
import { TeachingStatus } from "./teaching-shared";

export function TeachingAnalytics({ token }: { token: string }) {
  const t = useTranslations("teaching");
  const [tab, setTab] = useState("studies");
  const model = useTeachingClassrooms(token);
  return <section className="space-y-6"><div className="flex flex-wrap gap-3">{["studies", "projects", "portfolio"].map((key) => <Button key={key} variant={tab === key ? "default" : "outline"} onClick={() => setTab(key)}>{t(key)}</Button>)}</div>
    <TeachingStatus loading={model.loading} error={model.error} />
    {model.data && (tab === "studies" ? <StudyAnalytics token={token} classrooms={model.data.classrooms} /> : tab === "projects" ? <ProjectAnalytics token={token} classrooms={model.data.classrooms} /> : <PortfolioAnalytics token={token} classrooms={model.data.classrooms} />)}
  </section>;
}
