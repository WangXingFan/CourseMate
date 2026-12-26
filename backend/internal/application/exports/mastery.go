package exports

import (
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/xuri/excelize/v2"
)

type pointScore struct {
	earned, possible         float64
	submitted, missing, lost int
}

func (p *pointScore) add(e learning.GoalEvidence) {
	p.earned += e.Earned
	p.possible += e.Possible
	if e.Missing {
		p.missing++
	} else {
		p.submitted++
		if e.Earned < e.Possible {
			p.lost++
		}
	}
}

func scorePercent(earned, possible float64) *float64 {
	if possible == 0 {
		return nil
	}
	v := rounded(100 * earned / possible)
	return &v
}

func goalRates(rows []learning.GoalEvidence, weights learning.GoalWeights) [4]*float64 {
	a := learning.SummarizeGoals(rows, weights, 1)
	var rates [4]*float64
	for i, s := range a.Scores {
		rates[i] = scorePercent(s.Earned, s.Possible)
	}
	if a.Overall != nil {
		v := rounded(*a.Overall)
		rates[3] = &v
	}
	return rates
}

type PointScoreReport struct {
	Points   []PointComparison   `json:"points"`
	Students []PointScoreStudent `json:"students"`
	scope    string
	dates    []time.Time
}

type PointComparison struct {
	Number    string             `json:"number"`
	Title     string             `json:"title"`
	Average   *float64           `json:"average" extensions:"x-nullable"`
	Aggregate *float64           `json:"aggregate" extensions:"x-nullable"`
	Knowledge *float64           `json:"knowledge" extensions:"x-nullable"`
	Skill     *float64           `json:"skill" extensions:"x-nullable"`
	Quality   *float64           `json:"quality" extensions:"x-nullable"`
	Graded    int                `json:"graded"`
	Lost      int                `json:"lost"`
	Bands     [5]int             `json:"bands"`  // Descending from 90+ to below 60, before rounding.
	Weekly    map[string]float64 `json:"weekly"` // Beijing Monday (YYYY-MM-DD), absent when ungraded.

	total                  pointScore
	rows                   []learning.GoalEvidence
	rates                  distribution
	overall                *float64
	answered, lostStudents int
}

type PointScoreStudent struct {
	Name     string                        `json:"name"`
	Username string                        `json:"username"`
	Scores   map[string]StudentPointResult `json:"scores"` // Keyed by point number.
}

type StudentPointResult struct {
	Rate      float64 `json:"rate"`
	Submitted int     `json:"submitted"`
	score     pointScore
	rows      []learning.GoalEvidence
}

// The authenticated mastery report already applies the period, exclusions,
// current roster and most recent answer for each question and stage.
func MasteryScores(report *classroom.MasteryReport, studentID string) (*PointScoreReport, error) {
	students := report.Students
	scope := "全班"
	if studentID != "" {
		i := slices.IndexFunc(students, func(s classroom.MasteryStudent) bool { return s.ID == studentID })
		if i < 0 {
			return nil, classroom.ErrNotFound
		}
		students = students[i : i+1]
		scope = students[0].Username
	}
	result := &PointScoreReport{scope: scope, Points: make([]PointComparison, len(report.Concepts)), Students: make([]PointScoreStudent, 0, len(students))}
	points := make(map[string]*PointComparison)
	for i, item := range report.Concepts {
		c := item.Concept
		result.Points[i] = PointComparison{Number: strings.TrimPrefix(c.ID, "point:"), Title: c.Title, Weekly: map[string]float64{}}
		points[c.ID] = &result.Points[i]
	}
	weeks := map[time.Time]map[string]pointScore{}
	for _, student := range students {
		byPoint := map[string][]learning.GoalEvidence{}
		for _, e := range student.GoalEvidence {
			if points[e.PointID] == nil || e.Possible <= 0 {
				continue
			}
			byPoint[e.PointID] = append(byPoint[e.PointID], e)
			d := e.At.In(beijing)
			week := time.Date(d.Year(), d.Month(), d.Day()-(int(d.Weekday())+6)%7, 0, 0, 0, 0, beijing)
			if weeks[week] == nil {
				weeks[week] = map[string]pointScore{}
			}
			w := weeks[week][e.PointID]
			w.add(e)
			weeks[week][e.PointID] = w
		}
		person := PointScoreStudent{Username: student.Username, Name: student.Name, Scores: map[string]StudentPointResult{}}
		for id, rows := range byPoint {
			p := points[id]
			p.rows = append(p.rows, rows...)
			var score pointScore
			for _, e := range rows {
				score.add(e)
				p.total.add(e)
			}
			if score.submitted > 0 {
				p.answered++
			}
			if score.lost > 0 {
				p.lostStudents++
			}
			value := score.earned * 100 / score.possible
			p.rates.add(value)
			band := 0
			for _, threshold := range []float64{90, 80, 70, 60} {
				if value >= threshold {
					break
				}
				band++
			}
			p.Bands[band]++
			person.Scores[p.Number] = StudentPointResult{Rate: rounded(value), Submitted: score.submitted, score: score, rows: rows}
		}
		result.Students = append(result.Students, person)
	}
	for _, p := range points {
		p.Graded, p.Lost = len(p.rates.values), p.total.lost
		p.Average, p.Aggregate = p.rates.avg(), scorePercent(p.total.earned, p.total.possible)
		goals := goalRates(p.rows, report.Weights)
		p.Knowledge, p.Skill, p.Quality, p.overall = goals[0], goals[1], goals[2], goals[3]
	}
	for week, byPoint := range weeks {
		result.dates = append(result.dates, week)
		for id, score := range byPoint {
			points[id].Weekly[week.Format(time.DateOnly)] = rounded(100 * score.earned / score.possible)
		}
	}
	slices.SortFunc(result.dates, time.Time.Compare)
	return result, nil
}

func MasteryWorkbook(report *classroom.MasteryReport, period learning.MasteryPeriod, studentID string) (*File, error) {
	data, err := MasteryScores(report, studentID)
	if err != nil {
		return nil, err
	}
	students, dates, scope := data.Students, data.dates, data.scope
	matrix := [][]any{{"学号", "姓名"}}
	trend := [][]any{{"周一（北京时间）"}}
	detail := [][]any{{"学号", "姓名", "知识点", "得分率（%）", "知识（%）", "技能（%）", "素质（%）", "综合达成度（%）", "实得分", "满分", "已交评分项数", "未交评分项数", "已交失分项数"}}
	for _, student := range students {
		line := []any{student.Username, student.Name}
		for _, p := range data.Points {
			item, ok := student.Scores[p.Number]
			if !ok {
				line = append(line, nil)
				continue
			}
			line = append(line, item.Rate)
			row := []any{student.Username, student.Name, p.Title, item.Rate}
			for _, v := range goalRates(item.rows, report.Weights) {
				row = append(row, mark(v))
			}
			score := item.score
			detail = append(detail, append(row, rounded(score.earned), rounded(score.possible), item.Submitted, score.missing, score.lost))
		}
		matrix = append(matrix, line)
	}
	summary := [][]any{{"知识点", "人均得分率（%）", "汇总得分率（%）", "知识（%）", "技能（%）", "素质（%）", "综合达成度（%）", "有成绩人数", "有提交人数", "全部未交人数", "无评分记录人数", "实得分合计", "满分合计", "已交失分人数", "已交失分项次", "章", "小节", "编号"}}
	bands := [][]any{{"知识点", "90 分及以上", "80 至不足 90 分", "70 至不足 80 分", "60 至不足 70 分", "不足 60 分", "有成绩人数", "无评分记录人数"}}
	for i, p := range data.Points {
		n, number := p.Graded, p.Number
		matrix[0] = append(matrix[0], number)
		trend[0] = append(trend[0], number)
		section := strings.Join(strings.Split(number, ".")[:2], ".")
		row := []any{p.Title, mark(p.Average), mark(p.Aggregate), mark(p.Knowledge), mark(p.Skill), mark(p.Quality), mark(p.overall)}
		summary = append(summary, append(row, n, p.answered, n-p.answered, len(students)-n, rounded(p.total.earned), rounded(p.total.possible), p.lostStudents, p.Lost, report.Concepts[i].Concept.Chapter, section, number))
		bands = append(bands, []any{p.Title, p.Bands[0], p.Bands[1], p.Bands[2], p.Bands[3], p.Bands[4], n, len(students) - n})
	}
	for _, week := range dates {
		row := []any{week}
		for _, p := range data.Points {
			var value any
			if rate, ok := p.Weekly[week.Format(time.DateOnly)]; ok {
				value = rate
			}
			row = append(row, value)
		}
		trend = append(trend, row)
	}
	info := [][]any{
		{"项目", "内容"}, {"班级", report.ClassroomName}, {"范围", scope}, {"名单人数", len(students)},
		{"起始时间（北京时间，含）", periodBound(period.StartAt)}, {"结束时间（北京时间，不含）", periodBound(period.EndAt)},
		{"目标权重", fmt.Sprintf("知识 %d%%，技能 %d%%，素质 %d%%，版本 %d", report.Weights.Knowledge, report.Weights.Skill, report.Weights.Quality, report.Weights.Version)},
		{"成绩来源", "已结束的课堂活动、已公布反馈的作业与已结束实验。同阶段同题取时段内最近一次。拓展与自主练习不计分。"},
		{"人均得分率", "按学生分别算该点的实得分 ÷ 满分 × 100，再对有成绩的学生取平均。可按知识点绘制柱状图。"},
		{"汇总得分率", "所选学生实得分之和 ÷ 满分之和 × 100。成绩、热力图和周趋势均使用 0 到 100 的数值。"},
		{"目标与综合达成度", "各目标分别汇总得分率，按班级权重加权。正权重目标缺少满分时综合值留空。可用三项目标绘制雷达图。"},
		{"分数段与热力图", "按个人得分率分段。应交未交计零分，缺少评分记录的学生留空并在分布中单列。分数段按舍入前的成绩确定。"},
		{"周趋势", "按评分时间归入北京时间周一开始的一周，计算当周汇总得分率。只列有记录的周，缺少该点的周留空。"},
		{"散点图", "在学生明细筛选同一知识点，以已交评分项数和得分率为两轴。每人每个有成绩的知识点一行。"},
		{"失分频次", "已提交且未得满分的评分项计一次，含部分得分与检查点连带扣分。可按知识点和项次做词云，不能据此判断错因。"},
	}
	sheets := []sheet{{"知识点对比", summary}, {"分数段人数", bands}, {"学生热力图", matrix}, {"周趋势", trend}, {"学生明细", detail}, {"统计口径", info}}
	f := excelize.NewFile()
	defer f.Close()
	if err := writeAnalysisSheets(f, sheets); err != nil {
		return nil, err
	}
	if err := f.SetColWidth("统计口径", "A", "A", 32); err != nil {
		return nil, err
	}
	if len(dates) > 0 {
		format := "yyyy-mm-dd"
		style, err := f.NewStyle(&excelize.Style{CustomNumFmt: &format})
		if err != nil {
			return nil, err
		}
		if err := f.SetCellStyle("周趋势", "A2", cellAt(1, len(trend)), style); err != nil {
			return nil, err
		}
	}
	for _, s := range sheets[:len(sheets)-1] {
		if len(s.rows) > 1 {
			if err := f.AutoFilter(s.name, "A1:"+cellAt(len(s.rows[0]), len(s.rows)), nil); err != nil {
				return nil, err
			}
		}
	}
	if len(students) > 0 && len(report.Concepts) > 0 {
		err := f.SetConditionalFormat("学生热力图", "C2:"+cellAt(len(matrix[0]), len(matrix)), []excelize.ConditionalFormatOptions{{
			Type: "3_color_scale", Criteria: "=", MinType: "num", MidType: "num", MaxType: "num",
			MinValue: "0", MidValue: "60", MaxValue: "100", MinColor: "#F4AC80", MidColor: "#FFF1C6", MaxColor: "#69B7BA",
		}})
		if err != nil {
			return nil, err
		}
	}
	return analysisFile(f, report.ClassroomName+"_"+scope+"_知识点成绩对比")
}

func periodBound(t time.Time) string {
	if t.IsZero() {
		return "不限"
	}
	return date(t)
}
