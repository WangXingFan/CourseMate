"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { REPORT_COURSES } from "@/features/exports/hooks/use-export-center";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import type { ClassroomDTO } from "@/shared/api/classroom-types";
import { type AnalysisFormat, downloadLabAnalysis, type LabAnalysisPreview, previewLabAnalysis } from "@/shared/api/exports";
import { getTeachingHistory, type HistoricalCohortSummary } from "@/shared/api/teaching";
import { downloadBlob } from "@/shared/lib/export-download";

const maxFileBytes = 8 * 1024 * 1024;
export type AnalysisProps = { accessToken: string; classroom: ClassroomDTO; disabled: boolean };

export function useExportLabAnalysis({ accessToken, classroom }: AnalysisProps) {
  const t = useTranslations("classrooms.exports.analysis");
  const resolveError = useLocalizedErrorMessage();
  const [courses, setCourses] = useState<string[]>(["L1", "L2"]);
  const [ongoing, setOngoing] = useState(false);
  const [threshold, setThreshold] = useState("60");
  const [samples, setSamples] = useState("6");
  const [source, setSource] = useState("none");
  const [cohorts, setCohorts] = useState<HistoricalCohortSummary[] | null>(null);
  const [cohort, setCohort] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File>();
  const [name, setName] = useState("");
  const [pending, setPending] = useState("");
  const [preview, setPreview] = useState<LabAnalysisPreview>();
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (source !== "history") return;
    const controller = new AbortController();
    getTeachingHistory(accessToken, "", controller.signal).then(({ overview }) => {
      if (!controller.signal.aborted) setCohorts(overview.comparison.filter((item) => item.assessments.some((test) => test.kind === "lab" && test.graded > 0)));
    }).catch((e: unknown) => {
      if (!controller.signal.aborted) setError(resolveError(e));
    });
    return () => controller.abort();
  }, [accessToken, resolveError, source]);

  const tests = cohorts?.find((item) => String(item.id) === cohort)?.assessments.filter((item) => item.kind === "lab" && item.graded > 0) ?? [];
  const selected = REPORT_COURSES.filter(({ id }) => courses.includes(id));
  const matches = selected.map(({ id }) => mapping[id]).filter(Boolean);
  const duplicate = source === "history" && new Set(matches).size !== matches.length;
  const invalidFile = source === "upload" && file && (file.size > maxFileBytes || !file.name.toLowerCase().endsWith(".xlsx"));
  const invalidNumbers = !(Number(threshold) > 0 && Number(threshold) <= 100 && Number.isInteger(Number(samples)) && Number(samples) >= 1 && Number(samples) <= 30);
  const invalid = !selected.length || duplicate || invalidFile || invalidNumbers ||
    (source === "history" && (!cohort || !matches.length)) || (source === "upload" && (!file || !name.trim()));

  async function run(format: AnalysisFormat | "preview") {
    if (active.current || invalid) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(format);
    setError("");
    if (format === "preview") setPreview(undefined);
    const data = new FormData();
    data.set("options", JSON.stringify({
      courses, includeOngoing: ongoing, threshold: Number(threshold), samples: Number(samples),
      cohortId: source === "history" ? Number(cohort) : 0, mapping: source === "history" ? mapping : {},
      uploadName: source === "upload" ? name.trim() : "",
    }));
    if (source === "upload" && file) data.set("baseline", file);
    try {
      if (format === "preview") {
        const result = await previewLabAnalysis(accessToken, classroom.id, data, controller.signal);
        if (!controller.signal.aborted) setPreview(result);
      } else {
        const blob = await downloadLabAnalysis(accessToken, classroom.id, data, format, controller.signal);
        const extension = format === "data" ? "xlsx" : "docx";
        if (!controller.signal.aborted) downloadBlob(blob, `${classroom.name}_${t(format)}.${extension}`.replace(/[<>:"/\\|?*]/g, "_"));
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(resolveError(e));
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending("");
    }
  }

  return { courses, setCourses, ongoing, setOngoing, threshold, setThreshold, samples, setSamples, source, setSource, cohorts, cohort, setCohort, mapping, setMapping, setFile, name, setName, pending, preview, setPreview, error, setError, tests, selected, duplicate, invalidFile, invalidNumbers, invalid, run };
}
