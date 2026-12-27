import type { EntrySurveyAnswer, EntrySurveyQuestion } from "@deeix/api-contract";
import { useTranslations } from "next-intl";
import { QuestionContent } from "@/shared/components/question-content";

export function SurveyText({ text }: { text: string }) {
  return text.includes("$") ? <QuestionContent content={text} /> : <span>{text}</span>;
}

export function SurveyPrompt({ question, number }: { question: EntrySurveyQuestion; number: number }) {
  const t = useTranslations("classrooms.survey");
  return (
    <div className="flex items-start gap-3">
      <span className="shrink-0 font-mono text-sm leading-7 text-primary">{String(number).padStart(2, "0")}</span>
      <div className="min-w-0">
        <div className="font-display text-lg font-normal leading-7"><SurveyText text={question.prompt} /></div>
        {question.optional && <span className="text-sm text-muted-foreground">{t("optional", { max: question.maxLength })}</span>}
        {question.kind === "multiple" && <span className="text-sm text-muted-foreground">{t("multiple", { max: question.maxChoices })}</span>}
      </div>
    </div>
  );
}

export function SurveyReply({ question, answer }: { question: EntrySurveyQuestion; answer?: EntrySurveyAnswer }) {
  const t = useTranslations("classrooms.survey");
  if (answer?.choices?.length) {
    return <ul className="space-y-1">{answer.choices.map((i) => <li key={i}><SurveyText text={question.options[i]} /></li>)}</ul>;
  }
  return <p className="whitespace-pre-wrap wrap-anywhere">{answer?.text?.trim() ? answer.text : t("missing")}</p>;
}
