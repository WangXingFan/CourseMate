"use client";

import { useTranslations } from "next-intl";
import { saveCourseMapImage } from "../model/course-map-image";
import { useTeachingAction } from "./use-teaching-query";

export function useTeachingMapExport() {
  const action = useTeachingAction();
  const t = useTranslations("teaching");
  return {
    busy: action.busy, error: action.error,
    save: (svg: SVGSVGElement, format: "svg" | "png") =>
      action.run(() => saveCourseMapImage(svg, format, `${t("graphCourse")}_${t("graphFull")}`)),
  };
}
