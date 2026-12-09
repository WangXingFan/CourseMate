package classroom

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"testing"

	appauth "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/auth"
	appclassroom "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/config"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	classrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/classroom"
	userrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/requestmeta"
	"github.com/xuri/excelize/v2"
)

func TestStudentCredentialWorkbookUsesExactTextAndRestrictsRoles(t *testing.T) {
	router, _ := newClassroomHandlerTest(t)
	body := `{"credentials":[{"username":"00123456789","displayName":"=1+1","initialPassword":"-Fixture_ABC123xy"}]}`
	for _, actor := range []uint{1, 3, 4} {
		response := performClassroomRequest(router, http.MethodPost, "/api/v1/student-credentials/export", body, actor)
		if actor == 4 {
			if response.Code != http.StatusForbidden {
				t.Fatalf("student can export credentials: %d", response.Code)
			}
			continue
		}
		if response.Code != http.StatusOK || response.Header().Get("Cache-Control") != "no-store" || response.Header().Get("Content-Type") != "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" {
			t.Fatalf("export: %d %s", response.Code, response.Body.String())
		}
		book, err := excelize.OpenReader(bytes.NewReader(response.Body.Bytes()))
		if err != nil {
			t.Fatal(err)
		}
		defer book.Close() //nolint:errcheck
		for cell, expected := range map[string]string{"A2": "00123456789", "B2": "=1+1", "C2": "-Fixture_ABC123xy"} {
			value, err := book.GetCellValue("Sheet1", cell)
			if err != nil || value != expected {
				t.Fatalf("%s altered: %q %v", cell, value, err)
			}
			formula, err := book.GetCellFormula("Sheet1", cell)
			if err != nil || formula != "" {
				t.Fatalf("%s exported as formula: %q %v", cell, formula, err)
			}
		}
	}
}

func TestImportedStudentPasswordsAuthenticateAfterWorkbookRoundTrip(t *testing.T) {
	router, db, _ := studentPasswordHandler(t)
	if err := db.AutoMigrate(&models.UserTwoFactor{}); err != nil {
		t.Fatal(err)
	}
	users := userrepo.NewRepo(db)
	classes := appclassroom.NewService(classrepo.NewRepo(db), users)
	result, err := classes.ImportStudentAccounts(context.Background(), 1, "class_one", []byte("username,displayName\n00123456789,Fixture one\n00123456780,Fixture two\n00123456781,Fixture three\n00123456782,Fixture four\n"))
	if err != nil || len(result.Credentials) != 4 {
		t.Fatalf("import: %v", err)
	}
	request := StudentCredentialExportRequest{}
	for _, credential := range result.Credentials {
		request.Credentials = append(request.Credentials, StudentCredentialExportRow{Username: credential.Username, DisplayName: credential.DisplayName, InitialPassword: credential.InitialPassword})
	}
	body, err := json.Marshal(request)
	if err != nil {
		t.Fatal(err)
	}
	response := performClassroomRequest(router, http.MethodPost, "/api/v1/student-credentials/export", string(body), 1)
	if response.Code != http.StatusOK {
		t.Fatalf("export: %d", response.Code)
	}
	book, err := excelize.OpenReader(bytes.NewReader(response.Body.Bytes()))
	if err != nil {
		t.Fatal(err)
	}
	defer book.Close() //nolint:errcheck
	rows, err := book.GetRows("Sheet1")
	if err != nil {
		t.Fatal(err)
	}
	auth := appauth.NewServiceWithRuntime(config.NewRuntime(config.Config{UsernameLoginEnabled: true, JWTSecret: "student-export-test-secret"}), users, nil, nil)
	for index, row := range rows[1:] {
		if row[0] != result.Credentials[index].Username || row[2] != result.Credentials[index].InitialPassword {
			t.Fatal("export reordered or altered credential rows")
		}
		login, err := auth.Login(context.Background(), row[0], row[2], "test_initial_login", requestmeta.SessionAuditContext{})
		if err != nil || login.AccessToken == "" || !login.User.MustResetPassword {
			t.Fatalf("initial login for row %d: %v", index+2, err)
		}
	}
}
