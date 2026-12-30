package labassessment

import (
	"context"
	"errors"
	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	classrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/classroom"
	labrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/labassessment"
	userrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/user"
	"github.com/google/uuid"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"path/filepath"
	"reflect"
	"strconv"
	"sync"
	"testing"
	"time"
)

func setup(t *testing.T) (*Service, *gorm.DB) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "lab.db")+"?_busy_timeout=5000&_journal_mode=WAL"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	if err = db.AutoMigrate(&models.TeachingMessage{}, &models.User{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.ArchivedClassroomStudent{}, &models.LabAssessment{}, &models.LabAssessmentState{}); err != nil {
		t.Fatal(err)
	}
	for _, u := range []models.User{{BaseModel: models.BaseModel{ID: 1}, PublicID: "teacher", Username: "teacher", Role: "teacher"}, {BaseModel: models.BaseModel{ID: 2}, PublicID: "student", Username: "student", Role: "student"}, {BaseModel: models.BaseModel{ID: 3}, PublicID: "other", Username: "other", Role: "student"}} {
		if err = db.Create(&u).Error; err != nil {
			t.Fatal(err)
		}
	}
	for _, c := range []models.Classroom{{ControlPlaneModel: models.ControlPlaneModel{ID: 1}, PublicID: "class", TeacherID: 1, Name: "class", Lab1Open: true, Lab2Open: true, Lab3Open: true}, {ControlPlaneModel: models.ControlPlaneModel{ID: 2}, PublicID: "other", TeacherID: 1, Name: "other"}} {
		if err = db.Create(&c).Error; err != nil {
			t.Fatal(err)
		}
	}
	if err = db.Create(&[]models.ClassroomStudent{{StudentID: 2, ClassroomID: 1}, {StudentID: 3, ClassroomID: 2}}).Error; err != nil {
		t.Fatal(err)
	}
	sql, _ := db.DB()
	t.Cleanup(func() { sql.Close() })
	return NewService(labrepo.NewRepo(db), classrepo.NewRepo(db), userrepo.NewRepo(db)), db
}
func key(p domain.Paper) map[string]string {
	a := map[string]string{}
	for _, f := range p.Fields {
		if f.Kind == "choice" {
			a[f.ID] = f.Answer
		} else {
			a[f.ID] = strconv.FormatFloat(f.Expected, 'g', 17, 64)
		}
	}
	return a
}
func TestCheckpointUsesPublishedVersion(t *testing.T) {
	for _, version := range []string{"lab-grade-2026-11-v1", "lab-grade-2026-12-v2", "lab-grade-2026-12-v3", "lab-grade-2026-12-v4", domain.Version} {
		t.Run(version, func(t *testing.T) {
			s, db := setup(t)
			ctx := t.Context()
			published, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
			if err != nil || published.Version != domain.Version {
				t.Fatalf("publish: %+v %v", published, err)
			}
			if version != domain.Version {
				if err := db.Model(&models.LabAssessment{ID: published.ID}).Update("version", version).Error; err != nil {
					t.Fatal(err)
				}
			}
			a, _, err := s.Read(ctx, 2, published.ID)
			if err != nil {
				t.Fatal(err)
			}
			points, err := s.Checkpoints(ctx, a)
			if err != nil {
				t.Fatal(err)
			}
			paper := points["L1-4"][1].Paper
			answers := key(paper)
			_, hasPlateau := answers["plateauMs"]
			_, hasLatest := answers["latestInput"]
			_, hasShift := answers["factorDelays"]
			withOperations := version == domain.Version || version == "lab-grade-2026-12-v4"
			if hasPlateau != (version != "lab-grade-2026-11-v1") || hasLatest != (withOperations || version == "lab-grade-2026-12-v3") || hasShift != withOperations {
				t.Fatalf("wrong fields: %v", answers)
			}
			delete(answers, "factorDelays")
			state, err := s.Checkpoint(ctx, 2, a.ID, "L1-4", "O2", answers)
			if err != nil || state.Task("L1-4").Checkpoints["O2"].Passed == withOperations {
				t.Fatalf("original answers: %+v %v", state, err)
			}
			if withOperations {
				want := 0.0
				if version == domain.Version {
					want = 2.4
				}
				if op, _, _, total := state.Task("L1-4").Scores(); op != want || total != want {
					t.Fatalf("one blank: operations %g, total %g, want %g", op, total, want)
				}
				state, err = s.Checkpoint(ctx, 2, a.ID, "L1-4", "O2", key(paper))
				if err != nil || !state.Task("L1-4").Checkpoints["O2"].Passed {
					t.Fatalf("retry with all answers: %+v %v", state, err)
				}
			}
		})
	}
}

func TestCheckpointKeepsBestSubmission(t *testing.T) {
	s, _ := setup(t)
	ctx := t.Context()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	paper := domain.Checkpoints("L1-1")[1].Paper
	if _, err := s.Checkpoint(ctx, 2, a.ID, "L1-1", "O2", map[string]string{"height1": " "}); !errors.Is(err, domain.ErrInvalid) {
		t.Fatalf("an empty checkpoint must not mark the task submitted: %v", err)
	}
	answers := key(paper)
	answers["height1"] = "3"
	delete(answers, "height2")
	state, err := s.Checkpoint(ctx, 2, a.ID, "L1-1", "O2", answers)
	if err != nil {
		t.Fatal(err)
	}
	best := state.Task("L1-1").Checkpoints["O2"]
	if op, _, _, total := state.Task("L1-1").Scores(); best.Passed || op != 2 || total != 2 {
		t.Fatalf("four of six correct: %+v, total %g", best, total)
	}
	for _, retry := range []map[string]string{
		{"height1": "5", "height2": "10"},
		{"width1": "0.2", "height1": "5", "width2": "0.1", "height2": "10"},
	} {
		if _, err := s.Checkpoint(ctx, 2, a.ID, "L1-1", "O2", retry); err != nil {
			t.Fatal(err)
		}
	}
	_, state, err = s.Read(ctx, 2, a.ID)
	saved := state.Task("L1-1").Checkpoints["O2"]
	if err != nil || !saved.At.Equal(best.At) || !reflect.DeepEqual(saved.Answers, answers) || saved.Score(3) != 2 {
		t.Fatalf("lower or tied retry replaced best submission: %+v %v", saved, err)
	}
	state, err = s.Checkpoint(ctx, 2, a.ID, "L1-1", "O2", key(paper))
	if err != nil || !state.Task("L1-1").Checkpoints["O2"].Passed || state.Task("L1-1").Checkpoints["O2"].Score(3) != 3 {
		t.Fatalf("full retry: %+v %v", state, err)
	}
}

func TestTeacherPreviewGradesWithoutCreatingAttempts(t *testing.T) {
	s, db := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if err = s.SetOpen(ctx, 1, a.ID, false); err != nil {
		t.Fatal(err)
	}
	paper, err := s.Preview(ctx, 1, a.ID, "L1-1")
	if err != nil {
		t.Fatal(err)
	}
	for range 3 {
		result, err := s.GradePreview(ctx, 1, a.ID, "L1-1", key(paper))
		if err != nil || result.Score != 20 {
			t.Fatalf("teacher sample: score=%v err=%v", result.Score, err)
		}
	}
	result, err := s.GradePreview(ctx, 1, a.ID, "L1-1", map[string]string{})
	if err != nil || result.Score != 0 || len(result.Fields) != len(paper.Fields) || result.Fields[0].Expected == "" {
		t.Fatalf("blank sample must receive feedback: %+v %v", result, err)
	}
	if _, err = s.GradePreview(ctx, 2, a.ID, "L1-1", key(paper)); !errors.Is(err, domain.ErrForbidden) {
		t.Fatal("student accessed teacher grading", err)
	}
	if err = db.Create(&models.User{BaseModel: models.BaseModel{ID: 4}, PublicID: "other-teacher", Username: "other-teacher", Role: "teacher"}).Error; err != nil {
		t.Fatal(err)
	}
	if _, err = s.GradePreview(ctx, 4, a.ID, "L1-1", key(paper)); err == nil {
		t.Fatal("another teacher accessed this classroom's sample")
	}
	if _, err = s.GradePreview(ctx, 1, a.ID, "L2-1", map[string]string{}); !errors.Is(err, domain.ErrInvalid) {
		t.Fatal("sample accepted a task from a different experiment", err)
	}
	var states int64
	if err = db.Model(&models.LabAssessmentState{}).Count(&states).Error; err != nil || states != 0 {
		t.Fatalf("teacher sample created assessment state: count=%d err=%v", states, err)
	}
}

func TestSubmitWithSingleDatabaseConnection(t *testing.T) {
	s, db := setup(t)
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	sqlDB.SetMaxOpenConns(1)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	state, err := s.Start(ctx, 2, a.ID, "L1-1")
	if err != nil {
		t.Fatal(err)
	}
	attempt := state.Task("L1-1").Attempts[0]
	for index, field := range attempt.Paper.Fields {
		if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", attempt.ID, index, key(attempt.Paper)[field.ID], nil); err != nil {
			t.Fatal("save question", err)
		}
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L1-1", attempt.ID, uuid.NewString(), map[string]string{}, false); err != nil {
		t.Fatal("submit with a single connection", err)
	}
	_, state, err = s.Read(ctx, 2, a.ID)
	if err != nil {
		t.Fatal(err)
	}
	if result := state.Task("L1-1").Attempts[0].Result; result == nil || result.Score != 20 {
		t.Fatalf("persisted score: %+v", result)
	}
	if _, err = s.Explain(ctx, 2, a.ID, "L1-1"); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L1-1"); !errors.Is(err, domain.ErrLimit) {
		t.Fatal("explanation did not forfeit remaining retry", err)
	}
}

func TestOralReviewOfSubmittedAttempt(t *testing.T) {
	s, _ := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	state, err := s.Start(ctx, 2, a.ID, "L1-1")
	if err != nil {
		t.Fatal(err)
	}
	at := state.Task("L1-1").Attempts[0]
	record := func(actor uint, outcome string) (domain.OralReview, error) {
		return s.RecordOralReview(ctx, actor, a.ID, "student", "L1-1", at.ID, "predict", outcome)
	}
	if _, err = record(1, "passed"); !errors.Is(err, domain.ErrInvalid) {
		t.Fatal("reviewed draft", err)
	}
	for i, field := range at.Paper.Fields {
		if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", at.ID, i, key(at.Paper)[field.ID], nil); err != nil {
			t.Fatal(err)
		}
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L1-1", at.ID, uuid.NewString(), nil, false); err != nil {
		t.Fatal(err)
	}
	if err = s.SetOpen(ctx, 1, a.ID, false); err != nil {
		t.Fatal(err)
	}
	if _, err = s.OralQuestions(ctx, 2, a.ID, "student"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatal("student accessed prompts", err)
	}
	if _, err = s.OralQuestions(ctx, 1, a.ID, "other"); !errors.Is(err, domain.ErrNotFound) {
		t.Fatal("cross-class read", err)
	}
	if _, err = record(2, "passed"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatal("student wrote review", err)
	}
	if _, err = record(1, "unknown"); !errors.Is(err, domain.ErrInvalid) {
		t.Fatal("accepted invalid outcome", err)
	}
	bank, err := s.OralQuestions(ctx, 1, a.ID, "student")
	if err != nil || len(bank[at.ID]) != 3 {
		t.Fatal("missing review questions", err)
	}
	for _, outcome := range []string{"partial", "passed"} {
		r, err := record(1, outcome)
		if err != nil || r.Question != bank[at.ID][0] || r.Outcome != outcome {
			t.Fatal("wrong review snapshot", err)
		}
	}
	_, state, err = s.Read(ctx, 2, a.ID)
	if err != nil {
		t.Fatal(err)
	}
	task := state.Task("L1-1")
	_, _, _, total := task.Scores()
	if total != 20 || len(task.Attempts) != 1 || len(task.Attempts[0].OralReviews) != 2 || task.Attempts[0].OralReviews[0].TeacherID != 1 || len(task.Corrections) != 0 {
		t.Fatal("review history or grade changed unexpectedly")
	}
}

func TestDashboardProgressDoesNotForfeitAttempts(t *testing.T) {
	s, db := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L1-1"); err != nil {
		t.Fatal(err)
	}
	if err = s.SetOpen(ctx, 1, a.ID, false); err != nil {
		t.Fatal(err)
	}
	if err = db.Model(&models.ClassroomStudent{}).Where("student_id IN ?", []uint{2, 3}).Updates(map[string]any{"classroom_id": 1, "created_at": time.Now().UTC().Add(time.Minute)}).Error; err != nil {
		t.Fatal(err)
	}
	items, err := s.StudentList(ctx, 2)
	if err != nil || len(items) != 1 || items[0].PendingTaskID != "L1-1" || !items[0].InProgress {
		t.Fatalf("returning student's pending task: %+v %v", items, err)
	}
	if _, _, err = s.Read(ctx, 3, a.ID); err != nil {
		t.Fatal(err)
	}
	if items, err := s.StudentList(ctx, 3); err != nil || len(items) != 0 {
		t.Fatalf("new student received expired work: %+v %v", items, err)
	}
	var count int64
	if err = db.Model(&models.LabAssessmentState{}).Where("user_id = ?", 3).Count(&count).Error; err != nil || count != 0 {
		t.Fatal("read created a participation record", count, err)
	}
	if err = s.SetOpen(ctx, 1, a.ID, true); err != nil {
		t.Fatal(err)
	}
	_, state, err := s.Read(ctx, 2, a.ID)
	if err != nil || state.Task("L1-1").Explained {
		t.Fatal("dashboard progress forfeited attempts")
	}
}

func TestFocusLeavesRecordDurationAndZeroTheFourthLeave(t *testing.T) {
	s, _ := setup(t)
	ctx := context.Background()
	now := time.Date(2026, time.December, 11, 10, 0, 0, 0, time.UTC)
	s.now = func() time.Time { return now }
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	state, err := s.Start(ctx, 2, a.ID, "L1-1")
	if err != nil {
		t.Fatal(err)
	}
	attempt := state.Task("L1-1").Attempts[0]
	for index := 0; index <= domain.MaxFocusLeaves; index++ {
		eventID := uuid.NewString()
		state, err = s.RecordFocus(ctx, 2, a.ID, "L1-1", attempt.ID, eventID, "leave")
		if err != nil {
			t.Fatal("record leave", err)
		}
		if index == 0 {
			state, err = s.RecordFocus(ctx, 2, a.ID, "L1-1", attempt.ID, eventID, "leave")
			if err != nil || len(state.Task("L1-1").Attempts[0].FocusEvents) != 1 {
				t.Fatalf("duplicate leave was not idempotent: %v", err)
			}
		}
		now = now.Add(17 * time.Second)
		state, err = s.RecordFocus(ctx, 2, a.ID, "L1-1", attempt.ID, eventID, "return")
		if err != nil {
			t.Fatal("record return", err)
		}
		current := state.Task("L1-1").Attempts[0]
		if index < domain.MaxFocusLeaves && current.SubmittedAt != nil {
			t.Fatal("attempt ended before exceeding the leave limit")
		}
		if index == domain.MaxFocusLeaves {
			if !current.Disqualified || current.SubmittedAt == nil || current.Result == nil || current.Result.Score != 0 {
				t.Fatalf("fourth leave did not terminate at zero: %+v", current)
			}
			if len(current.FocusEvents) != domain.MaxFocusLeaves+1 || current.FocusEvents[index].ReturnedAt == nil {
				t.Fatalf("missing focus audit events: %+v", current.FocusEvents)
			}
			_, _, _, total := state.Task("L1-1").Scores()
			if total != 0 {
				t.Fatalf("disqualified attempt score = %v, want 0", total)
			}
		}
	}
	if _, err = s.Start(ctx, 2, a.ID, "L1-1"); !errors.Is(err, domain.ErrLimit) {
		t.Fatalf("retry allowed after the shared limit: %v", err)
	}
}

func TestFocusLimitSharedByTasksAndRetries(t *testing.T) {
	s, _ := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	var state domain.State
	for i, task := range []string{"L1-1", "L1-1", "L1-2", "L1-3"} {
		state, err = s.Start(ctx, 2, a.ID, task)
		if err != nil {
			t.Fatal(err)
		}
		attempts := state.Task(task).Attempts
		attempt := attempts[len(attempts)-1]
		state, err = s.RecordFocus(ctx, 2, a.ID, task, attempt.ID, uuid.NewString(), "leave")
		if err != nil || state.FocusLeaves != i+1 || state.FocusExceeded() != (i == 3) {
			t.Fatalf("leave %d: counter %d, exceeded %v, err %v", i+1, state.FocusLeaves, state.FocusExceeded(), err)
		}
		if i == 0 {
			answers := key(attempt.Paper)
			for index, field := range attempt.Paper.Fields {
				if _, err = s.AnswerQuestion(ctx, 2, a.ID, task, attempt.ID, index, answers[field.ID], nil); err != nil {
					t.Fatal(err)
				}
			}
			if _, err = s.Submit(ctx, 2, a.ID, task, attempt.ID, uuid.NewString(), nil, false); err != nil {
				t.Fatal(err)
			}
		}
	}
	if state.Task("L1-1").Attempts[0].Result.Score != 20 || state.AdjustedTotal(20) != 0 {
		t.Fatal("the original grade should remain visible with zero lab credit")
	}
	for _, task := range []string{"L1-1", "L1-2", "L1-3"} {
		attempts := state.Task(task).Attempts
		if !attempts[len(attempts)-1].Disqualified {
			t.Fatalf("open attempt on %s survived disqualification", task)
		}
	}
	if id, pending := pendingTask(a, state); id != "" || pending {
		t.Fatalf("locked assessment still prompts the student: %s", id)
	}
	if err = s.ResetAttempts(ctx, 1, a.ID, "student", "L1-1"); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L1-4"); !errors.Is(err, domain.ErrLimit) {
		t.Fatalf("single task reset unlocked a new task: %v", err)
	}
	if _, err = s.Checkpoint(ctx, 2, a.ID, "L1-4", "O1", nil); !errors.Is(err, domain.ErrLimit) {
		t.Fatalf("checkpoint after the limit: %v", err)
	}
	if err = s.ResetAllAttempts(ctx, 1, a.ID, "student"); err != nil {
		t.Fatal(err)
	}
	state, err = s.Start(ctx, 2, a.ID, "L1-4")
	if err != nil || state.FocusLeaves != 0 || state.AdjustedTotal(20) != 20 || len(state.Task("L1-1").Attempts[0].FocusEvents) != 1 {
		t.Fatalf("full reset should restore grading and preserve history: %v", err)
	}
}

func TestTeacherResetAttemptsPreservesHistoryAndStartsNewCycle(t *testing.T) {
	s, _ := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	state, err := s.Start(ctx, 2, a.ID, "L1-1")
	if err != nil {
		t.Fatal(err)
	}
	first := state.Task("L1-1").Attempts[0]
	if err = s.ResetAttempts(ctx, 1, a.ID, "student", "L1-1"); err != nil {
		t.Fatal("teacher reset", err)
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L1-1", first.ID, uuid.NewString(), key(first.Paper), false); !errors.Is(err, domain.ErrConflict) {
		t.Fatal("old unfinished attempt remained submittable after reset", err)
	}
	state, err = s.Start(ctx, 2, a.ID, "L1-1")
	if err != nil {
		t.Fatal("start after reset", err)
	}
	current := state.Task("L1-1").CurrentAttempts()
	if len(state.Task("L1-1").Attempts) != 2 || !state.Task("L1-1").Attempts[0].Reset || len(current) != 1 || current[0].Cycle != 1 {
		t.Fatalf("reset did not preserve history and grant a new cycle: %+v", state.Task("L1-1"))
	}
	if len(state.Task("L1-1").AttemptResets) != 1 || state.Task("L1-1").AttemptResets[0].TeacherID != 1 {
		t.Fatalf("reset audit was not saved: %+v", state.Task("L1-1").AttemptResets)
	}
	for index, field := range current[0].Paper.Fields {
		if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", current[0].ID, index, key(current[0].Paper)[field.ID], nil); err != nil {
			t.Fatal("save reset-cycle question", err)
		}
	}
	state, err = s.Submit(ctx, 2, a.ID, "L1-1", current[0].ID, uuid.NewString(), map[string]string{}, false)
	if err != nil {
		t.Fatal("submit first attempt in reset cycle", err)
	}
	state, err = s.Start(ctx, 2, a.ID, "L1-1")
	if err != nil || len(state.Task("L1-1").CurrentAttempts()) != 2 {
		t.Fatalf("second attempt in reset cycle: %v", err)
	}
	second := state.Task("L1-1").CurrentAttempts()[1]
	state, err = s.Start(ctx, 2, a.ID, "L1-1")
	if err != nil {
		t.Fatal("resume second attempt in reset cycle", err)
	}
	current = state.Task("L1-1").CurrentAttempts()
	if len(current) != 2 || current[1].ID != second.ID || current[1].SubmittedAt != nil {
		t.Fatalf("resuming the second attempt changed the current paper: %+v", current)
	}
	for index, field := range second.Paper.Fields {
		if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", second.ID, index, key(second.Paper)[field.ID], nil); err != nil {
			t.Fatal("save second reset-cycle question", err)
		}
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L1-1", second.ID, uuid.NewString(), map[string]string{}, false); err != nil {
		t.Fatal("submit second attempt in reset cycle", err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L1-1"); !errors.Is(err, domain.ErrLimit) {
		t.Fatal("reset cycle allowed more than two attempts", err)
	}
}

func TestTeacherCanResetAllFourTaskAttemptCycles(t *testing.T) {
	s, _ := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L2", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, task := range domain.TaskIDs("L2") {
		if _, err = s.Start(ctx, 2, a.ID, task); err != nil {
			t.Fatalf("start %s: %v", task, err)
		}
	}
	if err = s.ResetAllAttempts(ctx, 1, a.ID, "student"); err != nil {
		t.Fatal("reset all attempts", err)
	}
	state, err := s.repo.ReadState(ctx, a.ID, 2)
	if err != nil {
		t.Fatal(err)
	}
	for _, task := range domain.TaskIDs("L2") {
		current := state.Task(task).CurrentAttempts()
		if len(current) != 0 || state.Task(task).AttemptCycle != 1 || len(state.Task(task).AttemptResets) != 1 || !state.Task(task).Attempts[0].Reset {
			t.Fatalf("task %s was not reset independently: %+v", task, state.Task(task))
		}
	}
	if _, err = s.Start(ctx, 2, a.ID, "L2-1"); err != nil {
		t.Fatal("start after full reset", err)
	}
	state, err = s.repo.ReadState(ctx, a.ID, 2)
	if err != nil || len(state.Task("L2-1").CurrentAttempts()) != 1 || len(state.Task("L2-2").CurrentAttempts()) != 0 {
		t.Fatalf("reset was not limited to this student's experiment tasks: %v", err)
	}
}

func TestClassGradeAdjustmentIsRecordedAndClampedPerStudent(t *testing.T) {
	s, db := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if err = db.Create(&models.User{BaseModel: models.BaseModel{ID: 4}, PublicID: "student-two", Username: "student-two", Role: "student"}).Error; err != nil {
		t.Fatal(err)
	}
	if err = db.Create(&models.ClassroomStudent{StudentID: 4, ClassroomID: 1}).Error; err != nil {
		t.Fatal(err)
	}
	for student, score := range map[uint]float64{2: 90, 4: 98} {
		if _, err = s.repo.Mutate(ctx, a.ID, student, func(_ domain.Assignment, state *domain.State) error {
			state.Task("L1-1").Correction = &domain.Correction{Score: score}
			return nil
		}); err != nil {
			t.Fatal(err)
		}
	}
	if err = s.AdjustClassGrades(ctx, 1, a.ID, class.GradeAdjustment{Delta: 20, Reason: "统一加分"}); err != nil {
		t.Fatal(err)
	}
	if err = s.AdjustClassGrades(ctx, 1, a.ID, class.GradeAdjustment{Delta: -10, Reason: "恢复部分分值"}); err != nil {
		t.Fatal(err)
	}
	for student, expected := range map[uint]float64{2: 90, 4: 90} {
		state, readErr := s.repo.ReadState(ctx, a.ID, student)
		if readErr != nil {
			t.Fatal(readErr)
		}
		var taskTotal float64
		for _, task := range domain.TaskIDs("L1") {
			_, _, _, score := state.Task(task).Scores()
			taskTotal += score
		}
		if got := state.AdjustedTotal(taskTotal); got != expected || len(state.TotalAdjustments) != 2 {
			t.Fatalf("student %d adjusted total=%v records=%+v, want %v", student, got, state.TotalAdjustments, expected)
		}
	}
	if err = s.AdjustClassGrades(ctx, 1, a.ID, class.GradeAdjustment{Delta: 0, Reason: "no change"}); !errors.Is(err, domain.ErrInvalid) {
		t.Fatal("zero adjustment was accepted", err)
	}
}

func TestAssessmentLifecycle(t *testing.T) {
	s, _ := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L1", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Publish(ctx, 2, "class", "L2", time.Time{}, nil); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("student publication %v", err)
	}
	if _, _, err = s.Read(ctx, 3, a.ID); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("class isolation %v", err)
	}
	var wg sync.WaitGroup
	for range 2 {
		wg.Go(func() {
			if _, e := s.Start(ctx, 2, a.ID, "L1-1"); e != nil {
				t.Error(e)
			}
		})
	}
	wg.Wait()
	_, state, err := s.Read(ctx, 2, a.ID)
	if err != nil {
		t.Fatal(err)
	}
	task := state.Task("L1-1")
	if len(task.Attempts) != 1 {
		t.Fatal("concurrent starts created multiple papers")
	}
	first := task.Attempts[0]
	bad := key(first.Paper)
	bad["peakTime"] = "wrong format"
	if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", first.ID, 0, bad["peakTime"], nil); !errors.Is(err, domain.ErrInvalid) {
		t.Fatal("invalid format should be rejected", err)
	}
	answers := key(first.Paper)
	if _, err = s.Question(ctx, 2, a.ID, "L1-1", first.ID, 1); !errors.Is(err, domain.ErrConflict) {
		t.Fatal("unopened question was readable", err)
	}
	if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", first.ID, 1, answers["height"], nil); !errors.Is(err, domain.ErrConflict) {
		t.Fatal("unopened question was answerable", err)
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L1-1", first.ID, uuid.NewString(), answers, false); !errors.Is(err, domain.ErrConflict) {
		t.Fatal("attempt was submittable before completing the sequence", err)
	}
	saved := time.Now().UTC().Add(time.Minute)
	s.now = func() time.Time { return saved }
	interaction := &domain.QuestionInteraction{InputCount: 3, InputSpanMs: 200, SaveDelayMs: 500}
	for index, field := range first.Paper.Fields {
		if _, err = s.Question(ctx, 2, a.ID, "L1-1", first.ID, index); err != nil {
			t.Fatalf("read question %d: %v", index, err)
		}
		state, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", first.ID, index, answers[field.ID], interaction)
		if err != nil {
			t.Fatalf("save question %d: %v", index, err)
		}
	}
	if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", first.ID, 0, "wrong format", nil); !errors.Is(err, domain.ErrInvalid) {
		t.Fatal("an invalid edited answer was saved", err)
	}
	edited := saved.Add(time.Minute)
	s.now = func() time.Time { return edited }
	state, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", first.ID, 0, "99", nil)
	if err != nil || len(state.Task("L1-1").Attempts[0].DraftAnswers) != len(first.Paper.Fields) || state.Task("L1-1").Attempts[0].DraftAnswers[first.Paper.Fields[1].ID] != answers[first.Paper.Fields[1].ID] {
		t.Fatal("editing an earlier answer lost later answers", err)
	}
	activity := state.Task("L1-1").Attempts[0].QuestionActivity[first.Paper.Fields[0].ID]
	if !activity.FirstSavedAt.Equal(saved) || activity.LastEditedAt == nil || !activity.LastEditedAt.Equal(edited) || activity.Interaction == nil || *activity.Interaction != *interaction {
		t.Fatalf("edit did not preserve the first save: %+v", activity)
	}
	s.now = time.Now
	if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", first.ID, 0, answers[first.Paper.Fields[0].ID], nil); err != nil {
		t.Fatal("restore edited answer", err)
	}
	request := uuid.NewString()
	state, err = s.Submit(ctx, 2, a.ID, "L1-1", first.ID, request, map[string]string{}, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L1-1", first.ID, request, map[string]string{}, false); err != nil {
		t.Fatal("idempotent retry", err)
	}
	changed := key(first.Paper)
	changed["height"] = "99"
	if _, err = s.Submit(ctx, 2, a.ID, "L1-1", first.ID, request, changed, false); !errors.Is(err, domain.ErrConflict) {
		t.Fatal("changed retry", err)
	}
	state, err = s.Start(ctx, 2, a.ID, "L1-1")
	if err != nil {
		t.Fatal(err)
	}
	second := state.Task("L1-1").Attempts[1]
	if reflect.DeepEqual(first.Paper.Parameters, second.Paper.Parameters) || first.Paper.Variant%2 == second.Paper.Variant%2 {
		t.Fatal("replacement did not change parameters and concept variant")
	}
	for index := range second.Paper.Fields {
		if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L1-1", second.ID, index, "", nil); err != nil {
			t.Fatalf("save blank question %d: %v", index, err)
		}
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L1-1", second.ID, uuid.NewString(), map[string]string{}, false); !errors.Is(err, domain.ErrInvalid) {
		t.Fatal("blank confirmation missing", err)
	}
	state, err = s.Submit(ctx, 2, a.ID, "L1-1", second.ID, uuid.NewString(), map[string]string{}, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L1-1"); !errors.Is(err, domain.ErrLimit) {
		t.Fatal("third attempt", err)
	}
	for _, checkpoint := range []string{"O1", "O2"} {
		i := 0
		if checkpoint == "O2" {
			i = 1
		}
		for range 2 {
			state, err = s.Checkpoint(ctx, 2, a.ID, "L1-1", checkpoint, key(domain.Checkpoints("L1-1")[i].Paper))
			if err != nil {
				t.Fatal(err)
			}
		}
	}
	_, _, _, total := state.Task("L1-1").Scores()
	if total != 25 {
		t.Fatal("duplicate operation credit", total)
	}
	if err = s.Correct(ctx, 1, a.ID, "student", "L1-1", 23, "复核"); err != nil {
		t.Fatal(err)
	}
	_, state, err = s.Read(ctx, 2, a.ID)
	if err != nil {
		t.Fatal(err)
	}
	if state.Task("L1-1").Attempts[0].Result.Score != 20 || len(state.Task("L1-1").Corrections) != 1 {
		t.Fatal("lost original evidence")
	}
	stored := state.Task("L1-1").Checkpoints["O1"].Paper
	if stored == nil || stored.Prompt != domain.Checkpoints("L1-1")[0].Paper.Prompt {
		t.Fatal("missing graded checkpoint paper after reload")
	}
}
func TestClosureExplanationAndDeadline(t *testing.T) {
	s, db := setup(t)
	ctx := context.Background()
	a, err := s.Publish(ctx, 1, "class", "L2", time.Time{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	st, err := s.Start(ctx, 2, a.ID, "L2-1")
	if err != nil {
		t.Fatal(err)
	}
	at := st.Task("L2-1").Attempts[0]
	for index, field := range at.Paper.Fields {
		if _, err = s.AnswerQuestion(ctx, 2, a.ID, "L2-1", at.ID, index, key(at.Paper)[field.ID], nil); err != nil {
			t.Fatal("save question before closure", err)
		}
	}
	if err = db.Model(&models.Classroom{}).Where("public_id = ?", "class").Update("lab2_open", false).Error; err != nil {
		t.Fatal(err)
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L2-1", at.ID, uuid.NewString(), map[string]string{}, false); !errors.Is(err, domain.ErrClosed) {
		t.Fatal("experiment gate", err)
	}
	if err = db.Model(&models.Classroom{}).Where("public_id = ?", "class").Update("lab2_open", true).Error; err != nil {
		t.Fatal(err)
	}
	if _, err = s.Submit(ctx, 2, a.ID, "L2-1", at.ID, uuid.NewString(), map[string]string{}, false); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L2-1"); err != nil {
		t.Fatal("start retry", err)
	}
	if _, err = s.Explain(ctx, 2, a.ID, "L2-1"); !errors.Is(err, domain.ErrInvalid) {
		t.Fatal("active retry must stay hidden", err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L2-2"); err != nil {
		t.Fatal(err)
	}
	if err = s.SetOpen(ctx, 1, a.ID, false); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L2-3"); !errors.Is(err, domain.ErrClosed) {
		t.Fatal(err)
	}
	_, st, err = s.Read(ctx, 2, a.ID)
	if err != nil {
		t.Fatal(err)
	}
	if st.Task("L2-1").Explained || st.Task("L2-2").Explained {
		t.Fatal("reading a report while closed forfeited an unfinished attempt")
	}
	revealed, err := s.Explain(ctx, 2, a.ID, "L2-1")
	if err != nil || !revealed.Task("L2-1").Explained || revealed.Task("L2-2").Explained {
		t.Fatal("closed review must only forfeit the selected task", err)
	}
	if err = s.SetOpen(ctx, 1, a.ID, true); err != nil {
		t.Fatal(err)
	}
	resumed, err := s.Start(ctx, 2, a.ID, "L2-2")
	if err != nil || resumed.Task("L2-2").Attempts[0].ID != st.Task("L2-2").Attempts[0].ID {
		t.Fatal("report preview should preserve the draft on reopen", err)
	}
	if _, err = s.Start(ctx, 2, a.ID, "L2-1"); !errors.Is(err, domain.ErrLimit) {
		t.Fatal("reopening must not restore retries after explicit reveal", err)
	}
	deadline := time.Now().Add(time.Minute)
	b, err := s.Publish(ctx, 1, "class", "L3", time.Time{}, &deadline)
	if err != nil {
		t.Fatal(err)
	}
	s.now = func() time.Time { return deadline }
	if _, err = s.Start(ctx, 2, b.ID, "L3-1"); !errors.Is(err, domain.ErrClosed) {
		t.Fatal("deadline", err)
	}
}
