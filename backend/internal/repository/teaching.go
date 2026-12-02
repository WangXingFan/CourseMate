package repository

import (
	"context"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"time"
)

type TeachingDocument struct {
	ID          string
	Kind        string
	TeacherID   uint
	ClassroomID uint
	Version     int
	Data        string
	UpdatedAt   time.Time
}
type TeachingEvidence struct {
	Version         int
	DocumentVersion int
	ID              string
	DocumentID      string
	UserID          uint
	Stage           string
	Data            string
	SubmittedAt     time.Time
}
type TeachingMember struct {
	ID     uint
	Number string
	Name   string
}

type TeachingRepository interface {
	Classrooms(context.Context, uint) ([]domain.TeachingClassroom, error)
	HistoricalCohorts(context.Context, domain.HistoryFilter) ([]domain.HistoricalCohort, error)
	ImportHistoricalCohort(context.Context, domain.HistoricalCohort, string) (*domain.ImportSummary, error)
	Document(context.Context, string) (*TeachingDocument, error)
	Documents(context.Context, string, uint, uint) ([]TeachingDocument, error)
	SaveDocument(context.Context, TeachingDocument) error
	Evidence(context.Context, string) ([]TeachingEvidence, error)
	SaveEvidence(context.Context, TeachingEvidence, bool) error
	ClassroomOwner(context.Context, uint) (uint, error)
	ClassroomMembers(context.Context, uint) ([]TeachingMember, error)
	StudentClassroom(context.Context, uint) (uint, error)
}
