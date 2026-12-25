package learning

import (
	"math"
	"testing"
	"time"
)

func TestObjectiveMaterialsAndStageCoverage(t *testing.T) {
	counts := map[string]int{}
	for _, item := range StageItems {
		q := item.Question
		counts[item.Point.ID()]++
		if q.Prompt == "" || item.Goal == "" || item.Difficulty == "" || QuestionAlignment(q.ID).PointID != item.Point.ID() {
			t.Fatalf("bad alignment %s", q.ID)
		}
		if q.Stage != "after_class" && (item.Followup == nil || item.Followup.Prompt == q.Prompt || QuestionAlignment(item.Followup.ID) != QuestionAlignment(q.ID)) {
			t.Fatalf("retest %s", q.ID)
		}
	}
	total := 0
	for id, p := range pointsByID {
		n := p.Note()
		if n.Formula == "" || n.Mistake == "" || n.WorkedExample() == "" {
			t.Fatalf("incomplete notes %s", id)
		}
		if p.Kind == "extension" {
			if counts[id] != 0 || len(n.Objectives()) != 0 {
				t.Fatalf("scored extension %s", id)
			}
			continue
		}
		total += len(n.Objectives())
		stages, drills := 12, 10
		if p.Kind == "basic" {
			stages, drills = 8, 6
		}
		if counts[id] != stages || len(FindPracticeBank(id, "zh-CN").Questions) < drills || n.Knowledge == "" || n.Skill == "" || n.Scenario == "" {
			t.Fatalf("missing materials %s", id)
		}
	}
	if total != 288 {
		t.Fatalf("got %d objectives", total)
	}
}

func TestAttainmentUsesLatestScoresAndClassWeights(t *testing.T) {
	now := time.Now()
	row := func(goal, id, point string, earned, possible float64) GoalEvidence {
		return GoalEvidence{PointID: point, QuestionID: id, Stage: "in_class", Goal: goal, Earned: earned, Possible: possible, At: now}
	}
	old := row(Knowledge, "sp:point:1.3.2:first", "point:1.3.2", 0, 1)
	old.At = now.Add(-time.Hour)
	rows := []GoalEvidence{old, row(Knowledge, "first", "point:1.3.2", 1, 1), row(Skill, "second", "point:1.3.3", 1, 2), row(Quality, "third", "point:1.3.2", 0, 1), row(Knowledge, "extra", "point:1.x.1", 0, 2)}
	p := BuildMastery(nil, now, MasteryPeriod{})
	p.ApplyGoals(rows, DefaultWeights(), now, MasteryPeriod{})
	if len(p.GoalEvidence) != 3 || p.Attainment.Covered != 2 || p.Attainment.Total != 96 || p.Attainment.Overall == nil || math.Abs(*p.Attainment.Overall-55) > 1e-6 {
		t.Fatalf("default scores %+v", p.Attainment)
	}
	p.ApplyGoals(rows, GoalWeights{Knowledge: 20, Skill: 60, Quality: 20}, now, MasteryPeriod{})
	if *p.Attainment.Overall != 50 {
		t.Fatal("weights ignored")
	}
	p.ApplyGoals(rows[:3], DefaultWeights(), now, MasteryPeriod{})
	if p.Attainment.Overall != nil {
		t.Fatal("missing goal was graded")
	}
}
