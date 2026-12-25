package learning

import (
	"fmt"
	"strconv"
	"strings"
)

// BankQuestion is the staff-only reading model, including grading information.
type BankQuestion struct {
	ID, Category, Title, Prompt, Formula, Explanation, Language, LessonURL string
	Parts                                                                  []BankPart
	Translation                                                            *VariantText
}

type BankPart struct {
	Alignment          QuestionMapping `json:"-"`
	Label, Explanation string
	Options, Answers   []string
	Unit, Kind         string
	Expected           float64
}

func ChoiceBankPart(options []string, answer int) BankPart {
	return BankPart{Options: options, Answers: []string{string(rune('A' + answer))}}
}

// LearningBankQuestions reads the same embedded questions used by grading.
func LearningBankQuestions(locale string) []BankQuestion {
	result := make([]BankQuestion, 0, 980)
	english := locale == "en-US"
	for _, q := range questionBank.Questions {
		text, other := q.ZH, q.EN
		if english {
			text, other = q.EN, q.ZH
		}
		title := fmt.Sprintf("第%s章", q.ChapterID)
		if english {
			title = "Chapter " + q.ChapterID
		}
		link := q.Lesson
		if len(q.Sources) > 0 {
			link = "/learn/knowledge?lesson=" + q.Sources[0]
		}
		result = append(result, BankQuestion{ID: q.ID, Category: "quick", Title: title, Prompt: text.Prompt, Explanation: text.Explanation, Language: locale, Translation: &other, LessonURL: link, Parts: []BankPart{ChoiceBankPart(text.Options, q.Answer)}})
		for _, variant := range q.Variants {
			text, other := variant.ZH, variant.EN
			if english {
				text, other = variant.EN, variant.ZH
			}
			result = append(result, BankQuestion{ID: variant.ID, Category: "review", Title: title, Prompt: text.Prompt, Explanation: text.Explanation, Language: locale, Translation: &other, LessonURL: link, Parts: []BankPart{ChoiceBankPart(text.Options, variant.Answer)}})
		}
	}
	for _, lesson := range PracticeCourseLessons() {
		appendQuestion := func(q CourseQuestion, category string) {
			parts := []BankPart{}
			if len(q.Options) > 0 {
				parts = append(parts, ChoiceBankPart(q.Options, q.Answer))
			} else {
				for _, field := range q.Fields {
					value := strconv.FormatFloat(field.Expected, 'g', -1, 64)
					if field.Unit != "" {
						value += " " + field.Unit
					}
					parts = append(parts, BankPart{Label: field.Label, Unit: field.Unit, Kind: "number", Expected: field.Expected, Answers: []string{value}})
				}
			}
			number, title := lesson.QuizLabel(q.ID)
			href := "/learn/knowledge?lesson=" + lesson.ID
			if point, ok := pointsByID[questionPoints[q.ID]]; ok {
				href = pointConcept(*FindCourseLesson(point.lessonID), point.KnowledgePoint).ReviewHref
			}
			result = append(result, BankQuestion{ID: q.ID, Category: category, Title: number + " " + title, Prompt: q.Prompt, Formula: q.Formula, Explanation: q.Explanation, Language: "zh-CN", LessonURL: href, Parts: parts})
		}
		for _, item := range StageItems {
			if item.LessonID != lesson.ID {
				continue
			}
			appendQuestion(item.Question, item.Question.Stage)
			if item.Followup != nil {
				appendQuestion(*item.Followup, item.Followup.Stage)
			}
		}
		for _, p := range lesson.KnowledgePoints() {
			bank := FindPracticeBank(p.ID(), "zh-CN")
			if bank == nil {
				continue
			}
			for _, item := range bank.Questions {
				id := item.CanonicalID
				if strings.HasPrefix(id, "kp-") || strings.HasPrefix(id, "drill-") || strings.HasPrefix(id, "supp-") {
					q := item.CourseQuestion
					q.ID = id
					appendQuestion(q, "practice")
				}
			}
		}
		for _, q := range lesson.Questions {
			appendQuestion(q, q.Stage)
		}
		if pair := FindCourseQuestionPair(lesson.ID); pair != nil {
			appendQuestion(pair.Followup, "preview_retest")
		}
		if followup := FindInClassFollowup(lesson.ID); followup != nil {
			appendQuestion(*followup, "in_class_retest")
		}
	}
	return result
}
