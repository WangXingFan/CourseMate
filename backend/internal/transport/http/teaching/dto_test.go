package teaching

import (
	"reflect"
	"testing"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
)

func TestStudentProjectViewHidesGradesWithoutChangingSubmission(t *testing.T) {
	input := domain.ProjectSubmission{SelfScores: []float64{1, 2}, Grades: []domain.ProjectGrade{{Scores: []float64{3, 4}}}}
	view := toProjectView(domain.ProjectView{Submission: &input})
	if len(view.Submission.SelfScores) != 0 || len(view.Submission.Grades) != 0 {
		t.Fatal("student received project scores")
	}
	if !reflect.DeepEqual(input.SelfScores, []float64{1, 2}) || len(input.Grades) != 1 {
		t.Fatal("student response changed stored evidence")
	}
}
