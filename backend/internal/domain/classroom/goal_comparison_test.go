package classroom

import "testing"

func TestCompareGoalMatchesRecipientsWithBothScores(t *testing.T) {
	q := Quiz{
		Status: QuizStatusDraft, TargetStudentIDs: []uint{1, 2, 3, 4, 5},
		GoalBaseline: &GoalBaseline{Rates: map[uint]float64{1: 0, 2: 50, 3: 80}},
		Questions:    []QuizQuestion{{Fields: []QuizField{{}, {}}}, {}},
	}
	if q.CompareGoal(nil) != nil {
		t.Fatal("draft should not have a comparison")
	}
	q.Status = QuizStatusOpen
	c := q.CompareGoal([]QuizSubmission{{StudentID: 4, Score: 3}})
	if c.Paired != 0 || c.BeforeOnly != 3 || c.AfterOnly != 1 || c.Neither != 1 {
		t.Fatalf("missing work counted as a score: %+v", c)
	}
	q.Status = QuizStatusClosed
	c = q.CompareGoal([]QuizSubmission{{StudentID: 2, Score: 0}, {StudentID: 1, Score: 3}, {StudentID: 4}, {StudentID: 6}})
	if c.Paired != 2 || c.BeforeRate != 25 || c.AfterRate != 50 || c.BeforeOnly != 1 || c.AfterOnly != 1 || c.Neither != 1 {
		t.Fatalf("unexpected paired results: %+v", c)
	}
}
