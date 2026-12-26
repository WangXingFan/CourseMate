package classroom

import (
	"context"
	"slices"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

type TeachingPractice struct {
	QuizID     string                `json:"quizId"`
	Title      string                `json:"title"`
	ClosedAt   time.Time             `json:"closedAt"`
	Comparison domain.GoalComparison `json:"comparison"`
}

// TeachingReport scopes both evidence and practice comparisons to the current roster.
// The frozen baseline may predate the reporting period; the completed quiz selects it.
func (s *Service) TeachingReport(ctx context.Context, actor uint, id, studentID string, period learning.MasteryPeriod) (*MasteryReport, []TeachingPractice, error) {
	report, err := s.MasteryReport(ctx, actor, id, period)
	if err != nil {
		return nil, nil, err
	}
	if studentID != "" {
		i := slices.IndexFunc(report.Students, func(st MasteryStudent) bool { return st.ID == studentID })
		if i < 0 {
			return nil, nil, ErrNotFound
		}
		report.Students = report.Students[i : i+1]
		report.Attainment = report.Students[0].Attainment
	}
	practices, err := s.teachingPractices(ctx, report, period)
	if err != nil {
		return nil, nil, err
	}
	return report, practices, nil
}

func (s *Service) teachingPractices(ctx context.Context, report *MasteryReport, period learning.MasteryPeriod) ([]TeachingPractice, error) {
	roster := map[uint]bool{}
	for _, student := range report.Students {
		roster[student.userID] = true
	}
	quizzes, err := s.repo.ListQuizzes(ctx, report.classID)
	if err != nil {
		return nil, err
	}
	results := []TeachingPractice{}
	for _, quiz := range quizzes {
		if quiz.Status != domain.QuizStatusClosed || quiz.Purpose != "remediation" || quiz.GoalBaseline == nil {
			continue
		}
		end := quiz.ClosedAt
		if quiz.Deadline != nil && (end == nil || quiz.Deadline.Before(*end)) {
			end = quiz.Deadline
		}
		if end == nil || end.Before(period.StartAt) || (!period.EndAt.IsZero() && !end.Before(period.EndAt)) {
			continue
		}
		var targets []uint
		for _, id := range quiz.TargetStudentIDs {
			if roster[id] {
				targets = append(targets, id)
			}
		}
		if len(targets) == 0 {
			continue
		}
		quiz.TargetStudentIDs = targets
		submissions, err := s.repo.ListQuizSubmissions(ctx, quiz.ID)
		if err != nil {
			return nil, err
		}
		results = append(results, TeachingPractice{QuizID: quiz.PublicID, Title: quiz.Title, ClosedAt: *end, Comparison: *quiz.CompareGoal(submissions)})
	}
	return results, nil
}
