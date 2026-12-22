"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { MathFormula } from "@/features/learning/components/shared/math-formula";

export function NotchFrequencyButtons({ onLocate }: { onLocate: (frequency: number) => void }) {
  const t = useTranslations("learning.virtualLab.flow");
  return <div className="mt-3 flex flex-wrap gap-3">
    {[10, 50].map((frequency) => <Button key={frequency} type="button" variant="outline" onClick={() => onLocate(frequency)}>
      {t("tasks.L3-3.locate", { frequency })}
    </Button>)}
  </div>;
}

export function NativeLabNotchGuide({ center, alpha }: { center: number; alpha: number }) {
  const t = useTranslations("learning.virtualLab.flow");
  return <div className="col-span-full space-y-3 text-base leading-7" data-notch-guide>
    <p>{t("tasks.L3-3.guide.fill")}</p>
    {alpha === 0 ? <p>{t("tasks.L3-3.guide.cancelled")}</p> : <details>
      <summary className="cursor-pointer font-medium text-primary">{t("tasks.L3-3.guide.title")}</summary>
      <ol className="mt-3 list-decimal space-y-3 pl-5">
        <li>
          <p>{t("tasks.L3-3.guide.zeros", { center })}</p>
          <div className="mt-1 overflow-x-auto"><MathFormula>{String.raw`s^2+\omega_0^2=0\Rightarrow s=\pm j\omega_0`}</MathFormula></div>
        </li>
        <li>
          <p>{t("tasks.L3-3.guide.poles", { center, real: -alpha })}</p>
          <div className="mt-1 overflow-x-auto"><MathFormula>{String.raw`(s+\alpha)^2+\omega_0^2=0\Rightarrow s=-\alpha\pm j\omega_0`}</MathFormula></div>
        </li>
      </ol>
    </details>}
  </div>;
}
