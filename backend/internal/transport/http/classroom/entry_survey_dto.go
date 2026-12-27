package classroom

import (
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
)

type EntrySurveyForm struct {
	ID       string               `json:"id"`
	Title    string               `json:"title"`
	Intro    string               `json:"intro"`
	Sections []EntrySurveySection `json:"sections"`
}

type EntrySurveySection struct {
	Title     string                `json:"title"`
	Intro     string                `json:"intro"`
	Questions []EntrySurveyQuestion `json:"questions"`
}

type EntrySurveyQuestion struct {
	ID             string   `json:"id"`
	Kind           string   `json:"kind" enums:"single,multiple,text"`
	Prompt         string   `json:"prompt"`
	Options        []string `json:"options"`
	MaxChoices     int      `json:"maxChoices"`
	MaxLength      int      `json:"maxLength"`
	ExclusiveIndex *int     `json:"exclusiveIndex,omitempty"`
	Optional       bool     `json:"optional"`
}

type EntrySurveyAnswer struct {
	Choices []int  `json:"choices,omitempty"`
	Text    string `json:"text,omitempty"`
}

type EntrySurveySubmission struct {
	Answers     map[string]EntrySurveyAnswer `json:"answers"`
	SubmittedAt time.Time                    `json:"submittedAt"`
}

type SubmitEntrySurveyRequest struct {
	ClassroomID string                       `json:"classroomId" binding:"required"`
	SurveyID    string                       `json:"surveyId" binding:"required"`
	Answers     map[string]EntrySurveyAnswer `json:"answers" binding:"required"`
}

type EntrySurveyStatusRequest struct {
	SurveyID string `json:"surveyId" binding:"required"`
	Status   string `json:"status" binding:"required,oneof=open closed" enums:"open,closed"`
}

type StudentEntrySurveyResponse struct {
	Survey *StudentSurveyView `json:"survey,omitempty"`
}

type StudentSurveyView struct {
	ClassroomID string                 `json:"classroomId"`
	Status      string                 `json:"status" enums:"open,closed"`
	Form        EntrySurveyForm        `json:"form"`
	Submission  *EntrySurveySubmission `json:"submission,omitempty"`
}

type EntrySurveyReportResponse struct {
	Status      string                  `json:"status" enums:"draft,open,closed"`
	Form        EntrySurveyForm         `json:"form"`
	Students    []EntrySurveyStudent    `json:"students"`
	Dimensions  []EntrySurveyDimension  `json:"dimensions"`
	Diagnostics []EntrySurveyDiagnostic `json:"diagnostics"`
}

type EntrySurveyStudent struct {
	Student    StudentResponse        `json:"student"`
	Submission *EntrySurveySubmission `json:"submission,omitempty"`
}

type EntrySurveyDimension struct {
	Title       string   `json:"title"`
	QuestionIDs []string `json:"questionIds"`
}

type EntrySurveyDiagnostic struct {
	QuestionID       string `json:"questionId"`
	SelfAssessmentID string `json:"selfAssessmentId"`
	Topic            string `json:"topic"`
	CorrectIndex     int    `json:"correctIndex"`
	UnsureIndex      int    `json:"unsureIndex"`
	Explanation      string `json:"explanation"`
	TeachingTip      string `json:"teachingTip"`
}

func surveyForm(form domain.EntrySurvey) EntrySurveyForm {
	view := EntrySurveyForm{ID: form.ID, Title: form.Title, Intro: form.Intro}
	for _, section := range form.Sections {
		part := EntrySurveySection{Title: section.Title, Intro: section.Intro}
		for _, q := range section.Questions {
			part.Questions = append(part.Questions, EntrySurveyQuestion{
				ID: q.ID, Kind: q.Kind, Prompt: q.Prompt, Optional: q.Optional, Options: append([]string{}, q.Options...),
				MaxChoices: q.MaxChoices, MaxLength: q.MaxLength, ExclusiveIndex: q.ExclusiveIndex,
			})
		}
		view.Sections = append(view.Sections, part)
	}
	return view
}

func surveySubmission(item domain.SurveySubmission) EntrySurveySubmission {
	answers := make(map[string]EntrySurveyAnswer, len(item.Answers))
	for id, answer := range item.Answers {
		answers[id] = EntrySurveyAnswer(answer)
	}
	return EntrySurveySubmission{Answers: answers, SubmittedAt: item.SubmittedAt}
}
