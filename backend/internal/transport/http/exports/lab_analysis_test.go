package exports

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/exports"
	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	classrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/classroom"
	labrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/labassessment"
	reportrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
	"github.com/xuri/excelize/v2"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func TestLabAnalysisMultipartPreviewAndEvidence(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "analysis.db")), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	conn, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	if err := db.AutoMigrate(&models.User{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.ArchivedClassroomStudent{}, &models.LabAssessment{}, &models.LabAssessmentState{}, &models.Message{}, &models.LabReport{}); err != nil {
		t.Fatal(err)
	}

	end := time.Now().UTC().Add(-time.Hour)
	state := lab.State{UserID: 2}
	state.Task("L1-1").Attempts = []lab.Attempt{{SubmittedAt: &end, Result: &lab.Result{Score: 12, Independent: 10, Concepts: 2}}}
	payload, err := json.Marshal(state)
	if err != nil {
		t.Fatal(err)
	}
	for _, row := range []any{
		&models.User{BaseModel: models.BaseModel{ID: 1}, PublicID: "teacher", Username: "teacher", Role: user.RoleTeacher},
		&models.User{BaseModel: models.BaseModel{ID: 2}, PublicID: "student", Username: "student", Role: user.RoleStudent},
		&models.Classroom{ControlPlaneModel: models.ControlPlaneModel{ID: 1}, PublicID: "one", TeacherID: 1, Name: "信号班"},
		&models.ClassroomStudent{ClassroomID: 1, StudentID: 2, CreatedAt: end.Add(-time.Hour)},
		&models.LabAssessment{ID: "lab", ClassroomID: "one", CourseID: "L1", TeacherID: 1, Deadline: &end},
		&models.LabAssessmentState{AssignmentID: "lab", UserID: 2, Payload: string(payload)},
		&models.LabReport{ID: "review", ClassroomID: "one", CourseID: "L1", UserID: 2, AIComment: "done"},
	} {
		if err := db.Create(row).Error; err != nil {
			t.Fatal(err)
		}
	}
	users := gradeUsers{1: {ID: 1, Role: user.RoleTeacher, Status: user.StatusActive}}
	svc := app.NewService(classrepo.NewRepo(db), labrepo.NewRepo(db), nil, nil, users)
	svc.SetAnalysisSources(nil, reportrepo.NewRepo(db))
	router := gin.New()
	NewModule(svc).RegisterRoutes(router.Group("/api/v1", func(c *gin.Context) { c.Set(middleware.ContextKeyUserID, uint(1)) }))

	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	if err := form.WriteField("options", `{"courses":["L1"],"threshold":60,"samples":6,"uploadName":"往届"}`); err != nil {
		t.Fatal(err)
	}
	file, err := form.CreateFormFile("baseline", "scores.xlsx")
	if err != nil {
		t.Fatal(err)
	}
	book := excelize.NewFile()
	defer book.Close()
	if err := book.SetSheetCol("Sheet1", "A1", &[]any{"实验一", 85}); err != nil {
		t.Fatal(err)
	}
	if err := book.Write(file); err != nil {
		t.Fatal(err)
	}
	if err := form.Close(); err != nil {
		t.Fatal(err)
	}
	post := func(path string) *bytes.Buffer {
		t.Helper()
		req := httptest.NewRequest("POST", "/api/v1/classrooms/one/lab-analysis/"+path, bytes.NewReader(body.Bytes()))
		req.Header.Set("Content-Type", form.FormDataContentType())
		out := httptest.NewRecorder()
		router.ServeHTTP(out, req)
		if out.Code != 200 {
			t.Fatalf("%s: %d %s", path, out.Code, out.Body.String())
		}
		return out.Body
	}
	var result struct {
		Data LabAnalysisPreview `json:"data"`
	}
	if err := json.Unmarshal(post("preview").Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if result.Data.Records != 1 || result.Data.Rows[0].Completed != 0 || result.Data.Rows[0].Before == nil || *result.Data.Rows[0].Before != 85 {
		t.Fatal(result)
	}
	evidence, err := excelize.OpenReader(post("export?format=data"))
	if err != nil {
		t.Fatal(err)
	}
	defer evidence.Close()
	if status, err := evidence.GetCellValue("任务依据", "Q2"); err != nil || status != "AI 评语" {
		t.Fatal(status, err)
	}
}
