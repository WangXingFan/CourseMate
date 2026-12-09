import type { StudentCredentialExportRequest } from "@deeix/api-contract";
import { authedFetch } from "@/shared/api/authed-client";

export async function exportStudentCredentials(accessToken: string, input: StudentCredentialExportRequest): Promise<Blob> {
  const response = await authedFetch("/api/v1/student-credentials/export", {
    accessToken, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  return response.blob();
}
