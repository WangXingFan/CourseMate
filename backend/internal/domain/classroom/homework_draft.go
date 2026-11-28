package classroom

import "time"

type HomeworkDraft struct {
	Answers   [][]string
	Revision  uint64
	UpdatedAt time.Time
}
