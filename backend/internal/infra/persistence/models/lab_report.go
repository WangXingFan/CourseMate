package models

import "time"

type LabReport struct {
	ID             string `gorm:"primaryKey;size:36"`
	UserID         uint   `gorm:"not null;uniqueIndex:idx_lab_report_content,priority:1;index"`
	ClassroomID    string `gorm:"size:36;index"`
	CourseID       string `gorm:"size:2;not null"`
	StudentName    string
	StudentNumber  string
	Project        string
	Fingerprint    string `gorm:"size:64;not null;uniqueIndex:idx_lab_report_content,priority:2"`
	Snapshot       string `gorm:"type:text;not null"`
	Status         string
	AIComment      string  `gorm:"type:text"`
	TeacherComment *string `gorm:"type:text"`
	Model          string
	Failure        string
	EditorID       uint
	Revision       uint64 `gorm:"not null"`
	CreatedAt      time.Time
	UpdatedAt      time.Time
}

func (LabReport) TableName() string { return "user_learning_lab_reports" }
