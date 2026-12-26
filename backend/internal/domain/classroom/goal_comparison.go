package classroom

import "time"

// A draft freezes each recipient's submitted score. The internal IDs and
// individual rates never appear on student papers or copies to other classes.
type GoalBaseline struct {
	PointID, Title, Goal string
	StartAt, EndAt       time.Time
	Rates                map[uint]float64
}

type GoalComparison struct {
	PointID    string     `json:"pointId"`
	Title      string     `json:"title"`
	Goal       string     `json:"goal"`
	StartAt    *time.Time `json:"startAt,omitempty"`
	EndAt      time.Time  `json:"endAt"`
	BeforeOnly int        `json:"beforeOnly"`
	AfterOnly  int        `json:"afterOnly"`
	Neither    int        `json:"neither"`
	Paired     int        `json:"paired"`
	BeforeRate float64    `json:"beforeRate"`
	AfterRate  float64    `json:"afterRate"`
}

func (q Quiz) CompareGoal(submissions []QuizSubmission) *GoalComparison {
	b := q.GoalBaseline
	if b == nil || q.Status == QuizStatusDraft {
		return nil
	}
	out := &GoalComparison{PointID: b.PointID, Title: b.Title, Goal: b.Goal, EndAt: b.EndAt}
	if !b.StartAt.IsZero() {
		out.StartAt = &b.StartAt
	}
	total := 0
	for _, item := range q.Questions {
		total += max(1, len(item.Fields))
	}
	after := map[uint]int{}
	for _, sub := range submissions {
		after[sub.StudentID] = sub.Score
	}
	for _, id := range q.TargetStudentIDs {
		rate, hasBefore := b.Rates[id]
		score, hasAfter := after[id]
		switch {
		case hasBefore && hasAfter:
			out.Paired++
			out.BeforeRate += rate
			out.AfterRate += 100 * float64(score) / float64(total)
		case hasBefore:
			out.BeforeOnly++
		case hasAfter:
			out.AfterOnly++
		default:
			out.Neither++
		}
	}
	if out.Paired > 0 {
		out.BeforeRate /= float64(out.Paired)
		out.AfterRate /= float64(out.Paired)
	}
	return out
}
