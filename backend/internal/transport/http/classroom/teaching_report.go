package classroom

import (
	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/exports"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/learningview"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type TeachingReportStudent struct {
	Name     string                  `json:"name"`
	Username string                  `json:"username"`
	Evidence []learning.GoalEvidence `json:"evidence"`
}

type TeachingReportResponse struct {
	ClassroomName string                    `json:"classroomName"`
	Weights       learning.GoalWeights      `json:"weights"`
	Attainment    learning.Attainment       `json:"attainment"`
	Points        []exports.PointComparison `json:"points"`
	Students      []TeachingReportStudent   `json:"students"`
	Practices     []app.TeachingPractice    `json:"practices"`
}

// TeachingReport godoc
// @Summary Generate an attainment and teaching improvement report with supporting grades and paired practice
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param studentId query string false "Current student public ID. Omit to include the full class"
// @Param startAt query string false "Inclusive start time (RFC3339)"
// @Param endAt query string false "Exclusive end time (RFC3339)"
// @Success 200 {object} TeachingReportResponse
// @Failure 400,401,403,404,500 {object} response.Envelope
// @Router /classrooms/{id}/mastery/teaching-report [get]
func (h *Handler) TeachingReport(c *gin.Context) {
	period, ok := learningview.ParseMasteryPeriod(c)
	if !ok {
		return
	}
	report, practices, err := h.service.TeachingReport(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Query("studentId"), period)
	if err != nil {
		h.writeError(c, err)
		return
	}
	scores, err := exports.MasteryScores(report, "")
	if err != nil {
		h.writeError(c, err)
		return
	}
	students := make([]TeachingReportStudent, 0, len(report.Students))
	for _, st := range report.Students {
		students = append(students, TeachingReportStudent{Name: st.Name, Username: st.Username, Evidence: st.GoalEvidence})
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, TeachingReportResponse{ClassroomName: report.ClassroomName, Weights: report.Weights,
		Attainment: report.Attainment, Points: scores.Points, Students: students, Practices: practices})
}
