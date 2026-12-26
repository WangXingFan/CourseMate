package labassessment

import (
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/learningview"
	"reflect"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
)

type LabAssignmentResponse struct {
	PendingTaskID string     `json:"pendingTaskId,omitempty"`
	InProgress    bool       `json:"inProgress,omitempty"`
	ID            string     `json:"id"`
	ClassroomID   string     `json:"classroomId"`
	CourseID      string     `json:"courseId"`
	Version       string     `json:"version"`
	Open          bool       `json:"open"`
	Active        bool       `json:"active"`
	StartsAt      time.Time  `json:"startsAt"`
	Deadline      *time.Time `json:"deadline" extensions:"x-nullable"`
}
type LabAssignmentsResponse struct {
	Items []LabAssignmentResponse `json:"items"`
}
type LabOptionResponse struct {
	ID    string `json:"id"`
	Label string `json:"label"`
}
type LabFieldResponse struct {
	Alignment learningview.QuestionMapping `json:"alignment"`
	ID        string                       `json:"id"`
	Label     string                       `json:"label"`
	Unit      string                       `json:"unit"`
	Points    *float64                     `json:"points,omitempty"`
	Kind      string                       `json:"kind"`
	Options   []LabOptionResponse          `json:"options"`
}
type LabPointResponse struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}
type LabObservationResponse struct {
	ID     string             `json:"id"`
	Input  []LabPointResponse `json:"input"`
	Output []LabPointResponse `json:"output"`
}
type LabPaperResponse struct {
	ReferenceTarget *float64                 `json:"referenceTarget,omitempty"`
	TaskID          string                   `json:"taskId"`
	Title           string                   `json:"title"`
	Prompt          string                   `json:"prompt"`
	Formula         string                   `json:"formula"`
	Fields          []LabFieldResponse       `json:"fields"`
	Reference       []LabPointResponse       `json:"reference"`
	Observations    []LabObservationResponse `json:"observations,omitempty"`
}
type LabFieldResultResponse struct {
	ID          string   `json:"id"`
	Submitted   string   `json:"submitted"`
	Correct     bool     `json:"correct"`
	Points      *float64 `json:"points,omitempty"`
	Maximum     *float64 `json:"maximum,omitempty"`
	Expected    string   `json:"expected,omitempty"`
	Explanation string   `json:"explanation,omitempty"`
}
type LabResultResponse struct {
	Score       *float64                 `json:"score,omitempty"`
	Independent *float64                 `json:"independent,omitempty"`
	Concepts    *float64                 `json:"concepts,omitempty"`
	Fields      []LabFieldResultResponse `json:"fields"`
}
type LabAttemptResponse struct {
	ID               string                        `json:"id"`
	Cycle            int                           `json:"cycle"`
	Paper            LabPaperResponse              `json:"paper"`
	QuestionIndex    int                           `json:"questionIndex"`
	QuestionTotal    int                           `json:"questionTotal"`
	StartedAt        time.Time                     `json:"startedAt"`
	SubmittedAt      *time.Time                    `json:"submittedAt" extensions:"x-nullable"`
	Answers          map[string]string             `json:"answers"`
	Result           *LabResultResponse            `json:"result" extensions:"x-nullable"`
	Disqualified     bool                          `json:"disqualified,omitempty"`
	FocusCount       int                           `json:"focusCount,omitempty"`
	FocusSeconds     int64                         `json:"focusSeconds,omitempty"`
	FocusEvents      []LabFocusEventResponse       `json:"focusEvents,omitempty"`
	QuestionActivity []LabQuestionActivityResponse `json:"questionActivity,omitempty"`
	OralReviews      []LabOralReviewResponse       `json:"oralReviews,omitempty"`
	Reset            bool                          `json:"reset,omitempty"`
}
type LabQuestionActivityResponse struct {
	FieldID      string                  `json:"fieldId"`
	FirstSavedAt time.Time               `json:"firstSavedAt"`
	LastEditedAt *time.Time              `json:"lastEditedAt,omitempty"`
	Interaction  *LabQuestionInteraction `json:"interaction,omitempty"`
}
type LabOralQuestionResponse struct {
	Kind      string `json:"kind" enums:"predict,explain,operate"`
	FieldID   string `json:"fieldId"`
	Prompt    string `json:"prompt"`
	Reference string `json:"reference"`
	Criteria  string `json:"criteria"`
}
type LabOralQuestionsResponse struct {
	Attempts map[string][]LabOralQuestionResponse `json:"attempts"`
}
type LabOralReviewRequest struct {
	TaskID    string `json:"taskId" binding:"required"`
	AttemptID string `json:"attemptId" binding:"required"`
	Kind      string `json:"kind" binding:"required" enums:"predict,explain,operate"`
	Outcome   string `json:"outcome" binding:"required" enums:"passed,partial,failed"`
}
type LabOralReviewResponse struct {
	Question LabOralQuestionResponse `json:"question"`
	Outcome  string                  `json:"outcome" enums:"passed,partial,failed"`
	At       time.Time               `json:"at"`
}

func oralReviewView(r domain.OralReview) LabOralReviewResponse {
	return LabOralReviewResponse{Question: LabOralQuestionResponse(r.Question), Outcome: r.Outcome, At: r.At}
}

type LabQuestionInteraction struct {
	InputCount  int   `json:"inputCount" binding:"min=0"`
	InputSpanMs int64 `json:"inputSpanMs" binding:"min=0"`
	SaveDelayMs int64 `json:"saveDelayMs" binding:"min=0"`
	WebDriver   bool  `json:"webDriver"`
	Untrusted   bool  `json:"untrusted"`
}
type LabQuestionResponse struct {
	Index    int              `json:"index"`
	Total    int              `json:"total"`
	Paper    LabPaperResponse `json:"paper"`
	Answered bool             `json:"answered"`
	Answer   string           `json:"answer"`
}
type LabFocusEventResponse struct {
	LeftAt          time.Time  `json:"leftAt"`
	ReturnedAt      *time.Time `json:"returnedAt" extensions:"x-nullable"`
	DurationSeconds int64      `json:"durationSeconds"`
}
type LabAttemptResetResponse struct {
	Cycle int       `json:"cycle"`
	At    time.Time `json:"at"`
}
type LabCheckpointResponse struct {
	ResultPaper *LabPaperResponse  `json:"resultPaper,omitempty"`
	ID          string             `json:"id"`
	Paper       LabPaperResponse   `json:"paper"`
	Maximum     *float64           `json:"maximum,omitempty"`
	Passed      bool               `json:"passed"`
	Answers     map[string]string  `json:"answers"`
	Result      *LabResultResponse `json:"result" extensions:"x-nullable"`
}
type LabCorrectionResponse struct {
	Score  float64   `json:"score"`
	Reason string    `json:"reason"`
	At     time.Time `json:"at"`
}
type LabScoreAdjustmentResponse struct {
	Delta  float64   `json:"delta"`
	Factor float64   `json:"factor,omitempty"`
	Reason string    `json:"reason"`
	At     time.Time `json:"at"`
}
type LabTaskResponse struct {
	Status        string                    `json:"status"`
	ID            string                    `json:"id"`
	Title         string                    `json:"title"`
	Operations    *float64                  `json:"operations,omitempty"`
	Independent   *float64                  `json:"independent,omitempty"`
	Concepts      *float64                  `json:"concepts,omitempty"`
	Total         *float64                  `json:"total,omitempty"`
	Explained     bool                      `json:"explained"`
	Remaining     int                       `json:"remaining"`
	Attempts      []LabAttemptResponse      `json:"attempts"`
	AttemptResets []LabAttemptResetResponse `json:"attemptResets,omitempty"`
	Checkpoints   []LabCheckpointResponse   `json:"checkpoints"`
	Corrections   []LabCorrectionResponse   `json:"corrections,omitempty"`
}
type LabAssessmentResponse struct {
	Assignment    LabAssignmentResponse        `json:"assignment"`
	FocusLeaves   int                          `json:"focusLeaves"`
	FocusLimit    int                          `json:"focusLimit"`
	FocusExceeded bool                         `json:"focusExceeded"`
	Tasks         []LabTaskResponse            `json:"tasks"`
	Total         *float64                     `json:"total,omitempty"`
	Adjustments   []LabScoreAdjustmentResponse `json:"adjustments,omitempty"`
}
type LabStudentGradeResponse struct {
	ID       string                `json:"id"`
	Name     string                `json:"name"`
	Username string                `json:"username"`
	Grade    LabAssessmentResponse `json:"grade"`
}
type LabReportResponse struct {
	Assignment LabAssignmentResponse     `json:"assignment"`
	Students   []LabStudentGradeResponse `json:"students"`
}
type LabPreviewResponse struct {
	Paper  LabPaperResponse  `json:"paper"`
	Result LabResultResponse `json:"result"`
}
type LabPublishRequest struct {
	CourseID string     `json:"courseId" binding:"required"`
	StartsAt time.Time  `json:"startsAt"`
	Deadline *time.Time `json:"deadline"`
}
type LabOpenRequest struct {
	Open *bool `json:"open" binding:"required"`
}
type LabAnswersRequest struct {
	Answers      map[string]string `json:"answers" binding:"required"`
	RequestID    string            `json:"requestId"`
	ConfirmBlank bool              `json:"confirmBlank"`
}
type LabQuestionRequest struct {
	Index       int                     `json:"index" binding:"min=0"`
	Answer      string                  `json:"answer"`
	Interaction *LabQuestionInteraction `json:"interaction,omitempty"`
}
type LabFocusRequest struct {
	EventID string `json:"eventId" binding:"required"`
	Phase   string `json:"phase" binding:"required"`
}
type LabCorrectionRequest struct {
	Score  *float64 `json:"score" binding:"required"`
	Reason string   `json:"reason" binding:"required"`
}
type LabGradeAdjustmentRequest struct {
	Delta  float64 `json:"delta,omitempty"`
	Factor float64 `json:"factor,omitempty"`
	Reason string  `json:"reason" binding:"required"`
}
type LabUpdatedResponse struct {
	Updated bool `json:"updated"`
}

func assignmentView(a domain.Assignment) LabAssignmentResponse {
	return LabAssignmentResponse{ID: a.ID, ClassroomID: a.ClassroomID, CourseID: a.CourseID, Version: a.Version, Open: a.Open, Active: a.Active(time.Now()), StartsAt: a.StartsAt, Deadline: a.Deadline}
}
func paperView(p domain.Paper, teacher bool) LabPaperResponse {
	out := LabPaperResponse{TaskID: p.TaskID, Title: p.Title, Prompt: p.Prompt, Formula: p.Formula, Fields: []LabFieldResponse{}, Reference: []LabPointResponse{}}
	for _, f := range p.Fields {
		field := LabFieldResponse{Alignment: learningview.QuestionMapping(learning.LabAlignment(p.TaskID, f.ID)), ID: f.ID, Label: f.Label, Unit: f.Unit, Kind: f.Kind, Options: []LabOptionResponse{}}
		if teacher {
			field.Points = &f.Points
		}
		for _, o := range f.Options {
			field.Options = append(field.Options, LabOptionResponse{ID: o.ID, Label: o.Label})
		}
		out.Fields = append(out.Fields, field)
	}
	for _, pt := range p.Reference {
		out.Reference = append(out.Reference, LabPointResponse{X: pt.X, Y: pt.Y})
	}
	for _, observation := range p.Observations {
		view := LabObservationResponse{ID: observation.ID, Input: []LabPointResponse{}, Output: []LabPointResponse{}}
		for _, pt := range observation.Input {
			view.Input = append(view.Input, LabPointResponse{X: pt.X, Y: pt.Y})
		}
		for _, pt := range observation.Output {
			view.Output = append(view.Output, LabPointResponse{X: pt.X, Y: pt.Y})
		}
		out.Observations = append(out.Observations, view)
	}
	return out
}
func resultView(r domain.Result, reveal, teacher bool) LabResultResponse {
	out := LabResultResponse{Fields: []LabFieldResultResponse{}}
	if teacher {
		out.Score = &r.Score
		out.Independent = &r.Independent
		out.Concepts = &r.Concepts
	}
	for _, f := range r.Fields {
		item := LabFieldResultResponse{ID: f.ID, Submitted: f.Submitted, Correct: f.Correct}
		if teacher {
			item.Points = &f.Points
			item.Maximum = &f.Maximum
		}
		if reveal {
			item.Expected = f.Expected
			item.Explanation = f.Explanation
		}
		out.Fields = append(out.Fields, item)
	}
	return out
}
func assessmentView(a domain.Assignment, s domain.State, teacher bool, checkpoints map[string][]domain.Checkpoint) LabAssessmentResponse {
	out := LabAssessmentResponse{
		Assignment: assignmentView(a), Tasks: []LabTaskResponse{},
		FocusLeaves: s.FocusLeaves, FocusLimit: domain.MaxFocusLeaves, FocusExceeded: s.FocusExceeded(),
	}
	if teacher {
		out.Total = new(float64)
		for _, adjustment := range s.TotalAdjustments {
			out.Adjustments = append(out.Adjustments, LabScoreAdjustmentResponse{Delta: adjustment.Delta, Factor: adjustment.Factor, Reason: adjustment.Reason, At: adjustment.At})
		}
	}
	for _, id := range domain.TaskIDs(a.CourseID) {
		t := s.Task(id)
		currentAttempts := t.CurrentAttempts()
		reveal := teacher || t.Explained || len(currentAttempts) == 2 && currentAttempts[1].SubmittedAt != nil
		row := LabTaskResponse{ID: id, Title: domain.Titles[id], Explained: reveal, Remaining: 2 - len(currentAttempts), Attempts: []LabAttemptResponse{}, AttemptResets: []LabAttemptResetResponse{}, Checkpoints: []LabCheckpointResponse{}, Corrections: []LabCorrectionResponse{}}
		row.Status = "awaiting"
		for _, at := range currentAttempts {
			if at.SubmittedAt != nil {
				row.Status = "graded"
			}
		}
		if row.Status == "awaiting" && a.Final(time.Now()) {
			row.Status = "missing"
		}
		if t.Explained || out.FocusExceeded {
			row.Remaining = 0
		}
		attempts := currentAttempts
		if teacher {
			attempts = t.Attempts
			for _, reset := range t.AttemptResets {
				row.AttemptResets = append(row.AttemptResets, LabAttemptResetResponse{Cycle: reset.Cycle, At: reset.At})
			}
		}
		for _, at := range attempts {
			paper := at.Paper
			if !teacher && !reveal && (at.SubmittedAt == nil || at.Disqualified) {
				paper = domain.Paper{TaskID: at.Paper.TaskID, Title: at.Paper.Title, Fields: []domain.Field{}, Reference: []domain.Point{}}
			}
			answers := at.Answers
			if at.SubmittedAt == nil && at.DraftAnswers != nil {
				answers = at.DraftAnswers
			}
			v := LabAttemptResponse{ID: at.ID, Cycle: at.Cycle, Paper: paperView(paper, teacher), QuestionIndex: len(at.DraftAnswers), QuestionTotal: len(at.Paper.Fields), StartedAt: at.StartedAt, SubmittedAt: at.SubmittedAt, Answers: answers, Disqualified: at.Disqualified, Reset: at.Reset}
			if v.Answers == nil {
				v.Answers = map[string]string{}
			}
			if teacher {
				for _, review := range at.OralReviews {
					v.OralReviews = append(v.OralReviews, oralReviewView(review))
				}
				for _, field := range at.Paper.Fields {
					if activity, ok := at.QuestionActivity[field.ID]; ok {
						v.QuestionActivity = append(v.QuestionActivity, LabQuestionActivityResponse{
							FieldID: field.ID, FirstSavedAt: activity.FirstSavedAt, LastEditedAt: activity.LastEditedAt,
							Interaction: (*LabQuestionInteraction)(activity.Interaction),
						})
					}
				}
				v.FocusCount = len(at.FocusEvents)
				v.FocusEvents = []LabFocusEventResponse{}
				for _, event := range at.FocusEvents {
					end := time.Now().UTC()
					if event.ReturnedAt != nil {
						end = *event.ReturnedAt
					}
					seconds := int64(end.Sub(event.LeftAt).Seconds())
					if seconds < 0 {
						seconds = 0
					}
					v.FocusSeconds += seconds
					v.FocusEvents = append(v.FocusEvents, LabFocusEventResponse{LeftAt: event.LeftAt, ReturnedAt: event.ReturnedAt, DurationSeconds: seconds})
				}
			}
			if at.Result != nil {
				r := resultView(*at.Result, reveal, teacher)
				v.Result = &r
			}
			row.Attempts = append(row.Attempts, v)
		}
		for index, p := range checkpoints[id] {
			key := "O1"
			if index == 1 {
				key = "O2"
			}
			saved, exists := t.Checkpoints[key]
			v := LabCheckpointResponse{ID: key, Paper: paperView(p.Paper, teacher), Passed: saved.Passed, Answers: map[string]string{}}
			if teacher {
				v.Maximum = &p.Maximum
			}
			if exists {
				gradedPaper := paperView(saved.GradedPaper(p.Paper, index), teacher)
				if saved.Passed || reflect.DeepEqual(gradedPaper, v.Paper) {
					v.Paper = gradedPaper
					for _, field := range gradedPaper.Fields {
						if answer, ok := saved.Answers[field.ID]; ok {
							v.Answers[field.ID] = answer
						}
					}
				} else {
					v.ResultPaper = &gradedPaper
				}
				r := resultView(saved.Result, true, teacher)
				v.Result = &r
			}
			row.Checkpoints = append(row.Checkpoints, v)
		}
		if teacher {
			o, i, c, total := t.Scores()
			row.Operations, row.Independent, row.Concepts, row.Total = &o, &i, &c, &total
			*out.Total += total
			for _, correction := range t.Corrections {
				row.Corrections = append(row.Corrections, LabCorrectionResponse{Score: correction.Score, Reason: correction.Reason, At: correction.At})
			}
		}
		out.Tasks = append(out.Tasks, row)
	}
	if teacher {
		*out.Total = s.AdjustedTotal(*out.Total)
	}
	return out
}

func questionView(attempt domain.Attempt, index int) (LabPaperResponse, string, bool, error) {
	if index < 0 || index >= len(attempt.Paper.Fields) || index > len(attempt.DraftAnswers) {
		return LabPaperResponse{}, "", false, domain.ErrConflict
	}
	paper := attempt.Paper
	paper.Fields = []domain.Field{attempt.Paper.Fields[index]}
	paper.Reference = paper.QuestionReference(paper.Fields[0].ID)
	answer, answered := attempt.DraftAnswers[paper.Fields[0].ID]
	paper, answer = paper.QuestionInHz(answer)
	out := paperView(paper, false)
	if paper.TaskID == "L3-4" && len(paper.Reference) > 0 {
		target := paper.Parameters["rho"]
		out.ReferenceTarget = &target
		if out.Fields[0].ID == "lower" {
			out.Fields[0].Label = "临界脉宽（峰值刚好达到阈值，近似读数）"
		}
	}
	return out, answer, answered, nil
}
