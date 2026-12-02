package teaching

import (
	"context"
	"errors"
	"strings"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	domainuser "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/apperr"
)

var (
	ErrForbidden = apperr.New("teaching.forbidden", "teaching record unavailable")
	ErrInvalid   = apperr.New("teaching.invalid", "invalid teaching data")
)

type userReader interface {
	GetByID(context.Context, uint) (*domainuser.User, error)
}
type Service struct {
	repo  repository.TeachingRepository
	users userReader
}

func NewService(repo repository.TeachingRepository, users userReader) *Service {
	return &Service{repo: repo, users: users}
}
func (s *Service) Classrooms(ctx context.Context, actor uint) ([]domain.TeachingClassroom, error) {
	teacher, err := s.teacher(ctx, actor)
	if err != nil {
		return nil, err
	}
	return s.repo.Classrooms(ctx, teacher)
}
func (s *Service) teacher(ctx context.Context, actor uint) (uint, error) {
	user, err := s.users.GetByID(ctx, actor)
	if err != nil {
		return 0, err
	}
	if domainuser.IsAdminRole(user.Role) {
		return 0, nil
	}
	if user.Role != "teacher" {
		return 0, ErrForbidden
	}
	return actor, nil
}
func (s *Service) History(ctx context.Context, actor uint, filter domain.HistoryFilter) ([]domain.HistoricalCohort, error) {
	teacher, err := s.teacher(ctx, actor)
	if err != nil {
		return nil, err
	}
	filter.TeacherID = teacher
	filter.Query = strings.TrimSpace(filter.Query)
	return s.repo.HistoricalCohorts(ctx, filter)
}
func (s *Service) ownsClass(ctx context.Context, actor, class uint) error {
	teacher, err := s.teacher(ctx, actor)
	if err != nil {
		return err
	}
	owner, err := s.repo.ClassroomOwner(ctx, class)
	if err != nil {
		return err
	}
	if teacher != 0 && teacher != owner {
		return ErrForbidden
	}
	return nil
}
func (s *Service) ownsDocument(ctx context.Context, actor uint, id, kind string) (*repository.TeachingDocument, error) {
	teacher, err := s.teacher(ctx, actor)
	if err != nil {
		return nil, err
	}
	item, err := s.repo.Document(ctx, id)
	if err != nil {
		return nil, err
	}
	if item.Kind != kind || teacher != 0 && item.TeacherID != teacher {
		return nil, ErrForbidden
	}
	if item.ClassroomID != 0 {
		if err := s.ownsClass(ctx, actor, item.ClassroomID); err != nil {
			return nil, err
		}
	}
	return item, nil
}
func IsMissing(err error) bool { return errors.Is(err, repository.ErrNotFound) }

func IsConflict(err error) bool { return errors.Is(err, repository.ErrConflict) }

var ErrNotFound = repository.ErrNotFound
