"use client";

import type { GradeAdjustment } from "@deeix/api-contract";
import { Minus, Plus, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Props = {
  target: "homework" | "lab" | "final";
  maximum?: number;
  count?: number;
  pending?: boolean;
  error?: string;
  onSave: (change: GradeAdjustment) => Promise<boolean> | boolean;
};

const modes = { add: Plus, subtract: Minus, multiply: X };

export function GradeAdjustmentDialog({ target, maximum = 100, count, pending, error, onSave }: Props) {
  const t = useTranslations("classrooms.adjustGrades");
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<keyof typeof modes>("add");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const factor = mode === "multiply";
  const amount = Number(value);
  const valid = Number.isFinite(amount) && amount > 0 && (factor ? amount !== 1 : amount <= maximum);
  const delta = mode === "subtract" ? -amount : amount;
  const before = Math.round(maximum * 0.8);
  const precision = target === "homework" ? 1 : 100;
  const after = Math.round(Math.min(maximum, Math.max(0, factor ? before * amount : before + delta)) * precision) / precision;
  return <Dialog open={open} onOpenChange={(next) => {
    if (pending) return;
    setOpen(next);
    if (next) { setMode("add"); setValue(""); setReason(""); setAttempted(false); }
  }}>
    <DialogTrigger asChild><Button type="button" variant="outline" disabled={pending || count === 0}>
      <SlidersHorizontal aria-hidden className="size-4" />{t(target === "final" ? "adjustFinal" : "adjust")}
    </Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{t(`title.${target}`)}</DialogTitle>
        <DialogDescription>{t(`scope.${target}`, { count: count ?? 0, maximum })}</DialogDescription>
      </DialogHeader>
      <form className="grid gap-5" onSubmit={async (event) => {
        event.preventDefault();
        if (pending || !valid || !reason.trim()) return;
        setAttempted(true);
        if (await onSave({ ...(factor ? { factor: amount } : { delta }), reason: reason.trim() })) setOpen(false);
      }}>
        <div className="grid grid-cols-3 gap-2">
          {(["add", "subtract", "multiply"] as const).map((key) => {
            const Icon = modes[key];
            return <Button key={key} type="button" disabled={pending} variant={mode === key ? "default" : "outline"} aria-pressed={mode === key} className="gap-1 px-1" onClick={() => { setMode(key); setValue(""); }}>
              <Icon aria-hidden className="size-4" />{t(key)}
            </Button>;
          })}
        </div>
        <label className="grid gap-2 text-sm">{t(factor ? "factor" : "points")}
          <Input type="number" required disabled={pending} min="0" max={factor ? undefined : maximum} step={factor ? "any" : target === "homework" ? 1 : 0.01}
            placeholder={factor ? "1.1" : "5"} value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
        {valid && <p role="status" className="border-l-2 border-primary pl-3 text-sm">{t("example")}　<span className="font-mono">{before} {factor ? "×" : delta > 0 ? "+" : "−"} {amount} = {after}</span></p>}
        <label className="grid gap-2 text-sm">{t("reason")}<Input required disabled={pending} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        {attempted && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>{t("cancel")}</Button>
          <Button type="submit" disabled={pending || !valid || !reason.trim()}>{t(target === "final" ? "apply" : "confirm")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
