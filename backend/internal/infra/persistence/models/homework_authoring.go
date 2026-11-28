package models

import "time"

type TeacherHomeworkQuestion struct {
	ID        string `gorm:"primaryKey;size:32"`
	TeacherID uint   `gorm:"not null;index"`
	Payload   string `gorm:"type:text;not null"`
	UpdatedAt time.Time
}

func (TeacherHomeworkQuestion) TableName() string { return "classroom_teacher_questions" }

type TeacherHomeworkPaper struct {
	ID        string `gorm:"primaryKey;size:32"`
	TeacherID uint   `gorm:"not null;index"`
	Payload   string `gorm:"type:text;not null"`
	UpdatedAt time.Time
}

func (TeacherHomeworkPaper) TableName() string { return "classroom_teacher_papers" }
