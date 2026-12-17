package labassessment

import (
	"testing"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
)

func TestAssessmentViewReturnsAdjustedExperimentTotalAndHistory(t *testing.T) {
	at := time.Date(2026, 12, 12, 0, 0, 0, 0, time.UTC)
	assignment := domain.Assignment{ID: "lab", CourseID: "L2"}
	state := domain.State{
		Tasks: map[string]*domain.TaskState{
			"L2-1": {Correction: &domain.Correction{Score: 90}},
		},
		TotalAdjustments: []domain.ScoreAdjustment{
			{Delta: 20, Reason: "统一加分", At: at},
			{Delta: -10, Reason: "恢复部分分值", At: at.Add(time.Minute)},
		},
	}

	student := testAssessmentView(assignment, state, false)
	if student.Total != nil || len(student.Adjustments) != 0 || student.Tasks[0].Total != nil || student.Tasks[0].Checkpoints[0].Maximum != nil {
		t.Fatal("student received grades")
	}
	view := testAssessmentView(assignment, state, true)
	if view.Total == nil || *view.Total != 90 || len(view.Adjustments) != 2 || view.Adjustments[0].Delta != 20 || view.Adjustments[1].Delta != -10 {
		t.Fatalf("assessment view lost adjusted total or history: %+v", view)
	}
}
