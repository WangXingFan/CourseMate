"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { CourseGraph, GraphNode, GraphEdge, GraphResource } from "@/shared/api/teaching";
import { isRecord, parseJSON } from "@/shared/lib/type-guards";
import { useTeachingAction } from "./use-teaching-query";

function isResource(value: unknown): value is GraphResource {
  return isRecord(value) && [value.title, value.url, value.source].every((v) => typeof v === "string");
}
function isNode(value: unknown): value is GraphNode {
  return isRecord(value) && [value.id, value.kind, value.title, value.description, value.chapter, value.lessonId].every((v) => typeof v === "string") && Array.isArray(value.resources) && value.resources.every(isResource);
}
function isEdge(value: unknown): value is GraphEdge {
  return isRecord(value) && [value.from, value.to, value.kind].every((v) => typeof v === "string");
}
function isGraph(value: unknown): value is CourseGraph {
  return isRecord(value) && typeof value.version === "number" && Array.isArray(value.nodes) && value.nodes.every(isNode) && Array.isArray(value.edges) && value.edges.every(isEdge);
}
export function useTeachingGraphFiles() {
  const [pending, setPending] = useState<CourseGraph>();
  const action = useTeachingAction();
  const t = useTranslations("teaching");
  return {
    pending, clear: () => setPending(undefined), busy: action.busy, error: action.error,
    preview: (file: File) => action.run(async () => {
      if (file.size > 2 * 1024 * 1024) throw new Error(t("invalidGraph"));
      const parsed = parseJSON(await file.text());
      if (!isGraph(parsed)) throw new Error(t("invalidGraph"));
      setPending(parsed);
    }),
    download: (graph: CourseGraph) => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(graph, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = "signals-course-graph.json"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  };
}
