package exports

import (
	"bytes"
	"testing"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/xuri/excelize/v2"
)

func TestMasteryWorkbook(t *testing.T) {
	const point = "point:1.3.2"
	sunday := time.Date(2026, 12, 20, 15, 0, 0, 0, time.UTC)
	monday := sunday.Add(time.Hour)
	report := &classroom.MasteryReport{ClassroomName: "测试班", Weights: learning.DefaultWeights(),
		Concepts: []classroom.MasteryConceptSummary{
			{Concept: learning.MasteryConcept{ID: point, Title: "1.3.2 · 冲激函数"}},
			{Concept: learning.MasteryConcept{ID: "point:2.5.2", Title: "2.5.2 · 矩形卷积"}},
		},
		Students: []classroom.MasteryStudent{
			{ID: "c", Username: "001", Name: "=1+1", GoalEvidence: []learning.GoalEvidence{
				{PointID: point, Goal: "knowledge", Earned: 8, Possible: 10, At: sunday},
				{PointID: point, Goal: "skill", Earned: 6, Possible: 10, At: monday},
				{PointID: point, Goal: "quality", Earned: 9, Possible: 10, At: monday},
			}},
			{ID: "d", Username: "002", GoalEvidence: []learning.GoalEvidence{
				{PointID: point, Goal: "knowledge", Possible: 10, Missing: true, At: sunday},
			}},
			{ID: "e", Username: "003"},
		},
	}
	open := func(id string) *excelize.File {
		t.Helper()
		file, err := MasteryWorkbook(report, learning.MasteryPeriod{}, id)
		if err != nil {
			t.Fatal(err)
		}
		f, err := excelize.OpenReader(bytes.NewReader(file.Data))
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { f.Close() })
		return f
	}
	check := func(f *excelize.File, sheet string, cells map[string]string) {
		t.Helper()
		for cell, want := range cells {
			got, err := f.GetCellValue(sheet, cell)
			if err != nil || got != want {
				t.Fatalf("%s %s: got %q want %q (%v)", sheet, cell, got, want, err)
			}
		}
	}
	all := open("")
	check(all, "知识点对比", map[string]string{"B2": "38.33", "C2": "57.5", "D2": "40", "G2": "60", "H2": "2", "I2": "1", "J2": "1", "K2": "1", "N2": "1", "O2": "3", "C3": "", "G3": ""})
	check(all, "分数段人数", map[string]string{"D2": "1", "F2": "1", "H2": "1"})
	check(all, "学生热力图", map[string]string{"A2": "001", "B2": "=1+1", "C2": "76.67", "C3": "0", "C4": "", "D2": ""})
	check(all, "周趋势", map[string]string{"A2": "2026-12-14", "A3": "2026-12-21", "B2": "40", "B3": "75", "C3": ""})
	check(all, "学生明细", map[string]string{"H2": "72", "H3": "", "L3": "1", "M3": "0"})
	one := open("c")
	check(one, "知识点对比", map[string]string{"G2": "72", "H2": "1", "C2": "76.67"})
	check(one, "学生热力图", map[string]string{"A2": "001", "A3": ""})

	charts, err := MasteryScores(report, "")
	if err != nil {
		t.Fatal(err)
	}
	p, empty := charts.Points[0], charts.Points[1]
	if p.Graded != 2 || *p.Average != 38.33 || *p.Aggregate != 57.5 || *p.Knowledge != 40 || *p.Skill != 60 || *p.Quality != 90 ||
		p.Bands != [5]int{0, 0, 1, 0, 1} || p.Lost != 3 || p.Weekly["2026-12-14"] != 40 || p.Weekly["2026-12-21"] != 75 {
		t.Fatalf("chart totals disagree with workbook: %+v", p)
	}
	zero, ok := charts.Students[1].Scores[p.Number]
	if !ok || zero.Rate != 0 || zero.Submitted != 0 || len(charts.Students[2].Scores) != 0 || empty.Average != nil || empty.Knowledge != nil || len(empty.Weekly) != 0 {
		t.Fatal("missing work and no evidence must stay distinct")
	}
	report.Students[0].GoalEvidence = []learning.GoalEvidence{{PointID: point, Goal: "knowledge", Earned: 59999, Possible: 100000, At: monday}}
	single, err := MasteryScores(report, "c")
	if err != nil || len(single.Students) != 1 || single.Points[0].Bands[4] != 1 || single.Students[0].Scores[p.Number].Rate != 60 || single.Points[0].Skill != nil {
		t.Fatalf("individual scope or pre-rounding band incorrect: %+v, %v", single, err)
	}
}
