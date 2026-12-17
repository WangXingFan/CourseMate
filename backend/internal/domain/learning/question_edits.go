package learning

import (
	"math"
	"slices"
	"strings"
)

// BankEdits contains only the edited questions. A question has one grading key
// across both languages. Resolve the display language without mutating the bank.
type BankEdits map[string]BankQuestion

func (edits BankEdits) Localized(id, locale string) (BankQuestion, bool) {
	q, ok := edits[id]
	if !ok || q.Translation == nil {
		return q, ok
	}
	if locale != "en-US" {
		locale = "zh-CN"
	}
	if locale != q.Language {
		other := q.Translation
		q.Translation = &VariantText{Prompt: q.Prompt, Options: q.Parts[0].Options, Explanation: q.Explanation}
		q.Language, q.Prompt, q.Explanation = locale, other.Prompt, other.Explanation
		q.Parts = []BankPart{ChoiceBankPart(other.Options, q.Parts[0].Choice())}
	}
	return q, true
}

func (p BankPart) Choice() int { return int(p.Answers[0][0] - 'A') }

func validText(value string, max int) bool {
	return strings.TrimSpace(value) != "" && len([]rune(value)) <= max
}

func validOptions(options []string, count int) bool {
	if len(options) != count {
		return false
	}
	for _, text := range options {
		if !validText(text, 2000) {
			return false
		}
	}
	return true
}

// Edited accepts content changes only. Keep the original IDs, field order,
// units, and grader types, including parameter-dependent lab answers.
func (base BankQuestion) Edited(input BankQuestion) (BankQuestion, bool) {
	if !validText(input.Prompt, 6000) || len(input.Parts) != len(base.Parts) || len([]rune(input.Formula)) > 6000 || len([]rune(input.Explanation)) > 6000 {
		return BankQuestion{}, false
	}
	if (base.Translation != nil) != (input.Translation != nil) {
		return BankQuestion{}, false
	}
	if other := input.Translation; other != nil && (!validText(other.Prompt, 6000) || !validOptions(other.Options, len(base.Parts[0].Options)) || len([]rune(other.Explanation)) > 6000) {
		return BankQuestion{}, false
	}
	base.Prompt, base.Formula, base.Explanation, base.Translation = input.Prompt, input.Formula, input.Explanation, input.Translation
	base.Parts = slices.Clone(base.Parts)
	for i, part := range input.Parts {
		p := &base.Parts[i]
		if !validOptions(part.Options, len(p.Options)) || len(part.Answers) == 0 || len(part.Answers) > 32 || len([]rune(part.Explanation)) > 6000 || (p.Label != "" && !validText(part.Label, 2000)) {
			return BankQuestion{}, false
		}
		if p.Label != "" && base.Category != "homework" {
			p.Label = part.Label
		}
		p.Explanation = part.Explanation
		answer := part.Answers[0]
		switch {
		case len(p.Options) > 0:
			if len(part.Answers) != 1 || len(answer) != 1 || answer[0] < 'A' || part.Choice() >= len(p.Options) {
				return BankQuestion{}, false
			}
			p.Options = part.Options
		case base.Category == "homework":
			for _, a := range part.Answers {
				if strings.TrimSpace(a) == "" || len(a) > 200 {
					return BankQuestion{}, false
				}
			}
		case p.Kind == "alpha" || p.Kind == "ratio":
			if !slices.Equal(part.Answers, p.Answers) {
				return BankQuestion{}, false
			}
		default:
			if len(part.Answers) != 1 {
				return BankQuestion{}, false
			}
			if answer != p.Answers[0] {
				number := strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(answer), p.Unit))
				value, ok := ParseCourseNumber(number)
				if !ok || (p.Kind == "integer" && math.Trunc(value) != value) {
					return BankQuestion{}, false
				}
				p.Expected = value
				if p.Unit != "" {
					part.Answers = []string{number + " " + p.Unit}
				}
			}
		}
		p.Answers = part.Answers
	}
	return base, true
}

func (edits BankEdits) CourseQuestion(q CourseQuestion, id, locale string) CourseQuestion {
	edit, ok := edits.Localized(id, locale)
	if !ok {
		return q
	}
	q.Prompt, q.Explanation, q.Formula = edit.Prompt, edit.Explanation, edit.Formula
	if len(q.Options) > 0 {
		q.Options, q.Answer = edit.Parts[0].Options, edit.Parts[0].Choice()
	} else {
		q.Fields = slices.Clone(q.Fields)
		for i, p := range edit.Parts {
			q.Fields[i].Label, q.Fields[i].Expected = p.Label, p.Expected
		}
	}
	return q
}

func (edits BankEdits) PracticeBank(conceptID, locale string) *PracticeBank {
	bank := FindPracticeBank(conceptID, locale)
	if bank != nil {
		for i := range bank.Questions {
			q := &bank.Questions[i]
			q.CourseQuestion = edits.CourseQuestion(q.CourseQuestion, q.CanonicalID, locale)
		}
	}
	return bank
}

func (edits BankEdits) Variant(id string) *Variant {
	v := FindVariant(id)
	if edit, ok := edits.Localized(id, "zh-CN"); ok && v != nil {
		v.Answer = edit.Parts[0].Choice()
		v.ZH = VariantText{Prompt: edit.Prompt, Options: edit.Parts[0].Options, Explanation: edit.Explanation}
		v.EN = *edit.Translation
	}
	return v
}
