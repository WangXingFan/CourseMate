"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import { toast } from "sonner";

import {
  type AppearancePreferencePatch,
  readLocalAppearancePreferences,
  serializeAppearancePreferences,
} from "@/features/settings/utils/appearance-preferences";
import { resolveLocalizedErrorMessage } from "@/i18n/resolve-error-message";
import { patchMe } from "@/shared/api/auth";
import { useAuthSession } from "@/shared/auth/auth-session-context";

export function useSettingsAppearancePersistence() {
  const t = useTranslations("settings");
  const { accessToken } = useAuthSession();
  const pending = React.useRef<{ timer: number; save: () => void } | null>(null);

  React.useEffect(() => {
    return () => {
      // A quick return to the dashboard should not cancel the last selection.
      if (pending.current) {
        window.clearTimeout(pending.current.timer);
        pending.current.save();
      }
    };
  }, []);

  return React.useCallback(
    (patch: AppearancePreferencePatch) => {
      if (!accessToken) return;
      if (pending.current) window.clearTimeout(pending.current.timer);

      // Capture the user's local settings now, before navigation or a sign-out.
      const appearancePreferences = serializeAppearancePreferences({
        ...readLocalAppearancePreferences(),
        ...patch,
      });
      const save = () => {
        pending.current = null;
        void patchMe(accessToken, { appearancePreferences }).catch((error: unknown) => {
          toast.error(t("generalPage.toast.saveProfileFailed"), {
            description: resolveLocalizedErrorMessage(error),
          });
        });
      };
      if (patch.interfaceStyle) save();
      else pending.current = { timer: window.setTimeout(save, 300), save };
    },
    [accessToken, t],
  );
}
