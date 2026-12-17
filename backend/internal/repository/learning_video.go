package repository

import (
	"context"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

type LearningVideoRepository interface {
	VideoProgress(context.Context, []uint, string) (map[uint]learning.VideoProgress, error)
	SaveVideoProgress(context.Context, uint, string, learning.VideoProgress) (learning.VideoProgress, error)
}
