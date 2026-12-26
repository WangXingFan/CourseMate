package exports

import (
	"context"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

// Freeze the same computed points shown by the workbook and teaching report.
// The client supplies labels and a period, never a roster or a set of grades.
func ArchiveGoals(ctx context.Context, service *classroom.Service, actor uint, id, term, title string, period learning.MasteryPeriod) (*classroom.GoalArchive, error) {
	report, practices, err := service.TeachingReport(ctx, actor, id, "", period)
	if err != nil {
		return nil, err
	}
	if !report.CanEditWeights {
		return nil, classroom.ErrForbidden
	}
	scores, err := MasteryScores(report, "")
	if err != nil {
		return nil, err
	}
	archive := &classroom.GoalArchive{
		Header:  classroom.GoalArchiveHeader{ClassroomID: report.ClassroomID, ClassroomName: report.ClassroomName, Term: term, Title: title, Period: period},
		Weights: report.Weights, Attainment: report.Attainment, Practices: practices,
	}
	for _, point := range scores.Points {
		archive.Points = append(archive.Points, point.PointStatistics)
	}
	for i, person := range scores.Students {
		student := report.Students[i]
		rates := make(map[string]float64, len(person.Scores))
		for number, result := range person.Scores {
			// Paired means, like class means, use unrounded student rates.
			rates[number] = result.score.rate()
		}
		archive.Students = append(archive.Students, classroom.ArchivedStudent{ID: student.ID, Name: person.Name, Username: person.Username,
			Attainment: student.Attainment, Evidence: student.GoalEvidence, Rates: rates})
	}
	if err := service.SaveGoalArchive(ctx, actor, archive); err != nil {
		return nil, err
	}
	return archive, nil
}
