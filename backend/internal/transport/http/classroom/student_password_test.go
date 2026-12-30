package classroom

import (
	"encoding/json"
	"net/http"
	"path/filepath"
	"strings"
	"testing"
	"time"

	appclassroom "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	domainuser "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	classrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/classroom"
	userrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func studentPasswordHandler(t *testing.T) (*gin.Engine, *gorm.DB, string) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "password.db")), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err := db.AutoMigrate(&models.User{}, &models.UserCredential{}, &models.UserSession{}, &models.UserAuthEvent{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.ArchivedClassroomStudent{}); err != nil {
		t.Fatal(err)
	}
	users := []models.User{
		{BaseModel: models.BaseModel{ID: 1}, PublicID: "teacher_one", Username: "teacher_one", Role: domainuser.RoleTeacher},
		{BaseModel: models.BaseModel{ID: 2}, PublicID: "teacher_two", Username: "teacher_two", Role: domainuser.RoleTeacher},
		{BaseModel: models.BaseModel{ID: 3}, PublicID: "admin", Username: "admin", Role: domainuser.RoleAdmin},
		{BaseModel: models.BaseModel{ID: 4}, PublicID: "student_one", Username: "student_one", Role: domainuser.RoleStudent},
		{BaseModel: models.BaseModel{ID: 5}, PublicID: "student_other", Username: "student_other", Role: domainuser.RoleStudent},
	}
	if err := db.Create(&users).Error; err != nil {
		t.Fatal(err)
	}
	classes := []models.Classroom{
		{ControlPlaneModel: models.ControlPlaneModel{ID: 10}, PublicID: "class_one", TeacherID: 1, Name: "Class one"},
		{ControlPlaneModel: models.ControlPlaneModel{ID: 20}, PublicID: "class_other", TeacherID: 2, Name: "Other class"},
	}
	if err := db.Create(&classes).Error; err != nil {
		t.Fatal(err)
	}
	// A non-student membership must never grant password-reset access.
	if err := db.Create(&[]models.ClassroomStudent{{ClassroomID: 10, StudentID: 4}, {ClassroomID: 10, StudentID: 3}, {ClassroomID: 20, StudentID: 5}}).Error; err != nil {
		t.Fatal(err)
	}
	hash, err := bcrypt.GenerateFromPassword([]byte("OriginalPassword42"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	lockedUntil := time.Now().Add(time.Hour)
	for _, id := range []uint{3, 4, 5} {
		if err := db.Create(&models.UserCredential{UserID: id, PasswordHash: string(hash), PasswordEnabled: true, FailedLoginCount: 5, LockedUntil: &lockedUntil}).Error; err != nil {
			t.Fatal(err)
		}
	}
	if err := db.Create(&[]models.UserSession{
		{UserID: 4, SessionID: "student-browser", IssuedAt: time.Now(), ExpiresAt: time.Now().Add(time.Hour)},
		{UserID: 4, SessionID: "student-desktop", IssuedAt: time.Now(), ExpiresAt: time.Now().Add(time.Hour)},
		{UserID: 5, SessionID: "other-browser", IssuedAt: time.Now(), ExpiresAt: time.Now().Add(time.Hour)},
	}).Error; err != nil {
		t.Fatal(err)
	}
	gin.SetMode(gin.TestMode)
	router := gin.New()
	api := router.Group("/api/v1", func(c *gin.Context) {
		actor := uint(1)
		switch c.GetHeader("X-Test-User-ID") {
		case "2":
			actor = 2
		case "3":
			actor = 3
		case "4":
			actor = 4
		}
		c.Set(middleware.ContextKeyUserID, actor)
		c.Set(middleware.ContextKeyRequestID, "req_teacher_reset")
		c.Next()
	})
	NewModule(NewHandler(appclassroom.NewService(classrepo.NewRepo(db), userrepo.NewRepo(db)))).RegisterRoutes(api)
	return router, db, string(hash)
}

func TestTeacherResetStudentPassword(t *testing.T) {
	router, db, _ := studentPasswordHandler(t)
	response := performClassroomRequest(router, http.MethodPost, "/api/v1/classrooms/class_one/students/student_one/reset-password", `{"newPassword":"NewStudentPassword42"}`, 1)
	if response.Code != http.StatusOK || response.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("reset: %d %s", response.Code, response.Body.String())
	}
	if strings.Contains(response.Body.String(), "NewStudentPassword42") {
		t.Fatal("reset response exposed password")
	}
	var credential models.UserCredential
	if err := db.Where("user_id = ?", 4).First(&credential).Error; err != nil {
		t.Fatal(err)
	}
	if err := bcrypt.CompareHashAndPassword([]byte(credential.PasswordHash), []byte("NewStudentPassword42")); err != nil {
		t.Fatal("new password does not authenticate")
	}
	if bcrypt.CompareHashAndPassword([]byte(credential.PasswordHash), []byte("OriginalPassword42")) == nil {
		t.Fatal("old password still authenticates")
	}
	if !credential.MustResetPassword || !credential.PasswordEnabled || credential.FailedLoginCount != 0 || credential.LockedUntil != nil {
		t.Fatal("reset did not restore credentials and require a password change")
	}
	var sessions []models.UserSession
	if err := db.Order("id").Find(&sessions).Error; err != nil {
		t.Fatal(err)
	}
	for _, session := range sessions {
		if session.UserID == 4 && (session.RevokedAt == nil || session.RevokeReason != "teacher_reset_password") || session.UserID != 4 && session.RevokedAt != nil {
			t.Fatal("session revocation did not stay within the target student")
		}
	}
	var event models.UserAuthEvent
	if err := db.First(&event).Error; err != nil {
		t.Fatal(err)
	}
	var detail map[string]any
	if err := json.Unmarshal([]byte(event.DetailJSON), &detail); err != nil {
		t.Fatal(err)
	}
	if event.UserID != 4 || event.RequestID != "req_teacher_reset" || event.Reason != "teacher_reset_password" || detail["actor_user_id"] != float64(1) || detail["classroom_id"] != "class_one" || strings.Contains(event.DetailJSON, "Password42") {
		t.Fatal("missing teacher audit or password leaked into audit")
	}
}

func TestTeacherPasswordResetPermissionsAndPolicy(t *testing.T) {
	router, db, originalHash := studentPasswordHandler(t)
	for _, test := range []struct {
		name, classroom, student, password string
		actor                              uint
		status                             int
	}{
		{"other teacher", "class_one", "student_one", "NewStudentPassword42", 2, http.StatusNotFound},
		{"student", "class_one", "student_one", "NewStudentPassword42", 4, http.StatusForbidden},
		{"admin uses admin endpoint", "class_one", "student_one", "NewStudentPassword42", 3, http.StatusForbidden},
		{"other class", "class_other", "student_other", "NewStudentPassword42", 1, http.StatusNotFound},
		{"outsider target", "class_one", "student_other", "NewStudentPassword42", 1, http.StatusNotFound},
		{"non-student member", "class_one", "admin", "NewStudentPassword42", 1, http.StatusNotFound},
		{"missing target", "class_one", "missing", "NewStudentPassword42", 1, http.StatusNotFound},
		{"short password", "class_one", "student_one", "short", 1, http.StatusBadRequest},
		{"numeric password", "class_one", "student_one", "123456789", 1, http.StatusBadRequest},
	} {
		t.Run(test.name, func(t *testing.T) {
			body, err := json.Marshal(map[string]string{"newPassword": test.password})
			if err != nil {
				t.Fatal(err)
			}
			response := performClassroomRequest(router, http.MethodPost, "/api/v1/classrooms/"+test.classroom+"/students/"+test.student+"/reset-password", string(body), test.actor)
			if response.Code != test.status {
				t.Fatalf("reset: %d, want %d: %s", response.Code, test.status, response.Body.String())
			}
		})
	}
	assertPasswordResetUnchanged(t, db, originalHash)
}

func TestTeacherPasswordResetRollsBackOnAuditFailure(t *testing.T) {
	router, db, originalHash := studentPasswordHandler(t)
	if err := db.Migrator().DropTable(&models.UserAuthEvent{}); err != nil {
		t.Fatal(err)
	}
	response := performClassroomRequest(router, http.MethodPost, "/api/v1/classrooms/class_one/students/student_one/reset-password", `{"newPassword":"NewStudentPassword42"}`, 1)
	if response.Code != http.StatusInternalServerError {
		t.Fatalf("reset without audit: %d", response.Code)
	}
	assertPasswordResetUnchanged(t, db, originalHash)
}

func assertPasswordResetUnchanged(t *testing.T, db *gorm.DB, originalHash string) {
	t.Helper()
	var credentials []models.UserCredential
	if err := db.Find(&credentials).Error; err != nil {
		t.Fatal(err)
	}
	for _, credential := range credentials {
		if credential.PasswordHash != originalHash || credential.MustResetPassword {
			t.Fatal("failed request changed credentials")
		}
	}
	var revoked int64
	if err := db.Model(&models.UserSession{}).Where("revoked_at IS NOT NULL").Count(&revoked).Error; err != nil {
		t.Fatal(err)
	}
	if revoked != 0 {
		t.Fatal("failed request revoked sessions")
	}
}
