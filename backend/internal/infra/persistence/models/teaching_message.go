package models

import "time"

type TeachingMessage struct {
	ID         string    `gorm:"primaryKey;size:36"`
	StudentID  uint      `gorm:"not null;index:idx_teaching_message_inbox,priority:1"`
	Kind       string    `gorm:"size:32;not null"`
	TargetKind string    `gorm:"size:24;not null"`
	TargetID   string    `gorm:"size:36;not null"`
	Title      string    `gorm:"size:120;not null"`
	CreatedAt  time.Time `gorm:"not null;index:idx_teaching_message_inbox,priority:2"`
	ReadAt     *time.Time
}

func (TeachingMessage) TableName() string { return "user_teaching_messages" }
