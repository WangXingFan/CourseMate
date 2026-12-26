package classroom

import "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/exports"

type PointScoreReport struct {
	Points   []PointComparison   `json:"points"`
	Students []PointScoreStudent `json:"students"`
}

type PointComparison struct {
	Number    string             `json:"number"`
	Title     string             `json:"title"`
	Average   *float64           `json:"average" extensions:"x-nullable"`
	Aggregate *float64           `json:"aggregate" extensions:"x-nullable"`
	Knowledge *float64           `json:"knowledge" extensions:"x-nullable"`
	Skill     *float64           `json:"skill" extensions:"x-nullable"`
	Quality   *float64           `json:"quality" extensions:"x-nullable"`
	Graded    int                `json:"graded"`
	Lost      int                `json:"lost"`
	Bands     [5]int             `json:"bands"`  // Descending from 90+ to below 60, before rounding.
	Weekly    map[string]float64 `json:"weekly"` // Beijing Monday (YYYY-MM-DD), absent when ungraded.
}

type PointScoreStudent struct {
	Name     string                        `json:"name"`
	Username string                        `json:"username"`
	Scores   map[string]StudentPointResult `json:"scores"` // Keyed by point number.
}

type StudentPointResult struct {
	Rate      float64 `json:"rate"`
	Submitted int     `json:"submitted"`
}

func pointComparisons(points []exports.PointComparison) []PointComparison {
	result := make([]PointComparison, len(points))
	for i, p := range points {
		result[i] = PointComparison{
			Number: p.Number, Title: p.Title, Average: p.Average, Aggregate: p.Aggregate,
			Knowledge: p.Knowledge, Skill: p.Skill, Quality: p.Quality,
			Graded: p.Graded, Lost: p.Lost, Bands: p.Bands, Weekly: p.Weekly,
		}
	}
	return result
}

func pointScoreResponse(report *exports.PointScoreReport) PointScoreReport {
	students := make([]PointScoreStudent, len(report.Students))
	for i, student := range report.Students {
		scores := make(map[string]StudentPointResult, len(student.Scores))
		for number, score := range student.Scores {
			scores[number] = StudentPointResult{Rate: score.Rate, Submitted: score.Submitted}
		}
		students[i] = PointScoreStudent{Name: student.Name, Username: student.Username, Scores: scores}
	}
	return PointScoreReport{Points: pointComparisons(report.Points), Students: students}
}
