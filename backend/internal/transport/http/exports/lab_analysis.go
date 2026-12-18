package exports

import (
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/exports"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type labAnalysisRequest struct {
	Courses        []string          `json:"courses"`
	Threshold      float64           `json:"threshold"`
	Samples        int               `json:"samples"`
	IncludeOngoing bool              `json:"includeOngoing"`
	CohortID       uint              `json:"cohortId"`
	Mapping        map[string]string `json:"mapping"`
	UploadName     string            `json:"uploadName"`
}

type LabAnalysisRow struct {
	Course    string   `json:"course"`
	Available bool     `json:"available"`
	Ongoing   bool     `json:"ongoing"`
	Eligible  int      `json:"eligible"`
	Completed int      `json:"completed"`
	Mean      *float64 `json:"mean" extensions:"x-nullable"`
	Before    *float64 `json:"before" extensions:"x-nullable"`
	BeforeN   int      `json:"beforeN"`
	Pairs     int      `json:"pairs"`
	First     *float64 `json:"first" extensions:"x-nullable"`
	Second    *float64 `json:"second" extensions:"x-nullable"`
}
type LabAnalysisPreview struct {
	Rows     []LabAnalysisRow `json:"rows"`
	Baseline string           `json:"baseline"`
	Students int              `json:"students"`
	Samples  int              `json:"samples"`
	Records  int              `json:"records"`
}

func labAnalysisView(p app.LabAnalysisPreview) LabAnalysisPreview {
	v := LabAnalysisPreview{Baseline: p.Baseline, Students: p.Students, Samples: p.Samples, Records: p.Records}
	for _, row := range p.Rows {
		v.Rows = append(v.Rows, LabAnalysisRow(row))
	}
	return v
}

// LabAnalysisPreview godoc
// @Summary Preview anonymous experiment results and comparison coverage
// @Tags exports
// @Accept multipart/form-data
// @Produce json
// @Security BearerAuth
// @Param id path string true "Owned classroom ID"
// @Param options formData string true "JSON: courses, threshold, samples, includeOngoing, cohortId, mapping, uploadName"
// @Param baseline formData file false "Optional comparison XLSX"
// @Success 200 {object} response.Envelope{data=LabAnalysisPreview}
// @Failure 400,403,404,500 {object} response.Envelope
// @Router /classrooms/{id}/lab-analysis/preview [post]
func (m *Module) LabAnalysisPreview(c *gin.Context) { m.labAnalysis(c, "preview") }

// LabAnalysisExport godoc
// @Summary Export teaching effects or skills as Word, or anonymized evidence as Excel
// @Tags exports
// @Accept multipart/form-data
// @Produce application/octet-stream
// @Security BearerAuth
// @Param id path string true "Owned classroom ID"
// @Param format query string true "Report type" Enums(effects,skills,data)
// @Param options formData string true "JSON: courses, threshold, samples, includeOngoing, cohortId, mapping, uploadName"
// @Param baseline formData file false "Optional comparison XLSX"
// @Success 200 {file} binary
// @Failure 400,403,404,500 {object} response.Envelope
// @Router /classrooms/{id}/lab-analysis/export [post]
func (m *Module) LabAnalysisExport(c *gin.Context) {
	format := c.Query("format")
	if format != "effects" && format != "skills" && format != "data" {
		gradeError(c, app.ErrAnalysisInput)
		return
	}
	m.labAnalysis(c, format)
}

func (m *Module) labAnalysis(c *gin.Context, format string) {
	c.Header("Cache-Control", "no-store")
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 9<<20)
	if err := c.Request.ParseMultipartForm(9 << 20); err != nil {
		gradeError(c, app.ErrAnalysisInput)
		return
	}
	var in labAnalysisRequest
	if err := json.Unmarshal([]byte(c.PostForm("options")), &in); err != nil {
		gradeError(c, app.ErrAnalysisInput)
		return
	}
	var upload io.Reader
	file, header, err := c.Request.FormFile("baseline")
	if err == nil {
		defer file.Close()
		if header.Size > 8<<20 {
			gradeError(c, app.ErrBaseline)
			return
		}
		upload = file
	} else if !errors.Is(err, http.ErrMissingFile) || in.UploadName != "" {
		gradeError(c, app.ErrBaseline)
		return
	}
	preview, f, err := m.service.LabAnalysis(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), app.AnalysisOptions(in), upload, format)
	if err != nil {
		gradeError(c, err)
		return
	}
	if format == "preview" {
		response.Success(c, labAnalysisView(preview))
		return
	}
	c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": f.Name}))
	c.Data(http.StatusOK, f.ContentType, f.Data)
}
