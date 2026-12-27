package classroom

import (
	"strings"
	"testing"
)

func TestEntrySurveyContentAndValidation(t *testing.T) {
	form, key := SignalsEntrySurvey(), SignalsEntrySurveyKey()
	questions := make(map[string]SurveyQuestion)
	answers := make(map[string]SurveyAnswer)
	for _, section := range form.Sections {
		for _, q := range section.Questions {
			questions[q.ID] = q
			if !q.Optional {
				answers[q.ID] = SurveyAnswer{Choices: []int{0}}
			}
		}
	}
	if form.ID != key.SurveyID || len(questions) != 24 || len(answers) != 22 || !form.ValidAnswers(answers) {
		t.Fatal("inconsistent entry survey or required questions")
	}
	for _, d := range key.Diagnostics {
		q := questions[d.QuestionID]
		if q.Kind != "single" || questions[d.SelfAssessmentID].Kind != "single" || d.CorrectIndex < 0 ||
			d.CorrectIndex >= len(q.Options) || d.CorrectIndex == d.UnsureIndex || q.Options[d.UnsureIndex] != "暂时不会" {
			t.Fatalf("invalid diagnostic %s", d.QuestionID)
		}
	}
	for _, choices := range [][]int{nil, {-1}, {7}, {0, 0}, {1, 2, 3}, {1, 6}} {
		answers["difficulty"] = SurveyAnswer{Choices: choices}
		if form.ValidAnswers(answers) {
			t.Fatalf("accepted invalid choices %v", choices)
		}
	}
	answers["difficulty"] = SurveyAnswer{Choices: []int{6}}
	answers["major"] = SurveyAnswer{Text: strings.Repeat("课", 40)}
	if !form.ValidAnswers(answers) {
		t.Fatal("rejected valid answers")
	}
	answers["comment"] = SurveyAnswer{Text: strings.Repeat("课", 201)}
	if form.ValidAnswers(answers) {
		t.Fatal("accepted oversized comment")
	}
	delete(answers, "comment")
	delete(answers, "year")
	if form.ValidAnswers(answers) {
		t.Fatal("accepted missing required answer")
	}
}
