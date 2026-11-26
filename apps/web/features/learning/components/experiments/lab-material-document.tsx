"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpinnerLabel } from "@/components/ui/spinner";
import { LessonShell } from "@/features/learning/components/shared/lesson-shell";
import { StreamdownRender } from "@/shared/components/markdown/streamdown-render";

type Material = "student" | "scoring";
const filenames = { student: "lab-student-guide", scoring: "lab-scoring-standard" };

export function LabMaterialLinks() {
  const t = useTranslations("learning.labMaterials");
  return (
    <nav aria-label={t("materials")} className="flex flex-wrap gap-3">
      <Button asChild variant="outline">
        <Link href="/learn/experiments/student-guide">{t("student")}</Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/learn/experiments/scoring">{t("scoring")}</Link>
      </Button>
    </nav>
  );
}

export function LabMaterialDocument({ kind }: { kind: Material }) {
  const t = useTranslations("learning.labMaterials");
  const [document, setDocument] = useState<{ kind: Material; text: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    setChapter(0);
    void fetch(`/learning/${filenames[kind]}.md`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Lab material: HTTP ${response.status}`);
        const text = await response.text();
        if (!controller.signal.aborted) setDocument({ kind, text });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [kind, revision]);

  const parts = document?.kind === kind ? document.text.split(/^## /m) : [];
  const introduction = parts[0]?.replace(/^# [^\n]*\n/, "").trim();
  const chapters = parts.slice(1).map((text) => ({
    title: text.slice(0, text.indexOf("\n")),
    content: text.slice(text.indexOf("\n") + 1),
  }));
  const selected = chapters[chapter];

  return (
    <LessonShell title={t(kind)} className="max-w-6xl">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <Button asChild variant="ghost">
          <Link href="/learn/experiments">
            <ArrowLeft aria-hidden className="size-4" />{t("back")}
          </Link>
        </Button>
        <div className="flex flex-wrap gap-3">
          {["pdf", "docx"].map((format) => (
            <Button asChild key={format} variant="outline">
              <a href={`/learning/${filenames[kind]}.${format}`} download>
                <Download aria-hidden className="size-4" />{t(format)}
              </a>
            </Button>
          ))}
        </div>
      </div>
      <LabMaterialLinks />
      {failed ? (
        <div className="my-8 space-y-4">
          <p role="alert" className="text-sm text-destructive">{t("loadFailed")}</p>
          <Button onClick={() => setRevision((value) => value + 1)}>{t("retry")}</Button>
        </div>
      ) : !selected ? (
        <p role="status" className="py-8"><SpinnerLabel>{t("loading")}</SpinnerLabel></p>
      ) : (
        <>
          <div className="my-7 border-y border-border py-5">
            <label className="grid gap-2 text-sm">
              <span>{t("chapter")}</span>
              <select
                aria-label={t("chapter")}
                value={chapter}
                onChange={(event) => setChapter(Number(event.target.value))}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3"
              >
                {chapters.map((item, index) => (
                  <option key={item.title} value={index}>{item.title}</option>
                ))}
              </select>
            </label>
          </div>
          <article lang="zh-CN" data-lab-material={kind} className="min-w-0 space-y-6 [overflow-wrap:anywhere]">
            {chapter === 0 && <StreamdownRender content={introduction} />}
            <h2 className="font-display text-2xl font-normal">{selected.title}</h2>
            <StreamdownRender content={selected.content} />
          </article>
          <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-border pt-5">
            <Button variant="outline" disabled={chapter === 0} onClick={() => setChapter((value) => value - 1)}>
              {t("previous")}
            </Button>
            <Button variant="outline" disabled={chapter === chapters.length - 1} onClick={() => setChapter((value) => value + 1)}>
              {t("next")}
            </Button>
          </div>
        </>
      )}
    </LessonShell>
  );
}
