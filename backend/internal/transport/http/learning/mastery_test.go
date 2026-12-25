package learning

import (
	"context"
	"encoding/json"
	"net/url"
	"path/filepath"
	"testing"
	"time"

	classapp "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/learning"
	classdomain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	classrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/classroom"
	labrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/learning"
	teachingrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/teaching"
	userrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/user"
	classhttp "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/learningview"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func TestMasterySourcesAndClassroomIsolation(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "mastery.db")), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, _ := db.DB()
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err := db.AutoMigrate(&models.TeachingDocument{}, &models.ClassroomHomework{}, &models.ClassroomHomeworkSubmission{}, &models.LabAssessment{}, &models.LabAssessmentState{}, &models.QuestionBankEdit{}, &models.User{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.LearningAttempt{}, &models.LearningLessonAttempt{}, &models.ClassroomQuiz{}, &models.ClassroomQuizSubmission{}); err != nil {
		t.Fatal(err)
	}
	save := func(item any) {
		t.Helper()
		if err := db.Create(item).Error; err != nil {
			t.Fatal(err)
		}
	}
	for i, role := range []string{"teacher", "teacher", "student", "student", "admin"} {
		name := string(rune('a' + i))
		save(&models.User{BaseModel: models.BaseModel{ID: uint(i + 1)}, PublicID: name, Username: name, Role: role})
	}
	save(&models.Classroom{ControlPlaneModel: models.ControlPlaneModel{ID: 1}, PublicID: "one", TeacherID: 1, Name: "One"})
	save(&models.Classroom{ControlPlaneModel: models.ControlPlaneModel{ID: 2}, PublicID: "two", TeacherID: 2, Name: "Two"})
	save(&models.ClassroomStudent{StudentID: 3, ClassroomID: 1, CreatedAt: time.Now().AddDate(-1, 0, 0)})
	save(&models.ClassroomStudent{StudentID: 4, ClassroomID: 2})
	// All sources must remain available beyond the former 90-day window.
	now := time.Now().UTC().AddDate(0, 0, -180).Truncate(time.Second)
	question := domain.Questions()[0]
	save(&models.LearningAttempt{UserID: 3, AttemptID: uuid.NewString(), QuestionID: question.ID, Correct: false, CreatedAt: now})
	save(&models.LearningAttempt{UserID: 3, AttemptID: uuid.NewString(), QuestionID: question.ID, VariantID: question.ID + "-v1", Mode: domain.AttemptModeReview, Correct: true, CreatedAt: now.Add(time.Minute)})
	lesson := domain.PracticeCourseLessons()[0]
	repo := labrepo.NewRepo(db)
	if _, err := repo.SaveLessonAttempt(context.Background(), domain.LessonAttempt{ID: uuid.NewString(), UserID: 3, Version: domain.CourseCatalog().Version, LessonID: lesson.ID, QuestionID: lesson.Questions[0].ID, Score: 1, Total: 1, CreatedAt: now}); err != nil {
		t.Fatal(err)
	}
	for i, state := range []string{"closed", "open", "closed"} {
		classID := uint(1)
		if i == 2 {
			classID = 2
		}
		questions, _ := json.Marshal([]classdomain.QuizQuestion{{ID: []string{"ss-1-2-preview-v1", "ss-1-2-in_class-v1", "ss-1-2-after_class-v1"}[i], LessonID: "ss-1-2", Prompt: "snapshot prompt", Options: []string{"wrong", "correct"}, Answer: 1}})
		save(&models.ClassroomQuiz{ControlPlaneModel: models.ControlPlaneModel{ID: uint(i + 1)}, PublicID: uuid.NewString(), ClassroomID: classID, TeacherID: classID, Title: "Quiz", Status: state, Questions: string(questions)})
		save(&models.ClassroomQuizSubmission{QuizID: uint(i + 1), StudentID: 3, Answers: "[0]", Score: 100, CreatedAt: now.Add(2 * time.Minute)})
	}
	learningService := app.NewService(repo)
	classroomService := classapp.NewService(classrepo.NewRepo(db), userrepo.NewRepo(db))
	docs := teachingrepo.NewRepo(db)
	learningService.SetGoals(docs, repo)
	classroomService.SetGoalDocuments(docs)
	classroomService.SetMasteryReader(learningService)
	router := gin.New()
	group := router.Group("/api/v1", middleware.AuthMiddleware("learning-test", nil))
	NewModule(learningService).RegisterRoutes(group)
	classhttp.NewModule(classhttp.NewHandler(classroomService)).RegisterRoutes(group)
	call := func(actor uint, path string, want int) []byte {
		t.Helper()
		r := request(t, router, actor, "GET", path, "")
		if r.Code != want {
			t.Fatalf("actor %d %s: %d %s", actor, path, r.Code, r.Body)
		}
		return r.Body.Bytes()
	}
	profile := func(actor uint, path string) learningview.LearningMasteryResponse {
		t.Helper()
		var env struct {
			Data learningview.LearningMasteryResponse
		}
		if err := json.Unmarshal(call(actor, path, 200), &env); err != nil {
			t.Fatal(err)
		}
		return env.Data
	}
	call(0, "/learning/mastery", 401)
	call(3, "/classrooms/one/mastery", 403)
	call(2, "/classrooms/one/mastery", 404)
	call(1, "/classrooms/one/students/d/mastery", 404)
	call(5, "/classrooms/one/mastery", 200)
	self := profile(3, "/learning/mastery?userId=4")
	other := profile(4, "/learning/mastery?userId=3")
	if self.Counts.Assessed != 2 || other.Counts.Assessed != 0 {
		t.Fatal("self isolation or evidence counts incorrect")
	}
	teacher := profile(1, "/classrooms/one/students/c/mastery")
	sources := map[string]int{}
	for _, c := range teacher.Concepts {
		for _, e := range c.Evidence {
			sources[e.Source]++
			if e.Source == "classroom" && e.Correct {
				t.Fatal("must grade snapshot answers, not trust total score")
			}
		}
	}
	if sources["practice"] != 1 || sources["review"] != 1 || sources["course"] != 1 || sources["classroom"] != 1 {
		t.Fatalf("sources or open/other-class isolation incorrect: %v", sources)
	}
	var report struct {
		Data classhttp.ClassroomMasteryResponse
	}
	if err := json.Unmarshal(call(1, "/classrooms/one/mastery", 200), &report); err != nil {
		t.Fatal(err)
	}
	if len(report.Data.Students) != 1 || report.Data.Students[0].ID != "c" {
		t.Fatal("roster scope")
	}
	for _, item := range report.Data.Concepts {
		if item.Concept.Questions != 0 || len(item.Concept.Evidence) != 0 || item.Concept.LastAt != nil {
			t.Fatal("class aggregate contains individual evidence")
		}
	}
	// The range includes the review at its start and excludes the quiz at its end.
	query := url.Values{"startAt": {now.Add(time.Minute).Format(time.RFC3339)}, "endAt": {now.Add(2 * time.Minute).Format(time.RFC3339)}}.Encode()
	for _, endpoint := range []struct {
		actor uint
		path  string
	}{{3, "/learning/mastery"}, {1, "/classrooms/one/students/c/mastery"}} {
		filtered := profile(endpoint.actor, endpoint.path+"?"+query)
		if filtered.Counts.Assessed != 1 || filtered.Counts.Developing != 1 {
			t.Fatalf("range should include only the review: %+v", filtered.Counts)
		}
		for _, c := range filtered.Concepts {
			for _, e := range c.Evidence {
				if e.Source != "review" {
					t.Fatalf("unexpected evidence in date range: %+v", e)
				}
			}
		}
	}
	if err := json.Unmarshal(call(1, "/classrooms/one/mastery?"+query, 200), &report); err != nil {
		t.Fatal(err)
	}
	if report.Data.Students[0].Counts.Assessed != 1 || report.Data.Students[0].Counts.Developing != 1 {
		t.Fatal("classroom report must use the same period as the student profile")
	}
	for _, path := range []string{"/learning/mastery", "/classrooms/one/mastery", "/classrooms/one/students/c/mastery"} {
		call(1, path+"?startAt=invalid", 400)
		call(1, path+"?startAt=2026-11-02T00:00:00Z&endAt=2026-11-01T00:00:00Z", 400)
	}
	if self.Weights != domain.DefaultWeights() || self.Attainment.Overall != nil || len(self.GoalEvidence) != 1 || self.GoalEvidence[0].Earned != 0 || self.GoalEvidence[0].Goal != "knowledge" {
		t.Fatalf("unexpected defaults or hidden evidence: %+v %+v", self.Weights, self.GoalEvidence)
	}
	put := func(actor uint, body string, want int) {
		t.Helper()
		r := request(t, router, actor, "PUT", "/classrooms/one/mastery/weights", body)
		if r.Code != want {
			t.Fatalf("weights returned %d, want %d: %s", r.Code, want, r.Body)
		}
	}
	update := `{"knowledge":100,"skill":0,"quality":0,"version":0}`
	put(3, update, 403)
	put(2, update, 404)
	put(1, `{"knowledge":30,"skill":50,"quality":21}`, 400)
	put(1, update, 200)
	put(1, update, 409)
	personal := profile(3, "/learning/mastery")
	if personal.Weights.Knowledge != 100 || personal.Weights.Version != 1 || personal.Attainment.Overall == nil || *personal.Attainment.Overall != 0 || profile(4, "/learning/mastery").Weights != domain.DefaultWeights() {
		t.Fatal("weights should apply to the current class only")
	}
	put(1, `{"knowledge":20,"skill":50,"quality":30,"version":1}`, 200)
	deadline := time.Now().UTC().Add(-time.Hour)
	future := time.Now().UTC().Add(time.Hour)
	for i, q := range []string{"hw1-q6", "hw1-q7", "hw1-q5"} {
		end := deadline
		if i == 2 {
			end = future
		}
		hw := models.ClassroomHomework{ClassroomID: 1, TeacherID: 1, PublicID: uuid.NewString(), Deadline: end, FeedbackAt: &deadline, Questions: `[{"ID":"` + q + `","Points":5}]`}
		save(&hw)
		if i == 0 {
			save(&models.ClassroomHomeworkSubmission{HomeworkID: hw.ID, StudentID: 3, Results: `[{"QuestionID":"hw1-q6","Score":4,"Total":5}]`, CreatedAt: deadline})
		}
	}
	save(&models.LabAssessment{ID: "lab1", ClassroomID: "one", CourseID: "L1", Deadline: &deadline, Open: true})
	after := profile(3, "/learning/mastery")
	var work, labs int
	for _, row := range after.GoalEvidence {
		if row.Stage == "homework" {
			work++
			if row.PointID != "point:1.3.2" || row.Missing != (row.QuestionID == "hw1-q7") || row.Possible != 5 || !row.Missing && row.Earned != 4 {
				t.Fatalf("homework %+v", row)
			}
		}
		if row.Stage == "lab" && row.Missing && row.Earned == 0 {
			labs++
		}
	}
	if work != 2 || labs == 0 || after.Weights.Version != 2 || after.Attainment.Overall == nil {
		t.Fatalf("homework %d, lab %d, weights %+v", work, labs, after.Weights)
	}
	if err := json.Unmarshal(call(1, "/classrooms/one/mastery", 200), &report); err != nil || !report.Data.CanEditWeights || report.Data.Weights != after.Weights || *report.Data.Attainment.Overall != *after.Attainment.Overall {
		t.Fatal("class and student weights or scores differ")
	}
	if err := db.Where("student_id = ?", 3).Delete(&models.ClassroomStudent{}).Error; err != nil {
		t.Fatal(err)
	}
	call(1, "/classrooms/one/students/c/mastery", 404)
}
