package classroom

import (
	_ "embed"
	"encoding/json"
	"strings"
	"time"
	"unicode/utf8"
)

//go:embed content/signals-entry-survey.json
var entrySurveyJSON []byte

//go:embed content/signals-entry-survey-key.json
var entrySurveyKeyJSON []byte

type EntrySurvey struct {
	ID, Title, Intro string
	Sections         []SurveySection
}

type SurveySection struct {
	Title, Intro string
	Questions    []SurveyQuestion
}

type SurveyQuestion struct {
	ID, Kind, Prompt      string
	Options               []string
	MaxChoices, MaxLength int
	ExclusiveIndex        *int
	Optional              bool
}

type SurveyKey struct {
	SurveyID          string
	ProfileDimensions []SurveyDimension
	Diagnostics       []SurveyDiagnostic
}

type SurveyDimension struct {
	Title       string
	QuestionIDs []string
}

type SurveyDiagnostic struct {
	QuestionID, SelfAssessmentID, Topic string
	CorrectIndex, UnsureIndex           int
	Explanation, TeachingTip            string
}

type SurveyAnswer struct {
	Choices []int
	Text    string
}

type SurveySubmission struct {
	StudentID   uint
	Answers     map[string]SurveyAnswer
	SubmittedAt time.Time
}

func SignalsEntrySurvey() EntrySurvey {
	var form EntrySurvey
	if err := json.Unmarshal(entrySurveyJSON, &form); err != nil {
		panic(err)
	}
	return form
}

func SignalsEntrySurveyKey() SurveyKey {
	var key SurveyKey
	if err := json.Unmarshal(entrySurveyKeyJSON, &key); err != nil {
		panic(err)
	}
	return key
}

func (form EntrySurvey) ValidAnswers(answers map[string]SurveyAnswer) bool {
	matched := 0
	for _, section := range form.Sections {
		for _, q := range section.Questions {
			answer, ok := answers[q.ID]
			if !ok && q.Optional {
				continue
			}
			if !ok || !q.validAnswer(answer) {
				return false
			}
			matched++
		}
	}
	return matched == len(answers)
}

func (q SurveyQuestion) validAnswer(a SurveyAnswer) bool {
	if q.Kind == "text" {
		return len(a.Choices) == 0 && utf8.RuneCountInString(a.Text) <= q.MaxLength &&
			(q.Optional || strings.TrimSpace(a.Text) != "")
	}
	limit := q.MaxChoices
	if q.Kind == "single" {
		limit = 1
	}
	if a.Text != "" || len(a.Choices) == 0 || len(a.Choices) > limit {
		return false
	}
	seen := make(map[int]bool)
	for _, i := range a.Choices {
		if i < 0 || i >= len(q.Options) || seen[i] {
			return false
		}
		if q.ExclusiveIndex != nil && i == *q.ExclusiveIndex && len(a.Choices) > 1 {
			return false
		}
		seen[i] = true
	}
	return true
}
