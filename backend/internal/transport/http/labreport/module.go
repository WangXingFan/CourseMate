package labreport

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/labreport"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type LabReportOptions struct {
	Project        string `json:"project" binding:"required,max=100"`
	ExperimentType string `json:"experimentType" binding:"max=60"`
	Teacher        string `json:"teacher" binding:"max=100"`
	Date           string `json:"date" binding:"required,max=10"`
	Classroom      string `json:"classroom" binding:"max=100"`
	Major          string `json:"major" binding:"max=60"`
	Location       string `json:"location" binding:"max=80"`
	Problems       string `json:"problems" binding:"max=6000"`
	Summary        string `json:"summary" binding:"max=6000"`
	Appendix       bool   `json:"appendix"`
}
type LabReportSnapshot struct {
	Source   string           `json:"source,omitempty" enums:"export"`
	CourseID string           `json:"courseId" binding:"required,oneof=L1 L2 L3"`
	Locale   string           `json:"locale" binding:"required,oneof=zh-CN en-US"`
	Document string           `json:"document" binding:"required"`
	Options  LabReportOptions `json:"options" binding:"required"`
	Content  string           `json:"content" binding:"required"`
	Charts   string           `json:"charts" binding:"required"`
	Images   []string         `json:"images"`
}
type LabReportReviewResponse struct {
	ID            string             `json:"id"`
	CourseID      string             `json:"courseId"`
	ClassroomID   string             `json:"classroomId"`
	StudentName   string             `json:"studentName"`
	StudentNumber string             `json:"studentNumber"`
	Project       string             `json:"project"`
	Status        string             `json:"status"`
	Failure       string             `json:"failure"`
	Comment       string             `json:"comment"`
	AIComment     string             `json:"aiComment"`
	TeacherEdited bool               `json:"teacherEdited"`
	Revision      uint64             `json:"revision"`
	CreatedAt     time.Time          `json:"createdAt"`
	UpdatedAt     time.Time          `json:"updatedAt"`
	Snapshot      *LabReportSnapshot `json:"snapshot,omitempty"`
}
type LabReportReviewsResponse struct {
	Items []LabReportReviewResponse `json:"items"`
}
type LabReportCommentRequest struct {
	Revision uint64 `json:"revision" binding:"required"`
	Comment  string `json:"comment" binding:"required,max=2000"`
}
type Module struct{ service *app.Service }

func NewModule(s *app.Service) *Module { return &Module{s} }
func (m *Module) RegisterRoutes(g *gin.RouterGroup) {
	g.POST("/learning/lab-reports", m.Create)
	g.GET("/learning/lab-reports", m.List)
	g.GET("/learning/lab-reports/:report_id", m.Read)
	g.GET("/classrooms/:id/lab-reports", m.List)
	g.GET("/classrooms/:id/lab-reports/:report_id", m.Read)
	g.PATCH("/classrooms/:id/lab-reports/:report_id/comment", m.Comment)
}
func fail(c *gin.Context, err error) {
	status := 500
	switch {
	case errors.Is(err, domain.ErrInvalid):
		status = 400
	case errors.Is(err, domain.ErrForbidden):
		status = 403
	case errors.Is(err, domain.ErrNotFound):
		status = 404
	case errors.Is(err, domain.ErrConflict):
		status = 409
	}
	if status == 500 {
		slog.ErrorContext(c.Request.Context(), "lab report request failed", "path", c.FullPath(), "error", err)
	}
	response.ErrorFrom(c, status, err)
}
func view(r domain.Report) (LabReportReviewResponse, error) {
	v := LabReportReviewResponse{ID: r.ID, CourseID: r.CourseID, ClassroomID: r.ClassroomID, StudentName: r.StudentName, StudentNumber: r.StudentNumber, Project: r.Project, Status: r.Status, Failure: r.Failure, Comment: r.AIComment, AIComment: r.AIComment, TeacherEdited: r.TeacherComment != nil, Revision: r.Revision, CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt}
	if r.TeacherComment != nil {
		v.Comment = *r.TeacherComment
	}
	if r.Snapshot != "" {
		v.Snapshot = &LabReportSnapshot{}
		if err := json.Unmarshal([]byte(r.Snapshot), v.Snapshot); err != nil {
			return v, err
		}
	}
	return v, nil
}
func send(c *gin.Context, r domain.Report, err error) {
	c.Header("Cache-Control", "no-store")
	if err != nil {
		fail(c, err)
		return
	}
	v, err := view(r)
	if err != nil {
		fail(c, err)
		return
	}
	response.Success(c, v)
}

// Create godoc
// @Summary Save an immutable report snapshot and generate or reuse its AI review
// @Tags learning
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param body body LabReportSnapshot true "Complete rendered report and evidence"
// @Success 200 {object} LabReportReviewResponse
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Router /learning/lab-reports [post]
func (m *Module) Create(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 24*1024*1024)
	var in LabReportSnapshot
	if err := c.ShouldBindJSON(&in); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	raw, err := json.Marshal(in)
	if err != nil {
		fail(c, err)
		return
	}
	r, err := m.service.Create(c.Request.Context(), middleware.MustUserID(c), string(raw))
	send(c, r, err)
}

// List godoc
// @Summary List personal or classroom report snapshots, newest first
// @Tags learning
// @Produce json
// @Security BearerAuth
// @Param id path string false "Owned classroom ID (teacher route)"
// @Param offset query int false "Pagination offset, page size 30"
// @Param search query string false "Student name or number"
// @Param courseId query string false "L1, L2 or L3"
// @Param unreviewed query bool false "Only reports without teacher feedback"
// @Success 200 {object} LabReportReviewsResponse
// @Failure 403 {object} response.Envelope
// @Router /learning/lab-reports [get]
// @Router /classrooms/{id}/lab-reports [get]
func (m *Module) List(c *gin.Context) {
	offset, _ := strconv.Atoi(c.Query("offset"))
	if offset < 0 {
		offset = 0
	}
	rows, err := m.service.List(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), offset, domain.ListFilter{Search: c.Query("search"), CourseID: c.Query("courseId"), Unreviewed: c.Query("unreviewed") == "true"})
	if err != nil {
		fail(c, err)
		return
	}
	v := LabReportReviewsResponse{Items: []LabReportReviewResponse{}}
	for _, row := range rows {
		item, err := view(row)
		if err != nil {
			fail(c, err)
			return
		}
		v.Items = append(v.Items, item)
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, v)
}

// Read godoc
// @Summary Read a report snapshot and its current review
// @Tags learning
// @Produce json
// @Security BearerAuth
// @Param id path string false "Owned classroom ID (teacher route)"
// @Param report_id path string true "Report ID"
// @Success 200 {object} LabReportReviewResponse
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Router /learning/lab-reports/{report_id} [get]
// @Router /classrooms/{id}/lab-reports/{report_id} [get]
func (m *Module) Read(c *gin.Context) {
	r, err := m.service.Read(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("report_id"))
	send(c, r, err)
}

// Comment godoc
// @Summary Edit the review of a report belonging to an owned classroom
// @Tags learning
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Owned classroom ID"
// @Param report_id path string true "Report ID"
// @Param body body LabReportCommentRequest true "Comment and last read revision"
// @Success 200 {object} LabReportReviewResponse
// @Failure 403 {object} response.Envelope
// @Failure 409 {object} response.Envelope
// @Router /classrooms/{id}/lab-reports/{report_id}/comment [patch]
func (m *Module) Comment(c *gin.Context) {
	var in LabReportCommentRequest
	if err := c.ShouldBindJSON(&in); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	r, err := m.service.Comment(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("report_id"), in.Revision, in.Comment)
	send(c, r, err)
}
