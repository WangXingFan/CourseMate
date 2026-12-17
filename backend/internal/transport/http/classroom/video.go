package classroom

import (
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type ClassroomVideoStudentResponse struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Username  string `json:"username"`
	WatchedMS int    `json:"watchedMs"`
	Completed bool   `json:"completed"`
}

type ClassroomVideoReportResponse struct {
	DurationMS int                             `json:"durationMs"`
	Students   []ClassroomVideoStudentResponse `json:"students"`
}

// VideoReport godoc
// @Summary Read lesson video progress for every student on the authorized class roster
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Classroom ID"
// @Param lesson path string true "Lesson ID"
// @Success 200 {object} ClassroomVideoReportResponse
// @Failure 400 {object} response.Envelope
// @Failure 401 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Router /classrooms/{id}/video-progress/{lesson} [get]
func (h *Handler) VideoReport(c *gin.Context) {
	rows, err := h.service.VideoReport(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("lesson"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	view := ClassroomVideoReportResponse{DurationMS: domain.VideoDurationMS(c.Param("lesson")), Students: make([]ClassroomVideoStudentResponse, 0, len(rows))}
	for _, r := range rows {
		view.Students = append(view.Students, ClassroomVideoStudentResponse(r))
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, view)
}
