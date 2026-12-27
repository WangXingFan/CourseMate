package classroom

import (
	"time"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

// GroupPlans godoc
// @Summary 查看本班分组方案
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级 ID"
// @Success 200 {object} GroupPlansResponse
// @Failure 400,403,404,409 {object} response.Envelope
// @Router /classrooms/{id}/group-plans [get]
func (h *Handler) GroupPlans(c *gin.Context) {
	items, err := h.service.GroupPlans(c.Request.Context(), middleware.MustUserID(c), c.Param("id"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	view := GroupPlansResponse{Items: make([]ClassroomGroupPlan, 0, len(items))}
	for _, item := range items {
		view.Items = append(view.Items, ClassroomGroupPlan(item))
	}
	response.Success(c, view)
}

// SaveGroupPlan godoc
// @Summary 按方案名保存本班分组
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级 ID"
// @Accept json
// @Param body body ClassroomGroupPlan true "操作内容"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 400,403,404,409 {object} response.Envelope
// @Router /classrooms/{id}/group-plans [put]
func (h *Handler) SaveGroupPlan(c *gin.Context) {
	var req ClassroomGroupPlan
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	err := h.service.SaveGroupPlan(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), domain.GroupPlan(req))
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, ClassroomMutationResponse{Updated: true})
}

// PublishDiscussion godoc
// @Summary 发布班级讨论并固定本次分组
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级 ID"
// @Accept json
// @Param body body DiscussionCreateRequest true "操作内容"
// @Success 200 {object} DiscussionCreated
// @Failure 400,403,404,409 {object} response.Envelope
// @Router /classrooms/{id}/discussions [post]
func (h *Handler) PublishDiscussion(c *gin.Context) {
	var req DiscussionCreateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	d := domain.Discussion{Title: req.Title, Topic: req.Topic, Phase: req.Phase, Mode: req.Mode, Blind: req.Blind, Share: req.Share, Graded: req.Graded, Deadline: req.Deadline,
		PeerGrading: req.PeerGrading, GroupGrading: req.GroupGrading, TeacherWeight: req.TeacherWeight}
	id, err := h.service.PublishDiscussion(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), d, req.Groups)
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, DiscussionCreated{ID: id})
}

// StudentDiscussions godoc
// @Summary 当前学生的课程讨论
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Success 200 {object} DiscussionListResponse
// @Failure 403 {object} response.Envelope
// @Router /student/discussions [get]
func (h *Handler) StudentDiscussions(c *gin.Context) { h.ListDiscussions(c) }

// ListDiscussions godoc
// @Summary 查看本班讨论列表
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级 ID"
// @Success 200 {object} DiscussionListResponse
// @Failure 400,403,404,409 {object} response.Envelope
// @Router /classrooms/{id}/discussions [get]
func (h *Handler) ListDiscussions(c *gin.Context) {
	id, items, err := h.service.ListDiscussions(c.Request.Context(), middleware.MustUserID(c), c.Param("id"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	view := DiscussionListResponse{ClassroomID: id, Items: make([]DiscussionSummary, 0, len(items))}
	for _, item := range items {
		view.Items = append(view.Items, discussionView(item.Discussion, item.Complete))
	}
	response.Success(c, view)
}

// DiscussionRoom godoc
// @Summary 查看授权组别的发言和讨论评价
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级 ID"
// @Param discussion_id path string true "讨论 ID"
// @Success 200 {object} DiscussionRoomResponse
// @Failure 400,403,404,409 {object} response.Envelope
// @Router /classrooms/{id}/discussions/{discussion_id} [get]
func (h *Handler) DiscussionRoom(c *gin.Context) {
	r, err := h.service.DiscussionRoom(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("discussion_id"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	d := r.Discussion
	view := DiscussionRoomResponse{Discussion: discussionView(d, r.Student != "" && d.Complete(d.Progress(r.Student, r.Group, r.Posts))), StudentID: r.Student, Posts: make([]DiscussionPostResponse, 0, len(r.Posts)), ServerTime: time.Now().UTC()}
	for i, group := range d.Groups {
		row := DiscussionGroup{Number: i + 1}
		if r.Student != "" {
			row.Number = r.Group
		}
		if grade := r.Grades[row.Number]; grade != nil {
			row.Grade = &DiscussionGrade{PeerCount: grade.PeerCount, PeerAverage: grade.PeerAverage, TeacherScore: grade.TeacherScore, Total: grade.Total}
		}
		for _, member := range group {
			row.Members = append(row.Members, DiscussionMember(member))
		}
		view.Groups = append(view.Groups, row)
	}
	for _, p := range r.Posts {
		view.Posts = append(view.Posts, DiscussionPostResponse{ID: p.ID, Kind: p.Kind, Author: p.Author, Group: p.Group, Text: p.Text, Target: p.Target, Score: p.Score, CreatedAt: p.CreatedAt})
	}
	response.Success(c, view)
}

// PostDiscussion godoc
// @Summary 提交讨论观点、小组结论、发言或教师评价
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级 ID"
// @Param discussion_id path string true "讨论 ID"
// @Accept json
// @Param body body DiscussionPostRequest true "操作内容"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 400,403,404,409 {object} response.Envelope
// @Router /classrooms/{id}/discussions/{discussion_id}/posts [post]
func (h *Handler) PostDiscussion(c *gin.Context) {
	var req DiscussionPostRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	err := h.service.PostDiscussion(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("discussion_id"), domain.DiscussionPost{Kind: req.Kind, Group: req.Group, Text: req.Text, Target: req.Target, Score: req.Score})
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, ClassroomMutationResponse{Updated: true})
}

// UpdateDiscussion godoc
// @Summary 结束讨论或延续到课后
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级 ID"
// @Param discussion_id path string true "讨论 ID"
// @Accept json
// @Param body body DiscussionUpdateRequest true "操作内容"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 400,403,404,409 {object} response.Envelope
// @Router /classrooms/{id}/discussions/{discussion_id} [patch]
func (h *Handler) UpdateDiscussion(c *gin.Context) {
	var req DiscussionUpdateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	if (req.Action == "extend") != (req.Deadline != nil) {
		h.writeError(c, app.ErrDiscussionInvalid)
		return
	}
	err := h.service.UpdateDiscussion(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("discussion_id"), req.Deadline)
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, ClassroomMutationResponse{Updated: true})
}
