package classroom

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
)

func TestStudentInboxHidesLegacyGradeChangesAndLabComments(t *testing.T) {
	db, request := homeworkHTTPFixture(t)
	messages := []models.TeachingMessage{
		{ID: "batch", StudentID: 4, Kind: "score_changed", TargetKind: "lab_assessment", TargetID: "L2"},
		{ID: "task", StudentID: 4, Kind: "score_changed", TargetKind: "lab_assessment", TargetID: "L2-4"},
		{ID: "homework", StudentID: 4, Kind: "score_changed", TargetKind: "homework", TargetID: "assignment"},
		{ID: "comment", StudentID: 4, Kind: "lab_comment_updated", TargetKind: "lab_report", TargetID: "report"},
		{ID: "release", StudentID: 4, Kind: "feedback_released", TargetKind: "homework", TargetID: "assignment"},
	}
	if err := db.Create(&messages).Error; err != nil {
		t.Fatal(err)
	}
	for _, query := range []string{"", "?unread=true"} {
		inbox := decodeHomeworkPayload[TeachingMessagesResponse](t, request(4, "GET", "/student/teaching-messages"+query, nil, 200))
		if inbox.UnreadCount != 1 || len(inbox.Items) != 1 || inbox.Items[0].ID != "release" {
			t.Fatalf("unexpected student inbox: %+v", inbox)
		}
	}
	request(4, "POST", "/student/teaching-messages/task/read", nil, 404)
	request(4, "POST", "/student/teaching-messages/homework/read", nil, 404)
	request(4, "POST", "/student/teaching-messages/comment/read", nil, 404)
}

func TestTeachingMessagesFollowHomeworkChangesAndOwnership(t *testing.T) {
	db, request := homeworkHTTPFixture(t)
	now := time.Now().UTC()
	var published struct {
		Data HomeworkResponse `json:"data"`
	}
	if err := json.Unmarshal(request(1, "POST", "/classrooms/class/homeworks", HomeworkPublishRequest{BankID: "homework-1", StartsAt: now.Add(-time.Hour), Deadline: now.Add(time.Hour)}, 200).Body.Bytes(), &published); err != nil {
		t.Fatal(err)
	}
	id := published.Data.ID
	path := "/homeworks/" + id
	list := func(actor uint, query string) TeachingMessagesResponse {
		t.Helper()
		var body struct {
			Data TeachingMessagesResponse `json:"data"`
		}
		if err := json.Unmarshal(request(actor, "GET", "/student/teaching-messages"+query, nil, 200).Body.Bytes(), &body); err != nil {
			t.Fatal(err)
		}
		return body.Data
	}
	request(1, "GET", "/student/teaching-messages", nil, 403)
	request(4, "GET", "/student/teaching-messages?offset=-1", nil, 400)
	request(4, "GET", "/student/teaching-messages?unread=invalid", nil, 400)
	request(2, "PATCH", path+"/deadline", HomeworkDeadlineRequest{Deadline: now.Add(2 * time.Hour), Reason: "unauthorized"}, 404)
	if len(list(4, "").Items) != 0 {
		t.Fatal("failed change emitted a message")
	}
	request(1, "PATCH", path+"/deadline", HomeworkDeadlineRequest{Deadline: now.Add(2 * time.Hour), StudentID: "student", Reason: "makeup"}, 200)
	inbox := list(4, "?unread=true")
	if inbox.UnreadCount != 1 || len(inbox.Items) != 1 || inbox.Items[0].Kind != "makeup_opened" || inbox.Items[0].TargetID != id {
		t.Fatalf("makeup inbox: %+v", inbox)
	}
	if len(list(3, "").Items) != 0 {
		t.Fatal("another class received makeup")
	}
	message := inbox.Items[0].ID
	request(3, "POST", "/student/teaching-messages/"+message+"/read", nil, 404)
	request(4, "POST", "/student/teaching-messages/"+message+"/read", nil, 200)
	request(4, "POST", "/student/teaching-messages/"+message+"/read", nil, 200)
	// A fresh request/session sees the persisted read state, and history remains.
	if inbox = list(4, "?unread=true"); inbox.UnreadCount != 0 || len(inbox.Items) != 0 {
		t.Fatal("read state did not persist")
	}
	if inbox = list(4, ""); len(inbox.Items) != 1 || inbox.Items[0].ReadAt == nil {
		t.Fatal("read history disappeared")
	}
	// A class extension inside the personal window does not change this student's deadline.
	request(1, "POST", path+"/manage", HomeworkManageRequest{Action: "extend", Deadline: now.Add(90 * time.Minute), Reason: "class extension"}, 200)
	if len(list(4, "").Items) != 1 {
		t.Fatal("unaffected personal window was notified")
	}
	answers := make([][]string, len(published.Data.Questions))
	for i, q := range published.Data.Questions {
		answers[i] = make([]string, q.BlankCount)
	}
	request(4, "POST", path+"/submissions", HomeworkSubmitRequest{Answers: answers, ConfirmBlank: true}, 200)
	request(1, "PATCH", path+"/deadline", HomeworkDeadlineRequest{Deadline: now.Add(3 * time.Hour), Reason: "class extension"}, 200)
	if len(list(4, "").Items) != 1 {
		t.Fatal("submitted student received deadline notification")
	}
	request(1, "POST", path+"/students/student/corrections", HomeworkCorrectRequest{Score: 42, Reason: "manual correction"}, 200)
	request(1, "POST", path+"/grades/adjust", HomeworkAdjustmentRequest{Delta: 5, Reason: "class adjustment"}, 200)
	if inbox = list(4, "?unread=true"); inbox.UnreadCount != 0 || len(inbox.Items) != 0 {
		t.Fatalf("grade changes appeared in inbox: %+v", inbox)
	}
	if err := db.Model(&models.ClassroomHomework{}).Where("public_id = ?", id).Updates(map[string]any{"deadline": now.Add(-time.Minute), "deadline_changes": "[]"}).Error; err != nil {
		t.Fatal(err)
	}
	request(1, "POST", path+"/manage", HomeworkManageRequest{Action: "release", Reason: "publish feedback"}, 200)
	request(1, "POST", path+"/manage", HomeworkManageRequest{Action: "release", Reason: "retry"}, 200)
	if inbox = list(4, "?unread=true"); inbox.UnreadCount != 1 || len(inbox.Items) != 1 || inbox.Items[0].Kind != "feedback_released" {
		t.Fatalf("release inbox: %+v", inbox)
	}
	if len(list(3, "").Items) != 0 {
		t.Fatal("grade or answer notification leaked")
	}
	var rows int64
	if err := db.Model(&models.TeachingMessage{}).Count(&rows).Error; err != nil || rows != 2 {
		t.Fatalf("unexpected message count %d: %v", rows, err)
	}
}

func TestDeadlineMessagesOnlyReachAffectedClassmates(t *testing.T) {
	db, request := homeworkHTTPFixture(t)
	now := time.Now().UTC()
	if err := db.Model(&models.ClassroomStudent{}).Where("student_id = ?", 3).Updates(map[string]any{"classroom_id": 1, "created_at": now.Add(-time.Hour)}).Error; err != nil {
		t.Fatal(err)
	}
	var body struct {
		Data HomeworkResponse `json:"data"`
	}
	if err := json.Unmarshal(request(1, "POST", "/classrooms/class/homeworks", HomeworkPublishRequest{BankID: "homework-1", StartsAt: now.Add(-time.Hour), Deadline: now.Add(time.Hour)}, 200).Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	path := "/homeworks/" + body.Data.ID
	request(1, "PATCH", path+"/deadline", HomeworkDeadlineRequest{Deadline: now.Add(3 * time.Hour), StudentID: "student", Reason: "personal window"}, 200)
	request(1, "PATCH", path+"/deadline", HomeworkDeadlineRequest{Deadline: now.Add(2 * time.Hour), Reason: "class window"}, 200)
	var messages []models.TeachingMessage
	if err := db.Order("created_at ASC").Find(&messages).Error; err != nil {
		t.Fatal(err)
	}
	if len(messages) != 2 || messages[0].StudentID != 4 || messages[0].Kind != "makeup_opened" || messages[1].StudentID != 3 || messages[1].Kind != "deadline_changed" {
		t.Fatalf("affected recipients: %+v", messages)
	}
	// Both personal and class deadlines still match the student-facing page.
	for actor, deadline := range map[uint]time.Time{3: now.Add(2 * time.Hour), 4: now.Add(3 * time.Hour)} {
		var list struct {
			Data StudentHomeworksResponse `json:"data"`
		}
		if err := json.Unmarshal(request(actor, "GET", "/student/homeworks", nil, 200).Body.Bytes(), &list); err != nil {
			t.Fatal(err)
		}
		if len(list.Data.Items) != 1 || !list.Data.Items[0].Deadline.Equal(deadline) {
			t.Fatalf("actor %d deadline mismatch: %+v", actor, list)
		}
	}
}
