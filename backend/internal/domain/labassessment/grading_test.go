package labassessment

import (
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"math"
	"reflect"
	"strconv"
	"testing"
)

func answerKey(p Paper) map[string]string {
	out := map[string]string{}
	for _, f := range p.Fields {
		if f.Kind == "choice" {
			out[f.ID] = f.Answer
		} else {
			out[f.ID] = strconv.FormatFloat(f.Expected, 'g', 17, 64)
		}
	}
	return out
}

func TestCheckpointSkillFields(t *testing.T) {
	for _, tc := range []struct {
		task, id, point, correct, wrong string
		index, originalCount            int
		maximum                         float64
	}{
		{"L1-4", "plateauMs", "point:2.5.2", "0.03 s", "130", 1, 2, 3},
		{"L2-1", "negativeThird", "point:3.3.2", "0.212", "0.424", 0, 2, 2},
		{"L3-2", "impulseArea", "point:2.4.3", "0.268", "0.9", 0, 4, 2},
	} {
		t.Run(tc.task, func(t *testing.T) {
			for _, version := range []string{"", "lab-grade-2026-11-v1", Version} {
				cp := CheckpointsFor(tc.task, version)[tc.index]
				want := tc.originalCount
				if version == Version {
					want++
				}
				if cp.Maximum != tc.maximum || len(cp.Paper.Fields) != want {
					t.Fatalf("version %q: unexpected checkpoint %+v", version, cp)
				}
				for _, f := range cp.Paper.Fields {
					if f.Points != tc.maximum/float64(want) || (version != Version && f.ID == tc.id) {
						t.Fatalf("version %q: unexpected field %+v", version, f)
					}
				}
			}
			cp := Checkpoints(tc.task)[tc.index]
			field := cp.Paper.Fields[tc.originalCount]
			a := learning.LabAlignment(tc.task, field.ID)
			if field.ID != tc.id || a.PointID != tc.point || a.Goal != learning.Skill {
				t.Fatalf("wrong primary objective: %s %+v", field.ID, a)
			}
			answers := answerKey(cp.Paper)
			answers[field.ID] = tc.correct
			result, err := Grade(cp.Paper, answers)
			if err != nil || result.Score != tc.maximum {
				t.Fatalf("correct reading rejected: %+v %v", result, err)
			}
			answers[field.ID] = tc.wrong
			result, err = Grade(cp.Paper, answers)
			if err != nil || result.Fields[tc.originalCount].Correct {
				t.Fatalf("wrong reading accepted: %+v %v", result, err)
			}
		})
	}
}

func TestNotchFrequencyAnswersUseHz(t *testing.T) {
	for variant := range 3 {
		p, _ := PaperFor("L3-3", variant)
		answers := answerKey(p)
		for _, index := range []int{0, 2} {
			field := p.Fields[index]
			if field.Unit != "Hz" || field.Expected != p.Parameters["center"] {
				t.Fatal("frequency fields must match the workspace in Hz")
			}
			answers[field.ID] += " Hz"
		}
		result, err := Grade(p, answers)
		if err != nil || result.Score != 20 {
			t.Fatalf("Hz readings should earn full credit: %+v %v", result, err)
		}
		answers["zeroImag"] = strconv.FormatFloat(2*math.Pi*p.Parameters["center"], 'f', 4, 64)
		result, err = Grade(p, answers)
		if err != nil || result.Fields[0].Correct {
			t.Fatal("an angular-frequency number must not pass a Hz field")
		}
	}
}

func TestLegacyFrequencyQuestionRoundTrip(t *testing.T) {
	p, _ := PaperFor("L3-3", 0)
	p.Prompt = "因果系统，虚部按 rad/s 填写。"
	for _, index := range []int{0, 2} {
		p.Fields[index].Unit = "rad/s"
		p.Fields[index].Expected *= 2 * math.Pi
	}
	answers := answerKey(p)
	for _, index := range []int{0, 2} {
		field := p.Fields[index]
		stored, err := p.StoredFrequencyAnswer(field, "45 Hz")
		if err != nil {
			t.Fatal(err)
		}
		question := p
		question.Fields = []Field{field}
		view, answer := question.QuestionInHz(stored)
		if answer != "45" || view.Fields[0].Unit != "Hz" || p.Fields[index].Unit != "rad/s" {
			t.Fatal("display conversion must preserve the saved paper", answer, view.Fields[0])
		}
		answers[field.ID] = stored
	}
	result, err := Grade(p, answers)
	if err != nil || result.Score != 20 {
		t.Fatalf("an ongoing old attempt should grade its Hz entries correctly: %+v %v", result, err)
	}
}

func TestNotchLegacyTeacherEditsUseHz(t *testing.T) {
	p, _ := PaperFor("L3-3", 0)
	parts := make([]learning.BankPart, 5)
	for i, field := range p.Fields[:5] {
		parts[i] = learning.BankPart{Label: field.Label, Unit: field.Unit, Expected: field.Expected}
	}
	for _, i := range []int{0, 2} {
		parts[i].Unit = "rad/s"
		parts[i].Expected *= 2 * math.Pi
	}
	parts[4].Options = []string{"稳定", "不稳定"}
	parts[4].Answers = []string{"A"}
	p.ApplyEdits(learning.BankEdits{"L3-3-version-01": {Parts: parts}}, 0)
	if p.Fields[0].Unit != "Hz" || math.Abs(p.Fields[0].Expected-45) > 1e-9 || math.Abs(p.Fields[2].Expected-45) > 1e-9 {
		t.Fatal("teacher edits must retain their meaning after changing units")
	}
}

func TestAllPapersAndReplacementParameters(t *testing.T) {
	for task := range Titles {
		for v := 0; v < 64; v++ {
			p, err := PaperFor(task, v)
			if err != nil {
				t.Fatal(err)
			}
			r, err := Grade(p, answerKey(p))
			if err != nil || math.Abs(r.Score-20) > 1e-9 || r.Independent != 15 || r.Concepts != 5 {
				t.Fatalf("%s v%d: %+v %v", task, v, r, err)
			}
			found := false
			for other := 0; other < 64; other++ {
				if other%2 == v%2 {
					continue
				}
				q, _ := PaperFor(task, other)
				if !reflect.DeepEqual(p.Parameters, q.Parameters) {
					found = true
					break
				}
			}
			if !found {
				t.Fatalf("%s has no equivalent replacement", task)
			}
		}
	}
}
func TestUnitsPartialCreditAndExactDesign(t *testing.T) {
	p, _ := PaperFor("L1-1", 0)
	a := answerKey(p)
	a["peakTime"] = "500 ms"
	a["height"] = "999"
	r, err := Grade(p, a)
	if err != nil || r.Score != 17 || !r.Fields[0].Correct {
		t.Fatalf("unit/partial credit %+v %v", r, err)
	}
	a["peakTime"] = "one"
	if _, err = Grade(p, a); err != ErrInvalid {
		t.Fatal("malformed answers must be rejected")
	}
	p, _ = PaperFor("L3-4", 0)
	a = answerKey(p)
	a["grid"] = "1.04s"
	r, err = Grade(p, a)
	if err != nil || r.Fields[1].Correct {
		t.Fatal("infeasible adjacent grid must not pass")
	}
	p, _ = PaperFor("L2-3", 0)
	a = answerKey(p)
	a["alpha"] = "-10"
	a["keepRatio"] = strconv.FormatFloat(Notch(48, -10, 8), 'g', 17, 64)
	r, err = Grade(p, a)
	if err != nil || r.Fields[2].Correct || !r.Fields[3].Correct {
		t.Fatal("design and own-design computation must score independently")
	}
}
func TestBestWholeAttempt(t *testing.T) {
	s := TaskState{Attempts: []Attempt{{Result: &Result{Score: 15, Independent: 15}}, {Result: &Result{Score: 17, Independent: 12, Concepts: 5}}}, Checkpoints: map[string]CheckpointResult{"O1": {Passed: true}}}
	o, i, c, total := s.Scores()
	if o != 2 || i != 12 || c != 5 || total != 19 {
		t.Fatalf("mixed attempts: %v %v %v %v", o, i, c, total)
	}
}
