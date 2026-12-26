package exports

import (
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"

	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
)

func signedChange(x, y *float64) string {
	if x == nil || y == nil {
		return "—"
	}
	return fmt.Sprintf("%+.2f", *y-*x)
}
func bar(v *float64) string {
	if v == nil {
		return "—"
	}
	return "@bar:" + strings.Repeat("▰", int(math.Round(*v/10))) + " " + pct(v)
}
func (w *analysisDoc) effectsReport(r *analysisReport) {
	w.heading("一  统计范围与完成情况")
	w.text(fmt.Sprintf("本班共 %d 人，所选实验共有 %d 条有效的学生任务记录。完成一次实验须四项任务均有有效验收。均分、分布和及格率按完成者最终成绩计算，含教师更正与总分调整。", r.preview.Students, r.preview.Records))
	rows := [][]string{{"实验", "适用人数", "完成", "未完成", "完成率", "均分", "标准差"}}
	for _, l := range r.labs {
		if !l.Available {
			continue
		}
		rows = append(rows, []string{courseLabels[l.Course], strconv.Itoa(l.Eligible), strconv.Itoa(l.Completed), strconv.Itoa(l.Eligible - l.Completed), pct(rate(l.Completed, l.Eligible)), show(l.Mean), show(l.current.deviation())})
	}
	w.table([]int{16, 14, 12, 14, 16, 14, 14}, rows)
	w.heading("二  应用前后可比成绩")
	if r.preview.Baseline == "" {
		w.text("未指定应用前的同目标对照成绩，无法计算应用前后差值。下表展示本班已完成学生的分数分布，下一页单列同一任务两次作答的变化。")
	} else {
		w.text("对照来源为" + r.preview.Baseline + "。只使用已评分的百分制实验成绩。两组学生和任务条件可能不同，差值描述班级表现，不能单独归因于 AI。")
		comp := [][]string{{"对应项目", "对照人数", "对照均分", "本班均分", "差值（分）", "及格率差¹", "优秀率差¹"}}
		comparable := 0
		for _, l := range r.labs {
			if !l.Available {
				continue
			}
			title := courseLabels[l.Course]
			if l.Before != nil && l.Mean != nil {
				comparable++
			}
			if l.source != "" {
				title += " / " + l.source
			}
			delta := func(cut float64) string {
				return signedChange(rate(l.previous.above(cut), l.BeforeN), rate(l.current.above(cut), l.Completed))
			}
			comp = append(comp, []string{title, strconv.Itoa(l.BeforeN), show(l.Before), show(l.Mean), signedChange(l.Before, l.Mean), delta(60), delta(90)})
		}
		w.table([]int{22, 12, 13, 13, 14, 13, 13}, comp)
		if comparable == 0 {
			w.text("本班与对照班没有同时具备有效总分的对应实验，暂不能判断应用前后的成绩变化。")
		}
		w.text("¹ 差值为本班减对照班，比例差以百分点计。对照表未提供可核实的应交名单时，不推算对照完成率。横线表示没有可比数据。")
	}
	w.heading("三  成绩分布与薄弱群体")
	bands := [][]string{{"实验与组别", "低于60分", "60至不足75", "75至不足90", "90分及以上", "及格率", "优秀率"}}
	for _, l := range r.labs {
		if !l.Available {
			continue
		}
		for i, d := range []distribution{l.previous, l.current} {
			n := len(d.values)
			if n == 0 {
				continue
			}
			a, b, c := d.above(60), d.above(75), d.above(90)
			bands = append(bands, []string{l.Course + []string{" 对照", " 本班"}[i], strconv.Itoa(n - a), strconv.Itoa(a - b), strconv.Itoa(b - c), strconv.Itoa(c), pct(rate(a, n)), pct(rate(c, n))})
		}
	}
	if len(bands) > 1 {
		w.table([]int{16, 13, 15, 15, 15, 13, 13}, bands)
	} else {
		w.text("尚无完成全部四项验收的学生，暂不计算分布。")
	}
	w.text("按实验分别统计人数。60 分为及格线，90 分为优秀线。本班未完成者单列，对照数据中的数字 0 按实际成绩统计。标准差采用总体口径，人数不足两人时不列。")
	var observations []string
	for _, l := range r.labs {
		if l.Completed == 0 {
			continue
		}
		low := l.Completed - l.current.above(60)
		s := fmt.Sprintf("%s低于及格线的学生有 %d 人，占完成者的 %s", courseLabels[l.Course], low, pct(rate(low, l.Completed)))
		if l.BeforeN > 0 {
			prior := l.BeforeN - l.previous.above(60)
			delta := *rate(low, l.Completed) - *rate(prior, l.BeforeN)
			if delta == 0 {
				s += "，这一比例与对照班持平"
			} else if delta < 0 {
				s += "，比对照班低 " + num(-delta) + " 个百分点"
			} else {
				s += "，比对照班高 " + num(delta) + " 个百分点"
			}
		}
		observations = append(observations, s+"。")
	}
	if len(observations) > 0 {
		w.text(strings.Join(observations, ""))
	}
	w.nextPage()
	w.heading("四  首次验收与同轮重试")
	retries := [][]string{{"实验", "配对任务数", "首次均分", "再试均分", "变化（分）"}}
	for _, l := range r.labs {
		if l.Available {
			retries = append(retries, []string{courseLabels[l.Course], strconv.Itoa(l.Pairs), show(l.First), show(l.Second), signedChange(l.First, l.Second)})
		}
	}
	w.table([]int{20, 20, 20, 20, 20}, retries)
	w.text("以同一学生、同一任务、同一轮次的前两份有效试卷配对。每份满分 20 分，未重试者不进入该比较。重试有自选因素，差值仅反映配对作答变化。")
	w.heading("五  各任务得分与典型错误")
	tasks := [][]string{{"任务", "人数", "平均得分率", "配对数", "再试变化", "首次常见错项或留空"}}
	for _, l := range r.labs {
		for _, t := range l.tasks {
			n := len(t.scores.values)
			change := signedChange(mean(t.first, t.pairs), mean(t.second, t.pairs))
			tasks = append(tasks, []string{t.id + " " + lab.Titles[t.id], strconv.Itoa(n), bar(mean(4*t.scores.sum, n)), strconv.Itoa(t.pairs), change, t.mostMissed()})
		}
	}
	w.table([]int{25, 7, 25, 9, 11, 23}, tasks)
	w.text("得分率按操作检查点与首次有效验收之和计算，满分 25 分，每格约 10 个百分点。再试变化为配对学生的再试卷面均分减首次卷面均分，满分 20 分。横线表示无对应记录。")
	w.recommend(r)
}

var remedies = map[string]string{
	"L1-1": "固定面积后改变脉宽，让学生先推算高度，再读图核验。",
	"L1-2": "依次改变幅度和时移，要求用反例说明测试可以排除哪些系统性质。",
	"L1-3": "分别固定初值和输入，比较响应起点与稳态值，判断变化原因。",
	"L1-4": "对照多个滑动窗口，记录干扰抑制、R 波保留与时间延迟。",
	"L2-1": "改变最高谐波序号，分别记录实际项数、最高频率及跳变处过冲。",
	"L2-2": "分别改变脉宽与时移，对照零点位置、幅度谱和相位。",
	"L2-3": "先核对保留频率和干扰频率的双重约束，再用合成心电检查失真。",
	"L2-4": "用两种采样率比较同样本候选，分辨混叠与有限插值误差。",
	"L3-1": "用相同代数式配不同收敛域，核验原信号的时域支撑。",
	"L3-2": "对照时间常数与响应曲线，读出稳态值及达到指定比例的时刻。",
	"L3-3": "按字段单位核对零极点频率、极点实部及因果系统的稳定性。",
	"L3-4": "比较临界脉宽及其相邻格点，说明最短可行方案的判定依据。",
}

func (w *analysisDoc) recommend(r *analysisReport) {
	w.heading("六  优先改进任务与复测")
	var ts []*taskSummary
	for _, l := range r.labs {
		for _, t := range l.tasks {
			if len(t.scores.values) > 0 {
				ts = append(ts, t)
			}
		}
	}
	sort.SliceStable(ts, func(i, j int) bool { return *ts[i].scores.avg() < *ts[j].scores.avg() })
	for _, t := range ts[:min(len(ts), 2)] {
		w.text(fmt.Sprintf("%s %s的平均得分率为 %s（%d 人）。%s建议更换参数独立复测，保留首次表现和复测结果。", t.id, lab.Titles[t.id], pct(mean(4*t.scores.sum, len(t.scores.values))), len(t.scores.values), remedies[t.id]))
	}
}

func (w *analysisDoc) skillsReport(r *analysisReport) {
	n := len(r.skills[0].values)
	w.heading("一  实验环节的能力达成")
	w.text(fmt.Sprintf("班级名单 %d 人，其中 %d 人提交了至少一份有效验收，共 %d 项。本次分析采用 %s%% 的个人达标线。本报告只覆盖所选实验，其他课程考核另行评价。", r.preview.Students, n, r.preview.Records, num(r.options.Threshold)))
	rows := [][]string{{"能力维度", "单项满分", "达成度", "达标人数", "未达标", "达标率"}}
	lowest := 0
	for i, d := range r.skills {
		k := d.above(r.options.Threshold)
		if d.sum < r.skills[lowest].sum {
			lowest = i
		}
		rows = append(rows, []string{skillLabels[i], num(skillMax[i]), pct(d.avg()), strconv.Itoa(k), strconv.Itoa(n - k), pct(rate(k, n))})
	}
	w.table([]int{27, 14, 15, 15, 14, 15}, rows)
	w.picture()
	w.text("学生个人达成度按该维度实得分除以有效任务对应满分计算，班级取个人达成度的算术平均。达标率为达到阈值的人数占有效人数的比例。缺测不计零分，部分完成者按实际有效任务数计算。")
	w.heading("二  学习证据与教学建议")
	w.text("实验操作取 O1、O2 当前检查结果。独立求解和规律判断采用首次有效试卷，分别占单项满分的 60% 和 20%。任务最终成绩另计，后续高分与教师调整不回填能力分。")
	w.text(fmt.Sprintf("本次相对薄弱的维度为%s，达成度 %s。%s", skillLabels[lowest], pct(r.skills[lowest].avg()), []string{"建议先统一控制变量和读数单位，再让学生复现同一组参数。", "建议先独立列式并说明适用条件，再与工具输出对照。", "建议学生先预测参数变化的影响，再用一组反例验证。"}[lowest]))
	w.text("来源为课知伴实验验收、操作检查点及实验报告评阅记录。AI 提问只计算验收开放期间从实验入口发出的有效问题，去重后按人汇总。记录不能定位到具体任务，也不折算为能力分。")
	w.nextPage()
	w.heading("三  匿名样本的任务表现")
	w.text(fmt.Sprintf("按有效任务平均得分率排序后等距选取 %d 人。表内各列依次为该实验第 1 至第 4 项任务的得分率（%%）。横线表示没有有效记录。", len(r.samples)))
	for _, l := range r.labs {
		if !l.Available {
			continue
		}
		header := []string{courseLabels[l.Course]}
		for _, t := range l.tasks {
			header = append(header, t.id)
		}
		table := [][]string{header}
		for _, p := range r.samples {
			row := []string{p.code}
			for _, rec := range p.records {
				if !strings.HasPrefix(rec.id, l.Course+"-") {
					continue
				}
				v := "—"
				if rec.first != nil {
					v = "@heat:" + num(4*(rec.operations+rec.first.Result.Score))
				}
				row = append(row, v)
			}
			if len(row) == 1 {
				row = append(row, "—", "—", "—", "—")
			}
			table = append(table, row)
		}
		w.table([]int{24, 19, 19, 19, 19}, table)
		w.text(labObjectives[l.Course])
	}
	w.text("色阶从浅橙、浅蓝、浅绿至深绿，对应低于 60、60 至不足 75、75 至不足 90、90 及以上。色阶仅辅助阅读。")
	for i, p := range r.samples {
		if i%2 == 0 {
			w.nextPage()
		}
		w.heading(fmt.Sprintf("样本 %02d    %s    有效任务 %d 项    实验入口提问 %d 次", i+1, p.code, p.n, p.questions))
		rows := [][]string{{"任务", "操作/5", "求解/15", "规律/5", "首次/20", "再试/20", "计分/25", "评阅"}}
		var example *taskRecord
		for _, v := range p.records {
			if v.first == nil {
				continue
			}
			a := v.first.Result
			retry := "—"
			if v.retry != nil {
				retry = num(v.retry.Result.Score)
			}
			feedback := p.feedback[v.id[:2]]
			if feedback == "" {
				feedback = "—"
			}
			rows = append(rows, []string{v.id, num(v.operations), num(a.Independent), num(a.Concepts), num(a.Score), retry, num(v.final), feedback})
			if example == nil || v.retry != nil && example.retry == nil || (v.retry == nil) == (example.retry == nil) && a.Score < example.first.Result.Score {
				example = v
			}
		}
		w.table([]int{11, 10, 12, 11, 12, 12, 12, 20}, rows)
		w.text(sampleDetail(example))
	}
}
func sampleDetail(e *taskRecord) string {
	a := e.first
	details := fmt.Sprintf("%s 于 %s 首次提交，O1 %s，O2 %s。", e.id, date(*a.SubmittedAt), checkpoint(e.task, "O1"), checkpoint(e.task, "O2"))
	if params := parameters(a.Paper); params != "" {
		details += "验收参数为 " + params + "。"
	}
	for _, f := range a.Result.Fields {
		if !f.Correct {
			details += "首次未得分项包括“" + fieldName(a, f.ID) + "”。"
			break
		}
	}
	if e.retry != nil {
		details += fmt.Sprintf("同轮重试卷面分变化 %+.2f 分。", e.retry.Result.Score-a.Result.Score)
	}
	if e.task.Correction != nil {
		details += "任务计分含教师更正。"
	}
	return details
}
