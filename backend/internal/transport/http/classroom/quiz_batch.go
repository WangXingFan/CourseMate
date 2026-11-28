package classroom

import (
	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
	"time"
)

type QuizDraftRequest struct {
	Title    string     `json:"title" binding:"required,max=120"`
	StartsAt *time.Time `json:"startsAt" extensions:"x-nullable"`
	Deadline *time.Time `json:"deadline" extensions:"x-nullable"`
}
type QuizCopyTargetRequest struct {
	ClassroomID string     `json:"classroomId" binding:"required,max=64"`
	Title       string     `json:"title" binding:"required,max=120"`
	StartsAt    *time.Time `json:"startsAt" extensions:"x-nullable"`
	Deadline    *time.Time `json:"deadline" extensions:"x-nullable"`
	StudentIDs  []string   `json:"studentIds" binding:"max=500,dive,required,max=64"`
}
type QuizBatchCopyRequest struct {
	RequestID string                  `json:"requestId" binding:"required,uuid"`
	Targets   []QuizCopyTargetRequest `json:"targets" binding:"required,min=1,max=20,dive"`
}
type QuizCopyResultResponse struct {
	ClassroomID string       `json:"classroomId"`
	Quiz        QuizResponse `json:"quiz"`
}
type QuizBatchCopyResponse struct {
	Items []QuizCopyResultResponse `json:"items"`
}

// CopyQuizzes godoc
// @Summary Copy an activity into independent drafts in multiple owned classrooms atomically
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Source activity ID"
// @Param body body QuizBatchCopyRequest true "Request ID and per-class title, optional answer window and recipients"
// @Success 200 {object} QuizBatchCopyResponse
// @Router /quizzes/{id}/copies [post]
func (h *Handler) CopyQuizzes(c *gin.Context) {
	var req QuizBatchCopyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	targets := make([]app.QuizCopyTarget, 0, len(req.Targets))
	for _, v := range req.Targets {
		targets = append(targets, app.QuizCopyTarget{ClassroomID: v.ClassroomID, Title: v.Title, StartsAt: v.StartsAt, Deadline: v.Deadline, StudentIDs: v.StudentIDs})
	}
	items, err := h.service.CopyQuizzes(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), req.RequestID, targets)
	if err != nil {
		h.writeError(c, err)
		return
	}
	result := QuizBatchCopyResponse{Items: []QuizCopyResultResponse{}}
	for i, item := range items {
		result.Items = append(result.Items, QuizCopyResultResponse{ClassroomID: req.Targets[i].ClassroomID, Quiz: toQuizResponse(item)})
	}
	response.Success(c, result)
}

// UpdateQuizDraft godoc
// @Summary Adjust a draft activity title and optional answer window before publication
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Draft activity ID"
// @Param body body QuizDraftRequest true "Title and answer window (both null for manual opening and closing)"
// @Success 200 {object} ClassroomMutationResponse
// @Router /quizzes/{id}/draft [patch]
func (h *Handler) UpdateQuizDraft(c *gin.Context) {
	var req QuizDraftRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	if err := h.service.UpdateQuizDraft(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), req.Title, req.StartsAt, req.Deadline); err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, ClassroomMutationResponse{Updated: true})
}
