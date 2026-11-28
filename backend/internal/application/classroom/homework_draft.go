package classroom

import (
	"context"
	"errors"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
)

func (s *Service) SaveHomeworkDraft(ctx context.Context, actor uint, id string, draft domain.HomeworkDraft) (*domain.HomeworkDraft, error) {
	item, err := s.studentHomework(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	if _, _, valid := domain.GradeHomework(item.Questions, draft.Answers); !valid {
		return nil, ErrHomeworkAnswers
	}
	result, err := s.repo.SaveHomeworkDraft(ctx, item.ID, actor, draft)
	switch {
	case errors.Is(err, repository.ErrConflict):
		return nil, ErrDraftConflict
	case errors.Is(err, repository.ErrNotFound):
		return nil, ErrHomeworkNotFound
	case errors.Is(err, repository.ErrInvalidInput):
		return nil, ErrHomeworkWindow
	}
	return result, err
}
