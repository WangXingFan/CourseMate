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
	view := testAssessmentView(a, s, false)
	payload, _ := json.Marshal(view.Tasks[0].Attempts)
	for _, private := range []string{"expected", "explanation", "parameters", "variant", "tolerance"} {
		if strings.Contains(strings.ToLower(string(payload)), private) {
			t.Fatal("leaked", private)
		}
	}
	task.Explained = true
	view = testAssessmentView(a, s, false)
	if view.Tasks[0].Attempts[0].Result.Fields[0].Expected == "" || view.Tasks[0].Remaining != 0 {
		t.Fatal("explicit explanation missing")
	}
}

func TestStudentAttemptProjectionHidesUnopenedQuestions(t *testing.T) {
	p, err := domain.PaperFor("L1-1", 0)
	if err != nil {
		t.Fatal(err)
	}
	taskState := domain.TaskState{TaskID: "L1-1", Attempts: []domain.Attempt{{ID: "active", Paper: p, DraftAnswers: map[string]string{p.Fields[0].ID: "1"}}}}
	state := domain.State{Tasks: map[string]*domain.TaskState{"L1-1": &taskState}}
	view := testAssessmentView(domain.Assignment{CourseID: "L1", Open: true}, state, false)
	attempt := view.Tasks[0].Attempts[0]
	if len(attempt.Paper.Fields) != 0 || attempt.QuestionIndex != 1 || attempt.QuestionTotal != len(p.Fields) || len(attempt.Answers) != 1 {
		t.Fatalf("ordinary student response exposed the paper or lost progress: %+v", attempt)
	}
	paper, answer, answered, err := questionView(taskState.Attempts[0], 1)
	if err != nil || len(paper.Fields) != 1 || answered || answer != "" || paper.Fields[0].ID != p.Fields[1].ID {
		t.Fatalf("next question projection: fields=%d answered=%v answer=%q err=%v", len(paper.Fields), answered, answer, err)
	}
	if _, _, _, err := questionView(taskState.Attempts[0], 2); err == nil {
		t.Fatal("question projection allowed skipping the current question")
	}
}

func TestResponseDiagnosisPublicPaper(t *testing.T) {
	p, _ := domain.PaperFor("L1-3", 18)
	view := paperView(p, false)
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
	view := paperView(p, false)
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
	point := testAssessmentView(assignment, state, false).Tasks[1].Checkpoints[0]
	if len(point.Answers) != 0 || point.Paper.Fields[0].ID != "outputHeight" || point.ResultPaper == nil || point.ResultPaper.Fields[0].Label != "系数 α" || point.Result.Fields[2].Expected != "1" {
		t.Fatalf("retry and recorded result must use their own papers: %+v", point)
	}
	current := domain.Checkpoints(task.TaskID)[0].Paper
	point.Answers["outputHeight"] = "4"
	point.Answers["scaling"] = current.Fields[1].Answer
	if score, err := domain.Grade(current, point.Answers); err != nil || score.Score != domain.Checkpoints(task.TaskID)[0].Maximum {
		t.Fatalf("retry with current answers: score=%v err=%v", score, err)
	}
	legacy.Passed = true
	legacy.Answers["difference"] = "1"
	legacy.Result.Fields[2].Submitted = "1"
	legacy.Result.Fields[2].Correct = true
	task.Checkpoints["O1"] = legacy
	row := testAssessmentView(assignment, state, true).Tasks[1]
	point = row.Checkpoints[0]
	if row.Operations == nil || *row.Operations != 2 || !point.Passed || point.Answers["difference"] != "1" || point.Paper.Title != "系统性质检验" || point.ResultPaper != nil {
		t.Fatalf("expected original credit, paper and answers: %+v", point)
	}
	current.Prompt = "Recorded prompt with the same field IDs"
	task.Checkpoints["O1"] = domain.CheckpointResult{Paper: &current, Result: domain.Result{}}
	point = testAssessmentView(assignment, state, false).Tasks[1].Checkpoints[0]
	if point.ResultPaper == nil || point.ResultPaper.Prompt != current.Prompt || point.Paper.Prompt == current.Prompt {
		t.Fatal("saved paper must take precedence over matching field IDs")
	}
}

func testAssessmentView(a domain.Assignment, s domain.State, teacher bool) LabAssessmentResponse {
	points := map[string][]domain.Checkpoint{}
	for _, id := range domain.TaskIDs(a.CourseID) {
		points[id] = domain.Checkpoints(id)
	}
	return assessmentView(a, s, teacher, points)
}
