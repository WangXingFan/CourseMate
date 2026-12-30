package classroom

import (
	"context"
	"errors"
	"strings"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	learning "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
)

func (s *Service) RemediationBank(ctx context.Context, actor uint, classroomID, conceptID, goal string) (*learning.PracticeBank, error) {
	if _, err := s.owned(ctx, actor, classroomID); err != nil {
		return nil, err
	}
	edits, err := repository.QuestionEdits(ctx, s.bank, "quick", "review", "practice", "after_class")
	if err != nil {
		return nil, err
	}
	bank := edits.RemediationBank(conceptID, goal)
	if bank == nil {
		return nil, ErrQuizInvalid
	}
	return bank, nil
}

func (s *Service) CreateRemediation(ctx context.Context, actor uint, classroomID, title, conceptID, goal string, questionIDs, studentIDs []string, period learning.MasteryPeriod) (*domain.Quiz, error) {
	class, err := s.active(ctx, actor, classroomID)
	if err != nil {
		return nil, err
	}
	bank, err := s.RemediationBank(ctx, actor, classroomID, conceptID, goal)
	if err != nil {
		return nil, err
	}
	if len(questionIDs) == 0 || len(questionIDs) > 10 || strings.TrimSpace(title) == "" || len([]rune(title)) > 120 {
		return nil, ErrQuizInvalid
	}
	targets, err := s.remediationTargets(ctx, class.ID, studentIDs)
	if err != nil {
		return nil, err
	}
	questions := []domain.QuizQuestion{}
	seen := map[string]bool{}
	for _, id := range questionIDs {
		found := false
		for _, q := range bank.Questions {
			if q.ID != id {
				continue
			}
			if seen[id] {
				return nil, ErrQuizInvalid
			}
			seen[id], found = true, true
			question := domain.QuizQuestion{ID: q.ID, LessonID: bank.Concept.LessonID, ConceptID: conceptID, ConceptTitle: bank.Concept.Title, Prompt: q.Prompt, Options: append([]string{}, q.Options...), Answer: q.Answer, Explanation: q.Explanation, Formula: q.Formula}
			for _, field := range q.Fields {
				question.Fields = append(question.Fields, domain.QuizField{ID: field.ID, Label: field.Label, Unit: field.Unit, Expected: field.Expected})
			}
			questions = append(questions, question)
		}
		if !found {
			return nil, ErrQuizInvalid
		}
	}
	quiz := domain.Quiz{PublicID: strings.ReplaceAll(uuid.NewString(), "-", ""), ClassroomID: class.ID, TeacherID: actor, Title: strings.TrimSpace(title), Purpose: "remediation", Phase: domain.QuizPhaseAfterClass, Status: domain.QuizStatusDraft, Questions: questions, TargetStudentIDs: targets}
	if goal != "" {
		if s.mastery == nil {
			return nil, errors.New("mastery reader not configured")
		}
		now := time.Now().UTC()
		if period.EndAt.IsZero() || period.EndAt.After(now) {
			period.EndAt = now
		}
		if !period.StartAt.Before(period.EndAt) {
			return nil, ErrQuizInvalid
		}
		profiles, err := s.mastery.MasteryProfiles(ctx, targets, class.ID, period)
		if err != nil {
			return nil, err
		}
		baseline := &domain.GoalBaseline{PointID: conceptID, Title: bank.Concept.Title, Goal: goal, StartAt: period.StartAt, EndAt: period.EndAt, Rates: map[uint]float64{}}
		for _, id := range targets {
			var earned, possible float64
			for _, item := range profiles[id].GoalEvidence {
				if item.PointID == conceptID && item.Goal == goal && !item.Missing {
					earned += item.Earned
					possible += item.Possible
				}
			}
			if possible > 0 {
				baseline.Rates[id] = earned * 100 / possible
			}
		}
		quiz.GoalBaseline = baseline
	}
	return s.repo.CreateQuiz(ctx, quiz)
}

func (s *Service) remediationTargets(ctx context.Context, classroomID uint, studentIDs []string) ([]uint, error) {
	if len(studentIDs) == 0 || len(studentIDs) > 500 {
		return nil, ErrQuizInvalid
	}
	roster, err := s.repo.ListClassroomStudents(ctx, classroomID)
	if err != nil {
		return nil, err
	}
	byID := map[string]uint{}
	for _, student := range roster {
		byID[student.PublicID] = student.ID
	}
	ids, seen := []uint{}, map[string]bool{}
	for _, id := range studentIDs {
		if byID[id] == 0 || seen[id] {
			return nil, ErrQuizInvalid
		}
		ids = append(ids, byID[id])
		seen[id] = true
	}
	return ids, nil
}

func (s *Service) CopyQuiz(ctx context.Context, actor uint, id, classroomID, title string, students []string) (*domain.Quiz, error) {
	quiz, err := s.ownedQuiz(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	class, err := s.active(ctx, actor, classroomID)
	if err != nil {
		return nil, err
	}
	if strings.TrimSpace(title) == "" || len([]rune(title)) > 120 {
		return nil, ErrQuizInvalid
	}
	targets := []uint{}
	if quiz.Purpose == "remediation" {
		targets, err = s.remediationTargets(ctx, class.ID, students)
		if err != nil {
			return nil, err
		}
	}
	return s.repo.CreateQuiz(ctx, domain.Quiz{PublicID: strings.ReplaceAll(uuid.NewString(), "-", ""), ClassroomID: class.ID, TeacherID: actor, Title: strings.TrimSpace(title), Purpose: quiz.Purpose, Phase: quiz.Phase, Status: domain.QuizStatusDraft, Questions: quiz.Questions, TargetStudentIDs: targets})
}
