package classroom

import (
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
	"time"
)

type HomeworkDraftRequest struct {
	Answers  [][]string `json:"answers" binding:"required,min=1,max=40,dive,min=1,max=10,dive,max=200"`
	Revision uint64     `json:"revision"`
}
type HomeworkDraftResponse struct {
	Answers   [][]string `json:"answers"`
	Revision  uint64     `json:"revision"`
	UpdatedAt time.Time  `json:"updatedAt"`
}

func draftView(d *domain.HomeworkDraft) *HomeworkDraftResponse {
	if d == nil {
		return nil
	}
	return &HomeworkDraftResponse{Answers: d.Answers, Revision: d.Revision, UpdatedAt: d.UpdatedAt}
}

// SaveHomeworkDraft godoc
// @Summary Save a personal homework draft with optimistic revision checking
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Homework ID"
// @Param body body HomeworkDraftRequest true "Draft answers and last read revision (0 for first save)"
// @Success 200 {object} HomeworkDraftResponse
// @Failure 409 {object} response.Envelope
// @Router /homeworks/{id}/draft [put]
func (h *Handler) SaveHomeworkDraft(c *gin.Context) {
	var req HomeworkDraftRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	d, err := h.service.SaveHomeworkDraft(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), domain.HomeworkDraft{Answers: req.Answers, Revision: req.Revision})
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, draftView(d))
}
