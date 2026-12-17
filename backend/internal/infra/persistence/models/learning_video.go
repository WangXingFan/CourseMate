package models

import "time"

type LearningVideoProgress struct {
	UserID     uint   `gorm:"primaryKey;autoIncrement:false"`
	LessonID   string `gorm:"primaryKey;size:32"`
	PositionMS int    `gorm:"not null"`
	Ranges     string `gorm:"type:text;not null"`
	UpdatedAt  time.Time
}

func (LearningVideoProgress) TableName() string { return "user_learning_video_progress" }
