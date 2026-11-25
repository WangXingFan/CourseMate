package labreport

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/channel"
	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	persistence "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/ports/llm"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

type reviewUsers struct{}

func (reviewUsers) GetByID(_ context.Context, id uint) (*user.User, error) {
	role := user.RoleStudent
	if id >= 10 {
		role = user.RoleTeacher
	}
	return &user.User{ID: id, Role: role, DisplayName: "Student", Username: "2026001"}, nil
}

type reviewClasses struct{ repository.ClassroomRepository }

func (reviewClasses) GetStudentClassroom(_ context.Context, id uint) (*classroom.Classroom, error) {
	if id == 3 {
		return nil, repository.ErrNotFound
	}
	return &classroom.Classroom{PublicID: "class-a", Name: "Class A", TeacherID: 10}, nil
}
func (reviewClasses) GetOwnedClassroom(_ context.Context, id string, actor uint) (*classroom.Classroom, error) {
	if actor != 10 || id != "class-a" {
		return nil, repository.ErrNotFound
	}
	return &classroom.Classroom{PublicID: id, TeacherID: actor}, nil
}

type reviewModel struct {
	calls int
	fail  bool
	route channel.ResolveRouteInput
	input llm.GenerateInput
}

func (*reviewModel) MarkRouteSuccess(context.Context, *channel.ResolvedRoute)        {}
func (*reviewModel) MarkRouteFailure(context.Context, *channel.ResolvedRoute, error) {}

func (m *reviewModel) ResolveRoute(_ context.Context, in channel.ResolveRouteInput) (*channel.ResolvedRoute, error) {
	m.route = in
	return &channel.ResolvedRoute{UpstreamModel: "review-upstream"}, nil
}
func (m *reviewModel) Generate(_ context.Context, _ llm.RouteConfig, in llm.GenerateInput) (*llm.GenerateOutput, error) {
	m.calls++
	m.input = in
	if m.fail {
		return nil, errors.New("provider unavailable")
	}
	return &llm.GenerateOutput{Text: "观测数据完整，请补充实验误差的分析。"}, nil
}

func reportFixture(t *testing.T) LabReportSnapshot {
	t.Helper()
	doc, err := os.ReadFile("../../../domain/learning/testdata/virtual-lab.json")
	if err != nil {
		t.Fatal(err)
	}
	return LabReportSnapshot{CourseID: "L1", Locale: "zh-CN", Document: string(doc),
		Options: LabReportOptions{Project: "实验一", Date: "2026-11-25"},
		Content: "实验目的、预测、参数、观测结果、Python 代码及输出、分析、问题与总结、附录末尾",
		Charts:  `[{"taskID":"L1-1","plots":[{"x":[0,1],"y":[1,2]}]}]`,
		Images:  []string{"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII="}}
}
func encoded(t *testing.T, value LabReportSnapshot) string {
	t.Helper()
	data, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}
func reportService(t *testing.T, model *reviewModel, setting *string) (*app.Service, *persistence.Repo) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "reports.db")), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err := db.AutoMigrate(&models.LabReport{}); err != nil {
		t.Fatal(err)
	}
	repo := persistence.NewRepo(db)
	return app.NewService(repo, reviewClasses{}, reviewUsers{}, model, model, func() string { return *setting }), repo
}

func TestReportSnapshotReuseReviewAndTeacherOwnership(t *testing.T) {
	ctx := context.Background()
	model := &reviewModel{}
	setting := "site-review"
	s, _ := reportService(t, model, &setting)
	input := reportFixture(t)
	first, err := s.Create(ctx, 1, encoded(t, input))
	if err != nil || first.Status != "ready" {
		t.Fatalf("create: %+v %v", first, err)
	}
	if model.route.PlatformModelName != setting || model.route.Scope != channel.RouteScopeInternal || !model.input.DisableTools || !model.input.Ephemeral {
		t.Fatal("site review model must use an internal, ephemeral, tool-free request")
	}
	parts := model.input.Messages[1].Parts
	if len(parts) != 2 || !strings.Contains(parts[0].Text, input.Content) || !strings.Contains(parts[0].Text, input.Charts) || parts[1].Kind != llm.ContentPartImage || len(parts[1].Data) == 0 {
		t.Fatal("review must include the full report, numeric chart data and images")
	}
	// A save timestamp alone must not create a new report or rerun the model.
	var doc map[string]any
	_ = json.Unmarshal([]byte(input.Document), &doc)
	doc["updatedAt"] = "2026-11-25T01:02:03Z"
	data, _ := json.Marshal(doc)
	input.Document = string(data)
	second, err := s.Create(ctx, 1, encoded(t, input))
	if err != nil || second.ID != first.ID || model.calls != 1 {
		t.Fatalf("duplicate snapshot: %+v %v calls=%d", second, err, model.calls)
	}
	for _, check := range []struct {
		actor     uint
		classroom string
	}{{2, ""}, {11, "class-a"}, {1, "class-a"}, {10, "class-b"}} {
		if _, err := s.Read(ctx, check.actor, check.classroom, first.ID); !errors.Is(err, domain.ErrForbidden) {
			t.Fatalf("read boundary %+v: %v", check, err)
		}
		if _, err := s.Comment(ctx, check.actor, check.classroom, first.ID, first.Revision, "unauthorized"); !errors.Is(err, domain.ErrForbidden) {
			t.Fatalf("edit boundary %+v: %v", check, err)
		}
	}
	edited, err := s.Comment(ctx, 10, "class-a", first.ID, first.Revision, "教师补充：解释误差来源。")
	if err != nil || edited.EditorID != 10 {
		t.Fatalf("teacher edit: %+v %v", edited, err)
	}
	if _, err := s.Comment(ctx, 10, "class-a", first.ID, first.Revision, "stale"); !errors.Is(err, domain.ErrConflict) {
		t.Fatal("stale edits must not overwrite the current comment")
	}
	setting = "different-site-model"
	reused, err := s.Create(ctx, 1, encoded(t, input))
	response, viewErr := view(reused)
	if err != nil || viewErr != nil || !response.TeacherEdited || response.Comment != *edited.TeacherComment || response.AIComment != first.AIComment || model.calls != 1 {
		t.Fatalf("reuse teacher comment: %+v %v %v", response, err, viewErr)
	}
	input.Content += " 修订后的分析"
	changed, err := s.Create(ctx, 1, encoded(t, input))
	if err != nil || changed.ID == first.ID || changed.TeacherComment != nil || model.calls != 2 {
		t.Fatalf("changed snapshot: %+v %v", changed, err)
	}
	rows, err := s.List(ctx, 10, "class-a", 0)
	if err != nil || len(rows) != 2 || rows[0].Snapshot != "" {
		t.Fatalf("classroom list: %+v %v", rows, err)
	}
}

func TestPersonalReportFailureRetryAndConcurrentClaim(t *testing.T) {
	ctx := context.Background()
	model := &reviewModel{}
	setting := ""
	s, repo := reportService(t, model, &setting)
	raw := encoded(t, reportFixture(t))
	r, err := s.Create(ctx, 3, raw)
	if err != nil || r.Failure != "not_configured" || r.ClassroomID != "" || model.calls != 0 {
		t.Fatalf("personal report without model: %+v %v", r, err)
	}
	setting = "site-review"
	model.fail = true
	failed, err := s.Create(ctx, 3, raw)
	if err != nil || failed.ID != r.ID || failed.Status != "failed" || failed.Failure != "generation_failed" {
		t.Fatalf("retry failure: %+v %v", failed, err)
	}
	// Only one request may generate feedback for a snapshot at a time.
	claimed, err := repo.Claim(ctx, r.ID, time.Now().UTC())
	if err != nil || !claimed {
		t.Fatalf("claim: %v %v", claimed, err)
	}
	again, err := repo.Claim(ctx, r.ID, time.Now().UTC())
	if err != nil || again {
		t.Fatalf("duplicate claim: %v %v", again, err)
	}
	if err := repo.Finish(ctx, r.ID, setting, "", "timeout", time.Now().UTC()); err != nil {
		t.Fatal(err)
	}
	model.fail = false
	recovered, err := s.Create(ctx, 3, raw)
	if err != nil || recovered.ID != r.ID || recovered.Status != "ready" || recovered.Failure != "" || model.calls != 2 {
		t.Fatalf("retry success: %+v %v", recovered, err)
	}
	if _, err := s.Read(ctx, 10, "class-a", r.ID); !errors.Is(err, domain.ErrForbidden) {
		t.Fatal("personal report leaked to teacher")
	}
	if _, err := s.Create(ctx, 10, raw); !errors.Is(err, domain.ErrForbidden) {
		t.Fatal("teacher submitted a student report")
	}
}
