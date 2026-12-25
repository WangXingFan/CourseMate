package learning

import (
	"context"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"maps"
	"strings"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/google/uuid"
)

func (s *Service) PracticeBank(ctx context.Context, userID uint, conceptID, locale string) (*domain.PracticeBank, []domain.LessonAttempt, error) {
	edits, err := repository.QuestionEdits(ctx, s.bank, "quick", "review", "practice")
	if err != nil {
		return nil, nil, err
	}
	bank := edits.PracticeBank(conceptID, locale)
	if userID == 0 || bank == nil || s.lessonRepo == nil {
		return nil, nil, ErrInvalid
	}
	all, err := s.lessonRepo.LatestLessonAttempts(ctx, userID, domain.PracticeBankVersion)
	if err != nil {
		return nil, nil, err
	}
	// Old topic and lesson links use different prefixes for the same public
	// question. Carry the latest attempt forward under its new practice ID.
	latest := map[string]domain.LessonAttempt{}
	for _, item := range all {
		if item.ConceptID == conceptID || strings.HasPrefix(conceptID, "point:") {
			id := item.QuestionID[strings.LastIndex(item.QuestionID, ":")+1:]
			if previous, ok := latest[id]; !ok || !item.CreatedAt.Before(previous.CreatedAt) {
				latest[id] = item
			}
		}
	}
	attempts := []domain.LessonAttempt{}
	for _, question := range bank.Questions {
		if attempt, ok := latest[question.CanonicalID]; ok {
			attempt.QuestionID = question.ID
			attempts = append(attempts, attempt)
		}
	}
	return bank, attempts, nil
}

func (s *Service) SubmitPractice(ctx context.Context, userID uint, id, conceptID, questionID, locale string, answers map[string]string) (*domain.LessonAttempt, error) {
	parsed, err := uuid.Parse(id)
	edits, loadErr := repository.QuestionEdits(ctx, s.bank, "quick", "review", "practice")
	if loadErr != nil {
		return nil, loadErr
	}
	bank := edits.PracticeBank(conceptID, locale)
	if err != nil || parsed == uuid.Nil || userID == 0 || bank == nil || s.lessonRepo == nil {
		return nil, ErrInvalid
	}
	var question *domain.PracticeQuestion
	for i := range bank.Questions {
		if bank.Questions[i].ID == questionID {
			question = &bank.Questions[i]
			break
		}
	}
	if question == nil {
		return nil, ErrInvalid
	}
	results, score, valid := domain.GradeCourseQuestion(question.CourseQuestion, answers)
	if !valid {
		return nil, ErrInvalid
	}
	input := domain.LessonAttempt{ID: parsed.String(), UserID: userID, Version: domain.PracticeBankVersion, ConceptID: conceptID, LessonID: bank.Concept.LessonID,
		QuestionID: questionID, Stage: "practice", Answers: answers, Score: score, Total: len(results), Results: results, Explanation: question.Explanation, CreatedAt: s.now().UTC()}
	saved, err := s.lessonRepo.SaveLessonAttempt(ctx, input)
	if err != nil {
		return nil, err
	}
	if saved == nil {
		return nil, ErrInvalid
	}
	if saved.Version != input.Version || saved.ConceptID != conceptID || saved.QuestionID != questionID || !maps.Equal(saved.Answers, answers) {
		return nil, ErrConflict
	}
	return saved, nil
}
