package exports

import (
	"context"
	"crypto/sha256"
	"fmt"
	"io"
	"math"
	"slices"
	"sort"
	"strings"

	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/apperr"
)

var (
	ErrAnalysisInput = apperr.New("exports.analysis_input", "invalid lab analysis settings")
	ErrAnalysisEmpty = apperr.New("exports.analysis_empty", "no valid lab assessments in scope")
	ErrBaseline      = apperr.New("exports.baseline", "check baseline scores and lab mapping")
)

type analysisHistory interface {
	History(context.Context, uint, teaching.HistoryFilter) ([]teaching.HistoricalCohort, error)
}

func (s *Service) SetAnalysisSources(h analysisHistory, reports repository.LabReportRepository) {
	s.history, s.reviews = h, reports
}

type AnalysisOptions struct {
	Courses        []string          `json:"courses"`
	Threshold      float64           `json:"threshold"`
	Samples        int               `json:"samples"`
	IncludeOngoing bool              `json:"includeOngoing"`
	CohortID       uint              `json:"cohortId"`
	Mapping        map[string]string `json:"mapping"`
	UploadName     string            `json:"uploadName"`
}

type LabAnalysisRow struct {
	Course    string   `json:"course"`
	Available bool     `json:"available"`
	Ongoing   bool     `json:"ongoing"`
	Eligible  int      `json:"eligible"`
	Completed int      `json:"completed"`
	Mean      *float64 `json:"mean" extensions:"x-nullable"`
	Before    *float64 `json:"before" extensions:"x-nullable"`
	BeforeN   int      `json:"beforeN"`
	Pairs     int      `json:"pairs"`
	First     *float64 `json:"first" extensions:"x-nullable"`
	Second    *float64 `json:"second" extensions:"x-nullable"`
}
type LabAnalysisPreview struct {
	Rows     []LabAnalysisRow `json:"rows"`
	Baseline string           `json:"baseline"`
	Students int              `json:"students"`
	Samples  int              `json:"samples"`
	Records  int              `json:"records"`
}

type analysisReport struct {
	preview                                 LabAnalysisPreview
	options                                 AnalysisOptions
	class, course, teacher, term, generated string
	labs                                    []*labSummary
	skills                                  [3]distribution
	learners                                []*learner
	samples                                 []*learner
}
type learner struct {
	code      string
	questions int
	feedback  map[string]string
	records   []*taskRecord
	totals    map[string]float64
	skill     [3]float64
	n         int
}
type taskRecord struct {
	id                string
	task              *lab.TaskState
	first, retry      *lab.Attempt
	operations, final float64
}
type labSummary struct {
	LabAnalysisRow
	source            string
	current, previous distribution
	tasks             []*taskSummary
}
type taskSummary struct {
	id            string
	scores        distribution
	errors        map[string]int
	pairs         int
	first, second float64
}

type distribution struct {
	values []float64
	sum    float64
}

func (d *distribution) add(x float64) { d.values = append(d.values, x); d.sum += x }
func mean(sum float64, n int) *float64 {
	if n == 0 {
		return nil
	}
	v := rounded(sum / float64(n))
	return &v
}
func (d distribution) avg() *float64 { return mean(d.sum, len(d.values)) }
func (d distribution) above(limit float64) int {
	n := 0
	for _, v := range d.values {
		if v >= limit {
			n++
		}
	}
	return n
}
func (d distribution) deviation() *float64 {
	n := len(d.values)
	if n < 2 {
		return nil
	}
	total := 0.0
	for _, v := range d.values {
		delta := v - d.sum/float64(n)
		total += delta * delta
	}
	v := rounded(math.Sqrt(total / float64(n)))
	return &v
}

func (s *Service) LabAnalysis(ctx context.Context, actor uint, id string, o AnalysisOptions, upload io.Reader, format string) (LabAnalysisPreview, *File, error) {
	var empty LabAnalysisPreview
	if len(o.Courses) < 1 || len(o.Courses) > 3 || o.Threshold <= 0 || o.Threshold > 100 || o.Samples < 1 || o.Samples > 30 || len([]rune(o.UploadName)) > 80 ||
		!slices.Contains([]string{"preview", "effects", "skills", "data"}, format) {
		return empty, nil, ErrAnalysisInput
	}
	sort.Strings(o.Courses)
	for i, c := range o.Courses {
		if len(lab.TaskIDs(c)) == 0 || i > 0 && c == o.Courses[i-1] {
			return empty, nil, ErrAnalysisInput
		}
	}
	// Use the roster and permissions of the existing report export. The archive
	// header is optional here, as for the individual experiment reports.
	c, err := s.ownedClassroom(ctx, actor, id)
	if err != nil {
		return empty, nil, err
	}
	d := dataset{class: *c, now: s.now()}
	if d.profile, err = s.classes.GetExportProfile(ctx, c.ID); err != nil {
		return empty, nil, err
	}
	if d.students, err = s.classes.ListClassroomStudents(ctx, c.ID); err != nil {
		return empty, nil, err
	}
	if err = s.collect(ctx, &d, Options{Kind: "labs", IncludeOngoing: o.IncludeOngoing}); err != nil {
		return empty, nil, err
	}
	r := analyzeLabs(d, o)
	if err = s.attachBaseline(ctx, actor, r, upload); err != nil {
		return empty, nil, err
	}
	for _, l := range r.labs {
		r.preview.Rows = append(r.preview.Rows, l.LabAnalysisRow)
	}
	if format == "preview" {
		return r.preview, nil, nil
	}
	if r.preview.Records == 0 {
		return empty, nil, ErrAnalysisEmpty
	}
	if format != "effects" {
		if err = s.analysisEvidence(ctx, d, r); err != nil {
			return empty, nil, err
		}
	}
	var f *File
	if format == "data" {
		f, err = analysisWorkbook(r)
	} else {
		f, err = analysisWord(r, format)
	}
	return r.preview, f, err
}

var skillLabels = [3]string{"实验操作", "独立分析与求解", "规律判断"}
var skillMax = [3]float64{5, 15, 5}

func analyzeLabs(d dataset, o AnalysisOptions) *analysisReport {
	r := &analysisReport{options: o, class: d.class.Name, course: d.profile.CourseName, teacher: d.profile.TeacherName, term: d.profile.AcademicTerm, generated: date(d.now)}
	if r.course == "" {
		r.course = "信号与系统"
	}
	if r.teacher == "" {
		r.teacher = d.class.TeacherName
	}
	r.preview.Students = len(d.students)
	// Pseudonyms are independent of roster order. Never include student identifiers in downloads.
	codes := map[uint]*learner{}
	for _, st := range d.students {
		hash := sha256.Sum256([]byte(fmt.Sprintf("%s/%s/%d", d.class.PublicID, st.PublicID, st.ID)))
		p := &learner{code: fmt.Sprintf("S%X", hash[:4]), totals: map[string]float64{}}
		codes[st.ID] = p
		r.learners = append(r.learners, p)
	}
	for _, course := range o.Courses {
		l := &labSummary{LabAnalysisRow: LabAnalysisRow{Course: course}}
		r.labs = append(r.labs, l)
		idx := slices.IndexFunc(d.labs, func(x labData) bool { return x.item.CourseID == course })
		if idx < 0 {
			continue
		}
		item := d.labs[idx]
		l.Available = true
		l.Ongoing = !item.item.Final(d.now)
		for _, id := range lab.TaskIDs(course) {
			l.tasks = append(l.tasks, &taskSummary{id: id, errors: map[string]int{}})
		}
		var a, b float64
		for _, st := range d.students {
			state := item.states[st.ID]
			if len(state.Tasks) == 0 && !item.item.AppliesTo(st.JoinedAt) {
				continue
			}
			l.Eligible++
			p := codes[st.ID]
			completed := 0
			for _, ts := range l.tasks {
				rec := readTask(ts.id, state.Tasks[ts.id])
				p.records = append(p.records, rec)
				if rec.first == nil {
					continue
				}
				completed++
				r.preview.Records++
				p.n++
				res := rec.first.Result
				p.skill[0] += rec.operations
				p.skill[1] += res.Independent
				p.skill[2] += res.Concepts
				ts.scores.add(rec.operations + res.Score)
				for _, field := range res.Fields {
					if !field.Correct {
						ts.errors[fieldName(rec.first, field.ID)]++
					}
				}
				if rec.retry != nil {
					ts.pairs++
					ts.first += res.Score
					ts.second += rec.retry.Result.Score
					l.Pairs++
					a += res.Score
					b += rec.retry.Result.Score
				}
			}
			if completed == len(l.tasks) {
				score, _ := labScore(state, course)
				p.totals[course] = score
				l.current.add(score)
			}
		}
		l.Completed = len(l.current.values)
		l.Mean = l.current.avg()
		l.First, l.Second = mean(a, l.Pairs), mean(b, l.Pairs)
	}
	for _, p := range r.learners {
		if p.n == 0 {
			continue
		}
		for i, v := range p.skill {
			r.skills[i].add(100 * v / (float64(p.n) * skillMax[i]))
		}
	}
	r.pickSamples()
	return r
}

func readTask(id string, t *lab.TaskState) *taskRecord {
	r := &taskRecord{id: id, task: t}
	if t == nil {
		return r
	}
	r.operations, _, _, r.final = t.Scores()
	for i := range t.Attempts {
		a := &t.Attempts[i]
		if a.SubmittedAt == nil || a.Result == nil || a.Reset || a.Disqualified {
			continue
		}
		if r.first == nil {
			r.first = a
			continue
		}
		if a.Cycle == r.first.Cycle {
			r.retry = a
			break
		}
	}
	return r
}
func (p *learner) level() float64 { return (p.skill[0] + p.skill[1] + p.skill[2]) * 4 / float64(p.n) }

func (r *analysisReport) pickSamples() {
	var ranked []*learner
	for _, p := range r.learners {
		if p.n > 0 {
			ranked = append(ranked, p)
		}
	}
	sort.Slice(ranked, func(i, j int) bool {
		a, b := ranked[i], ranked[j]
		if a.level() == b.level() {
			return a.code < b.code
		}
		return a.level() > b.level()
	})
	n := min(len(ranked), r.options.Samples)
	// Evenly spaced midpoints cover high, middle and low ranks without duplicates.
	for i := 0; i < n; i++ {
		r.samples = append(r.samples, ranked[(2*i+1)*len(ranked)/(2*n)])
	}
	r.preview.Samples = n
}

func fieldName(a *lab.Attempt, id string) string {
	for _, field := range a.Paper.Fields {
		if field.ID == id && field.Label != "" {
			return field.Label
		}
	}
	return id
}
func (t taskSummary) mostMissed() string {
	var id string
	for k, n := range t.errors {
		if n > t.errors[id] || n == t.errors[id] && k < id {
			id = k
		}
	}
	if id == "" {
		return "—"
	}
	return fmt.Sprintf("%s（%d人）", id, t.errors[id])
}
func (r *analysisReport) scope() string {
	var labels []string
	for _, l := range r.labs {
		name := courseLabels[l.Course]
		if !l.Available {
			name += "（无可用考核）"
		} else if l.Ongoing {
			name += "（进行中）"
		}
		labels = append(labels, name)
	}
	return strings.Join(labels, "、")
}

// Source tags identify the experiment entry point, not a specific task.
// Only count activity during selected assessment windows, without chat text.
func (s *Service) analysisEvidence(ctx context.Context, d dataset, r *analysisReport) error {
	ids := []uint{}
	byID := map[uint]int{}
	for i, st := range d.students {
		if r.learners[i].n == 0 {
			continue
		}
		ids = append(ids, st.ID)
		byID[st.ID] = i
		r.learners[i].feedback = map[string]string{}
	}
	events, err := s.classes.ListAIActivityEvents(ctx, ids, d.now)
	if err != nil {
		return err
	}
	seen := map[uint]bool{}
	for _, e := range events {
		i, ok := byID[e.UserID]
		if !ok || e.LearningSource != "experiment" || seen[e.RootMessageID] || e.QuestionAt.Before(d.students[i].JoinedAt) {
			continue
		}
		for _, item := range d.labs {
			a := item.item
			if !slices.Contains(r.options.Courses, a.CourseID) || a.StartsAt.IsZero() || e.QuestionAt.Before(a.StartsAt) || !a.AppliesTo(e.QuestionAt) {
				continue
			}
			r.learners[i].questions++
			seen[e.RootMessageID] = true
			break
		}
	}
	if s.reviews == nil {
		return nil
	}
	for offset := 0; ; offset += 200 {
		rows, err := s.reviews.List(ctx, d.class.PublicID, d.class.TeacherID, 200, offset, labreport.ListFilter{})
		if err != nil {
			return err
		}
		for _, v := range rows {
			i, ok := byID[v.UserID]
			if !ok || !slices.Contains(r.options.Courses, v.CourseID) {
				continue
			}
			p := r.learners[i]
			if _, exists := p.feedback[v.CourseID]; exists {
				continue
			}
			state := "已有记录"
			if v.AIComment != "" {
				state = "AI 评语"
			}
			if v.TeacherComment != nil {
				state = "教师评语"
			}
			p.feedback[v.CourseID] = state
		}
		if len(rows) < 200 {
			break
		}
	}
	return nil
}
