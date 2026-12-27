package learning

import (
	"math"
	"strings"
	"testing"
)

func TestPointProblemSets(t *testing.T) {
	references := map[int]map[string][]float64{}
	for n := 2; n <= 12; n++ {
		references[n] = referenceResults(float64(n))
	}
	for _, point := range pointsByID {
		p := point.KnowledgePoint
		set := p.problems()
		if p.Kind == "extension" {
			if len(set.problems) != 0 {
				t.Fatalf("assessed extension %s", p.Number)
			}
			continue
		}
		want := 5
		if p.Kind == "basic" {
			want = 4
		}
		d := set.decision
		if len(set.problems) != want || d.prompt == "" || d.prompt == p.Note().Scenario || d.right == d.wrong || d.reason == "" || set.concept.statement == "" || set.concept.reason == "" {
			t.Fatalf("incomplete or repeated material for %s", p.Number)
		}

		methods := map[string]bool{}
		for i, c := range set.problems {
			if c.method == "" || methods[c.method] || !strings.Contains(c.condition+c.target, "@") {
				t.Fatalf("missing parameter or distinct solution for %s: %s", p.Number, c.condition)
			}
			methods[c.method] = true
			// Given an observation, exactly one of the admissible integers must fit.
			seen := map[string]bool{}
			for n := 2; n <= 12; n++ {
				value := c.evaluate(float64(n))
				want := references[n][p.Number][i]
				if math.Abs(value-want) > 1e-9 {
					t.Errorf("%s #%d N=%d: got %g, want %g", p.Number, i+1, n, value, want)
				}
				displayed := problemNumber(value)
				parsed, ok := ParseCourseNumber(displayed)
				if !ok || math.Abs(value-parsed) > 1e-9 || seen[displayed] {
					t.Fatalf("%s: %s gives ambiguous or inaccurate %q for N=%d", p.Number, c.condition, displayed, n)
				}
				seen[displayed] = true
			}
		}
	}
}

func TestPointQuestionVariants(t *testing.T) {
	previewPrompts := map[string]string{}
	for _, point := range pointsByID {
		p := point.KnowledgePoint
		seen := map[string]bool{}
		check := func(q CourseQuestion) {
			if seen[q.Prompt] || strings.Contains(q.Prompt+q.Explanation, "@") || q.Explanation == "" {
				t.Fatalf("%s: duplicate or unrendered question %s", q.ID, q.Prompt)
			}
			seen[q.Prompt] = true
		}
		for _, item := range p.stageItems(point.lessonID) {
			if item.Question.Stage == "preview" && item.Question.ID == "obj-"+p.Number+"-preview-2" {
				previewPrompts[p.Number] = item.Question.Prompt
				original := problemNumber(item.Question.Fields[0].Expected)
				if _, score, ok := GradeCourseQuestion(*item.Followup, map[string]string{"value": original}); !ok || score != 0 {
					t.Errorf("%s: retest must require a different result from %s", item.Followup.ID, original)
				}
			}
			check(item.Question)
			if item.Followup != nil {
				check(*item.Followup)
			}
			if item.Question.Stage == "in_class" && (len(item.Followup.Fields) != 1 || item.Followup.Fields[0].Label != "N") {
				t.Fatalf("%s: missing inverse retest", item.Question.ID)
			}
		}
		for _, q := range pointDrills(p, 0) {
			check(q)
		}
	}
	seen := map[string]string{}
	for point, prompt := range previewPrompts {
		if previous, ok := seen[prompt]; ok {
			t.Fatalf("preview calculation is reused for %s and %s: %q", previous, point, prompt)
		}
		seen[prompt] = point
	}
}

func TestFourierSeriesExpansionPeriod(t *testing.T) {
	for _, tc := range []struct {
		id, basis       string
		direct, inverse float64
	}{
		{"obj-3.2.2-in_class-1", "cos(nt)", 8, 9},
		{"obj-3.2.4-in_class-2", "exp(jnt)", -3, 3},
	} {
		item := FindStageItem(tc.id)
		for _, q := range []CourseQuestion{item.Question, *item.Followup} {
			if !strings.Contains(q.Prompt, "周期 2π") || !strings.Contains(q.Prompt, tc.basis) {
				t.Errorf("%s: missing Fourier series convention", q.ID)
			}
		}
		if item.Question.Fields[0].Expected != tc.direct || item.Followup.Fields[0].Expected != tc.inverse {
			t.Errorf("%s: unexpected direct or inverse coefficient problem", tc.id)
		}
	}
}

func TestPreviewKnowledgePairs(t *testing.T) {
	seen := map[string]string{}
	for _, item := range StageItems {
		if item.Question.Stage != "preview" || item.Goal != Knowledge {
			continue
		}
		p := item.Point
		for _, q := range []CourseQuestion{item.Question, *item.Followup} {
			if q.Prompt == "" || len(q.Options) != 2 || q.Options[0] == "" || q.Options[1] == "" || q.Options[0] == q.Options[1] {
				t.Fatalf("%s: incomplete preview choice", q.ID)
			}
			if id := seen[q.Prompt]; id != "" {
				t.Errorf("%s repeats the prompt of %s", q.ID, id)
			}
			seen[q.Prompt] = q.ID
			for _, line := range []string{p.Summary, p.Note().Mistake} {
				if strings.Contains(q.Prompt, line) || q.Options[0] == line || q.Options[1] == line {
					t.Errorf("%s reuses a note verbatim: %s", q.ID, line)
				}
			}
		}
	}
}

func TestImpulseFirstMoment(t *testing.T) {
	item := FindStageItem("obj-1.3.2-in_class-4")
	// The moment supplies the second factor of t, so the first impulse
	// contributes 2²/2, not 2³/2.
	for _, tt := range []struct {
		q      CourseQuestion
		given  string
		answer string
	}{
		{item.Question, "x(t)=tδ(4−2t)+3δ(t+1)。求全轴一阶矩 ∫t x(t) dt", "-1"},
		{*item.Followup, "x(t)=tδ(4−2t)+Nδ(t+1)。已知全轴一阶矩 ∫t x(t) dt为 -2", "4"},
	} {
		if !strings.HasPrefix(tt.q.Prompt, tt.given) {
			t.Errorf("%s: unexpected first moment prompt %q", tt.q.ID, tt.q.Prompt)
		}
		if _, score, ok := GradeCourseQuestion(tt.q, map[string]string{"value": tt.answer}); !ok || score != 1 {
			t.Errorf("%s: rejected %s", tt.q.ID, tt.answer)
		}
	}
}

func TestGradePointCalculations(t *testing.T) {
	impulse := chapter1Problems["1.3.2"].problems[1]
	for _, tt := range []struct {
		q      CourseQuestion
		answer string
	}{
		{impulse.forward(7), "6/7"},
		{impulse.inverse(7), "7"},
		{impulse.compare(2, 3), "-1"},
		{chapter2Problems["2.5.2"].problems[1].forward(5), "30"},
		{chapter3Problems["3.9.2"].problems[2].inverse(8), "8"},
		{chapter4Problems["4.2.4"].problems[1].forward(3), "20"},
	} {
		if _, score, ok := GradeCourseQuestion(tt.q, map[string]string{"value": tt.answer}); !ok || score != 1 {
			t.Errorf("%s: rejected %s", tt.q.Prompt, tt.answer)
		}
	}
}
