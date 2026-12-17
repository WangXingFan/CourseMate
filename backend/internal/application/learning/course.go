package learning

import (
	"context"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"maps"
	"slices"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	domainuser "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/google/uuid"
)

func (s *Service) LessonProgress(ctx context.Context, userID uint) ([]domain.LessonAttempt, error) {
	if userID == 0 || s.lessonRepo == nil {
		return nil, ErrInvalid
	}
	return s.lessonRepo.LatestLessonAttempts(ctx, userID, domain.CourseCatalog().Version)
}

// CanPracticeCourse reserves standalone course questions for teaching previews.
// Students answer the teacher's published classroom quiz instead.
func CanPracticeCourse(role string) bool {
	return role == domainuser.RoleTeacher || domainuser.IsAdminRole(role)
}

func (s *Service) CourseQuestions(ctx context.Context, lesson *domain.CourseLesson) ([]domain.CourseQuestion, error) {
	edits, err := repository.QuestionEdits(ctx, s.bank, "preview", "in_class", "after_class")
	if err != nil {
		return nil, err
	}
	questions := slices.Clone(lesson.Questions)
	for i, q := range questions {
		questions[i] = edits.CourseQuestion(q, q.ID, "zh-CN")
	}
	return questions, nil
}

func (s *Service) SubmitLesson(ctx context.Context, userID uint, role, id, lessonID, questionID, version string, answers map[string]string) (*domain.LessonAttempt, error) {
	if !CanPracticeCourse(role) {
		return nil, ErrCourseAssigned
	}
	parsed, err := uuid.Parse(id)
	lesson := domain.FindPracticeCourseLesson(lessonID)
	if err != nil || parsed == uuid.Nil || userID == 0 || lesson == nil || version != domain.CourseCatalog().Version || s.lessonRepo == nil {
		return nil, ErrInvalid
	}
	questions, err := s.CourseQuestions(ctx, lesson)
	if err != nil {
		return nil, err
	}
	var question *domain.CourseQuestion
	for i := range questions {
		if questions[i].ID == questionID {
			question = &questions[i]
			break
		}
	}
	if question == nil {
		return nil, ErrInvalid
	}
	results, score, valid := domain.GradeCourseQuestion(*question, answers)
	if !valid {
		return nil, ErrInvalid
	}
	input := domain.LessonAttempt{ID: parsed.String(), UserID: userID, Version: version, LessonID: lessonID, QuestionID: questionID, Stage: question.Stage,
		Answers: answers, Score: score, Total: len(results), Results: results, Explanation: question.Explanation, CreatedAt: s.now().UTC()}
	saved, err := s.lessonRepo.SaveLessonAttempt(ctx, input)
	if err != nil {
		return nil, err
	}
	if saved == nil {
		return nil, ErrInvalid
	}
	if saved.LessonID != input.LessonID || saved.QuestionID != input.QuestionID || saved.Version != version || !maps.Equal(saved.Answers, answers) {
		return nil, ErrConflict
	}
	return saved, nil
}
