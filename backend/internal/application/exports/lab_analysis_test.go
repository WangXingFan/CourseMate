package exports

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/xuri/excelize/v2"
)

type analysisClass struct{ fakeClasses }

func (analysisClass) ListAIActivityEvents(context.Context, []uint, time.Time) ([]class.AIActivityEvent, error) {
	return nil, nil
}

type historyFixture struct{ owner uint }

func (h historyFixture) History(context.Context, uint, teaching.HistoryFilter) ([]teaching.HistoricalCohort, error) {
	val := 80.
	return []teaching.HistoricalCohort{{ID: 5, TeacherID: h.owner, Name: "往届班", Students: []teaching.HistoricalStudent{{Results: []teaching.HistoricalResult{{Kind: "lab", Title: "时域实验", Score: &val}}}}}}, nil
}

func TestLabAnalysisCheckpointCredit(t *testing.T) {
	task := &lab.TaskState{Checkpoints: map[string]lab.CheckpointResult{
		"O1": {Result: lab.Result{Score: 1}},
		"O2": {PerField: true, Result: lab.Result{Score: 2.4}},
	}}
	rec := readTask("L1-4", task)
	if rec.operations != 2.4 || rec.final != 2.4 || checkpoint(task, "O1") != "未通过" || checkpoint(task, "O2") != "2.4 分" {
		t.Fatalf("wrong checkpoint credits: %+v", rec)
	}
}

func TestLabAnalysisEvidenceAndScope(t *testing.T) {
	ctx := context.Background()
	now := time.Now()
	end := now.Add(-time.Hour)
	roster := []class.Student{{ID: 1, Username: "ID-DO-NOT-EXPORT", DisplayName: "姓名不得导出"}, {ID: 2}, {ID: 3, JoinedAt: now}, {ID: 4}, {ID: 5}, {ID: 6}, {ID: 7}, {ID: 8}}
	var states []lab.State
	for _, id := range []uint{1, 4, 5, 6, 7, 8} {
		state := lab.State{UserID: id, Tasks: map[string]*lab.TaskState{}}
		for _, course := range []string{"L1", "L2", "L3"} {
			for i, key := range lab.TaskIDs(course) {
				paper, err := lab.PaperFor(key, i)
				if err != nil {
					t.Fatal(err)
				}
				a := lab.Attempt{SubmittedAt: &end, Paper: paper, Result: &lab.Result{Score: float64(id + 2), Independent: float64(id), Concepts: 2, Fields: []lab.FieldResult{{ID: paper.Fields[0].ID, Submitted: "1", Maximum: 3}}}}
				b := lab.Attempt{SubmittedAt: &end, Paper: paper, Result: &lab.Result{Score: 18, Independent: 15, Concepts: 3}}
				state.Tasks[key] = &lab.TaskState{Attempts: []lab.Attempt{a, b}, Checkpoints: map[string]lab.CheckpointResult{"O1": {Passed: true}}}
			}
		}
		state.Tasks["L1-1"].Correction = &lab.Correction{Score: 25, Reason: "姓名不得导出"}
		state.TotalAdjustments = []lab.ScoreAdjustment{{Delta: 2}}
		states = append(states, state)
	}
	labs := fakeLabs{assignments: []lab.Assignment{{CourseID: "L1", Deadline: &end}, {CourseID: "L2", Deadline: &end}, {CourseID: "L3", Open: true}}, states: states}
	s := NewService(analysisClass{fakeClasses{owner: 7, students: roster}}, labs, nil, nil, fakeUsers{user.RoleTeacher})
	opt := AnalysisOptions{Courses: []string{"L1", "L2", "L3"}, Threshold: 60, Samples: 6}
	if _, _, err := s.LabAnalysis(ctx, 8, "class", opt, nil, "preview"); !errors.Is(err, ErrNotFound) {
		t.Fatal(err)
	}
	preview, _, err := s.LabAnalysis(ctx, 7, "class", opt, nil, "preview")
	if err != nil {
		t.Fatal(err)
	}
	l := preview.Rows[0]
	if l.Completed != 6 || l.Eligible != 7 || *l.Mean != 87 || *l.Second != 18 || *l.First != 7.17 || l.Pairs != 24 || preview.Rows[2].Available || l.Before != nil {
		t.Fatalf("preview %+v", preview)
	}
	opt.CohortID = 5
	opt.Mapping = map[string]string{"L1": "时域实验"}
	s.history = historyFixture{owner: 8}
	if _, _, err = s.LabAnalysis(ctx, 7, "class", opt, nil, "preview"); !errors.Is(err, ErrNotFound) {
		t.Fatal("foreign baseline", err)
	}
	s.history = historyFixture{owner: 7}
	preview, _, err = s.LabAnalysis(ctx, 7, "class", opt, nil, "preview")
	if err != nil || *preview.Rows[0].Before != 80 || preview.Rows[1].Before != nil {
		t.Fatal(preview, err)
	}
	opt.CohortID = 0
	opt.UploadName = "对照组"
	book := excelize.NewFile()
	defer book.Close()
	for i, row := range [][]any{{"实验一", "实验二", "实验三"}, {80, 70, 60}, {0, "缺测", 75}} {
		if err := book.SetSheetRow("Sheet1", cellAt(1, i+1), &row); err != nil {
			t.Fatal(err)
		}
	}
	buf, err := book.WriteToBuffer()
	if err != nil {
		t.Fatal(err)
	}
	opt.IncludeOngoing = true
	for _, format := range []string{"effects", "skills", "data"} {
		preview, f, err := s.LabAnalysis(ctx, 7, "class", opt, bytes.NewReader(buf.Bytes()), format)
		if err != nil {
			t.Fatal(format, err)
		}
		if preview.Records != 72 || *preview.Rows[0].Before != 40 || preview.Rows[1].BeforeN != 1 {
			t.Fatal(preview)
		}
		if dir := os.Getenv("COURSEMATE_EXPORT_PREVIEW_DIR"); dir != "" {
			if err = os.WriteFile(filepath.Join(dir, format+filepath.Ext(f.Name)), f.Data, 0600); err != nil {
				t.Fatal(err)
			}
		}
		z, err := zip.NewReader(bytes.NewReader(f.Data), int64(len(f.Data)))
		if err != nil {
			t.Fatal(err)
		}
		for _, part := range z.File {
			if !strings.HasSuffix(part.Name, ".xml") {
				continue
			}
			file, err := part.Open()
			if err != nil {
				t.Fatal(err)
			}
			b, err := io.ReadAll(file)
			file.Close()
			if err != nil || bytes.Contains(b, []byte("姓名不得导出")) || bytes.Contains(b, []byte("ID-DO-NOT-EXPORT")) {
				t.Fatal("unsafe report contents", err)
			}
		}
		if format == "data" {
			x, err := excelize.OpenReader(bytes.NewReader(f.Data))
			if err != nil {
				t.Fatal(err)
			}
			defer x.Close()
			rows, err := x.GetRows("任务依据")
			if err != nil {
				t.Fatal(err)
			}
			found := false
			for _, row := range rows {
				if len(row) >= 12 && row[1] == "L1-1" && row[6] == "1" {
					found = row[5] == "2" && row[8] == "3" && row[9] == "18" && row[10] == "25" && row[11] == "已更正"
				}
			}
			if !found {
				t.Fatal("missing first, retry or corrected score")
			}
		}
	}
}

func TestAnalysisExcludesDraftResetDisqualifiedAndCrossCycleRetry(t *testing.T) {
	now := time.Now()
	task := &lab.TaskState{Attempts: []lab.Attempt{{}, {SubmittedAt: &now, Reset: true}, {SubmittedAt: &now, Disqualified: true, Result: &lab.Result{}}}}
	if readTask("L1-1", task).first != nil {
		t.Fatal("invalid submission")
	}
	task.Attempts = append(task.Attempts, lab.Attempt{SubmittedAt: &now, Result: &lab.Result{}}, lab.Attempt{Cycle: 1, SubmittedAt: &now, Result: &lab.Result{Score: 20}})
	rec := readTask("L1-1", task)
	if rec.first == nil || rec.first.Result.Score != 0 || rec.retry != nil {
		t.Fatal("preserve real zero and separate cycles")
	}
}
