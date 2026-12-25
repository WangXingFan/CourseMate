package learning

import (
	"context"
	"strings"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
)

type Service struct {
	goalDocuments repository.TeachingRepository
	goalScores    goalReader
	bank          repository.QuestionBankRepository
	repo          repository.LearningRepository
	lessonRepo    repository.LearningLessonRepository
	routeResolver tutorRouteResolver
	llmGateway    tutorLLMGateway
	now           func() time.Time
}

func NewService(repo repository.LearningRepository) *Service {
	lessonRepo, _ := repo.(repository.LearningLessonRepository)
	bank, _ := repo.(repository.QuestionBankRepository)
	return &Service{bank: bank, repo: repo, lessonRepo: lessonRepo, now: time.Now}
}

func (s *Service) Submit(ctx context.Context, userID uint, id, questionID string, selected int) (*domain.Attempt, error) {
	parsed, err := uuid.Parse(id)
	question := domain.FindQuestion(questionID)
	if err != nil || parsed == uuid.Nil || userID == 0 || selected < 0 || selected > 3 || question == nil {
		return nil, ErrInvalid
	}
	edits, err := repository.QuestionEdits(ctx, s.bank, "quick")
	if err != nil {
		return nil, err
	}
	if edit, ok := edits[questionID]; ok {
		question.Answer = edit.Parts[0].Choice()
	}
	correct := selected == question.Answer
	input := domain.Attempt{
		ID:          parsed.String(),
		UserID:      userID,
		QuestionID:  questionID,
		Selected:    selected,
		Correct:     correct,
		Answer:      &question.Answer,
		Mode:        domain.AttemptModeQuiz,
		ReviewStage: 0,
	}
	if !correct {
		due := s.now().UTC().Add(24 * time.Hour)
		input.NextReviewAt = &due
	}
	return s.saveAndValidate(ctx, input)
}

func (s *Service) Variant(ctx context.Context, id string) (*domain.Variant, error) {
	edits, err := repository.QuestionEdits(ctx, s.bank, "review")
	if err != nil {
		return nil, err
	}
	return edits.Variant(id), nil
}

func (s *Service) SubmitReview(ctx context.Context, userID uint, id, baseQuestionID, variantID string, selected int) (*domain.Attempt, error) {
	parsed, err := uuid.Parse(id)
	variant, loadErr := s.Variant(ctx, variantID)
	if loadErr != nil {
		return nil, loadErr
	}
	if err != nil || parsed == uuid.Nil || userID == 0 || selected < 0 || selected > 3 || variant == nil || variant.BaseQuestionID != baseQuestionID {
		return nil, ErrInvalid
	}
	input := domain.Attempt{ID: parsed.String(), UserID: userID, QuestionID: baseQuestionID,
		Selected: selected, Correct: selected == variant.Answer, Answer: &variant.Answer, Mode: domain.AttemptModeReview, VariantID: variantID}
	saved, err := s.repo.SaveReview(ctx, input, s.now().UTC())
	if err != nil {
		return nil, err
	}
	if saved == nil {
		return nil, ErrInvalid
	}
	saved.Review = variant
	return validateSaved(saved, input)
}

func (s *Service) Progress(ctx context.Context, userID uint) (*domain.Progress, error) {
	if userID == 0 {
		return nil, ErrInvalid
	}
	progress, err := s.repo.Progress(ctx, userID)
	if err != nil {
		return nil, err
	}
	progress.Edits, err = repository.QuestionEdits(ctx, s.bank, "quick")
	return progress, err
}

func (s *Service) saveAndValidate(ctx context.Context, input domain.Attempt) (*domain.Attempt, error) {
	saved, err := s.repo.SaveAttempt(ctx, input)
	if err != nil {
		return nil, err
	}
	return validateSaved(saved, input)
}

func validateSaved(saved *domain.Attempt, input domain.Attempt) (*domain.Attempt, error) {
	savedMode := strings.TrimSpace(saved.Mode)
	if savedMode == "" {
		savedMode = domain.AttemptModeQuiz
	}
	if saved.QuestionID != input.QuestionID || saved.Selected != input.Selected || savedMode != input.Mode || saved.VariantID != input.VariantID {
		return nil, ErrConflict
	}
	return saved, nil
}
