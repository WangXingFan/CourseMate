package classroom

import (
	"time"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/exports"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/learningview"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type CreateGoalArchiveRequest struct {
	Term  string `json:"term" binding:"required,max=64"`
	Title string `json:"title" binding:"required,max=120"`
}

type GoalArchiveHeader struct {
	ID            string     `json:"id"`
	ClassroomID   string     `json:"classroomId"`
	ClassroomName string     `json:"classroomName"`
	Term          string     `json:"term"`
	Title         string     `json:"title"`
	Rules         string     `json:"rules"`
	CreatedAt     time.Time  `json:"createdAt"`
	StartAt       *time.Time `json:"startAt,omitempty"`
	EndAt         *time.Time `json:"endAt,omitempty"`
	Roster        int        `json:"roster"`
}

type GoalArchiveListResponse struct {
	Archives []GoalArchiveHeader `json:"archives"`
}

type GoalArchiveMember struct {
	ID         string                  `json:"id"`
	Username   string                  `json:"username"`
	Name       string                  `json:"name"`
	Attainment learningview.Attainment `json:"attainment"`
	Rates      map[string]float64      `json:"rates"`
}

type GoalArchiveResponse struct {
	Header GoalArchiveHeader      `json:"header"`
	Report TeachingReportResponse `json:"report"`
	Roster []GoalArchiveMember    `json:"roster"`
}

func goalHeader(item app.GoalArchiveHeader) GoalArchiveHeader {
	header := GoalArchiveHeader{ID: item.ID, ClassroomID: item.ClassroomID, ClassroomName: item.ClassroomName,
		Term: item.Term, Title: item.Title, Rules: item.Rules, CreatedAt: item.CreatedAt, Roster: item.Roster}
	if !item.Period.StartAt.IsZero() {
		header.StartAt = &item.Period.StartAt
	}
	if !item.Period.EndAt.IsZero() {
		header.EndAt = &item.Period.EndAt
	}
	return header
}

func archiveResponse(item *app.GoalArchive) GoalArchiveResponse {
	report := TeachingReportResponse{ClassroomName: item.Header.ClassroomName, Weights: learningview.GoalWeights(item.Weights),
		Attainment: learningview.AttainmentResponse(item.Attainment), Practices: practiceResponses(item.Practices)}
	for _, p := range item.Points {
		report.Points = append(report.Points, PointComparison(p))
	}
	members := make([]GoalArchiveMember, 0, len(item.Students))
	for _, s := range item.Students {
		report.Students = append(report.Students, TeachingReportStudent{Name: s.Name, Username: s.Username, Evidence: learningview.GoalEvidenceResponse(s.Evidence)})
		members = append(members, GoalArchiveMember{ID: s.ID, Username: s.Username, Name: s.Name, Rates: s.Rates, Attainment: learningview.AttainmentResponse(s.Attainment)})
	}
	return GoalArchiveResponse{Header: goalHeader(item.Header), Report: report, Roster: members}
}

// ArchiveGoals godoc
// @Summary Freeze classroom scores, roster and objective evidence for an academic term
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param startAt query string false "Inclusive start time (RFC3339)"
// @Param endAt query string false "Exclusive end time (RFC3339)"
// @Param body body CreateGoalArchiveRequest true "Academic term and archive title"
// @Success 200 {object} GoalArchiveResponse
// @Failure 400,401,403,404,500 {object} response.Envelope
// @Router /classrooms/{id}/mastery/archives [post]
func (h *Handler) ArchiveGoals(c *gin.Context) {
	period, ok := learningview.ParseMasteryPeriod(c)
	if !ok {
		return
	}
	var input CreateGoalArchiveRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	if c.Query("studentId") != "" {
		response.InvalidQueryParam(c, "studentId")
		return
	}
	record, err := exports.ArchiveGoals(c.Request.Context(), h.service, middleware.MustUserID(c), c.Param("id"), input.Term, input.Title, period)
	if err != nil {
		h.writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, archiveResponse(record))
}

// GoalArchives godoc
// @Summary List saved term reports for a classroom
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Success 200 {object} GoalArchiveListResponse
// @Failure 401,403,404,500 {object} response.Envelope
// @Router /classrooms/{id}/mastery/archives [get]
func (h *Handler) GoalArchives(c *gin.Context) {
	items, err := h.service.GoalArchives(c.Request.Context(), middleware.MustUserID(c), c.Param("id"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	result := GoalArchiveListResponse{Archives: make([]GoalArchiveHeader, len(items))}
	for i, item := range items {
		result.Archives[i] = goalHeader(item)
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, result)
}

// GoalArchive godoc
// @Summary Read one original term report without recalculating live scores
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param archive_id path string true "Archive ID"
// @Success 200 {object} GoalArchiveResponse
// @Failure 401,403,404,500 {object} response.Envelope
// @Router /classrooms/{id}/mastery/archives/{archive_id} [get]
func (h *Handler) GoalArchive(c *gin.Context) {
	item, err := h.service.GoalArchive(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("archive_id"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, archiveResponse(item))
}
