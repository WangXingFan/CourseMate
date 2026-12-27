package models

import "time"

type ClassroomGroupPlan struct {
	ClassroomID uint   `gorm:"primaryKey;autoIncrement:false"`
	Name        string `gorm:"primaryKey;size:64"`
	Groups      string `gorm:"type:text;not null"`
}

func (ClassroomGroupPlan) TableName() string { return "classroom_group_plans" }

type ClassroomDiscussion struct {
	ID                        string `gorm:"primaryKey;size:32"`
	ClassroomID               uint   `gorm:"not null;index"`
	Title                     string `gorm:"size:160;not null"`
	Topic                     string `gorm:"type:text"`
	Phase, Mode               string `gorm:"size:20;not null"`
	Blind, Share, Graded      bool
	PeerGrading, GroupGrading bool
	TeacherWeight             int
	Deadline                  time.Time
	Groups                    string `gorm:"type:text;not null"`
	CreatedAt                 time.Time
}

func (ClassroomDiscussion) TableName() string { return "classroom_discussions" }

type ClassroomDiscussionPost struct {
	ID             string `gorm:"primaryKey;size:32"`
	DiscussionID   string `gorm:"size:32;uniqueIndex:idx_discussion_slot;not null"`
	Slot           string `gorm:"size:72;uniqueIndex:idx_discussion_slot;not null"`
	Kind           string `gorm:"size:20;not null"`
	Author, Target string `gorm:"size:32"`
	GroupNumber    int
	Body           string `gorm:"type:text"`
	Score          *int
	CreatedAt      time.Time
}

func (ClassroomDiscussionPost) TableName() string { return "classroom_discussion_posts" }
