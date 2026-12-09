package classroom

import (
	"net/http"

	appclassroom "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type StudentCredentialExportRow struct {
	Username        string `json:"username" binding:"required,max=16"`
	DisplayName     string `json:"displayName" binding:"max=128"`
	InitialPassword string `json:"initialPassword" binding:"required,max=128"`
}

type StudentCredentialExportRequest struct {
	Credentials []StudentCredentialExportRow `json:"credentials" binding:"required,min=1,max=5000,dive"`
}

// ExportStudentCredentials godoc
// @Summary 导出初始密码 Excel 表
// @Description 教师或管理员将本次创建、导入返回的初始凭据导出为 XLSX；所有单元格保存为文本，不查询或修改任何账号密码，也不保存上传的初始凭据。
// @Tags classrooms
// @Accept json
// @Produce application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
// @Security BearerAuth
// @Param payload body StudentCredentialExportRequest true "本次创建或导入返回的初始凭据"
// @Success 200 {file} file
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /student-credentials/export [post]
func (h *Handler) ExportStudentCredentials(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 4<<20)
	var input StudentCredentialExportRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	credentials := make([]appclassroom.StudentCredential, 0, len(input.Credentials))
	for _, row := range input.Credentials {
		credentials = append(credentials, appclassroom.StudentCredential{Username: row.Username, DisplayName: row.DisplayName, InitialPassword: row.InitialPassword})
	}
	data, err := h.service.ExportStudentCredentials(c.Request.Context(), middleware.MustUserID(c), credentials)
	if err != nil {
		h.writeError(c, err)
		return
	}
	c.Header("Content-Disposition", `attachment; filename="student-accounts-initial-passwords.xlsx"`)
	c.Data(http.StatusOK, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data)
}
