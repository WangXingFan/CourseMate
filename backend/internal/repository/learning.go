package repository

import (
	"context"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

type LearningRepository interface {
	SaveAttempt(context.Context, learning.Attempt) (*learning.Attempt, error)
	SaveReview(context.Context, learning.Attempt, time.Time) (*learning.Attempt, error)
	Progress(context.Context, uint) (*learning.Progress, error)
}

type QuestionBankRepository interface {
	QuestionEdits(context.Context, ...string) (learning.BankEdits, error)
	SaveQuestionEdit(context.Context, uint, learning.BankQuestion) error
}

// Services without a backing store use the embedded catalog.
func QuestionEdits(ctx context.Context, repo QuestionBankRepository, categories ...string) (learning.BankEdits, error) {
	if repo == nil {
		return nil, nil
	}
	return repo.QuestionEdits(ctx, categories...)
}
