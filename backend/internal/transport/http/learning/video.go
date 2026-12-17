package learning

import (
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type LearningVideoRange struct {
	StartMS int `json:"startMs"`
	EndMS   int `json:"endMs"`
}

type LearningVideoProgressRequest struct {
	PositionMS int                  `json:"positionMs"`
	Ranges     []LearningVideoRange `json:"ranges" binding:"min=1,max=256"`
}

type LearningVideoProgressResponse struct {
	DurationMS        int  `json:"durationMs"`
	PositionMS        int  `json:"positionMs"`
	WatchedMS         int  `json:"watchedMs"`
	Completed         bool `json:"completed"`
	CompletionPercent int  `json:"completionPercent"`
}

// VideoProgress godoc
// @Summary Read the current account's video progress and resume position
// @Tags learning
// @Produce json
// @Security BearerAuth
// @Param id path string true "Lesson ID"
// @Success 200 {object} LearningVideoProgressResponse
// @Failure 400 {object} response.Envelope
// @Failure 401 {object} response.Envelope
// @Router /learning/lessons/{id}/video-progress [get]
func (m *Module) VideoProgress(c *gin.Context) {
	item, err := m.service.VideoProgress(c.Request.Context(), middleware.MustUserID(c), c.Param("id"))
	writeVideo(c, item, err)
}

// SaveVideoProgress godoc
// @Summary Merge played video ranges and save the current account's resume position
// @Tags learning
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Lesson ID"
// @Param body body LearningVideoProgressRequest true "Playback ranges and position in milliseconds"
// @Success 200 {object} LearningVideoProgressResponse
// @Failure 400 {object} response.Envelope
// @Failure 401 {object} response.Envelope
// @Router /learning/lessons/{id}/video-progress [put]
func (m *Module) SaveVideoProgress(c *gin.Context) {
	var input LearningVideoProgressRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	progress := domain.VideoProgress{PositionMS: input.PositionMS}
	for _, r := range input.Ranges {
		progress.Ranges = append(progress.Ranges, domain.VideoRange(r))
	}
	item, err := m.service.SaveVideoProgress(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), progress)
	writeVideo(c, item, err)
}

func writeVideo(c *gin.Context, item domain.VideoProgress, err error) {
	if err != nil {
		writeError(c, err)
		return
	}
	duration := domain.VideoDurationMS(c.Param("id"))
	c.Header("Cache-Control", "no-store")
	response.Success(c, LearningVideoProgressResponse{DurationMS: duration, PositionMS: item.PositionMS, WatchedMS: item.WatchedMS(), Completed: item.Completed(duration), CompletionPercent: domain.VideoCompletionPercent})
}
