import type { QuickQuestionContent } from "@deeix/api-contract";
import { useLocale, useTranslations } from "next-intl";

// Only edited questions are sent by the server. Unchanged questions keep
// using the bundled translations, including when resuming an older round.
export function useLearningQuickQuestionText() {
  const t = useTranslations("learningLabs.quiz.questions");
  const locale = useLocale();
  return (id: string, content?: QuickQuestionContent) => {
    const text = locale === "en-US" ? content?.en : content?.zh;
    return {
      prompt: text?.prompt ?? t(`${id}.prompt`),
      option: (index: number) => text?.options[index] ?? t(`${id}.option${index + 1}`),
      explanation: text?.explanation ?? t(`${id}.explain`),
    };
  };
}
