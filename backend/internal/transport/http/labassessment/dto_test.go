package labassessment

import (
	"encoding/json"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"math"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestFirstOrderQuestionReadingsMatchGrading(t *testing.T) {
	for variant := range 3 {
		p, _ := domain.PaperFor("L3-2", variant)
		answers := map[string]string{}
		attempt := domain.Attempt{Paper: p, DraftAnswers: answers}
		for i, field := range p.Fields {
			question, _, _, err := questionView(attempt, i)
			if err != nil {
				t.Fatal(err)
			}
			points := question.Reference
			switch field.ID {
			case "y1":
				if len(points) <= 100 || points[100].X != 1 || points[0].Y != p.Parameters["y0"] {
					t.Fatal("expected full response at the given initial value and at 1 s")
				}
				answers[field.ID] = strconv.FormatFloat(points[100].Y, 'f', 4, 64)
			case "t90":
				if len(points) == 0 || points[0].Y != 0 {
					t.Fatal("expected zero-state response")
				}
				nearest := points[0]
				for _, point := range points {
					if math.Abs(point.Y-90) < math.Abs(nearest.Y-90) {
						nearest = point
					}
				}
				answers[field.ID] = strconv.FormatFloat(nearest.X, 'f', 2, 64)
			default:
				if len(points) != 0 {
					t.Fatal("unexpected plot for", field.ID)
				}
				answers[field.ID] = ""
			}
		}
		result, err := domain.Grade(p, answers)
		if err != nil || result.Score != 6 {
			t.Fatalf("variant %d: readings %v should earn both 3-point scores: %v", variant, answers, err)
		}
	}
}

func TestPulseQuestionReadingsMatchGrading(t *testing.T) {
	for variant := range 4 {
		p, _ := domain.PaperFor("L3-4", variant)
		answers := map[string]string{}
		attempt := domain.Attempt{Paper: p, DraftAnswers: answers}
		var firstPassing LabPointResponse
		for i, field := range p.Fields {
			question, _, _, err := questionView(attempt, i)
			if err != nil {
				t.Fatal(err)
			}
			if i >= 4 {
				answers[field.ID] = field.Answer
				continue
			}
			if question.ReferenceTarget == nil || *question.ReferenceTarget != p.Parameters["rho"] {
				t.Fatal("missing the current question's threshold")
			}
			points := question.Reference
			nearest := points[0]
			for _, point := range points {
				if math.Abs(point.Y-*question.ReferenceTarget) < math.Abs(nearest.Y-*question.ReferenceTarget) {
					nearest = point
				}
				if firstPassing.X == 0 && point.Y >= *question.ReferenceTarget {
					firstPassing = point
				}
			}
			switch field.ID {
			case "lower":
				answers[field.ID] = strconv.FormatFloat(nearest.X, 'f', 2, 64)
			case "grid":
				answers[field.ID] = strconv.FormatFloat(firstPassing.X, 'f', 2, 64)
			case "peak":
				answers[field.ID] = strconv.FormatFloat(firstPassing.Y, 'f', 4, 64)
			case "previous":
				answers[field.ID] = field.Answer
			}
		}
		result, err := domain.Grade(p, answers)
		if err != nil || result.Score != 20 {
			t.Fatalf("variant %d: plot readings %v should earn full credit: %+v %v", variant, answers, result, err)
		}
	}
}

func TestSharedFocusLimitPreservesHistoricalScoresAndOverridesAdjustments(t *testing.T) {
	a := domain.Assignment{CourseID: "L1", Open: true}
	s := domain.State{TotalAdjustments: []domain.ScoreAdjustment{{Delta: 5}}}
	task := s.Task("L1-1")
	task.Checkpoints["O1"] = domain.CheckpointResult{Passed: true}
	s.Task("L1-2").Correction = &domain.Correction{Score: 25}
	now := time.Now()
	task.Attempts = []domain.Attempt{{SubmittedAt: &now, Result: &domain.Result{}, FocusEvents: make([]domain.FocusEvent, 5)}}
	legacy := testAssessmentView(a, s, true)
	if legacy.FocusLeaves != 0 || legacy.FocusExceeded || *legacy.Total != 32 || legacy.Tasks[0].Attempts[0].FocusCount != 5 {
		t.Fatal("historical events must remain visible without affecting grades")
	}
	s.FocusLeaves = domain.MaxFocusLeaves + 1
	teacher := testAssessmentView(a, s, true)
	if !teacher.FocusExceeded || *teacher.Total != 0 || *teacher.Tasks[1].Total != 25 {
		t.Fatal("the lab total must be zero even with operations, corrections and class adjustments")
	}
	student := testAssessmentView(a, s, false)
	if !student.FocusExceeded || student.FocusLeaves != 4 || student.FocusLimit != 3 || student.Total != nil {
		t.Fatal("student view must show the shared limit without exposing grade details")
	}
	for _, row := range student.Tasks {
		if row.Remaining != 0 {
			t.Fatalf("%s still has attempts", row.ID)
		}
	}
}

func TestQuestionActivityOnlyAppearsInTeacherReport(t *testing.T) {
	p, _ := domain.PaperFor("L1-1", 0)
	s := domain.State{}
	now := time.Now()
	s.Task("L1-1").Attempts = []domain.Attempt{
		{Paper: p, SubmittedAt: &now},
		{Paper: p, SubmittedAt: &now, QuestionActivity: map[string]domain.QuestionActivity{
			p.Fields[0].ID: {FirstSavedAt: now, Interaction: &domain.QuestionInteraction{WebDriver: true}},
		}},
	}
	a := domain.Assignment{CourseID: "L1"}
	teacher := testAssessmentView(a, s, true).Tasks[0].Attempts
	if teacher[0].QuestionActivity != nil || len(teacher[1].QuestionActivity) != 1 || !teacher[1].QuestionActivity[0].Interaction.WebDriver {
		t.Fatal("missing activity or invented historical data")
	}
	payload, _ := json.Marshal(testAssessmentView(a, s, false))
	if strings.Contains(string(payload), "questionActivity") {
		t.Fatal("student received teacher-only data")
	}
}

func TestStudentProjectionDoesNotLeakAnswers(t *testing.T) {
	p, _ := domain.PaperFor("L1-1", 0)
	r, _ := domain.Grade(p, map[string]string{})
	now := time.Now()
	s := domain.State{}
	task := s.Task("L1-1")
	task.Attempts = []domain.Attempt{{Paper: p, Result: &r, SubmittedAt: &now, OralReviews: []domain.OralReview{{Outcome: "partial", Question: domain.OralQuestion{Reference: "private reference"}}}}}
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
	if view.Tasks[0].Attempts[0].OralReviews != nil || len(testAssessmentView(a, s, true).Tasks[0].Attempts[0].OralReviews) != 1 {
		t.Fatal("oral reviews must only appear in the teacher report")
	}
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
