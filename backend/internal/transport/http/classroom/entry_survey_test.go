package classroom

import (
	"encoding/json"
	"strconv"
	"strings"
	"testing"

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

func TestEntrySurveyLifecycle(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.ArchivedClassroomStudent{}, &models.ClassroomSurvey{}, &models.ClassroomSurveySubmission{}); err != nil {
		t.Fatal(err)
	}
	users := handlerTestUsers{}
	for i, role := range []string{"teacher", "teacher", "admin", "student", "student"} {
		name := role + strconv.Itoa(i)
		u := models.User{Username: name, PublicID: name, Role: role, Status: "active"}
		if err := db.Create(&u).Error; err != nil {
			t.Fatal(err)
		}
		users[u.ID] = user.User{ID: u.ID, Role: role}
	}
	repo := persistence.NewRepo(db)
	class, err := repo.CreateClassroom(t.Context(), domain.Classroom{PublicID: "one", Name: "One", TeacherID: 1})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []uint{4, 5} {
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
	const teacher, student = "classrooms/one/entry-survey", "student/entry-survey"
	const open = `{"surveyId":"signals-entry-v1","status":"open"}`
	if strings.Contains(call(4, "GET", student, "", 200), "sections") {
		t.Fatal("draft visible")
	}
	call(2, "PUT", teacher, open, 404)
	call(3, "GET", teacher, "", 403)
	call(4, "GET", teacher, "", 403)
	call(1, "PUT", teacher, open, 200)
	form := domain.SignalsEntrySurvey()
	req := SubmitEntrySurveyRequest{ClassroomID: "one", SurveyID: form.ID, Answers: map[string]EntrySurveyAnswer{}}
	for _, s := range form.Sections {
		for _, q := range s.Questions {
			if !q.Optional {
				req.Answers[q.ID] = EntrySurveyAnswer{Choices: []int{0}}
			}
		}
	}
	submit := func(status int) {
		t.Helper()
		data, err := json.Marshal(req)
		if err != nil {
			t.Fatal(err)
		}
		call(4, "POST", student, string(data), status)
	}
	req.ClassroomID = "other"
	submit(400)
	req.ClassroomID = "one"
	req.Answers["difficulty"] = EntrySurveyAnswer{Choices: []int{1, 6}}
	submit(400)
	req.Answers["difficulty"] = EntrySurveyAnswer{Choices: []int{1, 2}}
	req.Answers["comment"] = EntrySurveyAnswer{Text: "private note"}
	call(1, "PUT", teacher, `{"surveyId":"signals-entry-v1","status":"closed"}`, 200)
	submit(409)
	call(1, "PUT", teacher, open, 200)
	submit(200)
	submit(409)
	mine := call(4, "GET", student, "", 200)
	if !strings.Contains(mine, "private note") || strings.Contains(mine, "correctIndex") || strings.Contains(mine, "teachingTip") {
		t.Fatal("invalid student view")
	}
	if strings.Contains(call(5, "GET", student, "", 200), "private note") {
		t.Fatal("another student's answer visible")
	}
	call(2, "GET", teacher, "", 404)
	report := call(1, "GET", teacher, "", 200)
	if !strings.Contains(report, "private note") || !strings.Contains(report, "correctIndex") {
		t.Fatal("missing teacher data")
	}
	if err := repo.RemoveClassroomStudent(t.Context(), class.ID, 1, "student3"); err != nil {
		t.Fatal(err)
	}
	call(4, "GET", student, "", 403)
	if strings.Contains(call(1, "GET", teacher, "", 200), "private note") {
		t.Fatal("departed student still in report")
	}
}
