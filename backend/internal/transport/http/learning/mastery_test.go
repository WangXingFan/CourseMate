package learning

import (
	"context"
	"encoding/json"
	"net/url"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	classapp "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/learning"
	classdomain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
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

func masteryTestDB(t *testing.T) (*gorm.DB, func(any)) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "mastery.db")), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, _ := db.DB()
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err := db.AutoMigrate(&models.TeachingDocument{}, &models.ClassroomHomework{}, &models.ClassroomHomeworkSubmission{}, &models.LabAssessment{}, &models.LabAssessmentState{}, &models.QuestionBankEdit{}, &models.User{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.ArchivedClassroomStudent{}, &models.LearningAttempt{}, &models.LearningLessonAttempt{}, &models.ClassroomQuiz{}, &models.ClassroomQuizSubmission{}); err != nil {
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
	return db, save
}

func TestMasterySourcesAndClassroomIsolation(t *testing.T) {
	db, save := masteryTestDB(t)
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
		body := call(actor, path, 200)
		if strings.Contains(strings.ToLower(string(body)), `"userid":`) {
			t.Fatal("mastery evidence exposed an internal user ID")
		}
		if err := json.Unmarshal(body, &env); err != nil {
			t.Fatal(err)
		}
		return env.Data
	}
	call(0, "/learning/mastery", 401)
	call(3, "/classrooms/one/mastery", 403)
	call(2, "/classrooms/one/mastery", 404)
	call(1, "/classrooms/one/students/d/mastery", 404)
	call(5, "/classrooms/one/mastery", 200)
	const exportPath = "/classrooms/one/mastery/export"
	call(0, exportPath, 401)
	call(3, exportPath, 403)
	call(2, exportPath, 404)
	call(1, exportPath+"?studentId=d", 404)
	call(1, exportPath+"?startAt=bad", 400)
	const scoresPath = "/classrooms/one/mastery/point-scores"
	call(0, scoresPath, 401)
	call(3, scoresPath, 403)
	call(2, scoresPath, 404)
	call(1, scoresPath+"?studentId=d", 404)
	call(1, scoresPath+"?startAt=bad", 400)
	const teachingPath = "/classrooms/one/mastery/teaching-report"
	call(0, teachingPath, 401)
	call(3, teachingPath, 403)
	call(2, teachingPath, 404)
	call(1, teachingPath+"?studentId=d", 404)
	call(1, teachingPath+"?endAt=bad", 400)
	var teaching struct {
		Data classhttp.TeachingReportResponse
	}
	if err := json.Unmarshal(call(1, teachingPath+"?studentId=c", 200), &teaching); err != nil {
		t.Fatal(err)
	}
	if len(teaching.Data.Students) != 1 || teaching.Data.Students[0].Username != "c" || len(teaching.Data.Students[0].Evidence) != 1 ||
		teaching.Data.Attainment.Overall != nil || teaching.Data.Attainment.Covered != 1 || len(teaching.Data.Points) == 0 || len(teaching.Data.Practices) != 0 {
		t.Fatal("incorrect teaching report scope, evidence, or incomplete attainment")
	}
	scores := request(t, router, 1, "GET", scoresPath+"?studentId=c", "")
	if scores.Code != 200 || scores.Header().Get("Cache-Control") != "no-store" || !strings.Contains(scores.Body.String(), `"points":[{`) || !strings.Contains(scores.Body.String(), `"students":[{`) {
		t.Fatalf("invalid point scores: %d %v", scores.Code, scores.Header())
	}
	file := request(t, router, 1, "GET", exportPath+"?studentId=c", "")
	if file.Code != 200 || file.Header().Get("Cache-Control") != "no-store" || !strings.Contains(file.Header().Get("Content-Disposition"), ".xlsx") || !strings.HasPrefix(file.Body.String(), "PK") {
		t.Fatalf("invalid score export: %d %v", file.Code, file.Header())
	}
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
	defaults := learningview.GoalWeights(domain.DefaultWeights())
	if self.Weights != defaults || self.Attainment.Overall != nil || len(self.GoalEvidence) != 1 || self.GoalEvidence[0].Earned != 0 || self.GoalEvidence[0].Goal != "knowledge" {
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
	if personal.Weights.Knowledge != 100 || personal.Weights.Version != 1 || personal.Attainment.Overall == nil || *personal.Attainment.Overall != 0 || profile(4, "/learning/mastery").Weights != defaults {
		t.Fatal("weights should apply to the current class only")
	}
	const archives = "/classrooms/one/mastery/archives"
	saveTerm := func(actor uint, suffix string, want int) classhttp.GoalArchiveResponse {
		t.Helper()
		r := request(t, router, actor, "POST", archives+suffix, `{"term":" 2026 秋 ", "title":"第一次评价"}`)
		if r.Code != want {
			t.Fatalf("archive status %d, want %d: %s", r.Code, want, r.Body)
		}
		if suffix == "?"+query && !strings.Contains(r.Body.String(), "classroom.archive_empty") {
			t.Fatalf("missing empty-period explanation: %s", r.Body)
		}
		var env struct{ Data classhttp.GoalArchiveResponse }
		if want == 200 {
			if err := json.Unmarshal(r.Body.Bytes(), &env); err != nil {
				t.Fatal(err)
			}
		}
		return env.Data
	}
	saveTerm(3, "", 403)
	saveTerm(2, "", 404)
	saveTerm(5, "", 403)
	saveTerm(1, "?studentId=c", 400)
	saveTerm(1, "?"+query, 400)
	saveTerm(1, "?endAt=invalid", 400)
	archived := saveTerm(1, "?startAt="+url.QueryEscape(now.Format(time.RFC3339)), 200)
	header := archived.Header
	if header.ID == "" || header.Term != "2026 秋" || header.Rules == "" || header.Roster != 1 || header.StartAt == nil || !header.StartAt.Equal(now) ||
		header.EndAt != nil || len(archived.Roster) != 1 || archived.Roster[0].ID != "c" || len(archived.Roster[0].Rates) != 1 ||
		archived.Report.Weights.Knowledge != 100 || archived.Report.Attainment.Overall == nil || *archived.Report.Attainment.Overall != 0 {
		t.Fatal("term snapshot missing scope, student, or original zero score")
	}
	call(3, archives, 403)
	call(2, archives+"/"+header.ID, 404)
	call(2, "/classrooms/two/mastery/archives/"+header.ID, 404)
	call(1, archives+"/"+domain.WeightKey(1), 404)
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
	save(&models.LabAssessment{ID: "lab3", ClassroomID: "one", CourseID: "L3", Version: lab.Version, Deadline: &deadline, Open: true})
	after := profile(3, "/learning/mastery")
	var work int
	var impulseCheckpointPoints, areaPoints, limitPoints, stripPoints float64
	for _, row := range after.GoalEvidence {
		if row.QuestionID == "L1-4-O2-plateauMs" || row.QuestionID == "L1-4-O2-latestInput" || row.QuestionID == "L1-4-O2-factorDelays" {
			t.Fatal("unversioned lab gained a new denominator")
		}
		if row.QuestionID == "L3-3-O1-rocStrip" {
			if row.PointID != "point:4.1.3" || row.Goal != domain.Skill || !row.Missing || row.Earned != 0 {
				t.Fatalf("unexpected v4 evidence: %+v", row)
			}
			stripPoints += row.Possible
		}
		if row.QuestionID == "L3-2-O2-limitPair" {
			if row.PointID != "point:4.2.8" || row.Goal != domain.Skill || !row.Missing || row.Earned != 0 {
				t.Fatalf("unexpected v3 evidence: %+v", row)
			}
			limitPoints += row.Possible
		}
		if row.QuestionID == "L3-2-O1-impulseArea" {
			if row.PointID != "point:2.4.3" || row.Goal != domain.Skill || !row.Missing || row.Earned != 0 {
				t.Fatalf("new checkpoint evidence: %+v", row)
			}
			areaPoints += row.Possible
		}
		if row.Stage == "homework" {
			work++
			if row.PointID != "point:1.3.2" || row.Missing != (row.QuestionID == "hw1-q7") || row.Possible != 5 || !row.Missing && row.Earned != 4 {
				t.Fatalf("homework %+v", row)
			}
		}
		if strings.HasPrefix(row.QuestionID, "L1-1-O2-") {
			if row.PointID != "point:1.3.2" || row.Goal != domain.Skill || !row.Missing || row.Earned != 0 || row.Possible != 0.75 {
				t.Fatalf("missing checkpoint %+v", row)
			}
			impulseCheckpointPoints += row.Possible
			if row.QuestionID == "L1-1-O2-height1" && row.Label != "L1-1 信号变换与窄脉冲 · O2 · 第一组高度" {
				t.Fatalf("checkpoint label %q", row.Label)
			}
		}
	}
	if areaPoints != 0.4 || limitPoints != 3.0/7 || stripPoints != 2.0/7 {
		t.Fatalf("unexpected O1 and O2 evidence: %g, %g, %g", areaPoints, limitPoints, stripPoints)
	}
	if work != 2 || impulseCheckpointPoints != 3 || after.Weights.Version != 2 || after.Attainment.Overall == nil {
		t.Fatalf("homework %d, checkpoint points %g, weights %+v", work, impulseCheckpointPoints, after.Weights)
	}
	if err := json.Unmarshal(call(1, "/classrooms/one/mastery", 200), &report); err != nil || !report.Data.CanEditWeights || report.Data.Weights != after.Weights || *report.Data.Attainment.Overall != *after.Attainment.Overall {
		t.Fatal("class and student weights or scores differ")
	}
	second := saveTerm(1, "", 200)
	if second.Header.ID == header.ID || second.Report.Weights.Version != 2 || second.Report.Attainment.Overall == nil {
		t.Fatal("second archive must capture new scores without overwriting the first")
	}
	if err := db.Where("student_id = ?", 3).Delete(&models.ClassroomStudent{}).Error; err != nil {
		t.Fatal(err)
	}
	call(1, "/classrooms/one/students/c/mastery", 404)
	var history struct {
		Data classhttp.GoalArchiveListResponse
	}
	if err := json.Unmarshal(call(1, archives, 200), &history); err != nil || len(history.Data.Archives) != 2 {
		t.Fatal("missing term archive list")
	}
	var restored struct{ Data classhttp.GoalArchiveResponse }
	if err := json.Unmarshal(call(1, archives+"/"+header.ID, 200), &restored); err != nil || !reflect.DeepEqual(restored.Data, archived) {
		t.Fatalf("history changed after editing weights, grades and roster: %v", err)
	}
}

func TestGradedOperationEvidence(t *testing.T) {
	db, save := masteryTestDB(t)
	deadline := time.Now().UTC().Add(-time.Hour)
	save(&models.LabAssessment{ID: "operations", ClassroomID: "one", CourseID: "L3", Version: lab.Version, Deadline: &deadline, Open: true})
	paper := lab.Checkpoints("L3-1")[0].Paper
	answers := map[string]string{"c": "1", "b": "1", "d1": "0", "poleShift": "2", "rocShift": "-3"}
	result, err := lab.Grade(paper, answers)
	if err != nil || result.Score != 2 {
		t.Fatalf("shift checkpoint: %+v %v", result, err)
	}
	state := lab.State{}
	state.Task("L3-1").Checkpoints["O1"] = lab.CheckpointResult{Passed: true, At: deadline, Paper: &paper, Answers: answers, Result: result}
	payload, err := json.Marshal(state)
	if err != nil {
		t.Fatal(err)
	}
	save(&models.LabAssessmentState{AssignmentID: "operations", UserID: 3, Payload: string(payload)})
	rows, err := labrepo.NewRepo(db).GoalEvidence(t.Context(), []uint{3}, 1, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	var earned float64
	for _, row := range rows {
		if row.PointID != "point:4.2.3" {
			continue
		}
		if row.Missing || row.Goal != domain.Skill || row.Earned != 0.4 || row.Possible != 0.4 || !strings.Contains(row.Label, "L3-1") ||
			(row.QuestionID != "L3-1-O1-poleShift" && row.QuestionID != "L3-1-O1-rocShift") {
			t.Fatalf("shift evidence: %+v", row)
		}
		earned += row.Earned
	}
	if earned != 0.8 {
		t.Fatalf("expected two graded shift readings, earned %g", earned)
	}
}

func TestPartialCheckpointEvidenceByVersion(t *testing.T) {
	for _, version := range []string{"lab-grade-2026-12-v4", lab.Version} {
		t.Run(version, func(t *testing.T) {
			db, save := masteryTestDB(t)
			at := time.Now().UTC().Add(-time.Hour)
			save(&models.LabAssessment{ID: "partial", ClassroomID: "one", CourseID: "L3", Version: version, Deadline: &at, Open: true})
			state := lab.State{}
			cp := lab.CheckpointsFor("L3-1", version)[0]
			answers := map[string]string{"poleShift": "2", "rocShift": "3"}
			task := state.Task("L3-1")
			if err := task.RecordCheckpoint("O1", version, cp, answers, at); err != nil {
				t.Fatal(err)
			}
			payload, err := json.Marshal(state)
			if err != nil {
				t.Fatal(err)
			}
			save(&models.LabAssessmentState{AssignmentID: "partial", UserID: 3, Payload: string(payload)})
			rows, err := labrepo.NewRepo(db).GoalEvidence(t.Context(), []uint{3}, 1, time.Now())
			if err != nil {
				t.Fatal(err)
			}
			want := map[string]float64{"L3-1-O1-poleShift": 0, "L3-1-O1-rocShift": 0}
			if version == lab.Version {
				want["L3-1-O1-poleShift"] = 0.4
			}
			for _, row := range rows {
				if earned, ok := want[row.QuestionID]; ok {
					if row.Missing || row.Earned != earned || row.Possible != 0.4 {
						t.Fatalf("wrong credit: %+v", row)
					}
					delete(want, row.QuestionID)
				}
			}
			if len(want) > 0 {
				t.Fatalf("missing fields: %v", want)
			}
		})
	}
}

func TestImpulseQuizAttainment(t *testing.T) {
	db, save := masteryTestDB(t)
	ctx := context.Background()
	save(&models.User{BaseModel: models.BaseModel{ID: 6}, PublicID: "f", Username: "f", Role: "student"})
	save(&models.ClassroomStudent{StudentID: 6, ClassroomID: 1, CreatedAt: time.Now().Add(-time.Hour)})
	repo := labrepo.NewRepo(db)
	docs := teachingrepo.NewRepo(db)
	learning := app.NewService(repo)
	learning.SetGoals(docs, repo)
	class := classapp.NewService(classrepo.NewRepo(db), userrepo.NewRepo(db))
	class.SetQuestionBank(repo)
	class.SetMasteryReader(learning)
	class.SetGoalDocuments(docs)
	check := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	create := func(phase string, ids ...string) *classdomain.Quiz {
		t.Helper()
		q, err := class.CreateQuiz(ctx, 1, "one", "冲激函数", ids, phase)
		check(err)
		return q
	}
	submit := func(q *classdomain.Quiz, answers []int, fields map[string]map[string]string) {
		t.Helper()
		check(class.OpenQuiz(ctx, 1, q.PublicID))
		_, err := class.SubmitQuiz(ctx, 3, q.PublicID, answers, fields)
		check(err)
	}
	profile := func(id uint) domain.MasteryProfile {
		t.Helper()
		p, err := learning.Mastery(ctx, id, domain.MasteryPeriod{})
		check(err)
		return p
	}

	pre := create("pre_class", "obj-1.3.2-preview-1")
	submit(pre, []int{1}, nil)
	if len(profile(3).GoalEvidence) != 0 {
		t.Fatal("open quiz contributed before release")
	}
	check(class.CloseQuiz(ctx, 1, pre.PublicID))
	const id = "obj-1.3.2-in_class-2"
	during := create("in_class", id)
	submit(during, []int{-1}, map[string]map[string]string{id: {"value": "3/4"}})
	check(class.CloseQuiz(ctx, 1, during.PublicID))

	// A later bank edit must neither regrade the published paper nor disappear from new drafts.
	edit := domain.BankQuestion{ID: id, Language: "zh-CN", Prompt: "求 6δ(3t−2) 的全轴积分。",
		Parts: []domain.BankPart{{Label: "结果", Answers: []string{"2"}}}}
	_, err := learning.UpdateQuestion(ctx, 5, "admin", edit)
	check(err)
	if q := create("in_class", id).Questions[0]; q.Prompt != edit.Prompt || q.Fields[0].Expected != 2 {
		t.Fatal("new draft lost bank edit")
	}
	retest, err := class.CreateQuizFollowup(ctx, 1, during.PublicID)
	check(err)
	submit(retest, []int{-1}, map[string]map[string]string{id + "-r": {"value": "9"}})
	check(class.CloseQuiz(ctx, 1, retest.PublicID))
	after := create("after_class", "obj-1.3.2-after_class-1", "obj-1.3.2-after_class-2")
	submit(after, []int{0, 1}, nil)
	check(class.CloseQuiz(ctx, 1, after.PublicID))

	// Only the targeted student owes this additional question.
	end := time.Now().Add(-time.Minute)
	save(&models.ClassroomQuiz{PublicID: "targeted", ClassroomID: 1, TeacherID: 1, Purpose: "remediation",
		TargetStudentIDs: "[6]", Status: "closed", ClosedAt: &end, Phase: "in_class", Questions: `[{"ID":"obj-1.3.2-in_class-1"}]`})
	p := profile(3)
	// Knowledge 1/2, skill 2/2 (direct and inverse), quality 1/1.
	if len(p.GoalEvidence) != 5 || p.Attainment.Overall == nil || *p.Attainment.Overall != 85 {
		t.Fatalf("unexpected scores %+v, evidence %+v", p.Attainment, p.GoalEvidence)
	}
	for _, row := range p.GoalEvidence {
		if row.PointID != "point:1.3.2" || row.Missing || row.Possible != 1 || (row.Earned == 0) != (row.QuestionID == pre.Questions[0].ID) {
			t.Fatalf("unexpected evidence %+v", row)
		}
	}
	absent := profile(6)
	if len(absent.GoalEvidence) != 6 || absent.Attainment.Overall == nil || *absent.Attainment.Overall != 0 || absent.Counts.Assessed != 0 {
		t.Fatalf("missing work and mastery: %+v %+v", absent.Attainment, absent.Counts)
	}
	for _, row := range absent.GoalEvidence {
		if !row.Missing || row.Earned != 0 || row.Possible != 1 {
			t.Fatalf("missing evidence %+v", row)
		}
	}
	check(class.SetGoalWeights(ctx, 1, "one", domain.GoalWeights{Knowledge: 40, Skill: 40, Quality: 20}))
	teacher, err := class.StudentMastery(ctx, 1, "one", "c", domain.MasteryPeriod{})
	check(err)
	if *teacher.Attainment.Overall != 80 || *profile(3).Attainment.Overall != 80 || profile(4).Weights != domain.DefaultWeights() {
		t.Fatal("custom weights should agree across views and stay within one class")
	}
	report, err := class.MasteryReport(ctx, 1, "one", domain.MasteryPeriod{})
	check(err)
	// Pool earned and possible points (1/4, 2/5, 1/2), including the targeted missing item.
	if *report.Attainment.Overall != 36 {
		t.Fatalf("class scores %+v", report.Attainment)
	}

	// Freeze the selected period before repeating an already graded question.
	router := gin.New()
	group := router.Group("/api/v1", middleware.AuthMiddleware("learning-test", nil))
	classhttp.NewModule(classhttp.NewHandler(class)).RegisterRoutes(group)
	start := time.Now().UTC().Add(-time.Hour)
	input := classhttp.RemediationRequest{
		Title: "冲激函数 · 知识补练", ConceptID: "point:1.3.2", Goal: "knowledge", StartAt: &start,
		QuestionIDs: []string{"obj-1.3.2-after_class-2"}, StudentIDs: []string{"c", "f"},
	}
	body, err := json.Marshal(input)
	check(err)
	r := request(t, router, 1, "POST", "/classrooms/one/remediations", string(body))
	var created struct{ Data classhttp.QuizDataResponse }
	check(json.Unmarshal(r.Body.Bytes(), &created))
	q := created.Data.Quiz
	if r.Code != 200 || q.Status != "draft" || !q.HasGoalBaseline || q.TargetCount != 2 || len(q.Questions) != 1 || q.Questions[0].ID != input.QuestionIDs[0] {
		t.Fatalf("unexpected draft: %d %s", r.Code, r.Body)
	}
	draft, err := class.QuizReport(ctx, 1, q.ID)
	check(err)
	if b := draft.Quiz.GoalBaseline; b == nil || !b.StartAt.Equal(start) || len(b.Rates) != 1 || b.Rates[3] != 50 {
		t.Fatalf("unexpected baseline: %+v", b)
	}
	check(class.OpenQuiz(ctx, 1, q.ID))
	_, err = class.SubmitQuiz(ctx, 3, q.ID, []int{q.Questions[0].Answer}, nil)
	check(err)
	_, err = class.SubmitQuiz(ctx, 6, q.ID, []int{0}, nil)
	check(err)
	check(class.CloseQuiz(ctx, 1, q.ID))
	r = request(t, router, 1, "GET", "/quizzes/"+q.ID+"/submissions", "")
	var result struct{ Data classhttp.QuizReportResponse }
	check(json.Unmarshal(r.Body.Bytes(), &result))
	c := result.Data.GoalComparison
	if r.Code != 200 || c == nil || c.Paired != 1 || c.AfterOnly != 1 || c.BeforeRate != 50 || c.AfterRate != 100 || c.Goal != "knowledge" {
		t.Fatalf("unexpected comparison: %d %s", r.Code, r.Body)
	}
}
