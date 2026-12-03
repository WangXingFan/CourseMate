package exports

import (
	"fmt"
	"strings"
	"time"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/go-pdf/fpdf"
)

func reportCover(p *fpdf.Fpdf, d dataset, st class.Student, submittedAt time.Time, course string, emit func(string)) {
	p.AddPage()
	p.SetY(30)
	p.SetFont("noto", "", 22)
	p.CellFormat(0, 12, "广东东软学院", "", 1, "C", false, 0, "")
	p.SetFont("noto", "", 28)
	p.CellFormat(0, 15, "学生实验报告", "", 1, "C", false, 0, "")
	emit("广东东软学院\n学生实验报告")
	p.Ln(19)
	courseName, teacher := d.profile.CourseName, d.profile.TeacherName
	if courseName == "" {
		courseName = d.class.CourseName
	}
	if courseName == "" {
		courseName = "信号与系统"
	}
	if teacher == "" {
		teacher = d.class.TeacherName
	}
	for _, field := range [][2]string{{"实验课程名称", courseName}, {"实验项目名称", courseLabels[course] + " · " + courseNames[course]}, {"实验类型", "综合性实验"}, {"指导教师", teacher}} {
		text := field[0] + "：" + field[1]
		emit(text)
		p.SetFont("noto", "", 16)
		reportParagraph(p, 0, 9, text, "L")
	}
	// The cover date follows the selected submitted papers.
	day := "____ 年 __ 月 __ 日"
	if !submittedAt.IsZero() {
		day = submittedAt.In(beijing).Format("2006 年 01 月 02 日")
	}
	p.Ln(9)
	p.SetFont("noto", "", 14)
	p.CellFormat(0, 9, "实验日期："+day, "", 1, "L", false, 0, "")
	emit("实验日期：" + day)
	p.Ln(7)
	widths := []float64{40, 47, 40, 47}
	row := func(cells []string, spans []int, minimum float64) {
		p.SetFont("noto", "", 12)
		height := minimum
		column := 0
		for i, value := range cells {
			width := 0.0
			for n := 0; n < spans[i]; n++ {
				width += widths[column+n]
			}
			if h := float64(len(reportLines(p, value, width-6)))*6 + 6; h > height {
				height = h
			}
			column += spans[i]
		}
		x, y, column := 18.0, p.GetY(), 0
		for i, value := range cells {
			width := 0.0
			for n := 0; n < spans[i]; n++ {
				width += widths[column+n]
			}
			p.Rect(x, y, width, height, "D")
			p.SetXY(x+3, y+3)
			reportParagraph(p, width-6, 6, value, "C")
			x += width
			column += spans[i]
		}
		p.SetXY(18, y+height)
		emit(strings.Join(cells, "："))
	}
	row([]string{"学生姓名", st.DisplayName, "学号", st.Username}, []int{1, 1, 1, 1}, 18)
	row([]string{"班级", d.class.Name, "专业名称", ""}, []int{1, 1, 1, 1}, 18)
	row([]string{"实验组\n其他成员", "无"}, []int{1, 3}, 20)
	row([]string{"实验地点", d.profile.TeachingLocation}, []int{1, 3}, 18)
	state := reportState(d, st, course)
	score, submitted := labScore(state, course)
	grade := "—"
	graded := submitted > 0
	for _, task := range state.Tasks {
		if task != nil && (len(task.Checkpoints) > 0 || task.Correction != nil) {
			graded = true
		}
	}
	if graded {
		grade = fmt.Sprintf("%.2f / 100", score)
		if submitted < 4 {
			grade += fmt.Sprintf("（已提交 %d / 4 项任务）", submitted)
		}
	}
	row([]string{"实验成绩\n（教师签名）", grade}, []int{1, 3}, 26)
}

func reportComment(p *fpdf.Fpdf, comment string, failure string) {
	if comment == "" {
		reason := "评阅正在生成，可稍后重新导出。"
		switch failure {
		case "not_submitted":
			reason = "尚无已提交的正式验收，暂不生成综合评价。"
		case "not_configured":
			reason = "管理员尚未配置实验报告评阅模型。"
		case "timeout":
			reason = "自动评阅超时，可重新导出以重试。"
		case "generation_failed":
			reason = "自动评阅失败，可重新导出以重试。"
		}
		comment = fmt.Sprintf("暂无评语。%s\n本次已导出完整报告，正式验收成绩不受影响。", reason)
	}
	comment = reportText.Replace(comment)
	p.SetFont("noto", "", 11)
	if p.GetY()+24+float64(len(reportLines(p, comment, 174)))*7 > 277 {
		p.AddPage()
	} else {
		p.Ln(8)
	}
	p.SetFont("noto", "", 18)
	reportParagraph(p, 0, 10, "教师评语", "L")
	p.Ln(6)
	p.SetFont("noto", "", 11)
	reportParagraph(p, 0, 7, comment, "L")
}
