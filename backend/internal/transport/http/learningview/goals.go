package learningview

import (
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

type QuestionMapping struct {
	PointID    string `json:"pointId"`
	Title      string `json:"title"`
	Goal       string `json:"goal"`
	Difficulty string `json:"difficulty"`
	Href       string `json:"href"`
}

type GoalWeights struct {
	Knowledge int `json:"knowledge"`
	Skill     int `json:"skill"`
	Quality   int `json:"quality"`
	Version   int `json:"version"`
}

type GoalEvidence struct {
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

func AttainmentResponse(value domain.Attainment) Attainment {
	scores := make([]GoalScore, len(value.Scores))
	for i, score := range value.Scores {
		scores[i] = GoalScore(score)
	}
	return Attainment{Scores: scores, Overall: value.Overall, Covered: value.Covered, Total: value.Total}
}

func GoalEvidenceResponse(rows []domain.GoalEvidence) []GoalEvidence {
	result := make([]GoalEvidence, len(rows))
	for i, row := range rows {
		result[i] = GoalEvidence{
			PointID: row.PointID, QuestionID: row.QuestionID, Goal: row.Goal, Stage: row.Stage,
			Label: row.Label, Earned: row.Earned, Possible: row.Possible, Missing: row.Missing, At: row.At,
		}
	}
	return result
}
