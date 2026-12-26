package classroom

import (
	"context"
	"testing"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

func TestTeachingPracticesUseAssignedRosterAndCompletionPeriod(t *testing.T) {
	s, repo := newClassroomTestService()
	start := time.Date(2026, 10, 10, 0, 0, 0, 0, time.UTC)
	end := start.Add(24 * time.Hour)
	period := learning.MasteryPeriod{StartAt: start, EndAt: end}
	valid := domain.Quiz{ID: 1, ClassroomID: 1, Purpose: "remediation", PublicID: "included", Status: domain.QuizStatusClosed,
		TargetStudentIDs: []uint{4, 6, 7, 8, 9}, ClosedAt: &end, Deadline: &start, Questions: []domain.QuizQuestion{{ID: "q"}},
		GoalBaseline: &domain.GoalBaseline{EndAt: start.Add(-time.Hour), Rates: map[uint]float64{4: 0, 6: 50, 9: 100}}}
	open, late, legacy := valid, valid, valid
	open.Status, late.Deadline, legacy.GoalBaseline = domain.QuizStatusOpen, nil, nil
	repo.quizzes = []domain.Quiz{valid, open, late, legacy}
	repo.submissions = []domain.QuizSubmission{{QuizID: 1, StudentID: 4, Score: 1}, {QuizID: 1, StudentID: 7}, {QuizID: 1, StudentID: 9}}
	report := &MasteryReport{classID: 1, Students: []MasteryStudent{{userID: 4}, {userID: 6}, {userID: 7}, {userID: 8}}}
	check := func() domain.GoalComparison {
		t.Helper()
		items, err := s.teachingPractices(context.Background(), report, period)
		if err != nil || len(items) != 1 || items[0].QuizID != "included" || !items[0].ClosedAt.Equal(start) {
			t.Fatalf("unexpected completed practices: %+v %v", items, err)
		}
		return items[0].Comparison
	}
	got := check()
	if got.Paired != 1 || got.BeforeOnly != 1 || got.AfterOnly != 1 || got.Neither != 1 || got.BeforeRate != 0 || got.AfterRate != 100 {
		t.Fatalf("roster comparison: %+v", got)
	}
	report.Students = report.Students[1:2]
	if single := check(); single.Paired != 0 || single.BeforeOnly != 1 || single.AfterOnly+single.Neither != 0 {
		t.Fatalf("student comparison: %+v", single)
	}
}
