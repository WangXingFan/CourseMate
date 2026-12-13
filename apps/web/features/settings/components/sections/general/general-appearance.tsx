"use client";

import { CircleCheck, Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import type { FontSizeOption } from "@/features/settings/utils/font-size";
import { TOAST_POSITIONS, type ToastPosition } from "@/shared/lib/toast-position";
import type {
  FontSizePreview,
  ThemeMode,
} from "@/features/settings/types/settings";
import { cn } from "@/lib/utils";
import { INTERFACE_STYLES, THEME_PRESETS, type InterfaceStyle, type ThemePreset } from "@/shared/model/theme";
import { SettingsSection } from "@/shared/components/settings-layout";

const FONT_SIZE_OPTIONS: FontSizePreview[] = [
  { label: "Small", value: "small", scale: 0.88 },
  { label: "Standard", value: "standard", scale: 1 },
  { label: "Medium", value: "medium", scale: 1.12 },
  { label: "Large", value: "large", scale: 1.24 },
];

function InterfaceStylePreview({ style }: { style: InterfaceStyle }) {
  return (
    <span aria-hidden className="block h-24 overflow-hidden rounded-md border bg-background p-2.5">
      {style === "campus" ? (
        <>
          <span className="block h-10 rounded-sm bg-campus-sky bg-[url('/campus/quad-day.webp')] bg-cover bg-[position:70%_38%] dark:bg-[url('/campus/quad-night.webp')]" />
          <span className="mt-2 grid grid-cols-[2fr_1fr] gap-2">
            <span className="grid gap-1 rounded-sm border bg-card p-1.5">
              <span className="h-1 w-4/5 bg-primary/50" />
              <span className="h-1 w-3/5 bg-muted-foreground/30" />
            </span>
            <span className="rounded-sm border bg-primary/10" />
          </span>
        </>
      ) : (
        <>
          <span className="mb-2 block h-2 w-1/3 bg-foreground/80" />
          {[1, 2, 3].map((row) => (
            <span key={row} className="flex h-5 items-center gap-2 border-t">
              <span className="h-1 w-2 bg-muted-foreground/50" />
              <span className={cn("h-1 bg-foreground/50", row === 2 ? "w-1/2" : "w-1/3")} />
              <span className="ml-auto h-1 w-1/6 bg-muted-foreground/30" />
            </span>
          ))}
        </>
      )}
    </span>
  );
}

const appearanceOption = "min-w-0 overflow-hidden rounded-lg border bg-card text-left transition-colors duration-200 hover:border-primary/60 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary";

function ModePreview({ preset, mode, label }: { preset: ThemePreset; mode: ThemeMode; label: string }) {
  const Icon = mode === "light" ? Sun : mode === "dark" ? Moon : Monitor;
  return (
    <span className="relative block h-16" aria-hidden>
      {(mode === "system" ? ["light", "dark"] : [mode]).map((tone) => (
        <span
          key={tone}
          data-theme-preview={preset}
          data-preview-mode={tone}
          className={cn(
            "absolute inset-0 flex items-center justify-center gap-2 bg-background text-foreground",
            mode === "system" && tone === "dark" && "[clip-path:polygon(62%_0,100%_0,100%_100%,38%_100%)]",
          )}
        >
          <Icon className="size-4 shrink-0" strokeWidth={1.6} />
          <span className="text-sm font-medium">{label}</span>
        </span>
      ))}
    </span>
  );
}

function FontSizePreviewCard({
  item,
  active,
  onSelect,
}: {
  item: FontSizePreview;
  active: boolean;
  onSelect: (value: FontSizeOption) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item.value)}
      className="group rounded-xl text-left"
      aria-pressed={active}
    >
      <div
        className={cn(
          "flex h-24 w-full items-center justify-center rounded-xl border bg-background px-1 transition-all duration-200 hover:scale-102 hover:border-primary/60",
          active ? "border-primary/60" : "border-border/50",
        )}
      >
        <span
          className="truncate text-center font-medium leading-none text-foreground/90"
          style={{ fontSize: `calc(1rem * ${item.scale})` }}
        >
          {item.label} Aa
        </span>
      </div>
    </button>
  );
}

const TOAST_POSITION_PLACEMENT = {
  "top-left": ["top", "left"],
  "top-center": ["top", "center"],
  "top-right": ["top", "right"],
  "bottom-left": ["bottom", "left"],
  "bottom-center": ["bottom", "center"],
  "bottom-right": ["bottom", "right"],
} as const satisfies Record<ToastPosition, readonly ["top" | "bottom", "left" | "center" | "right"]>;

// A miniature viewport with the toast drawn in the chosen corner, so the
// option reads as a place rather than as a label.
function ToastPositionCard({ value, label, active, onSelect }: { value: ToastPosition; label: string; active: boolean; onSelect: (value: ToastPosition) => void }) {
  const [vertical, horizontal] = TOAST_POSITION_PLACEMENT[value];
  return (
    <button type="button" onClick={() => onSelect(value)} className="group rounded-xl text-left" aria-pressed={active} aria-label={label}>
      <div
        className={cn(
          "relative flex h-24 w-full items-center justify-center overflow-hidden rounded-xl border bg-background px-1 transition-all duration-200 hover:scale-102 hover:border-primary/60",
          active ? "border-primary/60" : "border-border/50",
        )}
      >
        <span
          className={cn(
            "absolute h-2.5 w-9 rounded-sm transition-colors",
            active ? "bg-primary/70" : "bg-foreground/25 group-hover:bg-foreground/40",
            vertical === "top" ? "top-2.5" : "bottom-2.5",
            horizontal === "left" && "left-2.5",
            horizontal === "center" && "left-1/2 -translate-x-1/2",
            horizontal === "right" && "right-2.5",
          )}
        />
        <span className="truncate text-sm font-medium text-foreground/90">{label}</span>
      </div>
    </button>
  );
}

export function GeneralAppearanceSection({
  interfaceStyle,
  onInterfaceStyleChange,
  resolvedTheme,
  activeThemeMode,
  activeThemePreset,
  fontSize,
  toastPosition,
  onThemeModeChange,
  onThemePresetChange,
  onFontSizeChange,
  onToastPositionChange,
}: {
  interfaceStyle: InterfaceStyle;
  onInterfaceStyleChange: (style: InterfaceStyle) => void;
  resolvedTheme: "light" | "dark";
  activeThemeMode: ThemeMode;
  activeThemePreset: ThemePreset;
  fontSize: FontSizeOption;
  toastPosition: ToastPosition;
  onThemeModeChange: (mode: ThemeMode) => void;
  onThemePresetChange: (preset: ThemePreset) => void;
  onFontSizeChange: (value: FontSizeOption) => void;
  onToastPositionChange: (value: ToastPosition) => void;
}) {
  const t = useTranslations("settings");

  return (
    <SettingsSection title={t("appearance")}>
      <FieldGroup className="gap-3 md:gap-4">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-medium">{t("generalPage.appearance.interfaceStyle")}</legend>
          <div className="grid grid-cols-2 gap-2 md:gap-3 xl:gap-4">
            {INTERFACE_STYLES.map((style) => (
              <button
                key={style}
                type="button"
                aria-pressed={interfaceStyle === style}
                onClick={() => onInterfaceStyleChange(style)}
                className={cn(appearanceOption, "p-2")}
              >
                <InterfaceStylePreview style={style} />
                <span className="mt-2 flex items-center justify-between gap-1 px-1 pb-0.5 text-sm font-medium">
                  {t(`generalPage.appearance.style.${style}`)}
                  {interfaceStyle === style && <CircleCheck className="size-5 shrink-0 text-primary" strokeWidth={1.6} aria-hidden />}
                </span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-medium">{t("generalPage.appearance.themePreset")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:gap-3 xl:gap-4">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={appearanceOption}
                aria-pressed={activeThemePreset === preset}
                onClick={() => onThemePresetChange(preset)}
              >
                <span data-theme-preview={preset} data-preview-mode={resolvedTheme} className="block bg-background p-3 text-foreground">
                  <span className="mb-3 flex h-5 overflow-hidden rounded-sm border border-border" aria-hidden>
                    <span className="flex-[2] bg-primary" />
                    <span className="flex-1 bg-foreground" />
                    <span className="flex-1 bg-muted-foreground" />
                    <span className="flex-1 bg-accent" />
                    <span className="flex-1 bg-card" />
                  </span>
                  <span className="flex items-center justify-between text-sm font-medium">
                    {t(`generalPage.appearance.preset.${preset}`)}
                    {activeThemePreset === preset && <CircleCheck className="size-4 shrink-0" strokeWidth={1.6} aria-hidden />}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-medium">{t("generalPage.appearance.colorMode")}</legend>
          <div className="grid grid-cols-3 gap-2 md:gap-3 xl:gap-4">
            {(["light", "system", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={appearanceOption}
                aria-pressed={activeThemeMode === mode}
                aria-label={t(`generalPage.appearance.theme.${mode}`)}
                onClick={() => onThemeModeChange(mode)}
              >
                <ModePreview preset={activeThemePreset} mode={mode} label={t(`generalPage.appearance.theme.${mode}`)} />
              </button>
            ))}
          </div>
        </fieldset>

        <Field>
          <FieldLabel>{t("generalPage.appearance.fontSize")}</FieldLabel>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:gap-3 xl:gap-4">
            {FONT_SIZE_OPTIONS.map((item) => (
              <FontSizePreviewCard
                key={item.value}
                item={{ ...item, label: t(`generalPage.appearance.fontSizeOption.${item.value}`) }}
                active={fontSize === item.value}
                onSelect={onFontSizeChange}
              />
            ))}
          </div>
        </Field>

        <Field>
          <FieldLabel>{t("generalPage.appearance.toastPosition")}</FieldLabel>
          <div className="grid grid-cols-3 gap-2 sm:max-w-[calc(75%-2px)] md:gap-3 md:max-w-[calc(75%-3px)] xl:gap-4 xl:max-w-[calc(75%-4px)]">
            {TOAST_POSITIONS.map((value) => (
              <ToastPositionCard
                key={value}
                value={value}
                label={t(`generalPage.appearance.toastPositionOption.${value}`)}
                active={toastPosition === value}
                onSelect={onToastPositionChange}
              />
            ))}
          </div>
        </Field>

      </FieldGroup>
    </SettingsSection>
  );
}
