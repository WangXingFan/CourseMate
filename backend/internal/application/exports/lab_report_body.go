package exports

import (
	"fmt"
	"math"
	"regexp"
	"strings"
	"time"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"github.com/go-pdf/fpdf"
)

// Equal scores retain the first paper, as TaskState.Scores does. Drafts and
// earlier lower-scoring papers never become report evidence.
func reportAttempt(task *lab.TaskState) *lab.Attempt {
	if task == nil {
		return nil
	}
	var best *lab.Attempt
	for i := range task.Attempts {
		attempt := &task.Attempts[i]
		if attempt.SubmittedAt != nil && attempt.Result != nil && (best == nil || attempt.Result.Score > best.Result.Score) {
			best = attempt
		}
	}
	return best
}

func reportState(d dataset, st class.Student, course string) lab.State {
	for _, item := range d.labs {
		if item.item.CourseID == course && item.item.AppliesTo(st.JoinedAt) {
			return item.states[st.ID]
		}
	}
	return lab.State{}
}

var labObjectives = map[string]string{
	"L1": "识别信号变换、黑箱系统和响应变化，运用卷积解释心电滑动平均的效果。",
	"L2": "分析谐波与连续频谱，设计心电陷波方案，并判断采样混叠和抗混叠滤波的作用。",
	"L3": "运用拉普拉斯变换求解系统响应，分析零极点和稳定性，确定满足指标的最短脉宽。",
}

// Noto Sans SC lacks these mathematical subscript and superscript glyphs.
var reportText = strings.NewReplacer("⁻¹", "^(-1)", "⁻²", "^(-2)", "⁻³", "^(-3)", "⁻ᵀ", "^(-T)", "⁻", "-", "₀", "_0", "₁", "_1", "₂", "_2", "₃", "_3", "₄", "_4", "₅", "_5", "₆", "_6", "₇", "_7", "₈", "_8", "₉", "_9")

var reportWords = regexp.MustCompile(`[^\s\p{Han}，。；：！？（）]+|.`)

// fpdf's UTF-8 MultiCell treats the Chinese character at a wrap boundary as
// a disposable separator. Wrap explicitly so student answers lose no text.
func reportLines(p *fpdf.Fpdf, value string, width float64) []string {
	lines := []string{}
	for _, paragraph := range strings.Split(reportText.Replace(value), "\n") {
		line, used := "", 0.0
		for _, word := range reportWords.FindAllString(paragraph, -1) {
			w := p.GetStringWidth(word)
			if line != "" && used+w > width-2*p.GetCellMargin() {
				lines = append(lines, line)
				line, used = "", 0
			}
			// Normal numbers and formulas stay together; unusually long tokens
			// can still wrap within a narrow answer cell.
			for _, char := range word {
				w := p.GetStringWidth(string(char))
				if line != "" && used+w > width-2*p.GetCellMargin() {
					lines = append(lines, line)
					line, used = "", 0
				}
				line += string(char)
				used += w
			}
		}
		lines = append(lines, line)
	}
	return lines
}

func reportParagraph(p *fpdf.Fpdf, width, height float64, value, align string) {
	if width == 0 {
		width = 192 - p.GetX()
	}
	for _, line := range reportLines(p, value, width) {
		p.CellFormat(width, height, line, "", 2, align, false, 0, "")
	}
	p.SetX(18)
}

// Only submitted papers and their persisted grading results are rendered.
// Practice text and mutable workbench parameters are not submission snapshots.
func reportBody(d dataset, st class.Student, course string) (*fpdf.Fpdf, string, error) {
	p := fpdf.New("P", "mm", "A4", "")
	p.SetMargins(18, 18, 18)
	p.SetAutoPageBreak(true, 18)
	p.AddUTF8FontFromBytes("noto", "", reportFont)
	p.SetTitle(courseLabels[course]+" · "+courseNames[course]+" · "+st.DisplayName, true)
	p.SetFooterFunc(func() {
		p.SetY(-12)
		p.SetFont("noto", "", 9)
		p.CellFormat(0, 5, fmt.Sprintf("%s / %s     %d", st.Username, st.DisplayName, p.PageNo()), "", 0, "C", false, 0, "")
	})
	var content strings.Builder
	emit := func(value string) { content.WriteString(reportText.Replace(value)); content.WriteByte('\n') }
	line := func(value string) {
		emit(value)
		p.SetFont("noto", "", 10)
		reportParagraph(p, 0, 6, value, "L")
	}
	space := func(height float64) {
		if p.GetY()+height > 277 {
			p.AddPage()
		}
	}
	heading := func(value string) {
		space(22)
		p.Ln(4)
		p.SetFont("noto", "", 14)
		reportParagraph(p, 0, 8, value, "L")
		p.Ln(2)
		emit(value)
	}
	state := reportState(d, st, course)
	var submittedAt time.Time
	for _, id := range lab.TaskIDs(course) {
		if attempt := reportAttempt(state.Tasks[id]); attempt != nil && attempt.SubmittedAt.After(submittedAt) {
			submittedAt = *attempt.SubmittedAt
		}
	}
	reportCover(p, d, st, submittedAt, course, emit)
	p.AddPage()
	heading(courseLabels[course] + " · " + courseNames[course])
	line("班级：" + d.class.Name + "    姓名：" + st.DisplayName + "    学号：" + st.Username)
	heading("实验目的")
	line(labObjectives[course])
	heading("验收结果")
	line("每项任务仅保留计入成绩的较高分已提交试卷；同分保留先提交的一份。操作检查点计分与教师更正按当前正式成绩列示。")
	score, completed := labScore(state, course)
	line(fmt.Sprintf("正式成绩：%.2f", score))
	if state.FocusExceeded() {
		line(fmt.Sprintf("正式验收累计离开页面 %d 次，实验总分记 0 分。下方保留各项原始成绩。", state.FocusLeaves))
	}
	line(fmt.Sprintf("已提交任务：%d 项", completed))
	for _, adjustment := range state.TotalAdjustments {
		if adjustment.Factor != 0 {
			line(fmt.Sprintf("教师批量调整：×%g；原因：%s", adjustment.Factor, adjustment.Reason))
		} else {
			line(fmt.Sprintf("教师批量调整：%+.2f 分；原因：%s", adjustment.Delta, adjustment.Reason))
		}
	}
	widths := []float64{77, 25, 25, 47}
	row := func(cells []string, header bool) {
		p.SetFont("noto", "", 10)
		height := 10.0
		for i, value := range cells {
			height = math.Max(height, float64(len(reportLines(p, value, widths[i]-6)))*5+4)
		}
		space(height)
		x, y := 18.0, p.GetY()
		for i, value := range cells {
			p.SetDrawColor(205, 211, 218)
			style := "D"
			if header {
				p.SetFillColor(236, 240, 244)
				style = "DF"
			}
			p.Rect(x, y, widths[i], height, style)
			p.SetXY(x+3, y+2)
			reportParagraph(p, widths[i]-6, 5, value, "L")
			x += widths[i]
		}
		p.SetXY(18, y+height)
		emit(strings.Join(cells, "；"))
	}
	p.Ln(3)
	row([]string{"任务", "操作 / 5", "验收 / 20", "总分 / 25 与状态"}, true)
	for _, id := range lab.TaskIDs(course) {
		operations, formal, total := 0., 0., 0.
		status := "未提交"
		if task := state.Tasks[id]; task != nil {
			op, independent, concepts, value := task.Scores()
			operations, formal, total = op, independent+concepts, value
			if reportAttempt(task) != nil {
				status = "已提交"
			}
			if task.Correction != nil {
				status += " / 已更正"
			}
		}
		row([]string{id + " " + lab.Titles[id], fmt.Sprintf("%.2f", operations), fmt.Sprintf("%.2f", formal), fmt.Sprintf("%.2f · %s", total, status)}, false)
	}
	p.Ln(4)
	line("以下按正式试卷记录呈现任务要求、题目图形、学生回答及评分结果。未提交任务仅在上表列明，不以练习记录代替验收。")
	for _, id := range lab.TaskIDs(course) {
		task := state.Tasks[id]
		attempt := reportAttempt(task)
		if attempt == nil {
			continue
		}
		p.AddPage()
		paper := attempt.Paper
		heading(id + " · " + paper.Title)
		line("计分版本提交时间：" + date(*attempt.SubmittedAt))
		operations, _, _, total := task.Scores()
		line(fmt.Sprintf("任务成绩 %.2f / 25；操作 %.2f / 5；本份验收 %.2f / 20", total, operations, attempt.Result.Score))
		if task.Correction != nil {
			line(fmt.Sprintf("教师更正后的任务总分：%.2f / 25；原因：%s", task.Correction.Score, task.Correction.Reason))
		}
		checkpoints := []string{}
		for _, key := range []string{"O1", "O2"} {
			status := "未通过"
			if task.Checkpoints[key].Passed {
				status = "已通过"
			}
			checkpoints = append(checkpoints, key+"："+status)
		}
		line("操作检查点 " + strings.Join(checkpoints, "；"))
		heading("任务要求与题目图形")
		line(paper.Prompt)
		if paper.Formula != "" {
			line(paper.Formula)
		}
		reportPaperFigures(p, paper, emit)
		heading("学生作答与评分")
		widths = []float64{83, 56, 35}
		row([]string{"题目", "学生作答", "判定与得分"}, true)
		results := map[string]lab.FieldResult{}
		for _, result := range attempt.Result.Fields {
			results[result.ID] = result
		}
		for index, field := range paper.Fields {
			answer := strings.TrimSpace(attempt.Answers[field.ID])
			if answer == "" {
				answer = "未作答"
			} else {
				for _, option := range field.Options {
					if option.ID == answer {
						answer = option.Label
						break
					}
				}
			}
			label := field.Label
			if field.Unit != "" {
				label += "（" + field.Unit + "）"
			}
			result, graded := results[field.ID]
			judgement := "未记录判定"
			if graded {
				judgement = "未通过"
				if result.Correct {
					judgement = "正确"
				}
				judgement += fmt.Sprintf("\n%.2f / %.2f 分", result.Points, result.Maximum)
			}
			question := fmt.Sprintf("%d. %s", index+1, label)
			row([]string{reportText.Replace(question), reportText.Replace(answer), judgement}, false)
		}
		correct, unanswered := 0, 0
		for _, field := range paper.Fields {
			if results[field.ID].Correct {
				correct++
			}
			if strings.TrimSpace(attempt.Answers[field.ID]) == "" {
				unanswered++
			}
		}
		space(10)
		p.Ln(4)
		line(fmt.Sprintf("验收小结：共 %d 个作答项，答对 %d 项，未作答 %d 项；独立作答 %.2f / 15，规律判断 %.2f / 5。", len(paper.Fields), correct, unanswered, attempt.Result.Independent, attempt.Result.Concepts))
	}
	return p, content.String(), p.Error()
}
