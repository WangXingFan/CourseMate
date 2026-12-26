package labassessment

import (
	"math"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/apperr"
)

const Version = "lab-grade-2026-12-v5"

const MaxFocusLeaves = 3

var (
	ErrInvalid   = apperr.New("lab.invalid", "invalid assessment input")
	ErrClosed    = apperr.New("lab.closed", "assessment is closed")
	ErrLimit     = apperr.New("lab.limit", "assessment attempts exhausted")
	ErrConflict  = apperr.New("lab.conflict", "assessment submission conflict")
	ErrNotFound  = apperr.New("lab.not_found", "assessment not found")
	ErrForbidden = apperr.New("lab.forbidden", "assessment access denied")
)

// Paper and expected answers are persisted together, but only explicit public
// fields are projected by HTTP. Never serialize this object to a student.
type Option struct{ ID, Label string }
type Field struct {
	ID, Label, Unit, Answer, Explanation string
	Points, Expected, Tolerance          float64
	Kind                                 string // number, integer, phase, choice, alpha, ratio
	Options                              []Option
}
type Point struct{ X, Y float64 }
type Observation struct {
	ID            string
	Input, Output []Point
}
type Paper struct {
	TaskID, Title, Prompt, Formula, Explanation string
	Variant                                     int
	Parameters                                  map[string]float64
	Fields                                      []Field
	Reference                                   []Point
	Observations                                []Observation
}
type FieldResult struct {
	ID, Submitted, Expected, Explanation string
	Correct                              bool
	Points, Maximum                      float64
}
type Result struct {
	Score, Independent, Concepts float64
	Fields                       []FieldResult
}
type Attempt struct {
	ID               string
	Cycle            int
	Paper            Paper
	StartedAt        time.Time
	SubmittedAt      *time.Time
	RequestID        string
	Answers          map[string]string
	DraftAnswers     map[string]string
	QuestionActivity map[string]QuestionActivity
	OralReviews      []OralReview
	Result           *Result
	FocusEvents      []FocusEvent
	Disqualified     bool
	Reset            bool
}
type QuestionActivity struct {
	FirstSavedAt time.Time
	LastEditedAt *time.Time
	Interaction  *QuestionInteraction
}

// QuestionInteraction contains browser-reported counts and timings for the first save only.
type QuestionInteraction struct {
	InputCount  int
	InputSpanMs int64
	SaveDelayMs int64
	WebDriver   bool
	Untrusted   bool
}
type FocusEvent struct {
	ID         string
	LeftAt     time.Time
	ReturnedAt *time.Time
}
type AttemptReset struct {
	Cycle     int
	TeacherID uint
	At        time.Time
}
type Checkpoint struct {
	Paper   Paper
	Maximum float64
}
type CheckpointResult struct {
	Passed bool
	// Older snapshots also contain raw field scores, but only a pass earned credit.
	PerField bool `json:",omitempty"`
	At       time.Time
	Paper    *Paper
	Answers  map[string]string
	Result   Result
}

func (c CheckpointResult) CountsFields() bool {
	return c.Passed || c.PerField
}

func (c CheckpointResult) Score(maximum float64) float64 {
	if c.Passed {
		return maximum
	}
	if c.PerField {
		return c.Result.Score
	}
	return 0
}

type TaskState struct {
	TaskID        string
	AttemptCycle  int
	Attempts      []Attempt
	AttemptResets []AttemptReset
	Checkpoints   map[string]CheckpointResult
	Explained     bool
	Correction    *Correction
	Corrections   []Correction
}

func (t TaskState) CurrentAttempts() []Attempt {
	current := []Attempt{}
	for _, attempt := range t.Attempts {
		if attempt.Cycle == t.AttemptCycle {
			current = append(current, attempt)
		}
	}
	return current
}

type Correction struct {
	Score     float64
	Reason    string
	TeacherID uint
	At        time.Time
}
type ScoreAdjustment struct {
	Delta     float64
	Factor    float64
	Reason    string
	TeacherID uint
	At        time.Time
}
type State struct {
	AssignmentID     string
	UserID           uint
	Tasks            map[string]*TaskState
	TotalAdjustments []ScoreAdjustment
	// Pre-policy exits stay in the attempt history without changing past grades.
	FocusLeaves int
}

func (s State) FocusExceeded() bool { return s.FocusLeaves > MaxFocusLeaves }

func (s *State) RecordLeave(attempt *Attempt, event FocusEvent) {
	attempt.FocusEvents = append(attempt.FocusEvents, event)
	s.FocusLeaves++
	if !s.FocusExceeded() {
		return
	}
	for _, task := range s.Tasks {
		for i := range task.Attempts {
			open := &task.Attempts[i]
			if open.SubmittedAt != nil {
				continue
			}
			open.Disqualified = true
			open.SubmittedAt = &event.LeftAt
			open.Result = &Result{}
			open.Answers = map[string]string{}
		}
	}
}

func (s State) AdjustedTotal(total float64) float64 {
	if s.FocusExceeded() {
		return 0
	}
	for _, adjustment := range s.TotalAdjustments {
		change := class.GradeAdjustment{Delta: adjustment.Delta, Factor: adjustment.Factor}
		total = math.Round(change.Apply(total, 100)*100) / 100
	}
	return total
}

type Assignment struct {
	ID, ClassroomID, CourseID, Version string
	TeacherID                          uint
	Open                               bool
	StartsAt                           time.Time
	Deadline                           *time.Time
	ClosedAt                           *time.Time
	CreatedAt                          time.Time
}

func (a Assignment) Active(now time.Time) bool {
	return a.Open && !now.Before(a.StartsAt) && (a.Deadline == nil || now.Before(*a.Deadline))
}
func (a Assignment) Final(now time.Time) bool {
	return !a.Open || a.Deadline != nil && !now.Before(*a.Deadline)
}
func (a Assignment) AppliesTo(joinedAt time.Time) bool {
	if joinedAt.IsZero() {
		return true
	}
	end := a.Deadline
	if !a.Open && a.ClosedAt != nil && (end == nil || a.ClosedAt.Before(*end)) {
		end = a.ClosedAt
	}
	return end == nil || end.After(joinedAt)
}
func TaskIDs(course string) []string {
	if course != "L1" && course != "L2" && course != "L3" {
		return nil
	}
	return []string{course + "-1", course + "-2", course + "-3", course + "-4"}
}
func (s *State) Task(id string) *TaskState {
	if s.Tasks == nil {
		s.Tasks = map[string]*TaskState{}
	}
	if s.Tasks[id] == nil {
		s.Tasks[id] = &TaskState{TaskID: id, Attempts: []Attempt{}, Checkpoints: map[string]CheckpointResult{}}
	}
	return s.Tasks[id]
}
func (s TaskState) Scores() (operations, independent, concepts, total float64) {
	operations = s.Checkpoints["O1"].Score(2) + s.Checkpoints["O2"].Score(3)
	for _, a := range s.Attempts {
		if a.Result != nil && a.Result.Score > independent+concepts {
			independent = a.Result.Independent
			concepts = a.Result.Concepts
		}
	}
	total = operations + independent + concepts
	if s.Correction != nil {
		total = s.Correction.Score
	}
	return
}
