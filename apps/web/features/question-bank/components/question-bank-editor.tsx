"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useQuestionBankEditor } from "../hooks/use-question-bank";
import type { QuestionBankItem, QuestionBankPart } from "@/shared/api/question-bank";
import { cn } from "@/lib/utils";

type EditorProps = {
  accessToken: string;
  question: QuestionBankItem;
  onClose: () => void;
  onSaved: () => void;
};

function Options({ options, answer, onChange, onAnswer }: {
  options: string[];
  answer: string;
  onChange: (options: string[]) => void;
  onAnswer?: (letter: string) => void;
}) {
  const t = useTranslations("learningLabs.questionBank");
  return <fieldset className="min-w-0 space-y-2">
    <legend className="font-medium">{t(onAnswer ? "optionsAndAnswer" : "translatedOptions")}</legend>
    {options.map((text, index) => {
      const letter = String.fromCharCode(65 + index);
      return <div key={letter} className={cn("flex min-w-0 items-center gap-2 rounded-md border py-2 pr-2 pl-3", answer === letter ? "border-primary bg-accent" : "border-border")}>
        {onAnswer && <input type="radio" aria-label={t("correctChoice", { letter })} className="size-4 shrink-0 accent-primary" checked={answer === letter} onChange={() => onAnswer(letter)} />}
        <span className="font-mono">{letter}</span>
        <Textarea required aria-label={t("option", { letter })} rows={1} maxLength={2000} className="min-h-9 min-w-0 flex-1 bg-background" value={text} onChange={(event) => onChange(options.map((value, i) => i === index ? event.target.value : value))} />
      </div>;
    })}
  </fieldset>;
}

function PartEditor({ part, index, category, onChange }: {
  part: QuestionBankPart;
  index: number;
  category: string;
  onChange: (patch: Partial<QuestionBankPart>) => void;
}) {
  const t = useTranslations("learningLabs.questionBank");
  const homework = category === "homework";
  return <div className="min-w-0 space-y-4">
    {part.label && homework && <h3 className="font-medium">{part.label}</h3>}
    {!homework && part.label &&
      <label className="block space-y-2"><span className="font-medium">{t("part", { number: index + 1 })}</span>
        <Input required maxLength={2000} value={part.label} onChange={(e) => onChange({ label: e.target.value })} />
      </label>}
    {part.options.length ? <Options options={part.options} answer={part.answers[0]} onAnswer={(letter) => onChange({ answers: [letter] })} onChange={(options) => onChange({ options })} />
      : part.calculated ? <p className="border-l-2 border-primary pl-3 leading-6">{t("calculated")} {part.answers[0]}</p>
      : homework ? <label className="block space-y-2" htmlFor={`bank-answers-${index}`}><span className="font-medium">{t("accepted")}</span>
        <Textarea required id={`bank-answers-${index}`} rows={2} value={part.answers.join("\n")} onChange={(e) => onChange({ answers: e.target.value.split("\n") })} />
      </label> : <label className="block space-y-2"><span className="font-medium">{t("answer")}{part.unit && ` (${part.unit})`}</span>
        <Input required maxLength={100} value={part.answers[0]} onChange={(e) => onChange({ answers: [e.target.value] })} />
      </label>}
    {(category === "lab_calculation" || category === "lab_checkpoint") &&
      <label className="block space-y-2" htmlFor={`bank-explanation-${index}`}><span className="font-medium">{t("partExplanation", { number: index + 1 })}</span>
        <Textarea id={`bank-explanation-${index}`} rows={2} maxLength={6000} value={part.explanation} onChange={(e) => onChange({ explanation: e.target.value })} />
      </label>}
  </div>;
}

export function QuestionBankEditor({ accessToken, question, onClose, onSaved }: EditorProps) {
  const t = useTranslations("learningLabs.questionBank");
  const a = useTranslations("classrooms.authoring");
  const { value, setValue, error, pending, save } = useQuestionBankEditor(accessToken, question, onSaved);
  const other = value.translation;
  const hasFormula = !other && !["homework", "lab_concept"].includes(value.category);
  return <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
    <DialogContent className="grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-2xl">
      <DialogHeader className="border-b border-border px-5 py-4 pr-12">
        <DialogTitle className="font-display text-xl font-normal">{t("edit")}</DialogTitle>
        <DialogDescription className="text-sm leading-6">{t("impact")}</DialogDescription>
      </DialogHeader>
      <form id="question-bank-edit" className="min-h-0 min-w-0 overflow-y-auto px-5 text-sm" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <fieldset disabled={pending} className="min-w-0 divide-y divide-border">
          <div className="space-y-4 py-5">
            <label htmlFor="bank-prompt" className="block space-y-2"><span className="font-medium">{a("prompt")}{other && ` · ${t(value.language === "zh-CN" ? "chinese" : "english")}`}</span>
              <Textarea id="bank-prompt" required rows={3} maxLength={6000} value={value.prompt} onChange={(e) => setValue({ ...value, prompt: e.target.value })} />
            </label>
            {hasFormula && <label htmlFor="bank-formula" className="block space-y-2"><span className="font-medium">{t("formula")}</span>
              <Textarea id="bank-formula" rows={2} maxLength={6000} className="font-mono" value={value.formula} onChange={(e) => setValue({ ...value, formula: e.target.value })} />
            </label>}
          </div>
          {value.parts.map((part, index) => <div className="py-5" key={index}>
            <PartEditor part={part} index={index} category={value.category} onChange={(patch) => setValue({ ...value, parts: value.parts.map((item, i) => i === index ? { ...item, ...patch } : item) })} />
          </div>)}
          <label htmlFor="bank-explanation" className="block space-y-2 py-5"><span className="font-medium">{t("explanation")}</span>
            <Textarea id="bank-explanation" rows={3} maxLength={6000} value={value.explanation} onChange={(e) => setValue({ ...value, explanation: e.target.value })} />
          </label>
          {other && <details className="space-y-4 py-5">
            <summary className="cursor-pointer font-medium">{t(value.language === "zh-CN" ? "english" : "chinese")}</summary>
            <label className="block space-y-2" htmlFor="bank-other-prompt"><span>{a("prompt")}</span>
              <Textarea id="bank-other-prompt" required rows={3} maxLength={6000} value={other.prompt} onChange={(e) => setValue({ ...value, translation: { ...other, prompt: e.target.value } })} />
            </label>
            <Options options={other.options} answer={value.parts[0].answers[0]} onChange={(options) => setValue({ ...value, translation: { ...other, options } })} />
            <label className="block space-y-2" htmlFor="bank-other-explanation"><span>{t("explanation")}</span>
              <Textarea id="bank-other-explanation" rows={3} maxLength={6000} value={other.explanation} onChange={(e) => setValue({ ...value, translation: { ...other, explanation: e.target.value } })} />
            </label>
          </details>}
        </fieldset>
      </form>
      <div className="space-y-3 border-t border-border px-5 py-4">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="flex-row justify-end">
          <Button type="button" variant="ghost" disabled={pending} onClick={onClose}>{a("cancel")}</Button>
          <Button type="submit" form="question-bank-edit" disabled={pending || value === question}>{t(pending ? "saving" : "save")}</Button>
        </DialogFooter>
      </div>
    </DialogContent>
  </Dialog>;
}
