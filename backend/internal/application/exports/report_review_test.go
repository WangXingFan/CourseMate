package exports

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	review "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/go-pdf/fpdf"
)

func TestReportParagraphPreservesChineseWraps(t *testing.T) {
	p := fpdf.New("P", "mm", "A4", "")
	p.AddUTF8FontFromBytes("noto", "", reportFont)
	p.AddPage()
	p.SetFont("noto", "", 10)
	answer := "只改变时间位置，峰高与宽度不变；有限次吻合只是证据，普遍结论仍需证明。\n本题初始状态与持续输入的贡献不同。"
	reportParagraph(p, 42, 6, answer, "L")
	var data bytes.Buffer
	if err := p.Output(&data); err != nil {
		t.Fatal(err)
	}
	text := strings.Join(strings.Fields(homeworkPDFTextForTest(t, data.Bytes())), "")
	if !strings.Contains(text, strings.Join(strings.Fields(answer), "")) {
		t.Fatalf("wrapped answer lost characters: %s", text)
	}
}

type exportReviewFake struct {
	mu       sync.Mutex
	contents []string
	result   review.Report
	onReview func()
}

func (f *exportReviewFake) CreateExport(_ context.Context, teacher uint, classroom string, student uint, course, project, content string) (review.Report, error) {
	if teacher != 7 || classroom != "class-a" || student == 0 || course == "" || project != courseNames[course] {
		panic("wrong review ownership")
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.onReview != nil {
		f.onReview()
	}
	f.contents = append(f.contents, content)
	return f.result, nil
}

func finalReportFixture(t *testing.T, course string) dataset {
	t.Helper()
	now := time.Date(2026, 11, 26, 12, 0, 0, 0, beijing)
	state := lab.State{UserID: 1, Tasks: map[string]*lab.TaskState{}}
	for i, id := range lab.TaskIDs(course) {
		paper, err := lab.PaperFor(id, 7+i)
		if err != nil {
			t.Fatal(err)
		}
		answers := map[string]string{}
		for _, field := range paper.Fields {
			if field.Kind == "choice" {
				answers[field.ID] = field.Answer
			} else {
				answers[field.ID] = fmt.Sprintf("%.9g", field.Expected)
			}
		}
		if i == 3 {
			answers["C2"] = ""
		}
		result, err := lab.Grade(paper, answers)
		if err != nil {
			t.Fatal(err)
		}
		at := now.Add(-time.Duration(i+1) * time.Hour)
		best := lab.Attempt{ID: id + "-selected", Paper: paper, Answers: answers, Result: &result, SubmittedAt: &at}
		old := lab.Attempt{ID: "lower-score", Paper: lab.Paper{Prompt: "不应出现的较低分试卷"}, Result: &lab.Result{}, SubmittedAt: &now}
		draft := lab.Attempt{ID: "draft", Paper: lab.Paper{Prompt: "不应出现的未提交试卷"}, Answers: map[string]string{"draft": "未提交回答"}}
		attempts := []lab.Attempt{best, old, draft}
		if i%2 == 1 {
			attempts = []lab.Attempt{old, best, draft}
		}
		state.Tasks[id] = &lab.TaskState{TaskID: id, Attempts: attempts, Checkpoints: map[string]lab.CheckpointResult{"O1": {Passed: true}, "O2": {Passed: true}}}
	}
	state.Tasks[course+"-1"].Correction = &lab.Correction{Score: 23, Reason: "复核后按答卷更正", At: now}
	return dataset{class: class.Classroom{TeacherID: 7, PublicID: "class-a", Name: "24机器人工程1班"}, profile: class.ExportProfile{CourseName: "信号与系统", TeacherName: "王老师", TeachingLocation: "A301 实验室"}, now: now, students: []class.Student{{ID: 1, Username: "2026001", DisplayName: "张同学"}}, labs: []labData{{item: lab.Assignment{CourseID: course, Open: true}, states: map[uint]lab.State{1: state}}}}
}

func reportPDF(t *testing.T, file *File) []byte {
	t.Helper()
	z, err := zip.NewReader(bytes.NewReader(file.Data), int64(len(file.Data)))
	if err != nil {
		t.Fatal(err)
	}
	r, err := z.File[0].Open()
	if err != nil {
		t.Fatal(err)
	}
	defer r.Close()
	pdf, err := io.ReadAll(r)
	if err != nil {
		t.Fatal(err)
	}
	return pdf
}

func TestReportProgressCountsCompletedPDFsForActiveOwner(t *testing.T) {
	d := finalReportFixture(t, "L1")
	// The fourth student cannot enter review until at least one worker has finished a PDF.
	d.students = append([]class.Student{{ID: 2}, {ID: 3}, {ID: 4}}, d.students...)
	s := &Service{}
	fake := &exportReviewFake{onReview: func() {
		completed, total, status := s.ReportProgress(7, "class-a", "export-a")
		if total != 4 || completed < 1 || completed >= total || status != "running" {
			t.Errorf("progress during review: %d/%d", completed, total)
		}
		if _, total, _ := s.ReportProgress(8, "class-a", "export-a"); total != 0 {
			t.Error("another teacher could see export progress")
		}
		if _, total, _ := s.ReportProgress(7, "class-a", "export-b"); total != 0 {
			t.Error("progress leaked to another export")
		}
	}}
	s.SetReportReviewer(fake)
	if _, err := s.reports(t.Context(), d, Options{CourseID: "L1"}.WithProgressID("export-a")); err != nil {
		t.Fatal(err)
	}
	if len(fake.contents) != 1 {
		t.Fatal("expected one review")
	}
	if _, total, _ := s.ReportProgress(7, "class-a", "export-a"); total != 0 {
		t.Error("progress retained after export")
	}
}

type pausedReview struct {
	release chan struct{}
	err     error
}

func (r pausedReview) CreateExport(ctx context.Context, _ uint, _ string, _ uint, _, _, _ string) (review.Report, error) {
	select {
	case <-r.release:
		return review.Report{}, r.err
	case <-ctx.Done():
		return review.Report{}, ctx.Err()
	case <-time.After(5 * time.Second):
		return review.Report{}, errors.New("start request blocked on review")
	}
}

func TestBackgroundReportExport(t *testing.T) {
	d := finalReportFixture(t, "L1")
	classes := fakeClasses{owner: 7, students: d.students}
	labs := fakeLabs{assignments: []lab.Assignment{d.labs[0].item}, states: []lab.State{d.labs[0].states[1]}}
	s := NewService(classes, labs, nil, nil, fakeUsers{user.RoleTeacher})
	o := Options{Kind: "reports", CourseID: "L1"}.WithProgressID("export")
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	release := make(chan struct{})
	s.SetReportReviewer(pausedReview{release: release})
	if err := s.StartReportExport(ctx, 7, "class", o); err != nil {
		t.Fatal(err)
	}
	cancel() // The POST has returned while the model is still busy.
	if completed, total, status := s.ReportProgress(7, "class", "export"); completed != 0 || total != 1 || status != "running" {
		t.Fatalf("initial progress: %d/%d %s", completed, total, status)
	}
	if _, err := s.DownloadReportExport(t.Context(), 7, "class", "export"); !errors.Is(err, ErrReportNotReady) {
		t.Fatalf("premature download: %v", err)
	}
	close(release)
	wait := func(id, want string) {
		t.Helper()
		value, _ := s.reportExports.Load(reportExportKey{7, "class", id})
		select {
		case <-value.(*reportExport).done:
		case <-time.After(10 * time.Second):
			t.Fatal("export did not complete")
		}
		if _, _, status := s.ReportProgress(7, "class", id); status != want {
			t.Fatalf("status: got %s, want %s", status, want)
		}
	}
	wait("export", "ready")
	file, err := s.DownloadReportExport(t.Context(), 7, "class", "export")
	if err != nil || !bytes.HasPrefix(reportPDF(t, file), []byte("%PDF-")) {
		t.Fatalf("download after POST ended: %v", err)
	}
	s.SetReportReviewer(pausedReview{release: release, err: errors.New("review unavailable")})
	if err := s.StartReportExport(t.Context(), 7, "class", o.WithProgressID("failed")); err != nil {
		t.Fatal(err)
	}
	wait("failed", "failed")
	s.classes = fakeClasses{owner: 8}
	if _, err := s.DownloadReportExport(t.Context(), 7, "class", "export"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("former owner downloaded archive: %v", err)
	}
}

func TestBatchReportSelectedAnswersAndReview(t *testing.T) {
	for _, course := range []string{"L1", "L2", "L3"} {
		t.Run(course, func(t *testing.T) {
			d := finalReportFixture(t, course)
			comment := "整体表现良好，能够运用主要概念完成计算与判断。多数验收作答准确，能结合题目条件选择方案；部分规律判断仍有遗漏。建议逐项核对作答，并结合对应题目的理论依据补充理解。"
			fake := &exportReviewFake{result: review.Report{AIComment: "旧自动评语", TeacherComment: &comment, Status: "ready"}}
			// No learning repository: exports must not fetch mutable practice data.
			s := &Service{reviewer: fake}
			file, err := s.reports(t.Context(), d, Options{CourseID: course})
			if err != nil {
				t.Fatal(err)
			}
			pdf := reportPDF(t, file)
			text := homeworkPDFTextForTest(t, pdf)
			score, _ := labScore(reportState(d, d.students[0], course), course)
			cover := strings.SplitN(text, "实验目的", 2)[0]
			if !strings.Contains(cover, fmt.Sprintf("%.2f", score)) || strings.Contains(cover, fmt.Sprintf("%.2f/100", score)) || strings.Contains(cover, "已提交") {
				t.Fatalf("cover must show only the official score without a denominator: %s", cover)
			}
			for _, expected := range []string{"广东东软学院", "学生实验报告", "王老师", "A301实验室", "2026001", "教师签名", "教师评语", courseNames[course], "学生作答", "判定", "未作答", "复核后按答卷更正", "整体表现良好", "建议逐项核对作答"} {
				if !strings.Contains(text, expected) {
					t.Fatalf("PDF missing %q", expected)
				}
			}
			for _, banned := range []string{"旧自动评语", "AI自动评语", "较低分试卷", "未提交试卷", "当前参数", "预测草稿", "-option-"} {
				if strings.Contains(text, banned) {
					t.Fatalf("PDF leaked %q", banned)
				}
			}
			if len(fake.contents) != 1 {
				t.Fatal("missing model request")
			}
			content := fake.contents[0]
			for _, id := range lab.TaskIDs(course) {
				attempt := reportAttempt(d.labs[0].states[1].Tasks[id])
				for _, field := range attempt.Paper.Fields {
					if !strings.Contains(content, reportText.Replace(field.Label)) {
						t.Fatalf("missing question %s/%s", id, field.ID)
					}
					if field.Kind == "choice" && attempt.Answers[field.ID] != "" {
						for _, option := range field.Options {
							if option.ID == attempt.Answers[field.ID] && !strings.Contains(content, reportText.Replace(option.Label)) {
								t.Fatal("choice was not translated to its answer text")
							}
						}
					}
				}
			}
			if strings.Contains(content, comment) {
				t.Fatal("review included previous feedback")
			}
			if path := os.Getenv("COURSEMATE_REPORT_QA_DIR"); path != "" {
				if err := os.WriteFile(filepath.Join(path, course+".pdf"), pdf, 0600); err != nil {
					t.Fatal(err)
				}
			}
			d.now = d.now.Add(24 * time.Hour)
			if _, err := s.reports(t.Context(), d, Options{CourseID: course}); err != nil {
				t.Fatal(err)
			}
			if fake.contents[0] != fake.contents[1] {
				t.Fatal("export time changed review identity")
			}
		})
	}
}

func TestReportAttemptTiesZeroAndDraft(t *testing.T) {
	now := time.Now()
	task := &lab.TaskState{Attempts: []lab.Attempt{{ID: "first", SubmittedAt: &now, Result: &lab.Result{}}, {ID: "tie", SubmittedAt: &now, Result: &lab.Result{}}, {ID: "draft", Result: &lab.Result{Score: 20}}}}
	if reportAttempt(task).ID != "first" {
		t.Fatal("zero-point submissions and first tie must be retained; drafts excluded")
	}
	if reportAttempt(nil) != nil {
		t.Fatal("missing task")
	}
}

func TestBatchReportFailureAndUnsubmitted(t *testing.T) {
	d := finalReportFixture(t, "L1")
	fake := &exportReviewFake{result: review.Report{Status: "failed", Failure: "generation_failed"}}
	s := &Service{reviewer: fake}
	file, err := s.reports(t.Context(), d, Options{CourseID: "L1"})
	if err != nil {
		t.Fatal(err)
	}
	text := homeworkPDFTextForTest(t, reportPDF(t, file))
	if !strings.Contains(text, "自动评阅失败") || !strings.Contains(text, "学生作答") {
		t.Fatal("failure lost report content")
	}
	d.labs = nil
	file, err = s.reports(t.Context(), d, Options{CourseID: "L1"})
	if err != nil {
		t.Fatal(err)
	}
	text = homeworkPDFTextForTest(t, reportPDF(t, file))
	cover := strings.SplitN(text, "实验目的", 2)[0]
	if strings.Contains(cover, "0.00/100") || !strings.Contains(strings.ReplaceAll(cover, "\n", ""), "教师签名）—") {
		t.Fatalf("ungraded cover must not invent a zero score: %s", cover)
	}
	if !strings.Contains(text, "尚无已提交的正式验收") || len(fake.contents) != 1 {
		t.Fatal("unsubmitted work must not be evaluated")
	}
}
