package teaching

import (
	"fmt"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/xuri/excelize/v2"
)

func HistoryWorkbook(cohorts []domain.HistoricalCohort) ([]byte, error) {
	book := excelize.NewFile()
	defer book.Close()
	_ = book.SetSheetName("Sheet1", "综合成绩")
	sheets := map[string][][]any{
		"综合成绩":   {{"学期", "班级", "学号", "姓名", "身份关联", "学习通综合成绩", "分项", "分项得分", "原始权重"}},
		"作业测验签到": {{"学期", "班级", "学号", "姓名", "类别", "任务", "分数", "提交时间", "状态"}},
		"资源学习":   {{"学期", "班级", "学号", "姓名", "类别", "章节", "资源", "指标", "值"}},
		"学习与讨论":  {{"学期", "班级", "学号", "姓名", "类别", "指标", "值"}},
		"来源":     {{"班级", "学期", "来源文件", "文件SHA256", "导出时间", "导入时间", "授课状态", "纳入往届基线"}},
	}
	for _, cohort := range cohorts {
		sheets["来源"] = append(sheets["来源"], []any{cohort.Name, cohort.Term, cohort.SourceFile, cohort.Fingerprint, cohort.ExportedAt, cohort.ImportedAt.Format("2006-01-02 15:04"), cohort.Status, cohort.Baseline})
		for _, student := range cohort.Students {
			final := any("")
			if student.Final != nil {
				final = *student.Final
			}
			sheets["综合成绩"] = append(sheets["综合成绩"], []any{cohort.Term, cohort.Name, student.StudentNumber, student.Name, student.IdentityStatus, final})
			for name, value := range student.Scores {
				score := any("")
				if value != nil {
					score = *value
				}
				weight := any("")
				component := name
				if match := weightPattern.FindStringSubmatch(name); len(match) == 3 {
					component = match[1]
				}
				if v, ok := cohort.Weights[component]; ok {
					weight = v
				}
				sheets["综合成绩"] = append(sheets["综合成绩"], []any{cohort.Term, cohort.Name, student.StudentNumber, student.Name, "", "", name, score, weight})
			}
			for _, item := range student.Results {
				score := any("")
				if item.Score != nil {
					score = *item.Score
				}
				sheets["作业测验签到"] = append(sheets["作业测验签到"], []any{cohort.Term, cohort.Name, student.StudentNumber, student.Name, item.Kind, item.Title, score, item.SubmittedAt, item.Status})
			}
			for _, item := range student.Resources {
				for key, value := range item.Values {
					sheets["资源学习"] = append(sheets["资源学习"], []any{cohort.Term, cohort.Name, student.StudentNumber, student.Name, item.Kind, item.Chapter, item.Title, key, value})
				}
			}
			for kind, items := range map[string]map[string]string{"学习": student.Progress, "讨论": student.Discussion, "学籍": student.Profile} {
				for key, value := range items {
					sheets["学习与讨论"] = append(sheets["学习与讨论"], []any{cohort.Term, cohort.Name, student.StudentNumber, student.Name, kind, key, value})
				}
			}
		}
	}
	for _, name := range []string{"综合成绩", "作业测验签到", "资源学习", "学习与讨论", "来源"} {
		if name != "综合成绩" {
			if _, err := book.NewSheet(name); err != nil {
				return nil, err
			}
		}
		for i, row := range sheets[name] {
			if err := book.SetSheetRow(name, fmt.Sprintf("A%d", i+1), &row); err != nil {
				return nil, err
			}
		}
		_ = book.SetColWidth(name, "A", "I", 22)
	}
	buffer, err := book.WriteToBuffer()
	if err != nil {
		return nil, err
	}
	return buffer.Bytes(), nil
}
