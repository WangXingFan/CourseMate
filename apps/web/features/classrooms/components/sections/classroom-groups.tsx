"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { type GroupEditor, useClassroomGroups } from "../../hooks/use-classroom-groups";

export const selectStyle = "h-9 max-w-full min-w-0 rounded-md border border-input/70 bg-card px-2 text-sm";

export function ClassroomGroups({ token, classID }: { token: string; classID: string }) {
  const m = useClassroomGroups(token, classID, false);
  const t = useTranslations("classrooms.discussion");
  return (
    <section className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-8">
      <h3 className="mb-2 font-display text-2xl font-normal">{t("manage")}</h3>
      <p className="mb-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{t("groupHint")}</p>
      <GroupPlanEditor model={m} />
    </section>
  );
}

export function GroupPlanEditor({ model: m, temporary = false }: { model: GroupEditor; temporary?: boolean }) {
  const t = useTranslations("classrooms.discussion");
  const locale = useLocale();
  const byID = new Map(m.students.map((s) => [s.id, s]));
  const options = m.groups.map((group, i) => <option key={group[0]} value={i}>{t("team", { n: i + 1 })}</option>);
  const existing = m.plans.some((p) => p.name === m.name.trim());

  function row(id: string, index: number, leader = false) {
    const student = byID.get(id);
    if (!student) return null;
    const label = student.displayName || student.username;
    return (
      <li key={id} className="flex flex-wrap items-center gap-2 py-2">
        <div className="min-w-0 flex-1 basis-24 wrap-anywhere">
          <span className="mr-2 font-display text-base font-normal">{label}</span>
          <span className="font-mono text-xs text-muted-foreground">{student.username}</span>
        </div>
        {leader ? <span className="px-2 text-sm font-medium text-primary">{t("leader")}</span> :
          index >= 0 && <Button type="button" variant="ghost" size="sm" onClick={() => m.move(id, index, true)}>{t("lead")}</Button>}
        <select aria-label={t("move", { name: label })} value={index} onChange={(e) => m.move(id, Number(e.target.value))} className={selectStyle}>
          {index < 0 && <option value={-1} disabled>{t("assign")}</option>}
          {options}
          <option value={m.groups.length}>{t("newGroup")}</option>
        </select>
      </li>
    );
  }

  if (m.error) return <div role="alert">{m.error} <Button type="button" variant="outline" onClick={m.reload}>{t("refresh")}</Button></div>;
  return (
    <fieldset className="min-w-0 space-y-4" disabled={m.busy}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-0 flex-1 basis-44 gap-2 text-sm">
          {t("plan")}
          <select className={selectStyle} value={existing ? m.name.trim() : ""} onChange={(e) => m.select(e.target.value)}>
            <option value="">{temporary ? t("temporary") : t("createPlan")}</option>
            {m.plans.map((plan) => <option key={plan.name}>{plan.name}</option>)}
          </select>
        </label>
        {temporary && m.sessions.length > 0 && <label className="grid min-w-0 flex-1 basis-48 gap-2 text-sm">
          {t("attendance")}
          <select className={selectStyle} value={m.session} onChange={(e) => void m.attendance(e.target.value)}>
            <option value="">{t("whole")}</option>
            {m.sessions.map((s) => <option key={s.id} value={s.id}>{s.title} · {new Date(s.startsAt).toLocaleString(locale)}</option>)}
          </select>
        </label>}
        <label className="grid gap-2 text-sm">{t("size")}
          <Input className="w-24" type="number" min={2} max={20} value={m.size || ""} onChange={(e) => m.setSize(Number(e.target.value))} />
        </label>
        <Button type="button" variant="outline" disabled={!m.canGenerate} onClick={() => void m.generate(false)}>{t("random")}</Button>
        <Button type="button" variant="outline" disabled={!m.canGenerate} onClick={() => void m.generate(true)}>{t("smart")}</Button>
      </div>
      {!temporary && <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-0 grow gap-2 text-sm">{t("name")}
          <Input value={m.name} placeholder={t("example")} maxLength={64} onChange={(e) => m.setName(e.target.value)} />
        </label>
        <Button type="button" disabled={!m.valid || !m.name.trim()} onClick={m.save}>{existing ? t("replace") : t("save")}</Button>
      </div>}
      <div className="flex flex-wrap items-center gap-3 border-y py-3 text-sm" role="status">
        {m.busy ? <Spinner className="size-4" /> : t("counts", { total: m.count, assigned: m.count - m.missing.length, groups: m.groups.length, left: m.missing.length })}
      </div>
      {m.session && !m.busy && !m.count && <p className="text-sm">{t("noAttendance")}</p>}
      {m.missing.length > 0 && <details open={!!m.groups.length || m.missing.length <= 8}>
        <summary className="cursor-pointer font-medium">{t("unassigned", { n: m.missing.length })}</summary>
        <ul className="divide-y">{m.missing.map((id) => row(id, -1))}</ul>
      </details>}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {m.groups.map((group, i) => (
          <section key={group[0]} className="rounded-lg border bg-card p-4">
            <h4 className="mb-2 flex items-center justify-between border-b pb-3 font-display text-lg font-normal">
              {t("team", { n: i + 1 })}<span className="font-mono text-sm">{t("people", { n: group.length })}</span>
            </h4>
            <ul className="divide-y">{group.map((id, j) => row(id, i, j === 0))}</ul>
          </section>
        ))}
      </div>
    </fieldset>
  );
}
