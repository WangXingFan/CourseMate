package classroom

import (
	"encoding/json"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"net/http/httptest"
	"testing"
	"time"
)

func decodeHomeworkPayload[T any](t *testing.T, r *httptest.ResponseRecorder) T {
	t.Helper()
	var result struct {
		Data T `json:"data"`
	}
	if err := json.Unmarshal(r.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	return result.Data
}

func TestAuthoredHomeworkSnapshotsAndDraftRevisions(t *testing.T) {
	db, request := homeworkHTTPFixture(t)
	question := TeacherQuestionRequest{PointID: "point:1.3.2", Goal: "skill", Difficulty: "medium", Kind: "blank", Prompt: "Compute 1/2", Answer: "1/2", Explanation: "Divide one by two."}
	request(4, "POST", "/teacher/homework-questions", question, 403)
	invalid := question
	invalid.PointID = "point:9.9.9"
	request(1, "POST", "/teacher/homework-questions", invalid, 400)
	invalid = question
	invalid.Answer = "not numeric"
	request(1, "POST", "/teacher/homework-questions", invalid, 400)
	q := decodeHomeworkPayload[HomeworkQuestionResponse](t, request(1, "POST", "/teacher/homework-questions", question, 200))
	choice := TeacherQuestionRequest{Kind: "single", Prompt: "Choose two", Options: []string{"1", "2"}, Answer: "2"}
	request(1, "POST", "/teacher/homework-questions", choice, 400)
	choice.Answer = "1"
	q2 := decodeHomeworkPayload[HomeworkQuestionResponse](t, request(1, "POST", "/teacher/homework-questions", choice, 200))
	request(2, "PUT", "/teacher/homework-questions/"+q.ID, question, 404)
	request(2, "DELETE", "/teacher/homework-questions/"+q.ID, nil, 200)
	foreign := decodeHomeworkPayload[TeacherHomeworkLibraryResponse](t, request(2, "GET", "/teacher/homework-library", nil, 200))
	if len(foreign.Questions) != 0 {
		t.Fatal("personal questions leaked")
	}
	input := TeacherPaperRequest{Title: "Personal paper", QuestionIDs: []string{q.ID, q2.ID}, Points: []int{20, 10}}
	request(2, "POST", "/teacher/homework-papers", input, 400)
	paper := decodeHomeworkPayload[HomeworkPaperResponse](t, request(1, "POST", "/teacher/homework-papers", input, 200))
	now := time.Now().UTC()
	publish := HomeworkPublishRequest{BankID: paper.ID, StartsAt: now.Add(-time.Minute), Deadline: now.Add(time.Hour)}
	request(2, "POST", "/classrooms/otherclass/homeworks", publish, 400)
	hw := decodeHomeworkPayload[HomeworkResponse](t, request(1, "POST", "/classrooms/class/homeworks", publish, 200))
	question.PointID = "point:1.3.1"
	question.Answer = "9"
	question.Prompt = "Changed"
	request(1, "PUT", "/teacher/homework-questions/"+q.ID, question, 200)
	request(1, "PUT", "/teacher/homework-papers/"+paper.ID, input, 200)
	request(1, "DELETE", "/teacher/homework-papers/"+paper.ID, nil, 200)
	path := "/homeworks/" + hw.ID
	draft := HomeworkDraftRequest{Answers: [][]string{{"0.5"}, {""}}}
	request(3, "PUT", path+"/draft", draft, 404)
	request(1, "PUT", path+"/draft", draft, 403)
	saved := decodeHomeworkPayload[HomeworkDraftResponse](t, request(4, "PUT", path+"/draft", draft, 200))
	if saved.Revision != 1 {
		t.Fatal("first revision", saved)
	}
	request(4, "PUT", path+"/draft", draft, 409)
	list := decodeHomeworkPayload[StudentHomeworksResponse](t, request(4, "GET", "/student/homeworks", nil, 200))
	if len(list.Items) != 1 || list.Items[0].Draft == nil || list.Items[0].Submission != nil || list.Items[0].Draft.Answers[0][0] != "0.5" {
		t.Fatal("draft not restored independently of submission", list.Items)
	}
	if list.Items[0].Questions[0].Alignment.PointID != "point:1.3.2" || list.Items[0].Questions[0].Prompt != "Compute 1/2" || len(list.Items[0].Questions[0].Accepted) != 0 {
		t.Fatal("snapshot changed or answer leaked")
	}
	draft.Revision = 1
	draft.Answers[1][0] = "1"
	request(4, "PUT", path+"/draft", draft, 200)
	sub := decodeHomeworkPayload[HomeworkSubmissionResponse](t, request(4, "POST", path+"/submissions", HomeworkSubmitRequest{Answers: draft.Answers}, 200))
	if sub.Score != nil || len(sub.Results) == 0 {
		t.Fatal("expected unscored student feedback")
	}
	report := decodeHomeworkPayload[HomeworkReportResponse](t, request(1, "GET", path+"/report", nil, 200))
	if *report.Submissions[0].Score != 30 {
		t.Fatal("snapshot grading")
	}
	draft.Revision = 2
	request(4, "PUT", path+"/draft", draft, 409)
	var count int64
	if err := db.Model(&models.HomeworkDraft{}).Count(&count).Error; err != nil || count != 0 {
		t.Fatalf("draft not cleared atomically: %d %v", count, err)
	}
	// A draft cannot bypass the deadline or a withdrawn assignment.
	publish.BankID = "homework-1"
	other := decodeHomeworkPayload[HomeworkResponse](t, request(1, "POST", "/classrooms/class/homeworks", publish, 200))
	empty := HomeworkDraftRequest{Answers: make([][]string, len(other.Questions))}
	for i, q := range other.Questions {
		empty.Answers[i] = make([]string, q.BlankCount)
	}
	request(4, "PUT", "/homeworks/"+other.ID+"/draft", empty, 200)
	list = decodeHomeworkPayload[StudentHomeworksResponse](t, request(4, "GET", "/student/homeworks", nil, 200))
	if len(list.Items) != 2 {
		t.Fatalf("expected both assignments: %+v", list.Items)
	}
	for _, item := range list.Items {
		if (item.ID == other.ID) != (item.Draft != nil) || (item.ID == hw.ID) != (item.Submission != nil) {
			t.Fatalf("mixed draft and submission across assignments: %+v", item)
		}
	}
	if err := db.Model(&models.ClassroomHomework{}).Where("public_id = ?", other.ID).Update("deadline", now.Add(-time.Minute)).Error; err != nil {
		t.Fatal(err)
	}
	request(4, "PUT", "/homeworks/"+other.ID+"/draft", empty, 409)
	if err := db.Model(&models.ClassroomHomework{}).Where("public_id = ?", other.ID).Updates(map[string]any{"deadline": now.Add(time.Hour), "withdrawn": true}).Error; err != nil {
		t.Fatal(err)
	}
	request(4, "PUT", "/homeworks/"+other.ID+"/draft", empty, 409)
}
