package models

import "time"

func (HistoricalCohort) TableName() string     { return "historical_cohorts" }
func (HistoricalEnrollment) TableName() string { return "historical_enrollments" }
func (TeachingDocument) TableName() string     { return "teaching_documents" }
func (TeachingEvidence) TableName() string     { return "teaching_evidences" }

type HistoricalCohort struct {
	ID          uint   `gorm:"primaryKey"`
	SourceID    string `gorm:"size:64;not null;uniqueIndex:idx_historical_class_term"`
	Term        string `gorm:"size:80;not null;uniqueIndex:idx_historical_class_term"`
	Name        string `gorm:"size:120;not null"`
	TeacherID   uint   `gorm:"not null;index"`
	Baseline    bool   `gorm:"not null"`
	Fingerprint string `gorm:"size:64;not null"`
	Data        string `gorm:"type:text;not null"`
	ImportedAt  time.Time
}
type HistoricalEnrollment struct {
	ID            uint   `gorm:"primaryKey"`
	CohortID      uint   `gorm:"not null;uniqueIndex:idx_historical_student"`
	SourceKey     string `gorm:"size:100;not null;uniqueIndex:idx_historical_student"`
	StudentNumber string `gorm:"size:64;index"`
	Name          string `gorm:"size:128;index"`
	UserID        uint   `gorm:"index"`
	Data          string `gorm:"type:text;not null"`
}
type TeachingDocument struct {
	ID          string `gorm:"size:64;primaryKey"`
	Kind        string `gorm:"size:32;not null;index"`
	TeacherID   uint   `gorm:"not null;index"`
	ClassroomID uint   `gorm:"index"`
	Version     int    `gorm:"not null"`
	Data        string `gorm:"type:text;not null"`
	UpdatedAt   time.Time
}
type TeachingEvidence struct {
	Version     int    `gorm:"not null;default:1"`
	ID          string `gorm:"size:64;primaryKey"`
	DocumentID  string `gorm:"size:64;not null;uniqueIndex:idx_teaching_evidence"`
	UserID      uint   `gorm:"not null;uniqueIndex:idx_teaching_evidence"`
	Stage       string `gorm:"size:32;not null;uniqueIndex:idx_teaching_evidence"`
	Data        string `gorm:"type:text;not null"`
	SubmittedAt time.Time
	UpdatedAt   time.Time
}
