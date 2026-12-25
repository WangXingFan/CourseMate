package learning

import (
	"fmt"
	"sort"
	"strings"
	"time"
)

type GoalWeights struct {
	Knowledge int `json:"knowledge"`
	Skill     int `json:"skill"`
	Quality   int `json:"quality"`
	Version   int `json:"version"`
}

func DefaultWeights() GoalWeights   { return GoalWeights{Knowledge: 30, Skill: 50, Quality: 20} }
func WeightKey(classID uint) string { return fmt.Sprintf("signals-goals-%d", classID) }
func (w GoalWeights) Valid() bool {
	return w.Version >= 0 && w.Knowledge >= 0 && w.Skill >= 0 && w.Quality >= 0 && w.Knowledge <= 100 && w.Skill <= 100 && w.Quality <= 100 && w.Knowledge+w.Skill+w.Quality == 100
}

// Formal evidence comes only from assigned work with a known denominator.
// A missing submission is distinguished from an incorrect answer.
type GoalEvidence struct {
	UserID     uint      `json:"-"`
	PointID    string    `json:"pointId"`
	QuestionID string    `json:"questionId"`
	Goal       string    `json:"goal"`
	Stage      string    `json:"stage"`
	Label      string    `json:"label"`
	Earned     float64   `json:"earned"`
	Possible   float64   `json:"possible"`
	Missing    bool      `json:"missing"`
	At         time.Time `json:"at"`
}
type GoalScore struct {
	Goal     string  `json:"goal"`
	Earned   float64 `json:"earned"`
	Possible float64 `json:"possible"`
	Covered  int     `json:"covered"`
}
type Attainment struct {
	Scores  []GoalScore `json:"scores"`
	Overall *float64    `json:"overall" extensions:"x-nullable"`
	Covered int         `json:"covered"`
	Total   int         `json:"total"`
}

func SummarizeGoals(rows []GoalEvidence, weights GoalWeights, total int) Attainment {
	out := Attainment{Total: total, Scores: []GoalScore{}}
	covered := map[string]bool{}
	overall := 0.0
	complete := true
	for i, g := range []string{Knowledge, Skill, Quality} {
		w := []int{weights.Knowledge, weights.Skill, weights.Quality}[i]
		score := GoalScore{Goal: g}
		seen := map[string]bool{}
		for _, e := range rows {
			if e.Goal != g || e.Possible <= 0 {
				continue
			}
			score.Earned += e.Earned
			score.Possible += e.Possible
			seen[e.PointID] = true
			covered[e.PointID] = true
		}
		score.Covered = len(seen)
		out.Scores = append(out.Scores, score)
		if score.Possible > 0 {
			overall += float64(w) * score.Earned / score.Possible
		} else if w > 0 {
			complete = false
		}
	}
	out.Covered = len(covered)
	if complete {
		out.Overall = &overall
	}
	return out
}

func (profile *MasteryProfile) ApplyGoals(rows []GoalEvidence, w GoalWeights, now time.Time, period MasteryPeriod) {
	profile.Weights = w
	latest := map[string]GoalEvidence{}
	for _, row := range rows {
		p, ok := pointsByID[row.PointID]
		if !ok || p.Kind == "extension" || row.Possible <= 0 || row.At.After(now) || row.At.Before(period.StartAt) || (!period.EndAt.IsZero() && !row.At.Before(period.EndAt)) {
			continue
		}
		if strings.HasPrefix(row.QuestionID, "ss-") && !FindScoredStage(row.QuestionID) {
			continue
		}
		key := row.Stage + ":" + QuestionKey(row.QuestionID)
		if old, ok := latest[key]; !ok || row.At.After(old.At) {
			latest[key] = row
		}
	}
	profile.GoalEvidence = []GoalEvidence{}
	for _, e := range latest {
		profile.GoalEvidence = append(profile.GoalEvidence, e)
	}
	sort.Slice(profile.GoalEvidence, func(i, j int) bool {
		a, b := profile.GoalEvidence[i], profile.GoalEvidence[j]
		if a.At.Equal(b.At) {
			return a.QuestionID < b.QuestionID
		}
		return a.At.After(b.At)
	})
	profile.Attainment = SummarizeGoals(profile.GoalEvidence, w, len(profile.Concepts))
}

func FindScoredStage(id string) bool {
	return !strings.HasPrefix(id, "ss-a-") && !strings.HasPrefix(id, "ss-b-") && !strings.HasPrefix(id, "ss-2-9-")
}
