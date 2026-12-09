"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SpinnerLabel } from "@/components/ui/spinner";
import { useClassroomStudentPassword } from "@/features/classrooms/hooks/use-classroom-student-password";
import type { ClassroomStudentDTO } from "@/shared/api/classroom-types";
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "@/shared/auth/account-policy";

export function ClassroomStudentPasswordDialog({ accessToken, classroomID, student, onClose }: {
  accessToken: string; classroomID: string; student: ClassroomStudentDTO; onClose: () => void;
}) {
  const t = useTranslations("classrooms.studentPassword");
  const model = useClassroomStudentPassword(accessToken, classroomID, student.id, onClose);
  return <Dialog open onOpenChange={(open) => { if (!open) model.close(); }}>
    <DialogContent>
      <form className="space-y-6" onSubmit={(event) => { event.preventDefault(); void model.submit(); }}>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("consequence")}</DialogDescription>
        </DialogHeader>
        <p className="text-sm"><span className="font-medium">{student.displayName || student.username}</span><span className="ml-3 font-mono">@{student.username}</span></p>
        <label className="grid gap-2 text-sm">
          {t("newPassword")}
          <Input type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} value={model.password} onChange={(event) => model.changePassword(event.target.value)} placeholder={t("placeholder")} disabled={model.pending} />
        </label>
        {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={model.close} disabled={model.pending}>{t("cancel")}</Button>
          <Button type="submit" disabled={model.pending || !model.valid}>{model.pending ? <SpinnerLabel>{t("resetting")}</SpinnerLabel> : t("confirm")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
