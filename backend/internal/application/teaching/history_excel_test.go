package teaching

import (
	"bytes"
	"fmt"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/xuri/excelize/v2"
	"path/filepath"
	"testing"
)

func TestChaoxingBlankNumberPendingAndExportWeights(t *testing.T) {
	book := excelize.NewFile()
	defer book.Close()
	book.SetSheetName("Sheet1", "综合成绩")
	sheets := map[string][][]any{
		"综合成绩":     {{"课程"}, {"任课教师：示例 导出时间：2026-12-01"}, {"序号", "姓名", "学号", "专业", "院系", "班级", "作业(40%)", "综合成绩"}, {1, "甲", "001", "专业", "院系", "一班", 80, 90}, {2, "乙", "", "专业", "院系", "一班", 70, 80}},
		"学生学习进度详情": {{"课程"}, {"信息"}, {"UID", "姓名", "学号", "专业", "院系", "班级", "入学年份", "完成任务点"}, {"u1", "甲", "001", "专业", "院系", "一班", "2023", 5}, {"u2", "乙", "", "专业", "院系", "一班", "2023", 4}},
		"作业统计":     {{"课程"}, {"信息"}, {"", "", "", "", "", "作业1", "", "", "实验1"}, {"姓名", "学号", "专业", "院系", "班级", "成绩", "提交时间", "状态", "成绩", "提交时间", "状态"}, {"甲", "001", "专业", "院系", "一班", 0, "2025-12-01", "已完成", 0, "2025-12-02", "待批阅"}, {"乙", "", "专业", "院系", "一班", 80, "2025-12-01", "已完成", "", "", "未完成"}},
	}
	for name, rows := range sheets {
		if name != "综合成绩" {
			book.NewSheet(name)
		}
		for i, row := range rows {
			if err := book.SetSheetRow(name, fmt.Sprintf("A%d", i+1), &row); err != nil {
				t.Fatal(err)
			}
		}
	}
	path := filepath.Join(t.TempDir(), "信号与系统_123_示例班.xlsx")
	if err := book.SaveAs(path); err != nil {
		t.Fatal(err)
	}
	c, err := ReadChaoxing(path, "")
	if err != nil {
		t.Fatal(err)
	}
	if len(c.Students) != 2 || c.Term != "2025秋" || c.Students[1].SourceUID != "u2" || c.Students[1].Results[0].Score == nil || *c.Students[1].Results[0].Score != 80 {
		t.Fatalf("parse: %+v", c)
	}
	if c.Students[0].Results[0].Score == nil || *c.Students[0].Results[0].Score != 0 || c.Students[0].Results[1].Score != nil {
		t.Fatal("zero and pending conflated")
	}
	raw, err := HistoryWorkbook([]domain.HistoricalCohort{*c})
	if err != nil {
		t.Fatal(err)
	}
	out, err := excelize.OpenReader(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	defer out.Close()
	rows, err := out.GetRows("综合成绩")
	if err != nil {
		t.Fatal(err)
	}
	if rows[2][8] != "40" {
		t.Fatalf("export weight: %v", rows[2])
	}
}
