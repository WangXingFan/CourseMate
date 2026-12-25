package learning

import (
	"testing"
	"time"
)

func TestCurriculumAndPointPractice(t *testing.T) {
	for from, neighbors := range knowledgeLinks {
		if _, ok := pointsByID[from]; !ok {
			t.Fatalf("unknown linked point %s", from)
		}
		for _, id := range neighbors {
			if _, ok := pointsByID[id]; !ok {
				t.Fatalf("unknown related point %s", id)
			}
		}
	}
	core := [4]int{}
	seen := map[string]bool{}
	for _, c := range masteryCatalog() {
		if c.Kind == "core" {
			core[c.ID[6]-'1']++
		} else if c.Kind != "basic" {
			t.Errorf("unexpected mastery level %s", c.ID)
		}
		if seen[c.ID] {
			t.Errorf("duplicate point %s", c.ID)
		}
		seen[c.ID] = true
		for _, loc := range []string{"zh-CN", "en-US"} {
			bank := FindPracticeBank(c.ID, loc)
			if bank == nil || len(bank.Questions) < 3 {
				t.Errorf("missing practice for %s", c.ID)
				continue
			}
			for _, q := range bank.Questions {
				if questionPoints[q.CanonicalID] != c.ID || q.Prompt == "" || len(q.ID) > 96 {
					t.Errorf("wrong mapping %s -> %s", q.ID, questionPoints[q.CanonicalID])
				}
			}
		}
	}
	if core != [4]int{17, 10, 14, 13} {
		t.Errorf("core counts: %v", core)
	}
	for _, q := range questionBank.Questions {
		if questionPoints[q.ID] == "" {
			t.Errorf("unmapped %s", q.ID)
		}
	}
}

func TestMasteryCountsBasicsAndIgnoresUnassessedMaterial(t *testing.T) {
	now := time.Now().UTC()
	evidence := []MasteryEvidence{}
	for _, q := range []string{"practice:nyquist", "course:sp:point:3.9.1:nyquist", "course:ss-5-5-preview-v1", "course:ss-5-3-after_class-v1", "practice:laplace-repeated-pole", "practice:supp-operator-linear", "course:ss-a-1-preview-v1", "course:unknown"} {
		evidence = append(evidence, MasteryEvidence{QuestionID: q, At: now, Correct: true})
	}
	p := BuildMastery(evidence, now, MasteryPeriod{})
	if p.Counts.Assessed != 2 || p.Counts.Developing != 2 || p.Weeks[5].Answers != 3 {
		t.Fatalf("wrong assessed scope: %+v %+v", p.Counts, p.Weeks)
	}
	if BuildMastery(evidence[3:], now, MasteryPeriod{}).UpdatedAt != nil {
		t.Fatal("unassessed material changed last activity")
	}
}
