package classroom

import (
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type ClassroomArchiveRequest struct {
	Archived *bool `json:"archived" binding:"required"`
}

// SetArchived godoc
// @Summary Archive or restore a classroom and its roster
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param body body ClassroomArchiveRequest true "Archive state"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 400 {object} response.Envelope
// @Failure 401 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 409 {object} response.Envelope
// @Router /classrooms/{id}/archive [put]
func (h *Handler) SetArchived(c *gin.Context) {
	id, ok := classroomIDFromPath(c)
	if !ok {
		return
	}
	var input ClassroomArchiveRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	if err := h.service.SetArchived(c.Request.Context(), middleware.MustUserID(c), id, *input.Archived); err != nil {
		h.writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, ClassroomMutationResponse{Updated: true})
}
