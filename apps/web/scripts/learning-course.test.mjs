import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import katex from "katex";
import { normalizeQuestionMath } from "../shared/lib/question-math.ts";

const course = JSON.parse(readFileSync(new URL("../../../backend/internal/domain/learning/content/course.json", import.meta.url), "utf8"));
const pointNotes = JSON.parse(readFileSync(new URL("../../../backend/internal/domain/learning/content/point-notes.json", import.meta.url), "utf8"));

test("knowledge point relations use valid explicit math and retain prose outside math", () => {
  let formulas = 0;
  for (const [id, note] of Object.entries(pointNotes)) {
    assert.equal(normalizeQuestionMath(note.formula), note.formula, `${id}: explicit relations must stay intact`);
    for (const match of note.formula.matchAll(/\$([^$\n]+)\$/g)) {
      formulas++;
      assert.doesNotThrow(() => katex.renderToString(match[1], { throwOnError: true, strict: "ignore", trust: false }), `${id}: ${match[1]}`);
    }
    assert.doesNotMatch(note.formula.replace(/\$[^$\n]+\$/g, ""), /[=∫Σ∏²³₀-₉]/, `${id}: unmarked legacy math`);
  }
  assert.ok(formulas > 100);
  assert.match(pointNotes["1.1.3"].formula, /\\lim_\{T\\to\\infty\}/);
  assert.match(pointNotes["3.4.3"].formula, /\\frac\{1\}\{2\\pi\}/);
});

test("plain lab exponentials render as powers of e while explicit math and code stay intact", () => {
  assert.equal(normalizeQuestionMath("X(s)=c[exp(−d₁s)−exp(−d₂s)]/(s+b)"), String.raw`\(X(s)=c[e^{-d_{1}s}-e^{-d_{2}s}]/(s+b)\)`);
  assert.equal(normalizeQuestionMath("y(t)=C+D exp(−at)"), String.raw`\(y(t)=C+D e^{-at}\)`);
  const marked = "$\\exp(-t)$ 与 `exp(-t)`";
  assert.equal(normalizeQuestionMath(marked), marked);
});

test("course questions and lesson math render with KaTeX", () => {
  assert.equal(course.lessons.length, 52);
  for (const lesson of course.lessons) {
    const formulas = [];
    for (const text of [lesson.markdown, ...lesson.questions.flatMap((q) => [q.prompt, ...q.options])]) {
      for (const match of text.matchAll(/\$\$([\s\S]*?)\$\$|\$([^$\n]+)\$/g)) formulas.push(match[1] ?? match[2]);
    }
    formulas.push(...lesson.questions.map((q) => q.formula).filter(Boolean));
    for (const formula of formulas) {
      assert.doesNotThrow(() => katex.renderToString(formula, { throwOnError: true, strict: "ignore", trust: false }), `${lesson.id}: ${formula}`);
    }
  }
});
