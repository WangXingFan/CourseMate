package classroom

import (
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/learningview"
)

type QuizLessonResponse struct {
	Goal        string                `json:"goal"`
	Difficulty  string                `json:"difficulty"`
	PointID     string                `json:"pointId"`
	Formula     string                `json:"formula"`
	Fields      []QuizFieldResponse   `json:"fields"`
	ID          string                `json:"id"`
	Number      string                `json:"number"`
	Title       string                `json:"title"`
	Chapter     string                `json:"chapter"`
	Prompt      string                `json:"prompt"`
	Options     []string              `json:"options"`
	Answer      int                   `json:"answer"`
	Explanation string                `json:"explanation"`
	Followup    *QuizQuestionResponse `json:"followup" extensions:"x-nullable"`
}

type QuizLessonListResponse struct {
	Lessons []QuizLessonResponse `json:"lessons"`
}

// CreateQuizRequest creates a draft quiz for a classroom.
type CreateQuizRequest struct {
	Phase     string   `json:"phase" binding:"omitempty,oneof=pre_class in_class after_class" enums:"pre_class,in_class,after_class"`
	Title     string   `json:"title" binding:"required,max=120"`
	LessonIDs []string `json:"lessonIds" binding:"required,min=1,max=10,dive,required,max=64"`
}

// QuizQuestionResponse is the teacher view and includes the correct option.
type QuizQuestionResponse struct {
	Alignment    learningview.QuestionMapping `json:"alignment"`
	Formula      string                       `json:"formula"`
	Fields       []QuizFieldResponse          `json:"fields"`
	ID           string                       `json:"id"`
	Prompt       string                       `json:"prompt"`
	Options      []string                     `json:"options"`
	Answer       int                          `json:"answer"`
	LessonID     string                       `json:"lessonId"`
	ConceptID    string                       `json:"conceptId"`
	ConceptTitle string                       `json:"conceptTitle"`
	Explanation  string                       `json:"explanation"`
}

// QuizResponse is the teacher-facing quiz summary.
type QuizResponse struct {
	HasGoalBaseline bool                   `json:"hasGoalBaseline,omitempty"`
	StartsAt        *time.Time             `json:"startsAt" extensions:"x-nullable"`
	Deadline        *time.Time             `json:"deadline" extensions:"x-nullable"`
	Purpose         string                 `json:"purpose"`
	TargetCount     int                    `json:"targetCount"`
	ID              string                 `json:"id"`
	Title           string                 `json:"title"`
	Phase           string                 `json:"phase"`
	Status          string                 `json:"status"`
	Questions       []QuizQuestionResponse `json:"questions"`
	SubmissionCount int64                  `json:"submissionCount"`
	CreatedAt       time.Time              `json:"createdAt"`
	OpenedAt        *time.Time             `json:"openedAt"`
	ClosedAt        *time.Time             `json:"closedAt"`
	SourceQuizID    string                 `json:"sourceQuizId"`
}

// QuizListResponse is a teacher quiz list.
type QuizListResponse struct {
	Quizzes []QuizResponse `json:"quizzes"`
}

// QuizDataResponse wraps a single quiz.
type QuizDataResponse struct {
	Quiz QuizResponse `json:"quiz"`
}

// QuizSubmissionResponse is one student's submitted answer sheet.
type QuizSubmissionResponse struct {
	FieldAnswers map[string]map[string]string `json:"fieldAnswers"`
	StudentID    string                       `json:"studentId"`
	StudentName  string                       `json:"studentName"`
	Username     string                       `json:"username"`
	Answers      []int                        `json:"answers"`
	Score        int                          `json:"score"`
	SubmittedAt  time.Time                    `json:"submittedAt"`
}

// QuizQuestionStatisticsResponse aggregates the option distribution.
type QuizQuestionStatisticsResponse struct {
	Formula      string              `json:"formula"`
	Fields       []QuizFieldResponse `json:"fields"`
	ID           string              `json:"id"`
	Prompt       string              `json:"prompt"`
	Options      []string            `json:"options"`
	Answer       int                 `json:"answer"`
	OptionCounts []int               `json:"optionCounts"`
	CorrectCount int                 `json:"correctCount"`
	Explanation  string              `json:"explanation"`
	ConceptTitle string              `json:"conceptTitle"`
}

// QuizStatisticsResponse summarizes completion and correctness.
type QuizStatisticsResponse struct {
	StudentCount    int                              `json:"studentCount"`
	SubmissionCount int                              `json:"submissionCount"`
	AverageScore    float64                          `json:"averageScore"`
	Questions       []QuizQuestionStatisticsResponse `json:"questions"`
}

type GoalComparison struct {
	PointID    string     `json:"pointId"`
	Title      string     `json:"title"`
	Goal       string     `json:"goal"`
	StartAt    *time.Time `json:"startAt,omitempty"`
	EndAt      time.Time  `json:"endAt"`
	BeforeOnly int        `json:"beforeOnly"`
	AfterOnly  int        `json:"afterOnly"`
	Neither    int        `json:"neither"`
	Paired     int        `json:"paired"`
	BeforeRate float64    `json:"beforeRate"`
	AfterRate  float64    `json:"afterRate"`
}

// QuizReportResponse is the teacher statistics view.
type QuizReportResponse struct {
	GoalComparison *GoalComparison          `json:"goalComparison,omitempty"`
	Quiz           QuizResponse             `json:"quiz"`
	Students       []StudentResponse        `json:"students"`
	Submissions    []QuizSubmissionResponse `json:"submissions"`
	Missing        []StudentResponse        `json:"missing"`
	Statistics     QuizStatisticsResponse   `json:"statistics"`
	Comparison     *QuizComparisonResponse  `json:"comparison" extensions:"x-nullable"`
}

type QuizFieldResponse struct {
	ID       string  `json:"id"`
	Label    string  `json:"label"`
	Unit     string  `json:"unit"`
	Expected float64 `json:"expected"`
}

type StudentQuizFieldResponse struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Unit  string `json:"unit"`
}

// StudentQuizQuestionResponse never contains the correct option.
type StudentQuizQuestionResponse struct {
	Alignment learningview.QuestionMapping `json:"alignment"`
	Formula   string                       `json:"formula"`
	Fields    []StudentQuizFieldResponse   `json:"fields"`
	ID        string                       `json:"id"`
	Prompt    string                       `json:"prompt"`
	Options   []string                     `json:"options"`
}

// StudentQuizResponse is the student-facing quiz view.
type StudentQuizResponse struct {
	StartsAt     *time.Time                    `json:"startsAt" extensions:"x-nullable"`
	Deadline     *time.Time                    `json:"deadline" extensions:"x-nullable"`
	Purpose      string                        `json:"purpose"`
	SourceQuizID string                        `json:"sourceQuizId"`
	FieldAnswers map[string]map[string]string  `json:"fieldAnswers"`
	ID           string                        `json:"id"`
	Title        string                        `json:"title"`
	Phase        string                        `json:"phase"`
	Status       string                        `json:"status"`
	Questions    []StudentQuizQuestionResponse `json:"questions"`
	OpenedAt     *time.Time                    `json:"openedAt"`
	Submitted    bool                          `json:"submitted"`
	Answers      []int                         `json:"answers"`
}

// StudentQuizListResponse is the current classroom and its open quizzes.
type StudentQuizListResponse struct {
	ServerTime time.Time             `json:"serverTime"`
	Classroom  ClassroomResponse     `json:"classroom"`
	Quizzes    []StudentQuizResponse `json:"quizzes"`
}

// SubmitQuizRequest contains one option index per question.
type SubmitQuizRequest struct {
	FieldAnswers map[string]map[string]string `json:"fieldAnswers"`
	Answers      []int                        `json:"answers" binding:"required"`
}

// QuizSubmissionResultResponse confirms receipt without returning a grade.
type QuizSubmissionResultResponse struct {
	Submitted bool `json:"submitted"`
}
