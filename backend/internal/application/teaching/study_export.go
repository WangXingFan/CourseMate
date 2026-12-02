package teaching

import (
	"fmt"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/xuri/excelize/v2"
)

func numeric(v *float64) any {
	if v == nil {
		return ""
	}
	return *v
}
func StudyWorkbook(study domain.Study, answers []domain.StudyAnswer) ([]byte, error) {
	report := domain.BuildStudyReport(study, answers)
	rows := map[string][][]any{
		"A2配对结果": {{"匿名编号", "卷序", "前测/20", "后测/20", "分差", "延迟测/20", "实际间隔天", "前测缺测说明", "后测缺测说明", "延迟测缺测说明"}},
		"统计口径":   {{"指标", "值"}, {"测量名称", study.Title}, {"学期", study.Term}, {"量规版本", study.RubricVersion}, {"报名人数", report.Registered}, {"前测已评分", report.PreCount}, {"后测已评分", report.PostCount}, {"有效配对", report.Paired}, {"三次均到", report.Triple}, {"配对前测均分", numeric(report.PreMean)}, {"配对后测均分", numeric(report.PostMean)}, {"配对分差", numeric(report.Difference)}, {"三次子样本后测均分", numeric(report.TriplePostMean)}, {"三次子样本延迟均分", numeric(report.DelayedMean)}, {"解释", "同班前后变化包含教师讲解、实验与AI辅助的共同影响。A/B卷按相同蓝图编制，尚未统计等值验证。缺测留空。"}},
		"首次答卷":   {{"匿名编号", "阶段", "试卷", "开始时间（客户端）", "提交时间", "独立完成", "Q1", "Q2", "Q3", "Q4", "Q5", "原始尝试", "AI建议", "核验", "引用", "其他AI工具", "学习反馈"}},
		"评分历史":   {{"匿名编号", "阶段", "评分时间", "Q1/3", "Q2/4", "Q3/4", "Q4/5", "Q5/4", "A1 问题与初始尝试/4", "A2 来源与条件核对/4", "A3 独立验证/4", "A4 采纳与修订理由/4", "A5 规范与追溯/4", "评分依据"}},
		"能力变化":   {{"指标", "有效配对", "前测均分/4", "后测均分/4", "分差"}},
	}
	names := map[uint]string{}
	for _, m := range study.Members {
		names[m.UserID] = m.AnonymousID
	}
	for _, pair := range report.Pairs {
		rows["A2配对结果"] = append(rows["A2配对结果"], []any{pair.AnonymousID, pair.Order, numeric(pair.Pre), numeric(pair.Post), numeric(pair.Difference), numeric(pair.Delayed), numeric(pair.DelayedDays), study.MissingReasons[pair.AnonymousID+":pre"], study.MissingReasons[pair.AnonymousID+":post"], study.MissingReasons[pair.AnonymousID+":delayed"]})
	}
	for _, a := range answers {
		row := []any{names[a.UserID], a.Stage, a.FormCode, a.StartedAt, a.SubmittedAt, a.Independent}
		for i := 0; i < 5; i++ {
			answer := ""
			if len(a.Answers) > i {
				answer = a.Answers[i]
			}
			row = append(row, answer)
		}
		row = append(row, a.OriginalAttempt, a.AIAdvice, a.Verification, a.Source, a.ExternalAI, a.Feedback)
		rows["首次答卷"] = append(rows["首次答卷"], row)
		for _, g := range a.Grades {
			r := []any{names[a.UserID], a.Stage, g.GradedAt}
			for i := 0; i < 5; i++ {
				if i < len(g.Scores) {
					r = append(r, g.Scores[i])
				} else {
					r = append(r, "")
				}
			}
			for _, value := range g.Rubric {
				r = append(r, numeric(value.Score))
			}
			r = append(r, g.Reason)
			rows["评分历史"] = append(rows["评分历史"], r)
		}
	}
	for _, metric := range report.Metrics {
		rows["能力变化"] = append(rows["能力变化"], []any{metric.Name, metric.Paired, numeric(metric.PreMean), numeric(metric.PostMean), numeric(metric.Difference)})
	}
	return teachingWorkbook(rows, []string{"A2配对结果", "统计口径", "首次答卷", "评分历史", "能力变化"})
}
func PortfolioWorkbook(p domain.TeachingPortfolio) ([]byte, error) {
	rows := map[string][][]any{"教学改进": {{"类别", "日期", "标题", "知识点", "证据/反馈", "改进措施", "后续结果", "份数", "人工分钟"}}, "课程规则": {{"学期", p.Term}, {"达成阈值", p.Threshold}}, "课程资源": {{"资源", "地址", "来源"}}}
	for _, e := range p.Entries {
		rows["教学改进"] = append(rows["教学改进"], []any{e.Kind, e.Date, e.Title, e.LessonID, e.Evidence, e.Action, e.Followup, e.Count, e.Minutes})
	}
	for key, weight := range p.Weights {
		rows["课程规则"] = append(rows["课程规则"], []any{key, weight})
	}
	for _, r := range p.Resources {
		rows["课程资源"] = append(rows["课程资源"], []any{r.Title, r.URL, r.Source})
	}
	return teachingWorkbook(rows, []string{"教学改进", "课程规则", "课程资源"})
}
func teachingWorkbook(rows map[string][][]any, order []string) ([]byte, error) {
	book := excelize.NewFile()
	defer book.Close()
	if err := book.SetSheetName("Sheet1", order[0]); err != nil {
		return nil, err
	}
	for index, name := range order {
		if index > 0 {
			if _, err := book.NewSheet(name); err != nil {
				return nil, err
			}
		}
		for i, row := range rows[name] {
			if err := book.SetSheetRow(name, fmt.Sprintf("A%d", i+1), &row); err != nil {
				return nil, err
			}
		}
		_ = book.SetColWidth(name, "A", "Q", 23)
	}
	result, err := book.WriteToBuffer()
	if err != nil {
		return nil, err
	}
	return result.Bytes(), nil
}
