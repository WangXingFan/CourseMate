package teaching

import (
	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

// StudyExport godoc
// @Summary Export anonymous paired measurements and original evidence
// @Tags teaching
// @Security BearerAuth
// @Param id path string true "Study ID"
// @Produce application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
// @Success 200 {file} file
// @Router /teaching/studies/{id}/export [get]
func (m *Module) StudyExport(c *gin.Context) {
	study, answers, err := m.service.Study(c.Request.Context(), middleware.MustUserID(c), c.Param("id"))
	if err != nil {
		writeError(c, err)
		return
	}
	data, err := app.StudyWorkbook(*study, answers)
	download(c, "paired-evidence.xlsx", data, err)
}

// PortfolioExport godoc
// @Summary Export semester quality and improvement report
// @Tags teaching
// @Security BearerAuth
// @Param id path string true "Portfolio ID"
// @Produce application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
// @Success 200 {file} file
// @Router /teaching/portfolios/{id}/export [get]
func (m *Module) PortfolioExport(c *gin.Context) {
	portfolios, err := m.service.Portfolios(c.Request.Context(), middleware.MustUserID(c))
	if err != nil {
		writeError(c, err)
		return
	}
	for _, item := range portfolios {
		if item.ID == c.Param("id") {
			data, err := app.PortfolioWorkbook(item)
			download(c, "semester-report.xlsx", data, err)
			return
		}
	}
	writeError(c, app.ErrNotFound)
}
func download(c *gin.Context, name string, data []byte, err error) {
	if err != nil {
		writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	c.Header("Content-Disposition", "attachment; filename="+name)
	c.Data(200, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data)
}
