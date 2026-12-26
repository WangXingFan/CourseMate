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

func scorePercent(earned, possible float64) any {
	if possible == 0 {
		return nil
	}
	return rounded(100 * earned / possible)
}

func goalColumns(rows []learning.GoalEvidence, weights learning.GoalWeights) []any {
	a := learning.SummarizeGoals(rows, weights, 1)
	var columns []any
	for _, s := range a.Scores {
		columns = append(columns, scorePercent(s.Earned, s.Possible))
	}
	if a.Overall == nil {
		return append(columns, nil)
	}
	return append(columns, rounded(*a.Overall))
}

type pointSummary struct {
	pointScore
	rows                   []learning.GoalEvidence
	rates                  distribution
	bands                  [5]int
	answered, lostStudents int
}

// The authenticated mastery report already applies the period, exclusions,
// current roster and most recent answer for each question and stage.
func MasteryWorkbook(report *classroom.MasteryReport, period learning.MasteryPeriod, studentID string) (*File, error) {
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
	points := make(map[string]*pointSummary)
	matrix := [][]any{{"学号", "姓名"}}
	trend := [][]any{{"周一（北京时间）"}}
	for _, item := range report.Concepts {
		id := item.Concept.ID
		points[id] = &pointSummary{}
		number := strings.TrimPrefix(id, "point:")
		matrix[0] = append(matrix[0], number)
		trend[0] = append(trend[0], number)
	}
	weeks := map[time.Time]map[string]pointScore{}
	detail := [][]any{{"学号", "姓名", "知识点", "得分率（%）", "知识（%）", "技能（%）", "素质（%）", "综合达成度（%）", "实得分", "满分", "已交评分项数", "未交评分项数", "已交失分项数"}}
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
		line := []any{student.Username, student.Name}
		for _, item := range report.Concepts {
			c := item.Concept
			rows := byPoint[c.ID]
			if len(rows) == 0 {
				line = append(line, nil)
				continue
			}
			p := points[c.ID]
			p.rows = append(p.rows, rows...)
			var score pointScore
			for _, e := range rows {
				score.add(e)
				p.add(e)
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
			p.bands[band]++
			line = append(line, rounded(value))
			row := []any{student.Username, student.Name, c.Title, rounded(value)}
			row = append(row, goalColumns(rows, report.Weights)...)
			detail = append(detail, append(row, rounded(score.earned), rounded(score.possible), score.submitted, score.missing, score.lost))
		}
		matrix = append(matrix, line)
	}
	summary := [][]any{{"知识点", "人均得分率（%）", "汇总得分率（%）", "知识（%）", "技能（%）", "素质（%）", "综合达成度（%）", "有成绩人数", "有提交人数", "全部未交人数", "无评分记录人数", "实得分合计", "满分合计", "已交失分人数", "已交失分项次", "章", "小节", "编号"}}
	bands := [][]any{{"知识点", "90 分及以上", "80 至不足 90 分", "70 至不足 80 分", "60 至不足 70 分", "不足 60 分", "有成绩人数", "无评分记录人数"}}
	for _, item := range report.Concepts {
		c := item.Concept
		p := points[c.ID]
		n := len(p.rates.values)
		number := strings.TrimPrefix(c.ID, "point:")
		section := strings.Join(strings.Split(number, ".")[:2], ".")
		row := []any{c.Title, mark(p.rates.avg()), scorePercent(p.earned, p.possible)}
		row = append(row, goalColumns(p.rows, report.Weights)...)
		summary = append(summary, append(row, n, p.answered, n-p.answered, len(students)-n, rounded(p.earned), rounded(p.possible), p.lostStudents, p.lost, c.Chapter, section, number))
		bands = append(bands, []any{c.Title, p.bands[0], p.bands[1], p.bands[2], p.bands[3], p.bands[4], n, len(students) - n})
	}
	var dates []time.Time
	for week := range weeks {
		dates = append(dates, week)
	}
	slices.SortFunc(dates, time.Time.Compare)
	for _, week := range dates {
		row := []any{week}
		for _, item := range report.Concepts {
			w := weeks[week][item.Concept.ID]
			row = append(row, scorePercent(w.earned, w.possible))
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
