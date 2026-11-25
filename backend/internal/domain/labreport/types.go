package labreport

import (
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/apperr"
)

var (
	ErrInvalid   = apperr.New("labreport.invalid", "invalid report snapshot")
	ErrForbidden = apperr.New("labreport.forbidden", "report access denied")
	ErrNotFound  = apperr.New("labreport.not_found", "report not found")
	ErrConflict  = apperr.New("labreport.conflict", "report comment changed; reload before editing")
)

type Report struct {
	ID             string
	UserID         uint
	ClassroomID    string
	CourseID       string
	StudentName    string
	StudentNumber  string
	Project        string
	Fingerprint    string
	Snapshot       string
	Status         string
	AIComment      string
	TeacherComment *string
	Model          string
	Failure        string
	EditorID       uint
	Revision       uint64
	CreatedAt      time.Time
	UpdatedAt      time.Time
}
