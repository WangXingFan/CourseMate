"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { StudentCredentialExportRow } from "@deeix/api-contract";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { exportStudentCredentials } from "@/shared/api/student-credentials";
import { useAuthSession } from "@/shared/auth/auth-session-context";

export function useStudentCredentialsExport() {
  const { accessToken } = useAuthSession();
  const resolveError = useLocalizedErrorMessage();
  const [pending, setPending] = useState(false);
  const download = async (credentials: StudentCredentialExportRow[]) => {
    if (pending || !credentials.length) return;
    setPending(true);
    try {
      const blob = await exportStudentCredentials(accessToken, { credentials });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "student-accounts-initial-passwords.xlsx";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (cause) {
      toast.error(resolveError(cause));
    } finally {
      setPending(false);
    }
  };
  return { download, pending };
}
