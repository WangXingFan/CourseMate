import { useTranslations } from "next-intl";
import { FourierCanvas } from "@/shared/components/fourier-canvas";
import { useTheme } from "@/shared/components/theme-provider";

export function LoginHero() {
  const t = useTranslations("login.hero");
  const { interfaceStyle } = useTheme();
  if (interfaceStyle === "campus") {
    return (
      <div
        aria-hidden
        className="min-h-36 bg-campus-sky bg-[url('/campus/quad-day.webp')] bg-cover bg-[position:70%_top] sm:min-h-48 lg:bg-[url('/campus/walk-day.webp')] lg:bg-center dark:bg-[url('/campus/quad-night.webp')] lg:dark:bg-[url('/campus/walk-night.webp')] classic:hidden"
      />
    );
  }

  return (
    <section className="relative hidden overflow-hidden bg-[oklch(0.22_0.045_262)] text-[oklch(0.96_0.01_85)] lg:flex lg:flex-col">
      {/* Fine paper grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] [background-size:48px_48px]"
      />

      <div className="relative flex items-center justify-between px-12 pt-10 text-xs tracking-[0.08em] text-[oklch(0.96_0.01_85/0.6)]">
        <span>{t("eyebrow")}</span>
        <span className="font-mono tabular-nums">f(t) = Σ b&#8345; sin(nω&#8320;t)</span>
      </div>

      <div className="relative mt-auto px-12">
        <p className="max-w-[14ch] font-display text-4xl leading-[1.08] font-normal tracking-[-0.015em] xl:text-5xl">
          {t("headline")}
          <em className="block text-[oklch(0.78_0.13_40)] not-italic">{t("headlineAccent")}</em>
        </p>
      </div>

      <div className="relative mt-10 h-44 [--wave-ink:oklch(0.96_0.01_85)] [--wave-line:oklch(0.72_0.15_35)] xl:h-56">
        <FourierCanvas />
      </div>

      <dl className="relative grid grid-cols-3 border-t border-[oklch(0.96_0.01_85/0.12)] px-12 py-7">
        {(["courses", "classrooms", "assistant"] as const).map((key) => (
          <div key={key} className="pr-6">
            <dt className="text-xs tracking-[0.06em] text-[oklch(0.96_0.01_85/0.55)]">{t(`pillars.${key}.label`)}</dt>
            <dd className="mt-1.5 text-sm leading-6 text-[oklch(0.96_0.01_85/0.88)]">{t(`pillars.${key}.value`)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
