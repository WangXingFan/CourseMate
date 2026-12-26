package exports

import (
	"errors"
	"log/slog"
	"mime"
	"net/http"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/exports"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type Module struct{ service *app.Service }

func NewModule(s *app.Service) *Module { return &Module{s} }
func (m *Module) RegisterRoutes(g *gin.RouterGroup) {
	g.GET("/classrooms/:id/export-profile", m.ExportProfile)
	g.PUT("/classrooms/:id/export-profile", m.SaveExportProfile)
	g.POST("/classrooms/:id/exports", m.Export)
	g.GET("/classrooms/:id/exports/:progress_id/progress", m.ReportProgress)
	g.GET("/classrooms/:id/exports/:progress_id/download", m.DownloadReport)
	g.POST("/classrooms/:id/lab-analysis/preview", m.LabAnalysisPreview)
	g.POST("/classrooms/:id/lab-analysis/export", m.LabAnalysisExport)
	g.POST("/classrooms/:id/grade-preview", m.GradePreview)
	g.GET("/classrooms/:id/grade-records", m.GradeRecords)
	g.POST("/classrooms/:id/grade-records", m.FinalizeGrades)
	g.GET("/classrooms/:id/grade-records/:record_id", m.GradeRecord)
	g.GET("/classrooms/:id/grade-records/:record_id/export", m.ExportGradeRecord)
}

type GradeAdjustment struct {
	Delta  float64 `json:"delta,omitempty"`
	Factor float64 `json:"factor,omitempty"`
	Reason string  `json:"reason" binding:"required,max=500"`
}
type ClassroomExportRequest struct {
	Async               bool               `json:"async,omitempty"` // Generate a PDF archive in the background. Requires progressId.
	ProgressID          string             `json:"progressId,omitempty" binding:"omitempty,uuid"`
	Adjustments         []GradeAdjustment  `json:"adjustments,omitempty" binding:"max=12,dive"`
	Kind                string             `json:"kind" binding:"required" enums:"homeworks,labs,attendance,performance,ai_activity,summary,reports,homework_reports"`
	AIActivityStartDate string             `json:"aiActivityStartDate,omitempty"`
	AIActivityEndDate   string             `json:"aiActivityEndDate,omitempty"`
	PerformanceRecordID string             `json:"performanceRecordId"`
	IncludeOngoing      bool               `json:"includeOngoing"`
	Weights             map[string]float64 `json:"weights"`
	FilenameTemplate    string             `json:"filenameTemplate"`
	CourseID            string             `json:"courseID" enums:"L1,L2,L3"`
	HomeworkID          string             `json:"homeworkId,omitempty" binding:"max=64"`
}

func (in ClassroomExportRequest) options() app.Options {
	var changes []domain.GradeAdjustment
	for _, change := range in.Adjustments {
		changes = append(changes, domain.GradeAdjustment(change))
	}
	return app.Options{Adjustments: changes, Kind: in.Kind, IncludeOngoing: in.IncludeOngoing, Weights: in.Weights, FilenameTemplate: in.FilenameTemplate, CourseID: in.CourseID, HomeworkID: in.HomeworkID, PerformanceRecordID: in.PerformanceRecordID, AIActivity: domain.AIActivityOptions{StartDate: in.AIActivityStartDate, EndDate: in.AIActivityEndDate}}
}

type ReportExportProgress struct {
	Completed int    `json:"completed"`
	Total     int    `json:"total"`
	Status    string `json:"status" enums:"running,ready,failed,missing"`
}

// ReportProgress godoc
// @Summary Check PDF generation progress and ZIP availability for the caller's export
// @Tags exports
// @Produce json
// @Security BearerAuth
// @Param id path string true "Owned classroom ID"
// @Param progress_id path string true "UUID supplied as progressId in the export request"
// @Success 200 {object} response.Envelope{data=ReportExportProgress} "Download only when ready. Missing or expired exports have zero counts."
// @Router /classrooms/{id}/exports/{progress_id}/progress [get]
func (m *Module) ReportProgress(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	completed, total, status := m.service.ReportProgress(middleware.MustUserID(c), c.Param("id"), c.Param("progress_id"))
	response.Success(c, ReportExportProgress{Completed: completed, Total: total, Status: status})
}

// Export godoc
// @Summary Export classroom scores as XLSX or individual PDF reports in a ZIP
// @Tags exports
// @Accept json
// @Produce application/octet-stream
// @Security BearerAuth
// @Param id path string true "Owned classroom ID"
// @Param body body ClassroomExportRequest true "Export settings"
// @Success 200 {file} binary
// @Success 202 "Background PDF export accepted. Poll progress with the supplied progressId."
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /classrooms/{id}/exports [post]
func (m *Module) Export(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 32768)
	var in ClassroomExportRequest
	if err := c.ShouldBindJSON(&in); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	ctx, actor, id := c.Request.Context(), middleware.MustUserID(c), c.Param("id")
	options := in.options().WithProgressID(in.ProgressID)
	if in.Async {
		if err := m.service.StartReportExport(ctx, actor, id, options); err != nil {
			exportError(c, in.Kind, err)
			return
		}
		c.Header("Cache-Control", "no-store")
		c.Status(http.StatusAccepted)
		return
	}
	f, err := m.service.Export(ctx, actor, id, options)
	if err != nil {
		exportError(c, in.Kind, err)
		return
	}
	sendExport(c, f)
}

// DownloadReport godoc
// @Summary Download the caller's completed PDF archive within five minutes of completion
// @Tags exports
// @Produce application/zip
// @Security BearerAuth
// @Param id path string true "Owned classroom ID"
// @Param progress_id path string true "UUID supplied as progressId in the background export request"
// @Success 200 {file} binary
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 409 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /classrooms/{id}/exports/{progress_id}/download [get]
func (m *Module) DownloadReport(c *gin.Context) {
	f, err := m.service.DownloadReportExport(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("progress_id"))
	if err != nil {
		exportError(c, "download", err)
		return
	}
	sendExport(c, f)
}

func exportError(c *gin.Context, kind string, err error) {
	switch {
	case errors.Is(err, app.ErrInvalid), errors.Is(err, app.ErrProfileRequired):
		response.ErrorFrom(c, 400, err)
	case errors.Is(err, app.ErrForbidden):
		response.ErrorFrom(c, 403, err)
	case errors.Is(err, app.ErrNotFound), errors.Is(err, app.ErrReportExpired):
		response.ErrorFrom(c, 404, err)
	case errors.Is(err, app.ErrReportNotReady):
		response.ErrorFrom(c, 409, err)
	default:
		slog.ErrorContext(c.Request.Context(), "classroom export failed", "classroom", c.Param("id"), "kind", kind, "error", err)
		response.InternalError(c)
	}
}

func sendExport(c *gin.Context, f *app.File) {
	c.Header("Cache-Control", "no-store")
	c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": f.Name}))
	c.Data(http.StatusOK, f.ContentType, f.Data)
}
