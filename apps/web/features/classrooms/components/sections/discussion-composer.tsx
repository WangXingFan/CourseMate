"use client";

import type { DiscussionCreateRequest } from "@deeix/api-contract";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DiscussionModel } from "../../hooks/use-classroom-discussions";
import { useClassroomGroups } from "../../hooks/use-classroom-groups";
import { localDeadline } from "../../model/discussions";
import { GroupPlanEditor } from "./classroom-groups";

type Props = { token: string; classID: string; model: DiscussionModel; close: () => void };

export function DiscussionComposer({ token, classID, model, close }: Props) {
  const t = useTranslations("classrooms.discussion");
  const editor = useClassroomGroups(token, classID, true);
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [phase, setPhase] = useState<DiscussionCreateRequest["phase"]>("in_class");
  const [mode, setMode] = useState<DiscussionCreateRequest["mode"]>("individual");
  const [minutes, setMinutes] = useState(10);
  const [date, setDate] = useState(localDeadline);
  const [blind, setBlind] = useState(true);
  const [share, setShare] = useState(false);
  const [graded, setGraded] = useState(false);
  const [peerGrading, setPeerGrading] = useState(false);
  const [groupGrading, setGroupGrading] = useState(false);
  const [teacherWeight, setTeacherWeight] = useState(60);
  const team = mode !== "individual";
  const conclusion = mode === "both" || mode === "group";
  const validTime = phase === "in_class" ? Number.isInteger(minutes) && minutes >= 1 && minutes <= 240 : Date.parse(date) > Date.now();
  const valid = !!title.trim() && validTime && (!team || (editor.valid && !editor.busy)) &&
    (!conclusion || !peerGrading || editor.groups.length > 1) &&
    (!conclusion || !peerGrading || !groupGrading || Number.isInteger(teacherWeight) && teacherWeight > 0 && teacherWeight < 100);

  async function publish() {
    const end = phase === "in_class" ? Date.now() + minutes * 60000 : Date.parse(date);
    if (await model.publish({
      title: title.trim(), topic: topic.trim(), phase, mode, deadline: new Date(end).toISOString(),
      blind: mode !== "group" && blind, share: conclusion && (share || peerGrading), graded, groups: team ? editor.groups : [],
      peerGrading: conclusion && peerGrading, groupGrading: conclusion && groupGrading,
      teacherWeight: groupGrading ? peerGrading ? teacherWeight : 100 : 0,
    })) close();
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !model.busy) close(); }}>
    <DialogContent aria-describedby={undefined} className="flex min-h-0 flex-col overflow-hidden p-0 sm:max-w-3xl">
      <DialogHeader className="border-b px-5 py-4"><DialogTitle className="font-display text-2xl font-normal">{t("create")}</DialogTitle></DialogHeader>
      <div className="min-h-0 space-y-5 overflow-y-auto px-5 pb-2">
        <label className="grid gap-2 text-sm">{t("subject")}
          <Input maxLength={160} placeholder={t("sample")} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label htmlFor="discussion-topic" className="grid gap-2 text-sm">{t("topic")}
          <Textarea id="discussion-topic" maxLength={1200} value={topic} onChange={(e) => setTopic(e.target.value)} />
        </label>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex gap-2">
            {(["in_class", "after_class"] as const).map((p) => <Button key={p} type="button" variant={p === phase ? "default" : "outline"} aria-pressed={p === phase} onClick={() => setPhase(p)}>{t(p)}</Button>)}
          </div>
          {phase === "in_class" ? <label className="flex items-center gap-2 text-sm">
            {t("minutes")}<Input className="w-24" type="number" min={1} max={240} value={minutes || ""} onChange={(e) => setMinutes(Number(e.target.value))} />
          </label> : <label className="grid min-w-0 gap-2 text-sm">{t("end")}
            <Input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>}
        </div>
        {!validTime && <p className="text-sm text-destructive">{t(phase === "in_class" ? "invalidMinutes" : "invalidDate")}</p>}
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 text-sm">{t("format")}</legend>
          {(["individual", "both", "members", "group"] as const).map((key) => <Button key={key} type="button" variant={mode === key ? "default" : "outline"} aria-pressed={mode === key} onClick={() => setMode(key)}>{t(key)}</Button>)}
        </fieldset>
        <div className="grid gap-3 text-sm">
          {mode !== "group" && <label className="flex items-center gap-2"><input className="size-4 shrink-0 accent-primary" type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} />{t("blind")}</label>}
          {conclusion && <label className="flex items-center gap-2"><input className="size-4 shrink-0 accent-primary" type="checkbox" checked={share || peerGrading} disabled={peerGrading} onChange={(e) => setShare(e.target.checked)} />{t("share")}</label>}
          {conclusion && <>
            <label className="flex items-center gap-2"><input className="size-4 shrink-0 accent-primary" type="checkbox" checked={peerGrading} onChange={(e) => setPeerGrading(e.target.checked)} />{t("peerGrading")}</label>
            <label className="flex items-center gap-2"><input className="size-4 shrink-0 accent-primary" type="checkbox" checked={groupGrading} onChange={(e) => setGroupGrading(e.target.checked)} />{t("groupGrading")}</label>
            {peerGrading && editor.groups.length < 2 && <p className="text-destructive">{t("needGroups")}</p>}
            {peerGrading && groupGrading && <label className="flex flex-wrap items-center gap-3">{t("teacherWeight")}
              <Input className="w-24" type="number" min={1} max={99} value={teacherWeight || ""} onChange={(e) => setTeacherWeight(Number(e.target.value))} />
              <span>{t("peerWeight", { n: 100 - teacherWeight })}</span>
            </label>}
          </>}
          <label className="flex items-center gap-2"><input className="size-4 shrink-0 accent-primary" type="checkbox" checked={graded} onChange={(e) => setGraded(e.target.checked)} />{t("grading")}</label>
        </div>
        {team && <div className="space-y-3 border-t pt-4">
          <h3 className="font-display text-lg font-normal">{t("grouping")}</h3>
          <p className="text-sm text-muted-foreground">{t("snapshot")}</p>
          <GroupPlanEditor model={editor} temporary />
        </div>}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-5 py-3">
        {team && <span className="mr-auto text-sm">{t("roster", { n: editor.count, teams: editor.groups.length })}</span>}
        <Button type="button" variant="ghost" disabled={model.busy} onClick={close}>{t("cancel")}</Button>
        <Button type="button" disabled={!valid || model.busy} onClick={publish}>{t("publish")}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
