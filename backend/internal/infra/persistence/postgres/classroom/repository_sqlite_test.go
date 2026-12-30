package classroom

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"

	appclassroom "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	domainmodel "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	domainuser "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	userrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func TestClassroomRepositoryLifecycleAndGlobalStudentMembership(t *testing.T) {
	dbName := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	db, err := gorm.Open(sqlite.Open("file:"+dbName+"?mode=memory&cache=shared"), &gorm.Config{})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err = db.AutoMigrate(&models.HomeworkDraft{},
		&models.User{},
		&models.Classroom{},
		&models.ClassroomStudent{}, &models.ArchivedClassroomStudent{},
		&models.ClassroomSurvey{},
		&models.ClassroomSurveySubmission{},
		&models.ClassroomGroupPlan{},
		&models.ClassroomDiscussion{},
		&models.ClassroomDiscussionPost{},
		&models.ClassroomQuiz{},
		&models.ClassroomQuizSubmission{},
		&models.ClassroomPerformanceRecord{},
		&models.ClassroomHomework{},
		&models.ClassroomHomeworkSubmission{},
		&models.ClassroomPracticeAssignment{},
		&models.ClassroomPracticeSubmission{},
	); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	users := []models.User{
		{PublicID: "teacher_one", Username: "teacher_one", DisplayName: "Teacher One", Role: domainuser.RoleTeacher, Status: domainuser.StatusActive},
		{PublicID: "teacher_two", Username: "teacher_two", DisplayName: "Teacher Two", Role: domainuser.RoleTeacher, Status: domainuser.StatusActive},
		{PublicID: "student_one", Username: "s20260001", DisplayName: "Student One", Role: domainuser.RoleStudent, Status: domainuser.StatusActive},
	}
	if err = db.Create(&users).Error; err != nil {
		t.Fatalf("seed users: %v", err)
	}
	repo := NewRepo(db)
	ctx := context.Background()
	input := domainClassroom("class_one", users[0].ID, "Class One")
	input.AcademicTerm = "2026-2027-1"
	input.CourseName = "Signals"
	first, err := repo.CreateClassroom(ctx, input)
	if err != nil {
		t.Fatalf("CreateClassroom(first) error = %v", err)
	}
	second, err := repo.CreateClassroom(ctx, domainClassroom("class_two", users[0].ID, "Class Two"))
	if err != nil {
		t.Fatalf("CreateClassroom(second) error = %v", err)
	}
	if first.TeacherName != "Teacher One" {
		t.Fatalf("teacher name = %q, want display name", first.TeacherName)
	}
	if first.AcademicTerm != input.AcademicTerm || first.CourseName != input.CourseName || second.AcademicTerm != "" || second.CourseName != "" {
		t.Fatalf("course details = %#v, legacy = %#v", first, second)
	}
	profile := domainmodel.ExportProfile{AcademicTerm: "2025-2026-2", CourseName: "Algebra", CourseCode: "MATH101", College: "Engineering", TeachingLocation: "Room 1", TeacherName: "Teacher One"}
	if err := repo.SaveExportProfile(ctx, first.ID, users[0].ID, profile); err != nil {
		t.Fatal(err)
	}
	listed, err := repo.ListClassrooms(ctx, users[0].ID, true)
	if err != nil {
		t.Fatal(err)
	}
	for _, item := range listed {
		if item.ID == first.ID && (item.AcademicTerm != profile.AcademicTerm || item.CourseName != profile.CourseName) {
			t.Fatalf("saved export profile missing from list: %#v", item)
		}
	}
	if err := repo.UpdateClassroom(ctx, first.PublicID, users[0].ID, first.Name, "Renamed description", nil, nil); err != nil {
		t.Fatal(err)
	}
	saved, err := repo.GetExportProfile(ctx, first.ID)
	if err != nil || saved != profile {
		t.Fatalf("legacy update changed profile: %#v, %v", saved, err)
	}
	term, course := "2026-2027-2", "Signals"
	if err := repo.UpdateClassroom(ctx, first.PublicID, users[1].ID, first.Name, "", &term, &course); !errors.Is(err, repository.ErrNotFound) {
		t.Fatalf("cross-teacher update = %v", err)
	}
	if err := repo.UpdateClassroom(ctx, first.PublicID, users[0].ID, first.Name, "", &term, &course); err != nil {
		t.Fatal(err)
	}
	profile.AcademicTerm, profile.CourseName = term, course
	saved, err = repo.GetExportProfile(ctx, first.ID)
	if err != nil || saved != profile {
		t.Fatalf("course update lost archive fields: %#v, %v", saved, err)
	}
	if _, err = repo.GetOwnedClassroom(ctx, first.PublicID, users[1].ID); !errors.Is(err, repository.ErrNotFound) {
		t.Fatalf("cross-teacher GetOwnedClassroom() error = %v, want ErrNotFound", err)
	}

	if err = repo.AddClassroomStudent(ctx, first.ID, users[0].ID, users[2].Username); err != nil {
		t.Fatalf("AddClassroomStudent() error = %v", err)
	}
	joined, err := repo.GetStudentClassroom(ctx, users[2].ID)
	if err != nil || joined.PublicID != first.PublicID {
		t.Fatalf("student membership lookup = %#v, %v", joined, err)
	}
	if err = repo.AddClassroomStudent(ctx, second.ID, users[0].ID, users[2].Username); !errors.Is(err, repository.ErrConflict) {
		t.Fatalf("duplicate assignment error = %v, want ErrConflict", err)
	}
	if err = db.Create(&models.ClassroomStudent{StudentID: users[2].ID, ClassroomID: second.ID}).Error; err == nil {
		t.Fatal("database accepted a second membership for the same student")
	}

	students, err := repo.ListClassroomStudents(ctx, first.ID)
	if err != nil || len(students) != 1 || students[0].Username != users[2].Username || students[0].PublicID != users[2].PublicID {
		t.Fatalf("ListClassroomStudents() = %#v, %v, want seeded student", students, err)
	}
	if err = repo.AddClassroomStudent(ctx, second.ID, users[1].ID, users[2].Username); !errors.Is(err, repository.ErrNotFound) {
		t.Fatalf("cross-teacher AddClassroomStudent() error = %v, want ErrNotFound", err)
	}

	quiz, err := repo.CreateQuiz(ctx, domainmodel.Quiz{
		PublicID:    "quiz_one",
		ClassroomID: first.ID,
		TeacherID:   users[0].ID,
		Title:       "Warm-up",
		Phase:       domainmodel.QuizPhasePreClass,
		Status:      domainmodel.QuizStatusDraft,
		Questions: []domainmodel.QuizQuestion{
			{ID: "q1", Prompt: "Q1", Options: []string{"A", "B"}, Answer: 1},
		},
	})
	if err != nil {
		t.Fatalf("CreateQuiz() error = %v", err)
	}
	if _, err = repo.GetOwnedQuiz(ctx, quiz.PublicID, users[1].ID); !errors.Is(err, repository.ErrNotFound) {
		t.Fatalf("cross-teacher GetOwnedQuiz() error = %v, want ErrNotFound", err)
	}
	if err = repo.UpdateQuizStatus(ctx, quiz.PublicID, users[0].ID, domainmodel.QuizStatusOpen); err != nil {
		t.Fatalf("UpdateQuizStatus() error = %v", err)
	}
	studentQuizzes, err := repo.ListStudentQuizzes(ctx, first.ID, users[2].ID)
	if err != nil || len(studentQuizzes) != 1 || studentQuizzes[0].PublicID != quiz.PublicID {
		t.Fatalf("ListStudentQuizzes() = %#v, %v", studentQuizzes, err)
	}
	if err = repo.CreateQuizSubmission(ctx, domainmodel.QuizSubmission{
		QuizID: quiz.ID, StudentID: users[2].ID, Answers: []int{1}, Score: 1,
	}); err != nil {
		t.Fatalf("CreateQuizSubmission() error = %v", err)
	}
	if err = repo.CreateQuizSubmission(ctx, domainmodel.QuizSubmission{
		QuizID: quiz.ID, StudentID: users[2].ID, Answers: []int{0}, Score: 0,
	}); !errors.Is(err, repository.ErrConflict) {
		t.Fatalf("duplicate CreateQuizSubmission() error = %v, want ErrConflict", err)
	}
	submissions, err := repo.ListQuizSubmissions(ctx, quiz.ID)
	if err != nil || len(submissions) != 1 || submissions[0].StudentPublicID != users[2].PublicID || submissions[0].Score != 1 {
		t.Fatalf("ListQuizSubmissions() = %#v, %v", submissions, err)
	}

	practice := models.ClassroomPracticeAssignment{PublicID: "assigned", ClassroomID: first.ID, TeacherID: users[0].ID, Payload: "{}"}
	if err = db.Create(&practice).Error; err != nil {
		t.Fatal(err)
	}
	if err = db.Create(&models.ClassroomPracticeSubmission{AssignmentID: practice.ID, StudentID: users[2].ID, Payload: "{}"}).Error; err != nil {
		t.Fatal(err)
	}
	if err = repo.DeleteClassroom(ctx, first.PublicID, users[0].ID); err != nil {
		t.Fatalf("DeleteClassroom() error = %v", err)
	}
	for _, model := range []any{&models.ClassroomPracticeAssignment{}, &models.ClassroomPracticeSubmission{}} {
		var count int64
		if err = db.Model(model).Count(&count).Error; err != nil || count != 0 {
			t.Fatalf("classroom deletion left practice records: count=%d, error=%v", count, err)
		}
	}
	var membershipCount int64
	if err = db.Model(&models.ClassroomStudent{}).Where("student_id = ?", users[2].ID).Count(&membershipCount).Error; err != nil {
		t.Fatalf("count memberships: %v", err)
	}
	if membershipCount != 0 {
		t.Fatalf("membership count after classroom delete = %d, want 0", membershipCount)
	}
	if _, err = repo.GetStudentClassroom(ctx, users[2].ID); !errors.Is(err, repository.ErrNotFound) {
		t.Fatalf("deleted classroom lookup = %v, want ErrNotFound", err)
	}
	var quizCount int64
	if err = db.Model(&models.ClassroomQuiz{}).Count(&quizCount).Error; err != nil {
		t.Fatalf("count quizzes: %v", err)
	}
	var submissionCount int64
	if err = db.Model(&models.ClassroomQuizSubmission{}).Count(&submissionCount).Error; err != nil {
		t.Fatalf("count quiz submissions: %v", err)
	}
	if quizCount != 0 || submissionCount != 0 {
		t.Fatalf("quiz cascade left %d quizzes and %d submissions", quizCount, submissionCount)
	}
	if err = repo.AddClassroomStudent(ctx, second.ID, users[0].ID, users[2].Username); err != nil {
		t.Fatalf("reassign student after delete error = %v", err)
	}
	students, err = repo.ListClassroomStudents(ctx, second.ID)
	if err != nil || len(students) != 1 || students[0].PublicID != users[2].PublicID {
		t.Fatalf("reassigned roster = %#v, %v, want moved student", students, err)
	}
}

func domainClassroom(publicID string, teacherID uint, name string) domainmodel.Classroom {
	return domainmodel.Classroom{PublicID: publicID, TeacherID: teacherID, Name: name}
}

func TestImportedStudentCanReadClassroomActivities(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "roster.db")), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err = db.AutoMigrate(&models.User{}, &models.UserCredential{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.ArchivedClassroomStudent{}, &models.ClassroomQuiz{}, &models.ClassroomQuizSubmission{}); err != nil {
		t.Fatal(err)
	}
	teacher := models.User{PublicID: "teacher_import", Username: "teacher_import", Role: domainuser.RoleTeacher, Status: domainuser.StatusActive}
	if err = db.Create(&teacher).Error; err != nil {
		t.Fatal(err)
	}
	r := NewRepo(db)
	ctx := context.Background()
	class, err := r.CreateClassroom(ctx, domainClassroom("import_class", teacher.ID, "Import class"))
	if err != nil {
		t.Fatal(err)
	}
	s := appclassroom.NewService(r, userrepo.NewRepo(db))
	result, err := s.ImportStudentAccounts(ctx, teacher.ID, class.PublicID, []byte("username,displayName\n00123456789,Imported student\n"))
	if err != nil || result.Created != 1 {
		t.Fatalf("import: %+v %v", result, err)
	}
	var student models.User
	if err = db.Where("username = ?", "00123456789").First(&student).Error; err != nil {
		t.Fatal(err)
	}
	joined, quizzes, err := s.StudentQuizzes(ctx, student.ID)
	if err != nil || joined.PublicID != class.PublicID || len(quizzes) != 0 {
		t.Fatalf("activities: %+v %+v %v", joined, quizzes, err)
	}
	if len(result.Credentials) != 1 || len(result.Credentials[0].InitialPassword) != 16 {
		t.Fatal("expected a generated initial password for the imported student")
	}
	var credential models.UserCredential
	if err = db.Where("user_id = ?", student.ID).First(&credential).Error; err != nil {
		t.Fatal(err)
	}
	if err = bcrypt.CompareHashAndPassword([]byte(credential.PasswordHash), []byte(result.Credentials[0].InitialPassword)); err != nil {
		t.Fatal("exported initial password does not match the stored credential")
	}
	if !credential.MustResetPassword {
		t.Fatal("imported students must reset their initial password")
	}
}
