package classroom

import (
	"errors"
	"mime"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/exports"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/learningview"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type ClassroomMasteryStudentResponse struct {
	Statuses       []string                                   `json:"statuses"`
	Attainment     learningview.Attainment                    `json:"attainment"`
	GoalEvidence   []learningview.GoalEvidence                `json:"goalEvidence"`
	ID             string                                     `json:"id"`
	Name           string                                     `json:"name"`
	Username       string                                     `json:"username"`
	Counts         learningview.LearningMasteryCountsResponse `json:"counts"`
	WeakConceptIDs []string                                   `json:"weakConceptIds"`
}
type ClassroomMasteryConceptResponse struct {
	Concept    learningview.LearningMasteryConceptResponse `json:"concept"`
	Assessed   int                                         `json:"assessed"`
	Weak       int                                         `json:"weak"`
	Developing int                                         `json:"developing"`
	Secure     int                                         `json:"secure"`
}
type ClassroomMasteryResponse struct {
	Weights        learningview.GoalWeights          `json:"weights"`
	CanEditWeights bool                              `json:"canEditWeights"`
	Attainment     learningview.Attainment           `json:"attainment"`
	ClassroomID    string                            `json:"classroomId"`
	Students       []ClassroomMasteryStudentResponse `json:"students"`
	Concepts       []ClassroomMasteryConceptResponse `json:"concepts"`
}

// UpdateGoalWeights godoc
// @Summary Set the three objective weights for an owned class
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param body body learningview.GoalWeights true "Whole percentages totaling 100 and current version"
// @Success 200 {object} learningview.GoalWeights
// @Failure 400,403,404,409,500 {object} response.Envelope
// @Router /classrooms/{id}/mastery/weights [put]
func (h *Handler) UpdateGoalWeights(c *gin.Context) {
	var w learningview.GoalWeights
	if err := c.ShouldBindJSON(&w); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	err := h.service.SetGoalWeights(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), domain.GoalWeights(w))
	if errors.Is(err, app.ErrGoalWeightsConflict) {
		response.ErrorFrom(c, 409, app.ErrInvalid)
		return
	}
	if err != nil {
		h.writeError(c, err)
		return
	}
	w.Version++
	response.Success(c, w)
}

// MasteryReport godoc
// @Summary Read the classroom's knowledge gaps and student summaries
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param startAt query string false "Inclusive start time (RFC3339); omitted for all history"
// @Param endAt query string false "Exclusive end time (RFC3339); omitted for no end limit"
// @Success 200 {object} ClassroomMasteryResponse
// @Failure 400 {object} response.Envelope
// @Failure 401 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Router /classrooms/{id}/mastery [get]
func (h *Handler) MasteryReport(c *gin.Context) {
	period, ok := learningview.ParseMasteryPeriod(c)
	if !ok {
		return
	}
	item, err := h.service.MasteryReport(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), period)
	if err != nil {
		h.writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, masteryReportResponse(item))
}

// PointScores godoc
// @Summary Read the knowledge point figures used in the classroom score workbook
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param studentId query string false "Current student public ID. Omit to include the full class"
// @Param startAt query string false "Inclusive start time (RFC3339)"
// @Param endAt query string false "Exclusive end time (RFC3339)"
// @Success 200 {object} PointScoreReport
// @Failure 400,401,403,404,500 {object} response.Envelope
// @Router /classrooms/{id}/mastery/point-scores [get]
func (h *Handler) PointScores(c *gin.Context) {
	period, ok := learningview.ParseMasteryPeriod(c)
	if !ok {
		return
	}
	report, err := h.service.MasteryReport(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), period)
	if err != nil {
		h.writeError(c, err)
		return
	}
	scores, err := exports.MasteryScores(report, c.Query("studentId"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, pointScoreResponse(scores))
}

// ExportMastery godoc
// @Summary Export knowledge point scores and chart data for the class or one current student
// @Tags classrooms
// @Produce application/octet-stream
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param studentId query string false "Current student public ID. Omit to include the full class"
// @Param startAt query string false "Inclusive start time (RFC3339)"
// @Param endAt query string false "Exclusive end time (RFC3339)"
// @Success 200 {file} binary
// @Failure 400,401,403,404,500 {object} response.Envelope
// @Router /classrooms/{id}/mastery/export [get]
func (h *Handler) ExportMastery(c *gin.Context) {
	period, ok := learningview.ParseMasteryPeriod(c)
	if !ok {
		return
	}
	report, err := h.service.MasteryReport(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), period)
	if err != nil {
		h.writeError(c, err)
		return
	}
	file, err := exports.MasteryWorkbook(report, period, c.Query("studentId"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": file.Name}))
	c.Data(200, file.ContentType, file.Data)
}

// StudentMastery godoc
// @Summary Read mastery for a current student in an authorized classroom
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param student_id path string true "Student public ID"
// @Param startAt query string false "Inclusive start time (RFC3339); omitted for all history"
// @Param endAt query string false "Exclusive end time (RFC3339); omitted for no end limit"
// @Success 200 {object} learningview.LearningMasteryResponse
// @Failure 400 {object} response.Envelope
// @Failure 401 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Router /classrooms/{id}/students/{student_id}/mastery [get]
func (h *Handler) StudentMastery(c *gin.Context) {
	period, ok := learningview.ParseMasteryPeriod(c)
	if !ok {
		return
	}
	item, err := h.service.StudentMastery(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("student_id"), period)
	if err != nil {
		h.writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, learningview.MasteryResponse(item))
}

func masteryReportResponse(item *app.MasteryReport) ClassroomMasteryResponse {
	result := ClassroomMasteryResponse{Weights: learningview.GoalWeights(item.Weights), CanEditWeights: item.CanEditWeights, Attainment: learningview.AttainmentResponse(item.Attainment), ClassroomID: item.ClassroomID, Students: []ClassroomMasteryStudentResponse{}, Concepts: []ClassroomMasteryConceptResponse{}}
	for _, s := range item.Students {
		result.Students = append(result.Students, ClassroomMasteryStudentResponse{Statuses: s.Statuses, Attainment: learningview.AttainmentResponse(s.Attainment), GoalEvidence: learningview.GoalEvidenceResponse(s.GoalEvidence), ID: s.ID, Name: s.Name, Username: s.Username, Counts: learningview.MasteryCountsResponse(s.Counts), WeakConceptIDs: s.WeakConceptIDs})
	}
	for _, q := range item.Concepts {
		result.Concepts = append(result.Concepts, ClassroomMasteryConceptResponse{Concept: learningview.MasteryConceptResponse(q.Concept), Assessed: q.Assessed, Weak: q.Weak, Developing: q.Developing, Secure: q.Secure})
	}
	return result
}
