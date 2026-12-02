package teaching

import (
	"context"
	"encoding/json"
	"errors"
	"path/filepath"
	"testing"
	"time"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/teaching"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	userrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setup(t *testing.T) (*gorm.DB, *Repo, *app.Service) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "teaching.db")), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	conn, _ := db.DB()
	conn.SetMaxOpenConns(1)
	t.Cleanup(func() { conn.Close() })
	if err := db.AutoMigrate(&models.User{}, &models.UserCredential{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.HistoricalCohort{}, &models.HistoricalEnrollment{}, &models.TeachingDocument{}, &models.TeachingEvidence{}); err != nil {
		t.Fatal(err)
	}
	users := []models.User{
		{PublicID: "teacher", Username: "teacher", Role: "teacher", Status: "active"},
		{PublicID: "other", Username: "other", Role: "teacher", Status: "active"},
		{PublicID: "student", Username: "001", DisplayName: "甲", Role: "student", Status: "active"},
		{PublicID: "student2", Username: "002", DisplayName: "乙", Role: "student", Status: "active"},
	}
	if err := db.Create(&users).Error; err != nil {
		t.Fatal(err)
	}
	class := models.Classroom{PublicID: "class", Name: "Signals", TeacherID: users[0].ID}
	if err := db.Create(&class).Error; err != nil {
		t.Fatal(err)
	}
	for _, u := range users[2:] {
		if err := db.Create(&models.ClassroomStudent{ClassroomID: class.ID, StudentID: u.ID}).Error; err != nil {
			t.Fatal(err)
		}
	}
	r := NewRepo(db)
	return db, r, app.NewService(r, userrepo.NewRepo(db))
}

func TestStudyAuthorizationFirstAnswerAndGradeHistory(t *testing.T) {
	_, repo, s := setup(t)
	ctx := context.Background()
	classes, err := s.Classrooms(ctx, 1)
	if err != nil || len(classes) != 1 || len(classes[0].Members) != 2 {
		t.Fatalf("teaching classroom roster: %+v %v", classes, err)
	}
	in := domain.Study{ClassroomID: 1, Title: "Sampling", Term: "2026秋", Threshold: .6}
	if _, err := s.CreateStudy(ctx, 2, in); !errors.Is(err, app.ErrForbidden) {
		t.Fatalf("teacher ownership: %v", err)
	}
	study, err := s.CreateStudy(ctx, 1, in)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.Study(ctx, 3, study.ID); !errors.Is(err, app.ErrForbidden) {
		t.Fatalf("student roster access: %v", err)
	}
	study, err = s.StudyPhase(ctx, 1, study.ID, "pre", study.Version)
	if err != nil {
		t.Fatal(err)
	}
	views, err := s.StudentStudies(ctx, 3)
	if err != nil {
		t.Fatal(err)
	}
	if len(views) != 1 || len(views[0].Study.Members) != 0 || views[0].Form.Code != "A" {
		t.Fatalf("student projection: %+v", views)
	}
	a := domain.StudyAnswer{ID: uuid.NewString(), StudyID: study.ID, Stage: "pre", Independent: true, StartedAt: time.Now().Add(-time.Minute).UTC(), Answers: []string{"1", "2", "3", "4", "5"}}
	if err := s.SubmitStudy(ctx, 3, a); err != nil {
		t.Fatal(err)
	}
	if err := s.SubmitStudy(ctx, 3, a); err != nil {
		t.Fatalf("same retry: %v", err)
	}
	a.Source = "changed"
	if err := s.SubmitStudy(ctx, 3, a); !errors.Is(err, repository.ErrConflict) {
		t.Fatalf("modified retry: %v", err)
	}
	grade := domain.StudyGrade{Scores: []float64{1, 2, 3, 4, 2}, Rubric: make([]domain.RubricRating, 5), Reason: "Evidence"}
	if err := s.GradeStudy(ctx, 2, study.ID, a.ID, grade); !errors.Is(err, app.ErrForbidden) {
		t.Fatalf("cross-teacher grading: %v", err)
	}
	if err := s.GradeStudy(ctx, 1, study.ID, a.ID, grade); err != nil {
		t.Fatal(err)
	}
	rows, err := repo.Evidence(ctx, study.ID)
	if err != nil {
		t.Fatal(err)
	}
	stale := rows[0]
	grade.Scores[0] = 3
	if err := s.GradeStudy(ctx, 1, study.ID, a.ID, grade); err != nil {
		t.Fatal(err)
	}
	if err := repo.SaveEvidence(ctx, stale, true); !errors.Is(err, repository.ErrConflict) {
		t.Fatalf("lost grading update: %v", err)
	}
	_, answers, err := s.Study(ctx, 1, study.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(answers[0].Grades) != 2 || answers[0].Answers[0] != "1" {
		t.Fatal("grade history or original answer changed")
	}
	views, err = s.StudentStudies(ctx, 3)
	if err != nil {
		t.Fatal(err)
	}
	if len(views[0].Answer.Grades) != 0 {
		t.Fatal("grading leaked before discussion")
	}
	oldVersion := study.Version
	if _, err = s.StudyPhase(ctx, 1, study.ID, "learning", study.Version); err != nil {
		t.Fatal(err)
	}
	if err := repo.SaveEvidence(ctx, repository.TeachingEvidence{ID: uuid.NewString(), DocumentID: study.ID, DocumentVersion: oldVersion, UserID: 4, Stage: "pre", Data: "{}", SubmittedAt: time.Now()}, false); !errors.Is(err, repository.ErrConflict) {
		t.Fatalf("late submission accepted: %v", err)
	}
}

func TestImportCreatesAccountsAndPreservesExistingCredentials(t *testing.T) {
	db, r, s := setup(t)
	ctx := context.Background()
	c := domain.HistoricalCohort{SourceID: "history-1", Name: "往届", Term: "2025秋", TeacherID: 1, Baseline: true, Status: "completed", Fingerprint: "abc", Students: []domain.HistoricalStudent{
		{StudentNumber: "001", Name: "甲"}, {StudentNumber: "009", Name: "丙"}, {SourceUID: "uid-missing", Name: "缺号"}, {StudentNumber: "002", Name: "姓名冲突"},
	}}
	if err := db.Create(&models.UserCredential{UserID: 3, PasswordHash: "preserve", PasswordEnabled: true}).Error; err != nil {
		t.Fatal(err)
	}
	report, err := r.ImportHistoricalCohort(ctx, c, "Test-password-123")
	if err != nil {
		t.Fatal(err)
	}
	if report.Created != 1 || report.Linked != 1 || report.Unresolved != 2 {
		t.Fatalf("identity policy: %+v", report)
	}
	var created models.User
	db.Where("username = ?", "009").First(&created)
	var cred models.UserCredential
	db.Where("user_id = ?", created.ID).First(&cred)
	if !cred.MustResetPassword || bcrypt.CompareHashAndPassword([]byte(cred.PasswordHash), []byte("Test-password-123")) != nil {
		t.Fatal("initial account credentials")
	}
	if _, err := r.ImportHistoricalCohort(ctx, c, "Different-password-123"); err != nil {
		t.Fatal(err)
	}
	var count int64
	db.Model(&models.HistoricalEnrollment{}).Count(&count)
	if count != 4 {
		t.Fatalf("duplicate enrollments: %d", count)
	}
	cred = models.UserCredential{}
	db.Where("user_id = ?", 3).First(&cred)
	if cred.PasswordHash != "preserve" {
		t.Fatal("existing password overwritten")
	}
	if _, err := s.History(ctx, 3, domain.HistoryFilter{}); !errors.Is(err, app.ErrForbidden) {
		t.Fatalf("student history: %v", err)
	}
	other, err := s.History(ctx, 2, domain.HistoryFilter{})
	if err != nil || len(other) != 0 {
		t.Fatalf("teacher history isolation: %v", err)
	}
	search, err := s.History(ctx, 1, domain.HistoryFilter{Query: "001"})
	if err != nil || len(search) != 1 || len(search[0].Students) != 1 {
		t.Fatalf("student lookup: %+v %v", search, err)
	}
}

func TestProjectPeerAccessAndLockedPortfolio(t *testing.T) {
	_, r, s := setup(t)
	ctx := context.Background()
	project := domain.ProjectTemplates()[0]
	project.ClassroomID, project.Term, project.Deadline = 1, "2026秋", time.Now().Add(time.Hour).UTC().Format(time.RFC3339)
	p, err := s.CreateProject(ctx, 1, project)
	if err != nil {
		t.Fatal(err)
	}
	a := domain.ProjectSubmission{ID: uuid.NewString(), ProjectID: p.ID, Prediction: "prediction", Parameters: "1 Hz", Observations: "waveform", Explanation: "evidence", SelfScores: []float64{1, 2, 3, 2, 1}}
	if err := s.SubmitProject(ctx, 3, a); err != nil {
		t.Fatal(err)
	}
	if err := s.SubmitProject(ctx, 3, a); err != nil {
		t.Fatalf("same project retry: %v", err)
	}
	a.Explanation = "changed"
	if err := s.SubmitProject(ctx, 3, a); !errors.Is(err, repository.ErrConflict) {
		t.Fatalf("overwrite first project: %v", err)
	}
	views, err := s.StudentProjects(ctx, 4)
	if err != nil {
		t.Fatal(err)
	}
	if views[0].Peer != nil || len(views[0].Project.Members) != 0 {
		t.Fatal("peer exposed before deadline or full roster exposed")
	}
	g := domain.ProjectGrade{Scores: []float64{2, 2, 3, 3, 2}, Comment: "review evidence"}
	if err := s.GradeProject(ctx, 2, p.ID, a.ID, g); !errors.Is(err, app.ErrForbidden) {
		t.Fatalf("other teacher grading: %v", err)
	}
	if err := s.GradeProject(ctx, 1, p.ID, a.ID, g); err != nil {
		t.Fatal(err)
	}
	row, err := r.Document(ctx, p.ID)
	if err != nil {
		t.Fatal(err)
	}
	p.Deadline = time.Now().Add(-time.Minute).UTC().Format(time.RFC3339)
	raw, _ := json.Marshal(p)
	row.Data = string(raw)
	if err := r.SaveDocument(ctx, *row); err != nil {
		t.Fatal(err)
	}
	views, err = s.StudentProjects(ctx, 4)
	if err != nil {
		t.Fatal(err)
	}
	if views[0].Peer == nil || len(views[0].Peer.Grades) != 0 || len(views[0].Peer.SelfScores) != 0 {
		t.Fatal("peer projection exposes private assessment")
	}
	review := domain.ProjectReview{ID: uuid.NewString(), ProjectID: p.ID, TargetID: 3, Grade: g}
	if err := s.ReviewProject(ctx, 4, review); err != nil {
		t.Fatal(err)
	}
	if err := s.ReviewProject(ctx, 4, review); err != nil {
		t.Fatalf("review retry: %v", err)
	}
	review.Grade.Comment = "changed"
	if err := s.ReviewProject(ctx, 4, review); !errors.Is(err, repository.ErrConflict) {
		t.Fatalf("review overwritten: %v", err)
	}
	portfolio, err := s.SavePortfolio(ctx, 1, domain.TeachingPortfolio{ClassroomID: 1, Term: "2026秋", Threshold: .6, RulesLocked: true, Weights: map[string]float64{"process": 60, "exam": 40}})
	if err != nil {
		t.Fatal(err)
	}
	portfolio.Threshold = .8
	if _, err := s.SavePortfolio(ctx, 1, *portfolio); !errors.Is(err, app.ErrInvalid) {
		t.Fatalf("locked threshold changed: %v", err)
	}
	portfolio.Threshold = .6
	portfolio.Entries = []domain.QualityEntry{{ID: uuid.NewString(), Kind: "improvement", Title: "Review", Date: "2026-12-02", Evidence: "Feedback", Action: "Revise task"}}
	if _, err := s.SavePortfolio(ctx, 1, *portfolio); err != nil {
		t.Fatalf("locked record must allow new evidence: %v", err)
	}
}
