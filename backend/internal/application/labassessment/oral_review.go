package labassessment

import (
	"context"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
)

func (s *Service) reviewStudent(ctx context.Context, actor uint, id, studentID string) (uint, error) {
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return 0, err
	}
	c, err := s.owned(ctx, actor, a.ClassroomID)
	if err != nil {
		return 0, err
	}
	students, err := s.classes.ListClassroomStudents(ctx, c.ID)
	if err != nil {
		return 0, err
	}
	for _, student := range students {
		if student.PublicID == studentID {
			return student.ID, nil
		}
	}
	return 0, domain.ErrNotFound
}

func (s *Service) OralQuestions(ctx context.Context, actor uint, id, studentID string) (map[string][]domain.OralQuestion, error) {
	target, err := s.reviewStudent(ctx, actor, id, studentID)
	if err != nil {
		return nil, err
	}
	state, err := s.repo.ReadState(ctx, id, target)
	if err != nil {
		return nil, err
	}
	questions := map[string][]domain.OralQuestion{}
	for _, task := range state.Tasks {
		for _, attempt := range task.Attempts {
			if bank := attempt.OralQuestions(); len(bank) > 0 {
				questions[attempt.ID] = bank
			}
		}
	}
	return questions, nil
}

func (s *Service) RecordOralReview(ctx context.Context, actor uint, id, studentID, task, attemptID, kind, outcome string) (domain.OralReview, error) {
	var review domain.OralReview
	target, err := s.reviewStudent(ctx, actor, id, studentID)
	if err != nil {
		return review, err
	}
	if outcome != "passed" && outcome != "partial" && outcome != "failed" {
		return review, domain.ErrInvalid
	}
	_, err = s.repo.Mutate(ctx, id, target, func(a domain.Assignment, state *domain.State) error {
		if !validTask(a, task) {
			return domain.ErrInvalid
		}
		attempt := findAttempt(state.Task(task), attemptID)
		if attempt == nil {
			return domain.ErrNotFound
		}
		for _, q := range attempt.OralQuestions() {
			if q.Kind != kind {
				continue
			}
			review = domain.OralReview{Question: q, Outcome: outcome, TeacherID: actor, At: s.now().UTC()}
			attempt.OralReviews = append(attempt.OralReviews, review)
			return nil
		}
		return domain.ErrInvalid
	})
	return review, err
}
