package learning

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/learning"
	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	repo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func TestCheckpointWithEarlierBankEdit(t *testing.T) {
	db, _ := masteryTestDB(t)
	bank := repo.NewRepo(db)
	edit := domain.BankQuestion{ID: "L2-1-checkpoint-1", Category: "lab_checkpoint", Language: "zh-CN", Prompt: "方波基频 10 Hz，K=3。", Explanation: "计入基波和第三次谐波。",
		Parts: []domain.BankPart{{Label: "计入的项数", Expected: 2, Answers: []string{"2"}}, {Label: "最高频率", Expected: 30, Answers: []string{"30 Hz"}}}}
	if err := bank.SaveQuestionEdit(t.Context(), 5, edit); err != nil {
		t.Fatal(err)
	}
	router := gin.New()
	NewModule(app.NewService(bank)).RegisterRoutes(router.Group("/api/v1", middleware.AuthMiddleware("learning-test", nil)))
	got := request(t, router, 1, "GET", "/learning/question-bank?category=lab_checkpoint&q=point:3.3.2", "", "teacher")
	var result struct{ Data QuestionBankResponse }
	if got.Code != 200 || json.Unmarshal(got.Body.Bytes(), &result) != nil || len(result.Data.Questions) != 1 {
		t.Fatalf("checkpoint search: %s", got.Body)
	}
	q := result.Data.Questions[0]
	if q.ID != edit.ID || q.Prompt != edit.Prompt || len(q.Parts) != 3 || q.Parts[0].Label != edit.Parts[0].Label || q.Parts[2].Explanation == "" {
		t.Fatalf("missing edit or solution: %+v", q)
	}
	edits := domain.BankEdits{edit.ID: edit}
	paper := lab.EditedCheckpoints("L2-1", lab.Version, edits)[0].Paper
	grade, err := lab.Grade(paper, map[string]string{"count": "2", "highest": "30 Hz", "negativeThird": q.Parts[2].Answers[0]})
	if err != nil || grade.Score != 2 || paper.Fields[0].Label != edit.Parts[0].Label {
		t.Fatalf("edited checkpoint: %+v %v", grade, err)
	}
}

func TestQuestionBankRoleGateAndResponse(t *testing.T) {
	router := testRouter(t)
	if result := request(t, router, 0, http.MethodGet, "/learning/question-bank", ""); result.Code != http.StatusUnauthorized {
		t.Fatalf("anonymous: %d", result.Code)
	}
	for _, role := range []string{"student", "user", ""} {
		result := request(t, router, 1, http.MethodGet, "/learning/question-bank?category=homework", "", role)
		if result.Code != http.StatusForbidden || strings.Contains(result.Body.String(), "hw1-q1") {
			t.Fatalf("role %q: %d %s", role, result.Code, result.Body)
		}
	}
	for _, role := range []string{"teacher", "admin", "superadmin"} {
		result := request(t, router, 1, http.MethodGet, "/learning/question-bank?category=homework&q=hw1-q2", "", role)
		if result.Code != http.StatusOK || result.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("role %s: %d %s", role, result.Code, result.Body)
		}
		var envelope struct {
			Data QuestionBankResponse `json:"data"`
		}
		if err := json.Unmarshal(result.Body.Bytes(), &envelope); err != nil {
			t.Fatal(err)
		}
		data := envelope.Data
		if data.Total != 1 || len(data.Questions) != 1 || len(data.Categories) != 12 || data.Page != 1 || data.PageSize != 20 {
			t.Fatalf("unexpected response: %+v", data)
		}
		q := data.Questions[0]
		if q.ID != "hw1-q2" || q.Prompt == "" || q.Explanation == "" || len(q.Parts[0].Answers) == 0 {
			t.Fatalf("missing staff content: %+v", q)
		}
	}
	for _, query := range []string{"page=0", "pageSize=101", "category=unknown"} {
		result := request(t, router, 1, http.MethodGet, "/learning/question-bank?"+query, "", "teacher")
		if result.Code != http.StatusBadRequest {
			t.Fatalf("accepted %s: %d", query, result.Code)
		}
	}
}

func TestTeacherCanFindImpulseQuestionsByObjective(t *testing.T) {
	router := testRouter(t)
	response := request(t, router, 1, http.MethodGet, "/learning/question-bank?q=obj-1.3.2-", "", "teacher")
	var result struct{ Data QuestionBankResponse }
	if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &result) != nil {
		t.Fatalf("question bank request failed: %d", response.Code)
	}
	want := map[string]string{
		"obj-1.3.2-in_class-2":    "skill",
		"obj-1.3.2-in_class-2-r":  "skill",
		"obj-1.3.2-after_class-1": "quality",
		"obj-1.3.2-after_class-2": "knowledge",
	}
	for _, q := range result.Data.Questions {
		goal, ok := want[q.ID]
		if !ok {
			continue
		}
		if len(q.Parts) != 1 || len(q.Parts[0].Answers) != 1 || q.Explanation == "" {
			t.Fatalf("missing teacher content for %s", q.ID)
		}
		part := q.Parts[0]
		if part.Alignment.PointID != "point:1.3.2" || part.Alignment.Goal != goal {
			t.Fatalf("unexpected alignment for %s: %+v", q.ID, part.Alignment)
		}
		t.Logf("%s %s %s %v", q.ID, goal, q.Prompt, part.Answers)
		delete(want, q.ID)
	}
	if len(want) != 0 {
		t.Fatalf("missing questions: %v", want)
	}
}

func TestAdminEditsAreSharedAndGraded(t *testing.T) {
	router := testRouter(t)
	const path = "/learning/question-bank"
	const id = "energy-signal"
	for _, role := range []string{"student", "teacher", "user"} {
		if got := request(t, router, 2, "PUT", path+"/"+id, "{}", role); got.Code != 403 {
			t.Fatalf("%s edited question: %d", role, got.Code)
		}
	}
	read := func(query string) QuestionBankItemResponse {
		t.Helper()
		got := request(t, router, 2, "GET", path+query, "", "teacher")
		var result struct{ Data QuestionBankResponse }
		if err := json.Unmarshal(got.Body.Bytes(), &result); err != nil || len(result.Data.Questions) != 1 {
			t.Fatalf("bank %s: %s", query, got.Body)
		}
		return result.Data.Questions[0]
	}
	q := read("?category=quick&q=" + id)
	save := func(role string, status int) {
		t.Helper()
		body, err := json.Marshal(q)
		if err != nil {
			t.Fatal(err)
		}
		if got := request(t, router, 1, "PUT", path+"/"+q.ID, string(body), role); got.Code != status {
			t.Fatalf("edit: %s", got.Body)
		}
	}
	q.Prompt = "新版题干"
	q.Translation.Prompt = "Revised question"
	q.Parts[0].Answers = []string{"Z"}
	save("admin", 400)
	q.Parts[0].Answers = []string{"B"}
	q.Parts[0].Options[1] = "新选项"
	q.Explanation = "新版解析"
	save("admin", 200)
	if result := read("?category=quick&locale=en-US&q=Revised"); result.Prompt != q.Translation.Prompt || result.Parts[0].Answers[0] != "B" {
		t.Fatalf("translated bank: %+v", result)
	}
	view := progress(t, router, 2).Questions[0]
	if view.Answer != 1 || view.Content == nil || view.Content.ZH.Prompt != q.Prompt || view.Content.ZH.Options[1] != "新选项" {
		t.Fatalf("student content: %+v", view)
	}
	practice := request(t, router, 2, "GET", "/learning/practice-bank?conceptId=topic:signal-classification&locale=zh-CN", "", "student")
	if !strings.Contains(practice.Body.String(), q.Prompt) || strings.Contains(practice.Body.String(), q.Explanation) {
		t.Fatalf("practice prompt missing or explanation exposed: %d", practice.Code)
	}
	body := fmt.Sprintf(`{"id":%q,"questionId":%q,"selected":1}`, uuid.NewString(), id)
	got := request(t, router, 2, "POST", "/learning/attempts", body, "student")
	if got.Code != 200 || !strings.Contains(got.Body.String(), `"correct":true`) {
		t.Fatalf("updated answer rejected: %s", got.Body)
	}
	q.Parts[0].Answers = []string{"C"}
	save("superadmin", 200)
	if retry := request(t, router, 2, "POST", "/learning/attempts", body, "student"); retry.Body.String() != got.Body.String() {
		t.Fatalf("regraded previous attempt: %s", retry.Body)
	}
	if current := progress(t, router, 999).Questions[0]; current.Answer != 2 {
		t.Fatalf("second edit missing: %+v", current)
	}
}
