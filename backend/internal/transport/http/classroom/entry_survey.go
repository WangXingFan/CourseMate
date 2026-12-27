package classroom

import (
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

// EntrySurveyReport godoc
// @Summary 任课教师预览开课问卷并查看本班当前名册答卷
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级公开 ID"
// @Success 200 {object} EntrySurveyReportResponse
// @Failure 403,404 {object} response.Envelope
// @Router /classrooms/{id}/entry-survey [get]
func (h *Handler) EntrySurveyReport(c *gin.Context) {
	report, err := h.service.EntrySurveyReport(c.Request.Context(), middleware.MustUserID(c), c.Param("id"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	view := EntrySurveyReportResponse{Form: surveyForm(report.Form), Status: report.Status, Students: make([]EntrySurveyStudent, 0, len(report.Students))}
	for _, dimension := range report.Key.ProfileDimensions {
		view.Dimensions = append(view.Dimensions, EntrySurveyDimension(dimension))
	}
	for _, diagnostic := range report.Key.Diagnostics {
		view.Diagnostics = append(view.Diagnostics, EntrySurveyDiagnostic(diagnostic))
	}
	for _, student := range report.Students {
		row := EntrySurveyStudent{Student: StudentResponse{ID: student.PublicID, Username: student.Username, DisplayName: student.DisplayName}}
		if item, ok := report.Submissions[student.ID]; ok {
			submission := surveySubmission(item)
			row.Submission = &submission
		}
		view.Students = append(view.Students, row)
	}
	response.Success(c, view)
}

// SetEntrySurveyStatus godoc
// @Summary 发布、收卷或重新开放本班开课问卷
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级公开 ID"
// @Param body body EntrySurveyStatusRequest true "问卷版本及目标状态"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 400,403,404 {object} response.Envelope
// @Router /classrooms/{id}/entry-survey [put]
func (h *Handler) SetEntrySurveyStatus(c *gin.Context) {
	var req EntrySurveyStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	if err := h.service.SetEntrySurveyOpen(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), req.SurveyID, req.Status == "open"); err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, ClassroomMutationResponse{Updated: true})
}

// StudentEntrySurvey godoc
// @Summary 获取本班已发布的开课问卷和本人答卷
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Success 200 {object} StudentEntrySurveyResponse
// @Failure 403 {object} response.Envelope
// @Router /student/entry-survey [get]
func (h *Handler) StudentEntrySurvey(c *gin.Context) {
	item, err := h.service.StudentEntrySurvey(c.Request.Context(), middleware.MustUserID(c))
	if err != nil {
		h.writeError(c, err)
		return
	}
	var view StudentEntrySurveyResponse
	if item != nil {
		view.Survey = &StudentSurveyView{ClassroomID: item.ClassroomID, Form: surveyForm(item.Form), Status: item.Status}
		if item.Submission != nil {
			submission := surveySubmission(*item.Submission)
			view.Survey.Submission = &submission
		}
	}
	response.Success(c, view)
}

// SubmitEntrySurvey godoc
// @Summary 提交本人的开课问卷，每班每版一次，不计分
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param body body SubmitEntrySurveyRequest true "按题目 ID 提交，选项序号从 0 开始"
// @Success 200 {object} EntrySurveySubmission
// @Failure 400,403,409 {object} response.Envelope
// @Router /student/entry-survey [post]
func (h *Handler) SubmitEntrySurvey(c *gin.Context) {
	var req SubmitEntrySurveyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	answers := make(map[string]domain.SurveyAnswer, len(req.Answers))
	for id, answer := range req.Answers {
		answers[id] = domain.SurveyAnswer(answer)
	}
	submission, err := h.service.SubmitEntrySurvey(c.Request.Context(), middleware.MustUserID(c), req.ClassroomID, req.SurveyID, answers)
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, surveySubmission(*submission))
}
