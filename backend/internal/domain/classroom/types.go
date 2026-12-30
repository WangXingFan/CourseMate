package classroom

import "time"

type Classroom struct {
	ID           uint
	PublicID     string
	TeacherID    uint
	TeacherName  string
	Name         string
	Description  string
	AcademicTerm string
	CourseName   string
	Lab1Open     bool
	Lab2Open     bool
	Lab3Open     bool
	StudentCount int64
	ArchivedAt   *time.Time
	CreatedAt    time.Time
	JoinedAt     time.Time // Only populated for GetStudentClassroom.
}

// ReportEnd bounds account-level activity so a new class cannot change the old class's reports.
func (c Classroom) ReportEnd(end time.Time) time.Time {
	if c.ArchivedAt != nil && (end.IsZero() || c.ArchivedAt.Before(end)) {
		return *c.ArchivedAt
	}
	return end
}

type Student struct {
	ID          uint
	PublicID    string
	Username    string
	DisplayName string
	JoinedAt    time.Time
}

const (
	QuizPhasePreClass   = "pre_class"
	QuizPhaseInClass    = "in_class"
	QuizPhaseAfterClass = "after_class"

	QuizStatusDraft  = "draft"
	QuizStatusOpen   = "open"
	QuizStatusClosed = "closed"
)

// QuizQuestion is stored as JSON on the quiz record. Answer is the zero-based
// index of the correct option and is never exposed to students.
type QuizQuestion struct {
	ID           string
	LessonID     string
	ConceptID    string
	ConceptTitle string
	Explanation  string
	Followup     *QuizQuestion
	Prompt       string
	Options      []string
	Answer       int
	Formula      string
	Fields       []QuizField
}

// QuizLesson describes a course lesson whose preview question can be assigned.
type QuizField struct {
	ID       string
	Label    string
	Unit     string
	Expected float64
}

type QuizLesson struct {
	Goal, Difficulty, PointID string
	Formula                   string
	Fields                    []QuizField
	ID                        string
	Number                    string
	Title                     string
	Chapter                   string
	Prompt                    string
	Options                   []string
	Answer                    int
	Explanation               string
	Followup                  *QuizQuestion
}

type Quiz struct {
	GoalBaseline     *GoalBaseline
	StartsAt         *time.Time
	Deadline         *time.Time
	Purpose          string
	TargetStudentIDs []uint
	ID               uint
	PublicID         string
	ClassroomID      uint
	TeacherID        uint
	Title            string
	SourceQuizID     string
	Phase            string
	Status           string
	Questions        []QuizQuestion
	CreatedAt        time.Time
	OpenedAt         *time.Time
	ClosedAt         *time.Time
	SubmissionCount  int64
	Submitted        bool
	Score            int
	FieldAnswers     map[string]map[string]string
	Answers          []int
}

// AnswerStatus keeps the teacher's publication state separate from the answer window.
func (q Quiz) AnswerStatus(now time.Time) string {
	if q.Status != QuizStatusOpen {
		return q.Status
	}
	if q.StartsAt != nil && now.Before(*q.StartsAt) {
		return "scheduled"
	}
	if q.Deadline != nil && !now.Before(*q.Deadline) {
		return QuizStatusClosed
	}
	return QuizStatusOpen
}

func (q Quiz) AssignedTo(studentID uint) bool {
	if q.Purpose != "remediation" {
		return true
	}
	for _, id := range q.TargetStudentIDs {
		if id == studentID {
			return true
		}
	}
	return false
}

type QuizSubmission struct {
	ID              uint
	QuizID          uint
	StudentID       uint
	StudentPublicID string
	StudentName     string
	Username        string
	FieldAnswers    map[string]map[string]string
	Answers         []int
	Score           int
	SubmittedAt     time.Time
}
