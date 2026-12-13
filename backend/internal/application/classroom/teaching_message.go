package classroom

import (
	"context"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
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
	items, count, err := s.repo.ListTeachingMessages(ctx, actor, unread, offset)
	if err != nil {
		return nil, 0, err
	}
	// Class adjustments store a course ID. Link both new and historical notices
	// to the first task so the assessment page can acknowledge the message.
	for i := range items {
		if items[i].TargetKind == "lab_assessment" {
			if tasks := labassessment.TaskIDs(items[i].TargetID); len(tasks) > 0 {
				items[i].TargetID = tasks[0]
			}
		}
	}
	return items, count, nil
}

func (s *Service) ReadTeachingMessage(ctx context.Context, actor uint, id string) error {
	if err := s.teachingMessageStudent(ctx, actor); err != nil {
		return err
	}
	return mapError(s.repo.ReadTeachingMessage(ctx, actor, id))
}
