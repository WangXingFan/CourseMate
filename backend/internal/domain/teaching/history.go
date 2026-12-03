package teaching

import (
	"strings"
	"time"
)

// KeepCoursework also applies to stored snapshots imported before the scope changed.
// Original final scores and weights remain source references, not recomputed grades.
func (c *HistoricalCohort) KeepCoursework() {
	for i := range c.Students {
		s := &c.Students[i]
		results := make([]HistoricalResult, 0, len(s.Results))
		for _, result := range s.Results {
			if result.Kind == "homework" || result.Kind == "lab" {
				results = append(results, result)
			}
		}
		s.Results = results
		for key := range s.Scores {
			if !strings.Contains(key, "作业") && !strings.Contains(key, "实验") {
				delete(s.Scores, key)
			}
		}
		for key := range s.Progress {
			if strings.Contains(key, "测验") || strings.Contains(key, "测试") || strings.Contains(key, "考试") {
				delete(s.Progress, key)
			}
		}
	}
}

type HistoricalResult struct {
	Title       string
	Kind        string
	SourceKey   string
	Score       *float64
	SubmittedAt string
	Status      string
}
type HistoricalResource struct {
	Chapter string
	Title   string
	Kind    string
	Values  map[string]string
}
type HistoricalStudent struct {
	ID             uint
	CohortID       uint
	CohortName     string
	Term           string
	SourceUID      string
	StudentNumber  string
	Name           string
	UserID         uint
	IdentityStatus string
	Profile        map[string]string
	Scores         map[string]*float64
	Final          *float64
	Progress       map[string]string
	Discussion     map[string]string
	Results        []HistoricalResult
	Resources      []HistoricalResource
}
type HistoricalCohort struct {
	ID          uint
	SourceID    string
	Name        string
	Term        string
	TeacherID   uint
	TeacherName string
	SourceFile  string
	Fingerprint string
	ExportedAt  string
	Baseline    bool
	Status      string
	Weights     map[string]float64
	Daily       []map[string]string
	Students    []HistoricalStudent
	ImportedAt  time.Time
}
type HistoricalAssessment struct {
	Title        string
	Kind         string
	Expected     int
	Submitted    int
	Graded       int
	ScoreSum     float64
	Distribution [5]int
}
type HistoricalOverview struct {
	Cohorts     []HistoricalCohort
	Assessments []HistoricalAssessment
	Enrollments int
	People      int
	Comparison  []HistoricalCohortSummary
	Resources   HistoricalResourceSummary
}
type HistoricalCohortSummary struct {
	ID           uint
	Name         string
	Term         string
	Baseline     bool
	Enrollments  int
	Graded       int
	Mean         *float64
	Distribution [5]int
	Assessments  []HistoricalAssessment
}
type HistoricalResourceSummary struct {
	TaskRecords    int
	CompletedTasks int
	VideoRecords   int
	WatchedVideos  int
	WatchMinutes   float64
	Attendance     map[string]int
}
type HistoryFilter struct {
	TeacherID    uint
	CohortID     uint
	Term         string
	Query        string
	BaselineOnly bool
}
type ImportSummary struct {
	SourceFile string
	CohortName string
	Term       string
	Students   int
	Created    int
	Linked     int
	Unresolved int
	Unchanged  bool
	Warnings   []string
}
