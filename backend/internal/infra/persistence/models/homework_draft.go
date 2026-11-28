package models

import "time"

type HomeworkDraft struct {
	HomeworkID uint   `gorm:"primaryKey;autoIncrement:false"`
	StudentID  uint   `gorm:"primaryKey;autoIncrement:false"`
	Answers    string `gorm:"type:text;not null"`
	Revision   uint64 `gorm:"not null"`
	UpdatedAt  time.Time
}

func (HomeworkDraft) TableName() string { return "classroom_homework_drafts" }
