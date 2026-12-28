package classroom

import (
	"testing"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
)

func TestQuizWithdrawalAndDeletion(t *testing.T) {
	db, request := homeworkHTTPFixture(t)
	if err := db.AutoMigrate(&models.ClassroomQuiz{}, &models.ClassroomQuizSubmission{}); err != nil {
		t.Fatal(err)
	}
	create := func() string {
		body := CreateQuizRequest{Title: "Preview", LessonIDs: []string{"ss-3-9"}}
		data := decodeHomeworkPayload[QuizDataResponse](t, request(1, "POST", "/classrooms/class/quizzes", body, 200))
		return "/quizzes/" + data.Quiz.ID
	}
	studentQuizzes := func() []StudentQuizResponse {
		return decodeHomeworkPayload[StudentQuizListResponse](t, request(4, "GET", "/student/quizzes", nil, 200)).Quizzes
	}

	path := create()
	request(1, "POST", path+"/withdraw", nil, 400)
	request(1, "DELETE", path, nil, 200)
	request(1, "POST", path+"/open", nil, 404)

	path = create()
	request(1, "POST", path+"/open", nil, 200)
	answers := SubmitQuizRequest{Answers: []int{0}}
	request(4, "POST", path+"/submissions", answers, 200)
	for actor, status := range map[uint]int{2: 404, 4: 403} {
		request(actor, "POST", path+"/withdraw", nil, status)
		request(actor, "DELETE", path, nil, status)
	}
	request(1, "POST", path+"/withdraw", nil, 200)
	request(1, "POST", path+"/close", nil, 400)
	request(4, "POST", path+"/submissions", answers, 409)
	if len(studentQuizzes()) != 0 {
		t.Fatal("withdrawn quiz is still visible to students")
	}
	report := decodeHomeworkPayload[QuizReportResponse](t, request(1, "GET", path+"/submissions", nil, 200))
	if report.Quiz.Status != "draft" || report.Quiz.OpenedAt != nil || report.Quiz.ClosedAt != nil || len(report.Submissions) != 1 {
		t.Fatalf("withdrawal did not preserve the answer sheet in the draft: %+v", report)
	}
	request(1, "POST", path+"/open", nil, 200)
	if items := studentQuizzes(); len(items) != 1 || !items[0].Submitted {
		t.Fatal("republishing lost the student's submission")
	}
	request(4, "POST", path+"/submissions", answers, 409)
	request(1, "DELETE", path, nil, 200)
	request(1, "GET", path+"/submissions", nil, 404)
	request(4, "POST", path+"/submissions", answers, 404)
	var count int64
	if err := db.Model(&models.ClassroomQuizSubmission{}).Count(&count).Error; err != nil || count != 0 || len(studentQuizzes()) != 0 {
		t.Fatalf("deleted quiz or answers remain: %d %v", count, err)
	}

	path = create()
	request(1, "POST", path+"/open", nil, 200)
	request(1, "POST", path+"/close", nil, 200)
	retest := decodeHomeworkPayload[QuizDataResponse](t, request(1, "POST", path+"/followup", nil, 200))
	request(1, "POST", path+"/withdraw", nil, 400)
	request(1, "DELETE", path, nil, 400)
	request(1, "DELETE", "/quizzes/"+retest.Quiz.ID, nil, 200)
	request(1, "POST", path+"/withdraw", nil, 200)
}
