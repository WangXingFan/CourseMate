package learning

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"math"
	"strconv"
	"strings"
)

// The problem parameter, slope and intercept stay on the server. Only the
// worked example and learning objectives are included in the student catalog.
type PointNote struct {
	Knowledge, Skill, Formula, Problem, Mistake, Scenario, Decision, Trap, Example string
	Factor, Offset                                                                 float64
}

//go:embed content/point-notes.json
var pointNotesJSON []byte

var notes = func() map[string]PointNote {
	var result map[string]PointNote
	if err := json.Unmarshal(pointNotesJSON, &result); err != nil {
		panic(err)
	}
	return result
}()

func (p KnowledgePoint) Note() PointNote { return notes[p.Number] }

func (n PointNote) WorkedExample() string {
	if n.Example != "" {
		return n.Example
	}
	q := n.calculate(6)
	return q.Prompt + "\n" + q.Explanation
}

func (n PointNote) Objectives() []string {
	if n.Knowledge == "" {
		return []string{}
	}
	return []string{n.Knowledge, n.Skill, "能在实际应用中" + n.Decision}
}

func (n PointNote) calculate(v int) CourseQuestion {
	value := math.Round((float64(v)*n.Factor+n.Offset)*1000) / 1000
	calc := fmt.Sprintf("%g × %d", n.Factor, v)
	if n.Offset != 0 {
		calc += fmt.Sprintf(" %+g", n.Offset)
	}
	return CourseQuestion{Prompt: strings.ReplaceAll(n.Problem, "@", strconv.Itoa(v)), Fields: []CourseField{{ID: "value", Label: "结果", Expected: value}},
		Explanation: n.Formula + "。代入得到 " + calc + fmt.Sprintf(" = %g。", value)}
}

type StageItem struct {
	Point                      KnowledgePoint
	LessonID, Goal, Difficulty string
	Question                   CourseQuestion
	Followup                   *CourseQuestion
}

func (p KnowledgePoint) stageItems(lesson string) []StageItem {
	if p.Kind == "extension" {
		return nil
	}
	n := p.Note()
	set := p.problems()
	// Reserve the last case for applying the method after class.
	during := len(set.problems) - 1
	application := set.problems[during]
	items := []StageItem{}
	add := func(stage string, i int, goal, difficulty string, q, follow CourseQuestion) {
		q.ID = fmt.Sprintf("obj-%s-%s-%d", p.Number, stage, i)
		q.Stage = stage
		item := StageItem{p, lesson, goal, difficulty, q, nil}
		if stage != "after_class" {
			follow.ID = q.ID + "-r"
			follow.Stage = stage + "_retest"
			item.Followup = &follow
		}
		items = append(items, item)
	}
	choice := func(c decisionCase, i int) CourseQuestion {
		options := []string{c.right, c.wrong}
		a := p.parameter(i) % 2
		if a == 1 {
			options[0], options[1] = options[1], options[0]
		}
		return CourseQuestion{Prompt: c.prompt, Options: options, Answer: a, Explanation: c.reason}
	}
	add("preview", 1, Knowledge, "easy", choice(set.preview[0], 0), choice(set.preview[1], 1))
	// Keep the preview calculation tied to the point's stable parameter. Reusing
	// the literal 2 for every point made the pre-class bank repeat one worked
	// example across the whole course.
	previewValue := p.parameter(0)
	// Use a separately authored retest when the first calculation would
	// repeat the preview's answer or the same worked example.
	retest := set.previewRetest
	if retest.Prompt == "" {
		retest = set.problems[0].forward(previewValue)
	}
	add("preview", 2, Skill, "easy", n.calculate(previewValue), retest)
	if p.Kind == "core" {
		add("preview", 3, Knowledge, "easy", choice(set.corePreview[0], 2), choice(set.corePreview[1], 4))
	}
	for i, c := range set.problems[:during] {
		add("in_class", i+1, Skill, "medium", c.forward(p.parameter(i+1)), c.inverse(p.parameter(i+5)))
	}
	add("after_class", 1, Quality, "applied", choice(set.decision, 5), CourseQuestion{})
	right, wrong := "成立", "不成立"
	if !set.concept.correct {
		right, wrong = wrong, right
	}
	judgment := decisionCase{"判断下列说法是否成立。" + set.concept.statement, right, wrong, set.concept.reason}
	add("after_class", 2, Knowledge, "medium", choice(judgment, 6), CourseQuestion{})
	add("after_class", 3, Skill, "applied", application.forward(p.parameter(1)), CourseQuestion{})
	if p.Kind == "core" {
		add("after_class", 4, Skill, "applied", set.problems[2].compare(p.parameter(2), p.parameter(4)), CourseQuestion{})
		add("after_class", 5, Skill, "applied", application.inverse(p.parameter(5)), CourseQuestion{})
	}
	return items
}

var StageItems = func() []StageItem {
	var out []StageItem
	for _, l := range course.Lessons {
		for _, p := range l.KnowledgePoints() {
			out = append(out, p.stageItems(l.ID)...)
		}
	}
	return out
}()

func FindStageItem(id string) *StageItem {
	if item, ok := stageIndex[id]; ok && item.Question.ID == id {
		return &item
	}
	return nil
}

func pointDrills(p KnowledgePoint, count int) []CourseQuestion {
	if p.Kind == "extension" {
		return nil
	}
	target := 10
	if p.Kind == "basic" {
		target = 6
	}
	var out []CourseQuestion
	cases := p.problems().problems
	for i := 0; count+i < target; i++ {
		c := cases[i%len(cases)]
		var q CourseQuestion
		switch {
		case i >= len(cases):
			q = c.compare(p.parameter(0), p.parameter(i))
		case i%2 == 1:
			q = c.inverse(p.parameter(i + 7))
		default:
			q = c.forward(p.parameter(i + 6))
		}
		q.Stage = "practice"
		q.ID = fmt.Sprintf("drill-%s-%d", p.Number, i+1)
		out = append(out, q)
	}
	return out
}
