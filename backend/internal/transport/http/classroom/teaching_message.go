package classroom

import (
	"strconv"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type TeachingMessageResponse struct {
	ID         string     `json:"id"`
	Kind       string     `json:"kind" enums:"feedback_released,score_changed,deadline_changed,makeup_opened,lab_comment_updated"`
	TargetKind string     `json:"targetKind" enums:"homework,lab_report,lab_assessment"`
	TargetID   string     `json:"targetId"`
	Title      string     `json:"title"`
	CreatedAt  time.Time  `json:"createdAt"`
	ReadAt     *time.Time `json:"readAt,omitempty"`
}

type TeachingMessagesResponse struct {
	Items       []TeachingMessageResponse `json:"items"`
	UnreadCount int64                     `json:"unreadCount"`
}

// TeachingMessages godoc
// @Summary 学生教学消息与未读数量
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param unread query bool false "Only unread messages"
// @Param offset query int false "Offset (30 messages per page)" minimum(0)
// @Success 200 {object} TeachingMessagesResponse
// @Failure 403 {object} response.Envelope
// @Router /student/teaching-messages [get]
func (h *Handler) TeachingMessages(c *gin.Context) {
	offset, err := strconv.Atoi(c.DefaultQuery("offset", "0"))
	if err != nil || offset < 0 {
		response.InvalidQueryParam(c, "offset")
		return
	}
	unread, err := strconv.ParseBool(c.DefaultQuery("unread", "false"))
	if err != nil {
		response.InvalidQueryParam(c, "unread")
		return
	}
	items, count, err := h.service.TeachingMessages(c.Request.Context(), middleware.MustUserID(c), unread, offset)
	if err != nil {
		h.writeError(c, err)
		return
	}
	views := make([]TeachingMessageResponse, 0, len(items))
	for _, item := range items {
		views = append(views, TeachingMessageResponse{ID: item.ID, Kind: item.Kind, TargetKind: item.TargetKind, TargetID: item.TargetID, Title: item.Title, CreatedAt: item.CreatedAt, ReadAt: item.ReadAt})
	}
	response.Success(c, TeachingMessagesResponse{Items: views, UnreadCount: count})
}

// ReadTeachingMessage godoc
// @Summary 标记自己的教学消息已读
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Message ID"
// @Success 200 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Router /student/teaching-messages/{id}/read [post]
func (h *Handler) ReadTeachingMessage(c *gin.Context) {
	if err := h.service.ReadTeachingMessage(c.Request.Context(), middleware.MustUserID(c), c.Param("id")); err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, gin.H{"read": true})
}
