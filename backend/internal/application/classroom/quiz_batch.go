package classroom

import (
	"context"
	"errors"
	"fmt"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
	"strings"
	"time"
)

type QuizCopyTarget struct {
	ClassroomID string
	Title       string
	StartsAt    *time.Time
	Deadline    *time.Time
	StudentIDs  []string
}

func validQuizDraft(title string, start, deadline *time.Time) bool {
	if strings.TrimSpace(title) == "" || len([]rune(title)) > 120 {
		return false
	}
	if start == nil && deadline == nil {
		return true
	}
	return start != nil && deadline != nil && !start.IsZero() && deadline.After(*start) && deadline.After(time.Now())
}

func (s *Service) CopyQuizzes(ctx context.Context, actor uint, sourceID, requestID string, targets []QuizCopyTarget) ([]domain.Quiz, error) {
	source, err := s.ownedQuiz(ctx, actor, sourceID)
	if err != nil {
		return nil, err
	}
	key, err := uuid.Parse(requestID)
	if err != nil || len(targets) == 0 || len(targets) > 20 {
		return nil, ErrQuizInvalid
	}
	items := make([]domain.Quiz, 0, len(targets))
	seen := map[string]bool{}
	for _, target := range targets {
		if seen[target.ClassroomID] || !validQuizDraft(target.Title, target.StartsAt, target.Deadline) {
			return nil, ErrQuizInvalid
		}
		seen[target.ClassroomID] = true
		class, err := s.active(ctx, actor, target.ClassroomID)
		if err != nil {
			return nil, err
		}
		students := []uint{}
		if source.Purpose == "remediation" {
			students, err = s.remediationTargets(ctx, class.ID, target.StudentIDs)
			if err != nil {
				return nil, err
			}
		}
		// Repeating the same request after a lost response returns the same drafts.
		id := strings.ReplaceAll(uuid.NewSHA1(key, []byte(fmt.Sprintf("%d:%s:%s", actor, sourceID, target.ClassroomID))).String(), "-", "")
		items = append(items, domain.Quiz{PublicID: id, ClassroomID: class.ID, TeacherID: actor, Title: strings.TrimSpace(target.Title), StartsAt: target.StartsAt, Deadline: target.Deadline, Purpose: source.Purpose, Phase: source.Phase, Status: domain.QuizStatusDraft, Questions: source.Questions, TargetStudentIDs: students})
	}
	items, err = s.repo.CopyQuizzes(ctx, sourceID, actor, items)
	if errors.Is(err, repository.ErrInvalidInput) {
		return nil, ErrQuizInvalid
	}
	return items, mapError(err)
}

func (s *Service) UpdateQuizDraft(ctx context.Context, actor uint, id, title string, start, deadline *time.Time) error {
	quiz, err := s.ownedQuiz(ctx, actor, id)
	if err != nil {
		return err
	}
	if quiz.Status != domain.QuizStatusDraft || !validQuizDraft(title, start, deadline) {
		return ErrQuizInvalid
	}
	err = s.repo.UpdateQuizDraft(ctx, id, actor, strings.TrimSpace(title), start, deadline)
	if errors.Is(err, repository.ErrInvalidInput) {
		return ErrQuizInvalid
	}
	return mapError(err)
}
