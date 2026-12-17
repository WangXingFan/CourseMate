package learning

import (
	"context"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
)

func (s *Service) VideoProgress(ctx context.Context, user uint, lessonID string) (domain.VideoProgress, error) {
	repo, ok := s.repo.(repository.LearningVideoRepository)
	if !ok || user == 0 || domain.VideoDurationMS(lessonID) == 0 {
		return domain.VideoProgress{}, ErrInvalid
	}
	items, err := repo.VideoProgress(ctx, []uint{user}, lessonID)
	return items[user], err
}

func (s *Service) SaveVideoProgress(ctx context.Context, user uint, lessonID string, progress domain.VideoProgress) (domain.VideoProgress, error) {
	repo, ok := s.repo.(repository.LearningVideoRepository)
	if !ok || user == 0 || !progress.Valid(domain.VideoDurationMS(lessonID)) {
		return domain.VideoProgress{}, ErrInvalid
	}
	return repo.SaveVideoProgress(ctx, user, lessonID, progress)
}
