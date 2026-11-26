package exports

import (
	"archive/zip"
	"bytes"
	"context"
	"io"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	review "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
	learning "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

type reportLearning struct{ fakeLearning }

func (reportLearning) GetVirtualLab(context.Context, uint) (*learning.VirtualLab, error) {
	return &learning.VirtualLab{Document: `{"appVersion":"1.2.0","updatedAt":"2026-11-26T01:00:00Z","tasks":{"L1-1":{"prediction":"预测压缩改变支撑区间","analysis":"首项实验分析","trials":[{"time":"2026-11-25T01:00:00Z","params":{"a":2},"measurements":{"width":1}}]},"L1-4":{"analysis":"末项结论完整保留"},"L2-1":{"analysis":"不应出现的实验二内容"}}}`}, nil
}

type exportReviewFake struct {
	mu       sync.Mutex
	contents []string
	result   review.Report
}

func (f *exportReviewFake) CreateExport(_ context.Context, teacher uint, classroom string, student uint, course, project, content string) (review.Report, error) {
	if teacher != 7 || classroom != "class-a" || student == 0 || course != "L1" || project == "" {
		panic("wrong review ownership")
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	f.contents = append(f.contents, content)
	return f.result, nil
}
func TestBatchReportCoverAndFullTextReview(t *testing.T) {
	d := dataset{class: class.Classroom{TeacherID: 7, PublicID: "class-a", Name: "24机器人工程1班"}, profile: class.ExportProfile{CourseName: "信号与系统", TeacherName: "王老师", TeachingLocation: "A301 实验室"}, now: time.Now(), students: []class.Student{{ID: 1, Username: "2026001", DisplayName: "张同学"}}}
	teacherComment := "教师确认：请补充误差来源与改进方法。"
	fake := &exportReviewFake{result: review.Report{AIComment: "AI 原评语", TeacherComment: &teacherComment, Status: "ready"}}
	s := &Service{learning: reportLearning{}, reviewer: fake}
	f, err := s.reports(t.Context(), d, Options{CourseID: "L1"})
	if err != nil {
		t.Fatal(err)
	}
	z, err := zip.NewReader(bytes.NewReader(f.Data), int64(len(f.Data)))
	if err != nil {
		t.Fatal(err)
	}
	r, err := z.File[0].Open()
	if err != nil {
		t.Fatal(err)
	}
	pdf, err := io.ReadAll(r)
	_ = r.Close()
	if err != nil {
		t.Fatal(err)
	}
	text := homeworkPDFTextForTest(t, pdf)
	for _, expected := range []string{"广东东软学院", "学生实验报告", "王老师", "A301实验室", "2026001", "教师签名", "预测压缩改变支撑区间", "末项结论完整保留", teacherComment} {
		if !strings.Contains(text, expected) {
			t.Fatalf("PDF missing %q: %s", expected, text)
		}
	}
	if strings.Contains(text, "AI原评语") || strings.Contains(text, "不应出现的实验二内容") {
		t.Fatal("wrong feedback or another course leaked")
	}
	if len(fake.contents) != 1 {
		t.Fatal("missing model request")
	}
	for _, expected := range []string{"广东东软学院", "2026001", "首项实验分析", "末项结论完整保留", "width = 1"} {
		if !strings.Contains(fake.contents[0], expected) {
			t.Fatalf("model missing %q", expected)
		}
	}
	if strings.Contains(fake.contents[0], teacherComment) {
		t.Fatal("review included prior feedback")
	}
	if path := os.Getenv("COURSEMATE_REPORT_QA_PDF"); path != "" {
		if err := os.WriteFile(path, pdf, 0600); err != nil {
			t.Fatal(err)
		}
	}
	d.now = d.now.Add(24 * time.Hour)
	if _, err := s.reports(t.Context(), d, Options{CourseID: "L1"}); err != nil {
		t.Fatal(err)
	}
	if fake.contents[0] != fake.contents[1] {
		t.Fatal("export time changed report identity")
	}
}

func TestBatchReportReviewFailureStillDownloads(t *testing.T) {
	d := dataset{class: class.Classroom{TeacherID: 7, PublicID: "class-a"}, now: time.Now(), students: []class.Student{{ID: 1}}}
	fake := &exportReviewFake{result: review.Report{Status: "failed", Failure: "generation_failed"}}
	s := &Service{learning: reportLearning{}, reviewer: fake}
	f, err := s.reports(t.Context(), d, Options{CourseID: "L1"})
	if err != nil {
		t.Fatal(err)
	}
	z, err := zip.NewReader(bytes.NewReader(f.Data), int64(len(f.Data)))
	if err != nil {
		t.Fatal(err)
	}
	r, err := z.File[0].Open()
	if err != nil {
		t.Fatal(err)
	}
	data, err := io.ReadAll(r)
	_ = r.Close()
	if err != nil {
		t.Fatal(err)
	}
	text := homeworkPDFTextForTest(t, data)
	if !strings.Contains(text, "自动评阅失败") || !strings.Contains(text, "末项结论完整保留") {
		t.Fatal("failure lost report content or retry guidance")
	}
}
