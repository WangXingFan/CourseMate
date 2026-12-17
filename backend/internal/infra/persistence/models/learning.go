package models

import "time"

type QuestionBankEdit struct {
	QuestionID string `gorm:"size:128;primaryKey"`
	Category   string `gorm:"size:32;not null;index"`
	Payload    string `gorm:"type:text;not null"`
	UpdatedBy  uint   `gorm:"not null"`
	UpdatedAt  time.Time
}

func (QuestionBankEdit) TableName() string { return "user_learning_question_bank_edits" }

type LearningAttempt struct {
	Answer       *int
	ID           uint   `gorm:"primaryKey;autoIncrement"`
	UserID       uint   `gorm:"not null;uniqueIndex:idx_learning_attempt;index:idx_learning_user_question"`
	AttemptID    string `gorm:"size:36;not null;uniqueIndex:idx_learning_attempt"`
	QuestionID   string `gorm:"size:64;not null;index:idx_learning_user_question"`
	Selected     int    `gorm:"not null"`
	Correct      bool   `gorm:"not null"`
	Mode         string `gorm:"size:16;not null;default:quiz"`
	VariantID    string `gorm:"size:64;not null;default:''"`
	ReviewStage  int    `gorm:"not null;default:0"`
	NextReviewAt *time.Time
	CreatedAt    time.Time
}

func (LearningAttempt) TableName() string { return "user_learning_attempts" }

type LearningLessonAttempt struct {
	ID         uint   `gorm:"primaryKey;autoIncrement"`
	UserID     uint   `gorm:"not null;uniqueIndex:idx_lesson_attempt;index:idx_lesson_progress"`
	AttemptID  string `gorm:"size:36;not null;uniqueIndex:idx_lesson_attempt"`
	Version    string `gorm:"size:32;not null;index:idx_lesson_progress"`
	QuestionID string `gorm:"size:96;not null;index:idx_lesson_progress"`
	Payload    string `gorm:"type:text;not null"`
	CreatedAt  time.Time
}

func (LearningLessonAttempt) TableName() string { return "user_learning_lesson_attempts" }

type LearningQuizRound struct {
	ID          string `gorm:"size:36;primaryKey"`
	UserID      uint   `gorm:"not null;index:idx_quiz_ranking"`
	ChapterID   string `gorm:"size:8;not null;index:idx_quiz_ranking"`
	BankVersion string `gorm:"size:32;not null;default:'';index:idx_quiz_ranking"`
	Payload     string `gorm:"type:text;not null"`
	Score       int    `gorm:"not null;default:0"`
	AnswerCount int    `gorm:"not null;default:0"`
	ElapsedMS   int64  `gorm:"not null;default:0"`
	StartedAt   time.Time
	FinishedAt  *time.Time
}

func (LearningQuizRound) TableName() string { return "user_learning_quiz_rounds" }
