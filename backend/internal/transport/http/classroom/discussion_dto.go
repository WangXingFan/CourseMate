package classroom

import (
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
)

type ClassroomGroupPlan struct {
	Name   string     `json:"name"`
	Groups [][]string `json:"groups"`
}
type GroupPlansResponse struct {
	Items []ClassroomGroupPlan `json:"items"`
}
type DiscussionCreateRequest struct {
	Title         string     `json:"title" binding:"required,max=160"`
	Topic         string     `json:"topic" binding:"max=1200"`
	Phase         string     `json:"phase" enums:"in_class,after_class"`
	Mode          string     `json:"mode" enums:"individual,group,both,members"`
	Blind         bool       `json:"blind"`
	Share         bool       `json:"share"`
	Graded        bool       `json:"graded"`
	PeerGrading   bool       `json:"peerGrading"`
	GroupGrading  bool       `json:"groupGrading"`
	TeacherWeight int        `json:"teacherWeight"`
	Deadline      time.Time  `json:"deadline"`
	Groups        [][]string `json:"groups"`
}
type DiscussionCreated struct {
	ID string `json:"id"`
}
type DiscussionSummary struct {
	ID            string    `json:"id"`
	Title         string    `json:"title"`
	Topic         string    `json:"topic"`
	Phase         string    `json:"phase" enums:"in_class,after_class"`
	Mode          string    `json:"mode" enums:"individual,group,both,members"`
	Blind         bool      `json:"blind"`
	Share         bool      `json:"share"`
	Graded        bool      `json:"graded"`
	PeerGrading   bool      `json:"peerGrading"`
	GroupGrading  bool      `json:"groupGrading"`
	TeacherWeight int       `json:"teacherWeight"`
	Deadline      time.Time `json:"deadline"`
	Open          bool      `json:"open"`
	Complete      bool      `json:"complete"`
}
type DiscussionListResponse struct {
	ClassroomID string              `json:"classroomId"`
	Items       []DiscussionSummary `json:"items"`
}
type DiscussionMember struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}
type DiscussionGroup struct {
	Number  int                `json:"number"`
	Members []DiscussionMember `json:"members"`
	Grade   *DiscussionGrade   `json:"grade,omitempty"`
}
type DiscussionGrade struct {
	PeerCount    int      `json:"peerCount"`
	PeerAverage  *float64 `json:"peerAverage" extensions:"x-nullable"`
	TeacherScore *int     `json:"teacherScore" extensions:"x-nullable"`
	Total        *float64 `json:"total" extensions:"x-nullable"`
}
type DiscussionPostRequest struct {
	Kind   string `json:"kind" enums:"opinion,reply,conclusion,comment,review,peer_review,group_review"`
	Group  int    `json:"group"`
	Text   string `json:"text" binding:"max=2000"`
	Target string `json:"target,omitempty"`
	Score  *int   `json:"score,omitempty"`
}
type DiscussionPostResponse struct {
	ID        string    `json:"id"`
	Kind      string    `json:"kind" enums:"opinion,reply,conclusion,comment,review,peer_review,group_review"`
	Author    string    `json:"author"`
	Group     int       `json:"group"`
	Text      string    `json:"text"`
	Target    string    `json:"target,omitempty"`
	Score     *int      `json:"score,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
}
type DiscussionRoomResponse struct {
	Discussion DiscussionSummary        `json:"discussion"`
	StudentID  string                   `json:"studentId"`
	Groups     []DiscussionGroup        `json:"groups"`
	Posts      []DiscussionPostResponse `json:"posts"`
	ServerTime time.Time                `json:"serverTime"`
}
type DiscussionUpdateRequest struct {
	Action   string     `json:"action" binding:"required,oneof=close extend" enums:"close,extend"`
	Deadline *time.Time `json:"deadline,omitempty"`
}

func discussionView(d domain.Discussion, complete bool) DiscussionSummary {
	return DiscussionSummary{ID: d.ID, Title: d.Title, Topic: d.Topic, Phase: d.Phase, Mode: d.Mode, Blind: d.Blind, Share: d.Share, Graded: d.Graded, Deadline: d.Deadline, Open: time.Now().Before(d.Deadline), Complete: complete,
		PeerGrading: d.PeerGrading, GroupGrading: d.GroupGrading, TeacherWeight: d.TeacherWeight}
}
