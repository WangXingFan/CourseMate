package teaching

import (
	"slices"
	"testing"
	"time"

	learning "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

func score(v float64) *float64 { return &v }

func TestHistoricalMissingAndZero(t *testing.T) {
	s := HistoricalStudent{StudentNumber: "001", Results: []HistoricalResult{
		{Kind: "homework", Title: "作业1", Status: "已完成", Score: score(0)},
		{Kind: "lab", Title: "实验1", Status: "待批阅"},
		{Kind: "quiz", Title: "测验1", Status: "未完成"},
	}}
	r := HistoricalStatistics([]HistoricalCohort{{Students: []HistoricalStudent{s}}, {Students: []HistoricalStudent{s}}})
	if len(r.Assessments) != 2 || len(r.Comparison[0].Assessments) != 2 {
		t.Fatal("historical charts must only include homework and labs")
	}
	if r.Enrollments != 2 || r.People != 1 {
		t.Fatalf("identity counts: %+v", r)
	}
	for _, a := range r.Assessments {
		switch a.Kind {
		case "homework":
			if a.Graded != 2 || a.Submitted != 2 || a.Distribution[0] != 2 {
				t.Fatalf("zero grade: %+v", a)
			}
		case "lab":
			if a.Graded != 0 || a.Submitted != 2 {
				t.Fatalf("pending grade: %+v", a)
			}
		case "quiz":
			if a.Graded != 0 || a.Submitted != 0 {
				t.Fatalf("missing: %+v", a)
			}
		}
	}
}

func TestStoredHistoryKeepsOnlyCoursework(t *testing.T) {
	c := HistoricalCohort{Students: []HistoricalStudent{{Final: score(82), Scores: map[string]*float64{"作业": score(80), "章节测验": score(99)}, Progress: map[string]string{"视频": "20", "章节测试": "8"}, Results: []HistoricalResult{{Kind: "quiz"}, {Kind: "homework"}, {Kind: "lab"}, {Kind: "exam"}}}}}
	c.KeepCoursework()
	s := c.Students[0]
	if len(s.Results) != 2 || len(s.Scores) != 1 || len(s.Progress) != 1 || *s.Final != 82 {
		t.Fatalf("unexpected history scope: %+v", s)
	}
}

func TestPairedAndTripleUseSameStudents(t *testing.T) {
	study := Study{Threshold: .6, Members: []StudyMember{{UserID: 1, AnonymousID: "S001", Order: "AB"}, {UserID: 2, AnonymousID: "S002", Order: "BA"}, {UserID: 3, AnonymousID: "S003"}, {UserID: 4, AnonymousID: "S004"}}}
	now := time.Now().UTC()
	answer := func(id uint, phase string, value float64, at time.Time) StudyAnswer {
		return StudyAnswer{UserID: id, Stage: phase, SubmittedAt: at, Grades: []StudyGrade{{Scores: []float64{value}}}}
	}
	answers := []StudyAnswer{answer(1, "pre", 0, now), answer(1, "post", 10, now), answer(1, "delayed", 8, now.Add(7*24*time.Hour)), answer(2, "pre", 20, now), answer(2, "post", 15, now), answer(3, "post", 20, now), {UserID: 4, Stage: "pre"}}
	r := BuildStudyReport(study, answers)
	if r.Paired != 2 || r.Triple != 1 || *r.PreMean != 10 || *r.PostMean != 12.5 || *r.Difference != 2.5 || *r.TriplePostMean != 10 || *r.DelayedMean != 8 {
		t.Fatalf("paired population: %+v", r)
	}
	if r.Improved != 1 || r.Declined != 1 || r.Pairs[2].Pre != nil || r.Pairs[3].Pre != nil || *r.Pairs[0].DelayedDays != 7 {
		t.Fatalf("missing or interval: %+v", r.Pairs)
	}
	if FormCode(study.Members[0], "pre") != "A" || FormCode(study.Members[1], "pre") != "B" || FormCode(study.Members[1], "post") != "A" || FormCode(study.Members[0], "delayed") != "C" {
		t.Fatal("form allocation")
	}
}

func TestCourseGraphReferencesAndCycles(t *testing.T) {
	g := DefaultGraph()
	if err := ValidateGraph(g); err != nil {
		t.Fatal(err)
	}
	knowledge := 0
	for _, n := range g.Nodes {
		if n.Kind == "knowledge" {
			knowledge++
		}
	}
	if knowledge != len(learning.CourseCatalog().Lessons) {
		t.Fatal("missing course lessons")
	}
	for _, pair := range [][2]string{{"ss-2-5", "ss-2-7"}, {"ss-2-7", "ss-3-10"}, {"ss-3-7", "ss-3-8"}, {"ss-5-5", "ss-5-8"}} {
		if !slices.Contains(g.Edges, GraphEdge{From: pair[0], To: pair[1], Kind: "prerequisite"}) {
			t.Errorf("missing prerequisite %s -> %s", pair[0], pair[1])
		}
	}
	g.Edges = append(g.Edges, GraphEdge{From: "ss-1-2", To: "ss-1-1", Kind: "prerequisite"})
	if ValidateGraph(g) == nil {
		t.Fatal("prerequisite cycle accepted")
	}
	for _, url := range []string{"//external.test", "javascript:alert(1)", "/\\external.test", "https://user:pass@external.test"} {
		if ValidResourceURL(url) {
			t.Fatalf("unsafe resource %s", url)
		}
	}
	for _, url := range []string{"/learn/sampling", "https://example.org/resource"} {
		if !ValidResourceURL(url) {
			t.Fatalf("valid resource %s", url)
		}
	}
}
