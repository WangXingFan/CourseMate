package exports

import (
	"fmt"
	"slices"
	"sort"
	"strings"

	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"github.com/xuri/excelize/v2"
)

func mark(x *float64) any {
	if x == nil {
		return nil
	}
	return *x
}
func rate(n, d int) *float64 { return mean(100*float64(n), d) }
func num(x float64) string   { return fmt.Sprintf("%g", rounded(x)) }
func show(x *float64) string {
	if x == nil {
		return "—"
	}
	return num(*x)
}
func pct(x *float64) string {
	if x == nil {
		return "—"
	}
	return num(*x) + "%"
}
func parameters(p lab.Paper) string {
	var a []string
	for k, v := range p.Parameters {
		a = append(a, fmt.Sprintf("%s=%g", k, v))
	}
	sort.Strings(a)
	return strings.Join(a, "  ")
}
func checkpoint(task *lab.TaskState, key string) string {
	if task == nil {
		return "未记录"
	}
	c, ok := task.Checkpoints[key]
	if !ok {
		return "未记录"
	}
	if c.Passed {
		return "通过"
	}
	if c.PerField {
		return num(c.Result.Score) + " 分"
	}
	return "未通过"
}
func (rec *taskRecord) status() string {
	if rec.first != nil {
		return "有效"
	}
	if rec.task != nil {
		for _, a := range rec.task.Attempts {
			if a.Disqualified {
				return "取消资格"
			}
		}
		if len(rec.task.Attempts) > 0 {
			return "无有效提交"
		}
	}
	return "未提交"
}

func analysisWorkbook(r *analysisReport) (*File, error) {
	info := [][]any{{"统计范围", "内容"}, {"课程", r.course}, {"班级", r.class}, {"学期", r.term}, {"实验", r.scope()}, {"生成时间（北京时间）", r.generated}, {"对照来源", r.preview.Baseline}, {"达标阈值（%）", r.options.Threshold}, {"完成口径", "四项均有有效验收。均分用完成者最终分，含更正与总分调整。"}, {"能力口径", "按人汇总有效任务，操作取检查点，求解和规律取首次有效卷。班级按人等权。"}, {"重试口径", "同一学生和任务首次有效提交所在轮次的前两份有效卷，每卷满分20。"}, {"样本", "有效学生按有效任务平均得分率排序，等距抽取。未提交不作零分。"}, {"AI 记录", "只统计所选验收期间实验入口有效问题，按原问题去重，不按任务归因。"}, {"来源", "课知伴实验验收记录、操作检查点、实验入口提问元数据和实验报告评阅状态。"}}
	summary := [][]any{{"实验", "范围", "适用人数", "完成人数", "完成率(%)", "当前均分", "对照项目", "对照人数", "对照均分", "配对任务数", "首次均分/20", "再试均分/20"}}
	tasks := [][]any{{"任务", "名称", "有效人数", "平均分/25", "得分率(%)", "配对数", "首次/20", "再试/20", "首次常见错项"}}
	for _, l := range r.labs {
		phase := "已结束"
		if !l.Available {
			phase = "无可用考核"
		} else if l.Ongoing {
			phase = "进行中"
		}
		summary = append(summary, []any{courseLabels[l.Course], phase, l.Eligible, l.Completed, mark(rate(l.Completed, l.Eligible)), mark(l.Mean), l.source, l.BeforeN, mark(l.Before), l.Pairs, mark(l.First), mark(l.Second)})
		for _, t := range l.tasks {
			tasks = append(tasks, []any{t.id, lab.Titles[t.id], len(t.scores.values), mark(t.scores.avg()), mark(mean(4*t.scores.sum, len(t.scores.values))), t.pairs, mark(mean(t.first, t.pairs)), mark(mean(t.second, t.pairs)), t.mostMissed()})
		}
	}
	skills := [][]any{{"能力维度", "样本人数", "达成度(%)", "达标线(%)", "达标人数", "达标率(%)"}}
	for i, d := range r.skills {
		n := len(d.values)
		k := d.above(r.options.Threshold)
		skills = append(skills, []any{skillLabels[i], n, mark(d.avg()), r.options.Threshold, k, mark(rate(k, n))})
	}
	learners := [][]any{{"匿名编号", "样本", "有效任务数", "操作(%)", "独立求解(%)", "规律判断(%)", "实验入口问题数", "实验一总分", "实验二总分", "实验三总分"}}
	evidence := [][]any{{"匿名编号", "任务", "提交状态", "O1", "O2", "操作/5", "独立/15", "规律/5", "首次/20", "重试/20", "任务计分/25", "单项更正", "首次提交时间", "重试时间", "首次参数", "重试参数", "报告评阅"}}
	fields := [][]any{{"匿名编号", "任务", "记录", "提交时间", "作答项", "得分", "满分", "判定", "试卷参数"}}
	// Keep the original roster order out of the exported evidence.
	sort.Slice(r.learners, func(i, j int) bool { return r.learners[i].code < r.learners[j].code })
	for _, p := range r.learners {
		sample := ""
		if slices.Contains(r.samples, p) {
			sample = "入选"
		}
		row := []any{p.code, sample, p.n}
		for i, v := range p.skill {
			row = append(row, mark(mean(100*v/skillMax[i], p.n)))
		}
		if p.n > 0 {
			row = append(row, p.questions)
		} else {
			row = append(row, nil)
		}
		for _, id := range []string{"L1", "L2", "L3"} {
			if score, ok := p.totals[id]; ok {
				row = append(row, score)
			} else {
				row = append(row, nil)
			}
		}
		learners = append(learners, row)
		for _, rec := range p.records {
			line := []any{p.code, rec.id, rec.status(), checkpoint(rec.task, "O1"), checkpoint(rec.task, "O2"), nil, nil, nil, nil, nil, nil, "", "", "", "", "", p.feedback[rec.id[:2]]}
			if rec.task != nil {
				if len(rec.task.Checkpoints) > 0 || rec.first != nil {
					line[5] = rec.operations
				}
				if rec.first != nil || rec.task.Correction != nil || len(rec.task.Checkpoints) > 0 {
					line[10] = rec.final
				}
				if rec.task.Correction != nil {
					line[11] = "已更正"
				}
			}
			if rec.first != nil {
				line[6], line[7], line[8] = rec.first.Result.Independent, rec.first.Result.Concepts, rec.first.Result.Score
				line[12], line[14] = date(*rec.first.SubmittedAt), parameters(rec.first.Paper)
			}
			if rec.retry != nil {
				line[9], line[13], line[15] = rec.retry.Result.Score, date(*rec.retry.SubmittedAt), parameters(rec.retry.Paper)
			}
			evidence = append(evidence, line)
			for i, a := range []*lab.Attempt{rec.first, rec.retry} {
				if a == nil {
					continue
				}
				for _, field := range a.Result.Fields {
					outcome := "错误"
					if field.Correct {
						outcome = "正确"
					} else if field.Submitted == "" {
						outcome = "留空"
					}
					fields = append(fields, []any{p.code, rec.id, []string{"首次", "重试"}[i], date(*a.SubmittedAt), fieldName(a, field.ID), field.Points, field.Maximum, outcome, parameters(a.Paper)})
				}
			}
		}
	}
	baseline := [][]any{{"实验", "对照实验", "已评分序号（各实验独立）", "百分制成绩"}}
	for _, l := range r.labs {
		sort.Float64s(l.previous.values)
		for j, x := range l.previous.values {
			baseline = append(baseline, []any{l.Course, l.source, j + 1, x})
		}
	}
	sheets := []sheet{{"实验对比", summary}, {"任务分析", tasks}, {"能力达成", skills}, {"个人汇总", learners}, {"任务依据", evidence}, {"逐项判分", fields}, {"统计口径", info}}
	if len(baseline) > 1 {
		sheets = append(sheets, sheet{"对照成绩", baseline})
	}
	f := excelize.NewFile()
	defer f.Close()
	if err := writeAnalysisSheets(f, sheets); err != nil {
		return nil, err
	}
	return analysisFile(f, r.class+"_实验统计依据")
}

func writeAnalysisSheets(f *excelize.File, sheets []sheet) error {
	header, err := f.NewStyle(&excelize.Style{Font: &excelize.Font{Bold: true, Color: "FFFFFF"}, Fill: excelize.Fill{Type: "pattern", Pattern: 1, Color: []string{"204969"}}})
	if err != nil {
		return err
	}
	for i, s := range sheets {
		if i == 0 {
			err = f.SetSheetName("Sheet1", s.name)
		} else {
			_, err = f.NewSheet(s.name)
		}
		if err != nil {
			return err
		}
		for j, values := range s.rows {
			if err = f.SetSheetRow(s.name, cellAt(1, j+1), &values); err != nil {
				return err
			}
		}
		for j, h := range s.rows[0] {
			width := max(16, len([]rune(h.(string)))*2+3)
			switch h {
			case "知识点":
				width = 56
			case "内容":
				width = 108
			case "首次参数", "重试参数", "试卷参数", "首次常见错项", "作答项":
				width = 48
			case "提交时间", "首次提交时间", "重试时间", "名称", "对照项目", "对照实验":
				width = 29
			}
			col, _ := excelize.ColumnNumberToName(j + 1)
			if err = f.SetColWidth(s.name, col, col, float64(width)); err != nil {
				return err
			}
		}
		if err = f.SetCellStyle(s.name, "A1", cellAt(len(s.rows[0]), 1), header); err != nil {
			return err
		}
		if err = f.SetPanes(s.name, &excelize.Panes{Freeze: true, YSplit: 1, XSplit: 1, TopLeftCell: "B2", ActivePane: "bottomRight"}); err != nil {
			return err
		}
	}
	return nil
}

func analysisFile(f *excelize.File, name string) (*File, error) {
	buf, err := f.WriteToBuffer()
	if err != nil {
		return nil, err
	}
	return &File{safeName(name) + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buf.Bytes()}, nil
}
