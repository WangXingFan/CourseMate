"use client";

import { ArrowRight, BookOpen, CheckCircle2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useLearningVideo } from "@/features/learning/hooks/use-learning-video";
import { videoPath, videoTime } from "@/features/learning/model/course-videos";
import { resolveApiBaseURL } from "@/shared/api/http-client";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { isDesktopApp } from "@/shared/platform";
import { VideoReport } from "./video-report";

export function LessonVideos({ lessonId }: { lessonId: string }) {
  const t = useTranslations("learning.preview");
  const { accessToken, user } = useAuthSession();
  const { player, progress, failed, retry } = useLearningVideo(accessToken, lessonId);
  const [mediaError, setMediaError] = useState(false);
  const base = process.env.NEXT_PUBLIC_COURSE_VIDEO_BASE_URL?.trim() || (isDesktopApp() ? `${resolveApiBaseURL()}/course-videos` : "/course-videos");
  const source = videoPath(lessonId, base);
  const teacher = user?.role === "teacher" || user?.role === "admin" || user?.role === "superadmin";
  const percent = progress ? Math.floor(100 * progress.watchedMs / progress.durationMs) : 0;

  return (
    <section aria-label={t("videos")} className="min-w-0 space-y-4">
      <video
        aria-label={t("videos")} ref={player} controls playsInline preload="metadata" crossOrigin="anonymous"
        className="aspect-video w-full rounded-lg bg-foreground object-contain"
        poster={`${source}.png`} src={`${source}.mp4`}
        onError={() => setMediaError(true)} onLoadedMetadata={() => setMediaError(false)}
      >
        <track kind="captions" label="中文" srcLang="zh-CN" src={`${source}.vtt`} />
      </video>
      {mediaError && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{t("unavailable")}<Button variant="outline" onClick={() => player.current?.load()}>{t("retry")}</Button></div>}
      {progress && <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2">{t("watched")}<span className="font-mono tabular-nums">{videoTime(progress.watchedMs)} / {videoTime(progress.durationMs)}</span></span>
          <span className="flex items-center gap-2 text-primary">
            {progress.completed ? <><CheckCircle2 aria-hidden className="size-4" />{t("completed")}</> : t("threshold", { percent: progress.completionPercent })}
            <span className="font-mono tabular-nums">{percent}%</span>
          </span>
        </div>
        <progress aria-label={t("watched")} className="block h-1.5 w-full accent-primary" value={progress.watchedMs} max={progress.durationMs} />
      </div>}
      {failed && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{t("syncFailed")}<Button variant="outline" onClick={retry}><RefreshCw className="size-4" />{t("retry")}</Button></div>}
      <nav aria-label={t("nextSteps")} className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button asChild variant="outline"><Link href={`/learn/knowledge?lesson=${encodeURIComponent(lessonId)}`} prefetch={false}><BookOpen className="size-4" />{t("notes")}</Link></Button>
        {user?.role === "student" && <Button asChild><Link href="/activities" prefetch={false}>{t("activities")}<ArrowRight className="size-4" /></Link></Button>}
        <span className="ml-auto text-sm text-muted-foreground">{t("voice")}</span>
      </nav>
      {teacher && <VideoReport accessToken={accessToken} lessonId={lessonId} />}
    </section>
  );
}
