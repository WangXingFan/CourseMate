package classroom

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/channel"
	classrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/classroom"
	learningrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/learning"
)

func TestArchiveAndRestoreClassroom(t *testing.T) {
	db, request := homeworkHTTPFixture(t)
	ctx := t.Context()
	repo := classrepo.NewRepo(db)
	models := &channel.Service{}
	models.SetArchivedStudentCheck(repo.IsArchivedStudent)
	joined, err := repo.GetStudentClassroom(ctx, 4)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	publish := HomeworkPublishRequest{BankID: "homework-1", StartsAt: now.Add(-time.Hour), Deadline: now.Add(time.Hour)}
	paper := decodeHomeworkPayload[HomeworkResponse](t, request(1, "POST", "/classrooms/class/homeworks", publish, 200))
	request(1, "PUT", "/classrooms/class/experiments/L1", map[string]bool{"open": true}, 200)
	const path = "/classrooms/class/archive"
	archive := map[string]bool{"archived": true}
	restore := map[string]bool{"archived": false}
	request(4, "PUT", path, archive, 403)
	request(2, "PUT", path, archive, 404)
	request(1, "PUT", path, archive, 200)
	request(1, "PUT", path, archive, 200)
	request(1, "POST", "/classrooms/class/homeworks", publish, 409)
	request(1, "DELETE", "/classrooms/class", nil, 409)
	if body := request(4, "GET", "/student/quizzes", nil, 403).Body.String(); !strings.Contains(body, "classroom.course_ended") {
		t.Fatalf("missing end-of-course status: %s", body)
	}
	request(4, "GET", "/student/homeworks", nil, 403)
	request(4, "POST", "/homeworks/"+paper.ID+"/submissions", HomeworkSubmitRequest{Answers: [][]string{{"0"}}}, 403)
	if access, err := learningrepo.NewRepo(db).VirtualLabAccess(ctx, 4); err != nil || access["L1"] {
		t.Fatalf("archived lab access %v, %v", access, err)
	}
	if _, err := models.ResolveRoute(ctx, channel.ResolveRouteInput{UserID: 4}); !errors.Is(err, channel.ErrModelAccessDenied) {
		t.Fatalf("archived model access: %v", err)
	}
	request(2, "POST", "/classrooms/otherclass/students", AddStudentRequest{Username: "student"}, 200)
	request(1, "PUT", path, restore, 409)
	if archived, err := repo.IsArchivedStudent(ctx, 4); err != nil || archived {
		t.Fatalf("new class model access blocked: %v", err)
	}
	if c, err := repo.GetStudentClassroom(ctx, 4); err != nil || c.PublicID != "otherclass" {
		t.Fatalf("new class displaced: %v, %v", c, err)
	}
	list := decodeHomeworkPayload[ClassroomListResponse](t, request(1, "GET", "/classrooms", nil, 200))
	if len(list.Classrooms) != 1 || !list.Classrooms[0].Archived || list.Classrooms[0].StudentCount != 1 {
		t.Fatalf("archive lost: %+v", list)
	}
	roster := decodeHomeworkPayload[StudentListResponse](t, request(1, "GET", "/classrooms/class/students", nil, 200))
	if len(roster.Students) != 1 || roster.Students[0].ID != "student" {
		t.Fatalf("original roster: %+v", roster)
	}
	request(1, "GET", "/homeworks/"+paper.ID+"/report", nil, 200)
	request(2, "DELETE", "/classrooms/otherclass/students/student", nil, 200)
	request(1, "PUT", path, restore, 200)
	request(4, "GET", "/student/homeworks", nil, 200)
	if c, err := repo.GetStudentClassroom(ctx, 4); err != nil || !c.JoinedAt.Equal(joined.JoinedAt) || !c.Lab1Open || c.ArchivedAt != nil {
		t.Fatalf("restored class: %v, %v", c, err)
	}
}
