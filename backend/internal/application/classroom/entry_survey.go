package classroom

import (
	"context"
	"errors"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
)

type EntrySurveyReport struct {
	Form        domain.EntrySurvey
	Status      string
	Key         domain.SurveyKey
	Students    []domain.Student
	Submissions map[uint]domain.SurveySubmission
}

func (s *Service) EntrySurveyReport(ctx context.Context, actor uint, id string) (*EntrySurveyReport, error) {
	class, err := s.owned(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	report := &EntrySurveyReport{Form: domain.SignalsEntrySurvey(), Key: domain.SignalsEntrySurveyKey()}
	report.Status, err = s.repo.SurveyStatus(ctx, class.ID, report.Form.ID)
	if err != nil {
		return nil, err
	}
	report.Students, err = s.repo.ListClassroomStudents(ctx, class.ID)
	if err != nil {
		return nil, err
	}
	report.Submissions, err = s.repo.SurveySubmissions(ctx, class.ID, report.Form.ID, 0)
	if err != nil {
		return nil, err
	}
	return report, nil
}

func (s *Service) SetEntrySurveyOpen(ctx context.Context, actor uint, id, surveyID string, open bool) error {
	class, err := s.owned(ctx, actor, id)
	if err != nil {
		return err
	}
	if surveyID != domain.SignalsEntrySurvey().ID {
		return ErrSurveyInvalid
	}
	return mapError(s.repo.SetSurveyOpen(ctx, class.ID, surveyID, open))
}

type StudentEntrySurvey struct {
	ClassroomID string
	Form        domain.EntrySurvey
	Status      string
	Submission  *domain.SurveySubmission
}

func (s *Service) StudentEntrySurvey(ctx context.Context, actor uint) (*StudentEntrySurvey, error) {
	class, err := s.homeworkStudent(ctx, actor)
	if err != nil {
		return nil, err
	}
	form := domain.SignalsEntrySurvey()
	status, err := s.repo.SurveyStatus(ctx, class.ID, form.ID)
	if err != nil || status == "draft" {
		return nil, err
	}
	items, err := s.repo.SurveySubmissions(ctx, class.ID, form.ID, actor)
	if err != nil {
		return nil, err
	}
	view := &StudentEntrySurvey{ClassroomID: class.PublicID, Form: form, Status: status}
	if submission, ok := items[actor]; ok {
		view.Submission = &submission
	}
	return view, nil
}

func (s *Service) SubmitEntrySurvey(ctx context.Context, actor uint, classroomID, surveyID string, answers map[string]domain.SurveyAnswer) (*domain.SurveySubmission, error) {
	class, err := s.homeworkStudent(ctx, actor)
	if err != nil {
		return nil, err
	}
	form := domain.SignalsEntrySurvey()
	if class.PublicID != classroomID || form.ID != surveyID || !form.ValidAnswers(answers) {
		return nil, ErrSurveyInvalid
	}
	submission := domain.SurveySubmission{StudentID: actor, Answers: answers, SubmittedAt: time.Now().UTC()}
	err = s.repo.CreateSurveySubmission(ctx, class.ID, surveyID, submission)
	switch {
	case errors.Is(err, repository.ErrNotFound):
		return nil, ErrSurveyClosed
	case errors.Is(err, repository.ErrDuplicate):
		return nil, ErrSurveySubmitted
	case err != nil:
		return nil, err
	}
	return &submission, nil
}
