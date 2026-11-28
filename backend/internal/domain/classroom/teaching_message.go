package classroom

import "time"

// TeachingMessage records a change for one student; reading it never changes
// the assignment, grade history, or report snapshot.
type TeachingMessage struct {
	ID         string
	StudentID  uint
	Kind       string
	TargetKind string
	TargetID   string
	Title      string
	CreatedAt  time.Time
	ReadAt     *time.Time
}
