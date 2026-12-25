package classroom

import (
	"context"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	user "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
)

func (s *Service) teachingMessageStudent(ctx context.Context, actor uint) error {
	u, err := s.actor(ctx, actor)
	if err != nil {
		return err
	}
	if u.Role != user.RoleStudent {
		return ErrForbidden
	}
	return nil
}

func (s *Service) TeachingMessages(ctx context.Context, actor uint, unread bool, offset int) ([]domain.TeachingMessage, int64, error) {
	if err := s.teachingMessageStudent(ctx, actor); err != nil {
		return nil, 0, err
	}
	return s.repo.ListTeachingMessages(ctx, actor, unread, offset)
}

func (s *Service) ReadTeachingMessage(ctx context.Context, actor uint, id string) error {
	if err := s.teachingMessageStudent(ctx, actor); err != nil {
		return err
	}
	return mapError(s.repo.ReadTeachingMessage(ctx, actor, id))
}
