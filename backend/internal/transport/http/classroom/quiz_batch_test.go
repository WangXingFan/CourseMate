package classroom

import (
	"context"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	repo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/classroom"
	"github.com/google/uuid"
	"testing"
	"time"
)

func TestBatchCopyDraftsOwnershipSnapshotsRetryAndWindow(t *testing.T) {
	db, request := homeworkHTTPFixture(t)
	if err := db.AutoMigrate(&models.ClassroomQuiz{}, &models.ClassroomQuizSubmission{}); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&models.Classroom{PublicID: "target", TeacherID: 1, Name: "Target"}).Error; err != nil {
		t.Fatal(err)
	}
	q, err := repo.NewRepo(db).CreateQuiz(context.Background(), domain.Quiz{PublicID: "source", ClassroomID: 1, TeacherID: 1, Title: "Source", Phase: "in_class", Status: "closed", Questions: []domain.QuizQuestion{{ID: "q", Prompt: "Original snapshot", Options: []string{"a", "b"}, Answer: 1}}})
	if err != nil {
		t.Fatal(err)
	}
	start, end := time.Now().Add(time.Hour), time.Now().Add(2*time.Hour)
	in := QuizBatchCopyRequest{RequestID: uuid.NewString(), Targets: []QuizCopyTargetRequest{{ClassroomID: "class", Title: "First", StartsAt: &start, Deadline: &end}, {ClassroomID: "otherclass", Title: "Second"}}}
	path := "/quizzes/source/copies"
	request(4, "POST", path, in, 403)
	request(2, "POST", path, in, 404)
	request(1, "POST", path, in, 404)
	var count int64
	if err := db.Model(&models.ClassroomQuiz{}).Count(&count).Error; err != nil || count != 1 {
		t.Fatalf("partial copy after rejected target: %d %v", count, err)
	}
	in.Targets[1].ClassroomID = "class"
	request(1, "POST", path, in, 400)
	in.Targets[1].ClassroomID = "target"
	result := decodeHomeworkPayload[QuizBatchCopyResponse](t, request(1, "POST", path, in, 200))
	if len(result.Items) != 2 {
		t.Fatal("missing drafts", result)
	}
	for i, item := range result.Items {
		if item.ClassroomID != in.Targets[i].ClassroomID || item.Quiz.Status != "draft" || item.Quiz.SubmissionCount != 0 || item.Quiz.SourceQuizID != "" || item.Quiz.Questions[0].Prompt != q.Questions[0].Prompt {
			t.Fatal("invalid copied snapshot", item)
		}
	}
	retry := decodeHomeworkPayload[QuizBatchCopyResponse](t, request(1, "POST", path, in, 200))
	if retry.Items[0].Quiz.ID != result.Items[0].Quiz.ID {
		t.Fatal("retry duplicated drafts")
	}
	student := decodeHomeworkPayload[StudentQuizListResponse](t, request(4, "GET", "/student/quizzes", nil, 200))
	if len(student.Quizzes) != 1 {
		t.Fatal("drafts visible to student", student)
	}
	id := result.Items[0].Quiz.ID
	edit := QuizDraftRequest{Title: "Adjusted", StartsAt: &start, Deadline: &end}
	request(2, "PATCH", "/quizzes/"+id+"/draft", edit, 404)
	request(1, "PATCH", "/quizzes/"+id+"/draft", edit, 200)
	request(1, "POST", "/quizzes/"+id+"/open", nil, 200)
	request(1, "PATCH", "/quizzes/"+id+"/draft", edit, 400)
	student = decodeHomeworkPayload[StudentQuizListResponse](t, request(4, "GET", "/student/quizzes", nil, 200))
	for _, item := range student.Quizzes {
		if item.ID == id && (item.Status != "scheduled" || len(item.Questions) != 0 || item.Title != "Adjusted") {
			t.Fatal("scheduled questions exposed", item)
		}
	}
	request(4, "POST", "/quizzes/"+id+"/submissions", SubmitQuizRequest{Answers: []int{1}}, 409)
	if err := db.Model(&models.ClassroomQuiz{}).Where("public_id = ?", id).Update("starts_at", time.Now().Add(-time.Minute)).Error; err != nil {
		t.Fatal(err)
	}
	request(4, "POST", "/quizzes/"+id+"/submissions", SubmitQuizRequest{Answers: []int{1}}, 200)
	if err := db.Model(&models.ClassroomQuiz{}).Where("public_id = ?", id).Update("deadline", time.Now().Add(-time.Second)).Error; err != nil {
		t.Fatal(err)
	}
	request(4, "POST", "/quizzes/"+id+"/submissions", SubmitQuizRequest{Answers: []int{1}}, 409)
	request(1, "POST", "/quizzes/"+id+"/open", nil, 400)
	student = decodeHomeworkPayload[StudentQuizListResponse](t, request(4, "GET", "/student/quizzes", nil, 200))
	for _, item := range student.Quizzes {
		if item.ID == id && (item.Status != "closed" || !item.Submitted) {
			t.Fatal("deadline not enforced", item)
		}
	}
	second := decodeHomeworkPayload[QuizReportResponse](t, request(1, "GET", "/quizzes/"+result.Items[1].Quiz.ID+"/submissions", nil, 200))
	if second.Quiz.Status != "draft" || len(second.Submissions) != 0 || second.Quiz.Title != "Second" {
		t.Fatal("drafts not independent", second)
	}
}

func TestBatchCopyRemediationRequiresEachTargetRoster(t *testing.T) {
	db, request := homeworkHTTPFixture(t)
	if err := db.AutoMigrate(&models.ClassroomQuiz{}, &models.ClassroomQuizSubmission{}); err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&models.Classroom{}).Where("public_id = ?", "otherclass").Update("teacher_id", 1).Error; err != nil {
		t.Fatal(err)
	}
	_, err := repo.NewRepo(db).CreateQuiz(context.Background(), domain.Quiz{PublicID: "source", ClassroomID: 1, TeacherID: 1, Title: "Remediation", Purpose: "remediation", TargetStudentIDs: []uint{4}, Phase: "after_class", Status: "closed", Questions: []domain.QuizQuestion{{ID: "q", Prompt: "q", Options: []string{"a", "b"}, Answer: 0}}})
	if err != nil {
		t.Fatal(err)
	}
	in := QuizBatchCopyRequest{RequestID: uuid.NewString(), Targets: []QuizCopyTargetRequest{{ClassroomID: "class", Title: "A", StudentIDs: []string{"student"}}, {ClassroomID: "otherclass", Title: "B", StudentIDs: []string{"student"}}}}
	request(1, "POST", "/quizzes/source/copies", in, 400)
	in.Targets[1].StudentIDs = []string{"otherstudent"}
	result := decodeHomeworkPayload[QuizBatchCopyResponse](t, request(1, "POST", "/quizzes/source/copies", in, 200))
	for _, item := range result.Items {
		if item.Quiz.TargetCount != 1 {
			t.Fatal("wrong recipients")
		}
		request(1, "POST", "/quizzes/"+item.Quiz.ID+"/open", nil, 200)
	}
	request(3, "POST", "/quizzes/"+result.Items[0].Quiz.ID+"/submissions", SubmitQuizRequest{Answers: []int{0}}, 404)
	request(3, "POST", "/quizzes/"+result.Items[1].Quiz.ID+"/submissions", SubmitQuizRequest{Answers: []int{0}}, 200)
}
