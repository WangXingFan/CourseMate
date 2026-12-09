"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { resetClassroomStudentPassword } from "@/shared/api/classrooms";
import { isPasswordPolicyValid } from "@/shared/auth/account-policy";

export function useClassroomStudentPassword(accessToken: string, classroomID: string, studentID: string, onClose: () => void) {
  const t = useTranslations("classrooms.studentPassword");
  const resolveError = useLocalizedErrorMessage();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const valid = isPasswordPolicyValid(password);
  const submit = async () => {
    if (pending || !valid) return;
    setPending(true); setError("");
    try {
      await resetClassroomStudentPassword(accessToken, classroomID, studentID, password);
      toast.success(t("success"));
      onClose();
    } catch (cause) {
      setError(resolveError(cause));
    } finally {
      setPending(false);
    }
  };
  return { password, changePassword: setPassword, pending, error, valid, submit, close: () => { if (!pending) onClose(); } };
}
