package classroom

import (
	"context"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/google/uuid"
	"strings"
	"unicode/utf8"
)

func (s *Service) TeacherHomeworkLibrary(ctx context.Context, actor uint) ([]domain.HomeworkQuestion, []domain.HomeworkPaper, error) {
	if err := s.teacher(ctx, actor); err != nil {
		return nil, nil, err
	}
	questions, err := s.repo.TeacherQuestions(ctx, actor)
	if err != nil {
		return nil, nil, err
	}
	papers, err := s.repo.TeacherPapers(ctx, actor)
	return questions, papers, err
}
func (s *Service) SaveTeacherQuestion(ctx context.Context, actor uint, id string, q domain.HomeworkQuestion) (*domain.HomeworkQuestion, error) {
	if err := s.teacher(ctx, actor); err != nil {
		return nil, err
	}
	q.Prompt, q.Explanation = strings.TrimSpace(q.Prompt), strings.TrimSpace(q.Explanation)
	if !domain.ValidAuthoredQuestion(q) {
		return nil, ErrHomeworkInvalid
	}
	create := id == ""
	if create {
		id = strings.ReplaceAll(uuid.NewString(), "-", "")
	}
	q.ID, q.Points = id, 10
	if err := s.repo.SaveTeacherQuestion(ctx, actor, q, create); err != nil {
		return nil, mapError(err)
	}
	return &q, nil
}
func (s *Service) SaveTeacherPaper(ctx context.Context, actor uint, id, title string, ids []string, points []int) (*domain.HomeworkPaper, error) {
	if err := s.teacher(ctx, actor); err != nil {
		return nil, err
	}
	title = strings.TrimSpace(title)
	if title == "" || utf8.RuneCountInString(title) > 120 || len(ids) < 1 || len(ids) > 40 || len(ids) != len(points) {
		return nil, ErrHomeworkInvalid
	}
	questions, err := s.repo.TeacherQuestions(ctx, actor)
	if err != nil {
		return nil, err
	}
	bank := map[string]domain.HomeworkQuestion{}
	for _, q := range questions {
		bank[q.ID] = q
	}
	create := id == ""
	if create {
		id = strings.ReplaceAll(uuid.NewString(), "-", "")
	}
	paper := domain.HomeworkPaper{ID: id, Title: title, Source: "teacher", Questions: []domain.HomeworkQuestion{}}
	total := 0
	for i, key := range ids {
		q, ok := bank[key]
		if !ok || points[i] < 1 || points[i] > 100 {
			return nil, ErrHomeworkInvalid
		}
		q.Points = points[i]
		total += q.Points
		paper.Questions = append(paper.Questions, q)
		delete(bank, key)
	}
	if total > 1000 {
		return nil, ErrHomeworkInvalid
	}
	if err := s.repo.SaveTeacherPaper(ctx, actor, paper, create); err != nil {
		return nil, mapError(err)
	}
	return &paper, nil
}
func (s *Service) DeleteTeacherMaterial(ctx context.Context, actor uint, id string, paper bool) error {
	if err := s.teacher(ctx, actor); err != nil {
		return err
	}
	return s.repo.DeleteTeacherMaterial(ctx, actor, id, paper)
}
