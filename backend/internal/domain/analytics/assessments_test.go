package analytics

import (
	"testing"
	"time"

	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
)

func TestLabCompletionIncludesTotalScoreAdjustments(t *testing.T) {
	submittedAt := time.Time{}
	state := lab.State{Tasks: map[string]*lab.TaskState{}}
	for _, id := range lab.TaskIDs("L2") {
		state.Tasks[id] = &lab.TaskState{Attempts: []lab.Attempt{{SubmittedAt: &submittedAt, Result: &lab.Result{Score: 20, Independent: 15, Concepts: 5}}}}
	}
	state.TotalAdjustments = []lab.ScoreAdjustment{{Delta: 30}}

	if score, complete := LabCompletion(state, "L2"); !complete || score != 100 {
		t.Fatalf("lab completion ignored the capped total adjustment: score=%v complete=%v", score, complete)
	}
}
