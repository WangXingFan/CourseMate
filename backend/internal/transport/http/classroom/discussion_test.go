package classroom

import (
	"encoding/json"
	"strconv"
	"strings"
	"testing"
	"time"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	persistence "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func TestDiscussionLifecycle(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.ArchivedClassroomStudent{}, &models.ClassroomGroupPlan{}, &models.ClassroomDiscussion{}, &models.ClassroomDiscussionPost{}); err != nil {
		t.Fatal(err)
	}
	users := handlerTestUsers{}
	for i, role := range []string{"teacher", "teacher", "admin", "student", "student", "student"} {
		name := role + strconv.Itoa(i)
		u := models.User{Username: name, PublicID: name, Role: role, Status: "active"}
		if err := db.Create(&u).Error; err != nil {
			t.Fatal(err)
		}
		users[u.ID] = user.User{ID: u.ID, PublicID: name, Role: role}
	}
	repo := persistence.NewRepo(db)
	class, err := repo.CreateClassroom(t.Context(), domain.Classroom{PublicID: "one", Name: "One", TeacherID: 1})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []uint{4, 5, 6} {
		if err := db.Create(&models.ClassroomStudent{StudentID: id, ClassroomID: class.ID}).Error; err != nil {
			t.Fatal(err)
		}
	}
	router := gin.New()
	group := router.Group("/api/v1", func(c *gin.Context) {
		id, _ := strconv.Atoi(c.GetHeader("X-Test-User-ID"))
		c.Set(middleware.ContextKeyUserID, uint(id))
	})
	NewModule(NewHandler(app.NewService(repo, users))).RegisterRoutes(group)
	call := func(user uint, method, path, body string, status int) string {
		t.Helper()
		r := performClassroomRequest(router, method, "/api/v1/"+path, body, user)
		if r.Code != status {
			t.Fatalf("%s %s as %d: %d %s", method, path, user, r.Code, r.Body.String())
		}
		return r.Body.String()
	}

	const plans = "classrooms/one/group-plans"
	const discussions = "classrooms/one/discussions"
	const groups = `[["student3","student4"],["student5"]]`
	call(1, "PUT", plans, `{"name":"P","groups":[["student3"],["student3"]]}`, 400)
	call(1, "PUT", plans, `{"name":"P","groups":`+groups+`}`, 200)
	call(4, "GET", plans, "", 403)
	if !strings.Contains(call(1, "GET", plans, "", 200), "student5") {
		t.Fatal("missing plan")
	}
	deadline := time.Now().Add(time.Hour).UTC().Format(time.RFC3339)
	req := `{"title":"signals","mode":"both","phase":"in_class","blind":true,"share":true,"graded":true,"groups":` + groups + `,"deadline":"` + deadline + `"}`
	call(2, "POST", discussions, req, 404)
	call(4, "POST", discussions, req, 403)
	var result struct{ Data DiscussionCreated }
	if err := json.Unmarshal([]byte(call(1, "POST", discussions, req, 200)), &result); err != nil {
		t.Fatal(err)
	}
	room := discussions + "/" + result.Data.ID
	call(1, "PUT", plans, `{"name":"P","groups":[["student3","student5"],["student4"]]}`, 200)
	call(2, "GET", room, "", 404)
	call(3, "GET", room, "", 403)
	post := func(actor uint, body string, status int) {
		t.Helper()
		call(actor, "POST", room+"/posts", body, status)
	}
	const opinion = `{"kind":"opinion","group":1,"text":"private-view"}`
	const conclusion = `{"kind":"conclusion","group":1,"text":"our-result"}`
	post(6, opinion, 403)
	post(4, conclusion, 400)
	post(4, opinion, 200)
	post(4, opinion, 409)
	post(4, conclusion, 200)
	if strings.Contains(call(5, "GET", room, "", 200), "private-view") {
		t.Fatal("blind mode")
	}
	post(5, opinion, 200)
	post(5, conclusion, 409)
	post(5, `{"kind":"reply","group":1,"text":"reply"}`, 200)
	post(6, `{"kind":"opinion","group":2,"text":"mine"}`, 200)
	if strings.Contains(call(6, "GET", room, "", 200), "our-result") {
		t.Fatal("early cross-group sharing")
	}
	post(6, `{"kind":"conclusion","group":2,"text":"other"}`, 200)
	shared := call(6, "GET", room, "", 200)
	if strings.Contains(shared, "private-view") || strings.Contains(shared, "student3") || !strings.Contains(shared, "our-result") {
		t.Fatal("wrong group visibility")
	}
	if !strings.Contains(call(4, "GET", "student/discussions", "", 200), `"complete":true`) {
		t.Fatal("missing completion")
	}
	call(4, "PATCH", room, `{"action":"close"}`, 403)
	call(1, "PATCH", room, `{"action":"close"}`, 200)
	post(4, `{"kind":"reply","group":1,"text":"late"}`, 409)
	const grade = `{"kind":"review","group":1,"target":"student3","score":85,"text":"teacher-only-note"}`
	post(1, grade, 200)
	post(1, strings.Replace(grade, "85", "90", 1), 200)
	if strings.Contains(call(5, "GET", room, "", 200), "teacher-only-note") || !strings.Contains(call(4, "GET", room, "", 200), `"score":90`) {
		t.Fatal("review scope")
	}
	call(1, "PATCH", room, `{"action":"extend","deadline":"`+deadline+`"}`, 200)
	post(4, grade, 400)
	post(4, `{"kind":"reply","group":1,"text":"after class"}`, 200)

	// A temporary group can include only students present for this session.
	temporary := `{"title":"temporary","mode":"group","phase":"in_class","groups":[["student3","student4"]],"deadline":"` + deadline + `"}`
	if err := json.Unmarshal([]byte(call(1, "POST", discussions, temporary, 200)), &result); err != nil {
		t.Fatal(err)
	}
	room = discussions + "/" + result.Data.ID
	call(6, "GET", room, "", 404)
	if strings.Contains(call(6, "GET", "student/discussions", "", 200), "temporary") {
		t.Fatal("absent student received the task")
	}
	post(4, opinion, 400)
	post(5, conclusion, 200)
	post(1, grade, 400)
	if !strings.Contains(call(4, "GET", room, "", 200), `"complete":true`) {
		t.Fatal("a group conclusion should complete the task for every member")
	}
	individual := `{"title":"solo","mode":"individual","phase":"after_class","deadline":"` + deadline + `"}`
	if err := json.Unmarshal([]byte(call(1, "POST", discussions, individual, 200)), &result); err != nil {
		t.Fatal(err)
	}
	room = discussions + "/" + result.Data.ID
	post(4, opinion, 200)
	post(4, conclusion, 400)
	if !strings.Contains(call(6, "GET", room, "", 200), "private-view") {
		t.Fatal("missing class-wide opinion")
	}
	// Peer reviews require both conclusions, prohibit self-grading and upsert
	// one score per author and target group. Teachers retain the authors.
	peerRequest := strings.Replace(req, `"graded":true`, `"graded":true,"peerGrading":true,"groupGrading":true,"teacherWeight":60`, 1)
	call(1, "POST", discussions, strings.Replace(peerRequest, `"teacherWeight":60`, `"teacherWeight":101`, 1), 400)
	if err := json.Unmarshal([]byte(call(1, "POST", discussions, peerRequest, 200)), &result); err != nil {
		t.Fatal(err)
	}
	room = discussions + "/" + result.Data.ID
	const peer = `{"kind":"peer_review","group":2,"score":0,"text":"peer-feedback"}`
	post(4, peer, 400)
	post(4, opinion, 200)
	post(4, conclusion, 200)
	post(4, peer, 400)
	post(6, `{"kind":"opinion","group":2,"text":"view"}`, 200)
	post(6, `{"kind":"conclusion","group":2,"text":"second-group"}`, 200)
	post(4, strings.Replace(peer, `"group":2`, `"group":1`, 1), 400)
	post(4, peer, 200)
	post(4, strings.Replace(peer, `"score":0`, `"score":101`, 1), 400)
	post(4, `{"kind":"group_review","group":1,"score":90}`, 400)
	post(1, peer, 400)
	post(5, peer, 400) // Has not submitted a personal view in blind mode.
	post(5, opinion, 200)
	post(5, strings.Replace(peer, `"score":0`, `"score":100`, 1), 200)
	post(1, `{"kind":"group_review","group":2,"score":90,"text":"group-note"}`, 200)
	shared = call(6, "GET", room, "", 200)
	if !strings.Contains(shared, `"total":74`) || !strings.Contains(shared, `"peerCount":2`) || strings.Contains(shared, "student3") || !strings.Contains(shared, "peer-feedback") {
		t.Fatalf("peer totals or anonymity: %s", shared)
	}
	if !strings.Contains(call(1, "GET", room, "", 200), `"author":"student3"`) || strings.Contains(call(5, "GET", room, "", 200), "group-note") {
		t.Fatal("teacher traceability or group privacy")
	}
	post(4, strings.Replace(peer, `"score":0`, `"score":80`, 1), 200)
	if !strings.Contains(call(6, "GET", room, "", 200), `"total":90`) {
		t.Fatal("updating a review duplicated its weight")
	}
	call(1, "PATCH", room, `{"action":"close"}`, 200)
	post(4, peer, 409)
	post(1, `{"kind":"group_review","group":2,"score":0}`, 200)
	if !strings.Contains(call(6, "GET", room, "", 200), `"total":36`) {
		t.Fatal("zero teacher grade was lost")
	}
	if err := db.Model(&models.ClassroomDiscussionPost{}).Where("discussion_id = ? AND kind = ? AND author = ?", result.Data.ID, "opinion", "student4").Delete(&models.ClassroomDiscussionPost{}).Error; err != nil {
		t.Fatal(err)
	}
	// Blind members retain the shared grade but cannot use review text to
	// bypass the requirement to submit a personal view.
	post(1, `{"kind":"group_review","group":1,"score":80,"text":"answer-in-group-review"}`, 200)
	shared = call(5, "GET", room, "", 200)
	if strings.Contains(shared, "answer-in-group-review") || !strings.Contains(shared, `"teacherScore":80`) {
		t.Fatal("blind review visibility or shared grade")
	}
	if err := repo.RemoveClassroomStudent(t.Context(), class.ID, 1, "student3"); err != nil {
		t.Fatal(err)
	}
	call(4, "GET", room, "", 403)
}
