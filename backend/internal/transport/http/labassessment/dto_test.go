package labassessment

import (
	"encoding/json"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"strings"
	"testing"
	"time"
)

func TestStudentProjectionDoesNotLeakAnswers(t *testing.T) {
	p, _ := domain.PaperFor("L1-1", 0)
	r, _ := domain.Grade(p, map[string]string{})
	now := time.Now()
	s := domain.State{}
	task := s.Task("L1-1")
	task.Attempts = []domain.Attempt{{Paper: p, Result: &r, SubmittedAt: &now}}
	a := domain.Assignment{CourseID: "L1", Open: true}
	view := assessmentView(a, s, false)
	payload, _ := json.Marshal(view.Tasks[0].Attempts)
	for _, private := range []string{"expected", "explanation", "parameters", "variant", "tolerance"} {
		if strings.Contains(strings.ToLower(string(payload)), private) {
			t.Fatal("leaked", private)
		}
	}
	task.Explained = true
	view = assessmentView(a, s, false)
	if view.Tasks[0].Attempts[0].Result.Fields[0].Expected == "" || view.Tasks[0].Remaining != 0 {
		t.Fatal("explicit explanation missing")
	}
}

func TestResponseDiagnosisPublicPaper(t *testing.T) {
	p, _ := domain.PaperFor("L1-3", 18)
	view := paperView(p)
	payload, err := json.Marshal(view)
	if err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{`"answer":`, `"parameters":`, `"expected":`, `"explanation":`} {
		if strings.Contains(strings.ToLower(string(payload)), key) {
			t.Fatal("leaked", key)
		}
	}
	if len(view.Reference) != 161 || len(view.Fields) != 5 || view.Fields[0].Kind != "choice" {
		t.Fatal("the public paper must provide a curve and all five scored judgments")
	}
}

func TestBlackBoxPublicObservationsDoNotLeakScoring(t *testing.T) {
	p, _ := domain.PaperFor("L1-2", 9)
	view := paperView(p)
	if len(view.Observations) != 3 || len(view.Observations[0].Input) != 6 || len(view.Observations[0].Output) != 6 {
		t.Fatal("the public paper must include independent input/output probes")
	}
	payload, err := json.Marshal(view)
	if err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{`"answer":`, `"parameters":`, `"expected":`, `"explanation":`, `"variant":`} {
		if strings.Contains(strings.ToLower(string(payload)), key) {
			t.Fatal("leaked", key)
		}
	}
}

func TestCheckpointUpgradeSeparatesHistoryFromRetry(t *testing.T) {
	assignment := domain.Assignment{CourseID: "L1", Open: true}
	state := domain.State{}
	task := state.Task("L1-2")
	legacy := domain.CheckpointResult{
		Answers: map[string]string{"alpha": "1", "beta": "1", "difference": "0"},
		Result: domain.Result{Fields: []domain.FieldResult{
			{ID: "alpha", Submitted: "1", Correct: true}, {ID: "beta", Submitted: "1", Correct: true}, {ID: "difference", Submitted: "0", Expected: "1"},
		}},
	}
	task.Checkpoints["O1"] = legacy
	point := assessmentView(assignment, state, false).Tasks[1].Checkpoints[0]
	if len(point.Answers) != 0 || point.Paper.Fields[0].ID != "outputHeight" || point.ResultPaper == nil || point.ResultPaper.Fields[0].Label != "系数 α" || point.Result.Fields[2].Expected != "1" {
		t.Fatalf("retry and recorded result must use their own papers: %+v", point)
	}
	current := domain.Checkpoints(task.TaskID)[0].Paper
	point.Answers["outputHeight"] = "4"
	point.Answers["scaling"] = current.Fields[1].Answer
	if score, err := domain.Grade(current, point.Answers); err != nil || score.Score != point.Maximum {
		t.Fatalf("retry with current answers: score=%v err=%v", score, err)
	}
	legacy.Passed = true
	legacy.Answers["difference"] = "1"
	legacy.Result.Fields[2].Submitted = "1"
	legacy.Result.Fields[2].Correct = true
	task.Checkpoints["O1"] = legacy
	row := assessmentView(assignment, state, true).Tasks[1]
	point = row.Checkpoints[0]
	if row.Operations != 2 || !point.Passed || point.Answers["difference"] != "1" || point.Paper.Title != "系统性质检验" || point.ResultPaper != nil {
		t.Fatalf("expected original credit, paper and answers: %+v", point)
	}
	current.Prompt = "Recorded prompt with the same field IDs"
	task.Checkpoints["O1"] = domain.CheckpointResult{Paper: &current, Result: domain.Result{}}
	point = assessmentView(assignment, state, false).Tasks[1].Checkpoints[0]
	if point.ResultPaper == nil || point.ResultPaper.Prompt != current.Prompt || point.Paper.Prompt == current.Prompt {
		t.Fatal("saved paper must take precedence over matching field IDs")
	}
}
