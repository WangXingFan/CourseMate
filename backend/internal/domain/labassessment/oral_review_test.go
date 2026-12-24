package labassessment

import (
	"strings"
	"testing"
	"time"
)

func TestOralQuestionsUseSubmittedPaper(t *testing.T) {
	now := time.Now()
	for _, course := range []string{"L1", "L2", "L3"} {
		for _, task := range TaskIDs(course) {
			for _, variant := range []int{0, 1, 2, 63} {
				p, err := PaperFor(task, variant)
				if err != nil {
					t.Fatal(err)
				}
				a := Attempt{Paper: p, Result: &Result{}, SubmittedAt: &now}
				qs := a.OralQuestions()
				if len(qs) != 3 {
					t.Fatalf("%s: expected three questions", task)
				}
				for i, kind := range []string{"predict", "explain", "operate"} {
					q := qs[i]
					linked := false
					for _, field := range p.Fields {
						if field.ID == q.FieldID {
							linked = true
						}
					}
					if !linked || q.Kind != kind || q.Prompt == "" || q.Reference == "" || q.Criteria == "" || strings.Contains(q.Prompt+q.Reference, "%!") {
						t.Fatalf("%s %d: %+v", task, variant, q)
					}
				}
			}
		}
	}
	p, _ := PaperFor("L2-1", 0)
	p.Parameters["f0"] = 17
	a := Attempt{Paper: p, Result: &Result{}, SubmittedAt: &now}
	q := a.OralQuestions()[0]
	if !strings.Contains(q.Reference, "119 Hz") {
		t.Fatal("snapshot ignored", q)
	}
	a.Paper = Paper{TaskID: "L1-2", Parameters: map[string]float64{"delay": 1.5}}
	if old := a.OralQuestions(); len(old) != 3 || !strings.Contains(old[0].Reference, "0.75 s") {
		t.Fatal("legacy time compression", old)
	}
	a.Disqualified = true
	if a.OralQuestions() != nil {
		t.Fatal("terminated attempt is not reviewable")
	}
}
