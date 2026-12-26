package learning

import (
	"fmt"
	"slices"
	"strings"
)

const (
	Knowledge = "knowledge"
	Skill     = "skill"
	Quality   = "quality"
)

type QuestionMapping struct {
	PointID    string
	Title      string
	Goal       string
	Difficulty string
	Href       string
}

func Align(number, goal, difficulty string) QuestionMapping {
	p, ok := pointsByID["point:"+number]
	if !ok {
		return QuestionMapping{}
	}
	c := pointConcept(*FindCourseLesson(p.lessonID), p.KnowledgePoint)
	return QuestionMapping{c.ID, c.Title, goal, difficulty, c.ReviewHref}
}

func QuestionKey(id string) string {
	if strings.HasPrefix(id, "sp:") {
		return id[strings.LastIndex(id, ":")+1:]
	}
	return id
}

var stageIndex = func() map[string]StageItem {
	items := map[string]StageItem{}
	for _, item := range StageItems {
		items[item.Question.ID] = item
		if item.Followup != nil {
			items[item.Followup.ID] = item
		}
	}
	return items
}()

func QuestionAlignment(id string) QuestionMapping {
	key := QuestionKey(id)
	if item, ok := stageIndex[key]; ok {
		return Align(item.Point.Number, item.Goal, item.Difficulty)
	}
	goal, difficulty := Skill, "medium"
	if strings.Contains(key, "-preview-") || strings.HasSuffix(key, "-followup-v1") && !strings.Contains(key, "-in-class-") {
		goal, difficulty = Knowledge, "easy"
	}
	if strings.Contains(key, "after_class") {
		difficulty = "applied"
	}
	switch strings.TrimSuffix(strings.TrimSuffix(key, "-v1"), "-v2") {
	case "energy-signal", "square-wave", "pulse-spectrum", "right-half-plane", "imaginary-axis", "delay-causality", "advance-causality", "time-varying-multiplier", "finite-energy-power", "hidden-unstable-mode",
		"ss-1-4-after_class", "ss-1-6-after_class", "ss-2-3-after_class", "ss-3-3-after_class", "ss-3-6-after_class", "ss-5-6-after_class",
		"hw1-q1", "hw1-q2", "hw1-q3", "hw1-q4", "hw2-q7", "hw3-q7", "hw3-q8", "hw3-q9", "hw3-q10", "hw4-q6", "hw4-q8":
		goal = Knowledge
	case "ss-3-7-after_class", "ss-3-8-after_class", "ss-5-5-after_class", "ss-5-4-after_class", "ss-1-5-after_class":
		goal = Quality
	}
	return Align(strings.TrimPrefix(questionPoints[key], "point:"), goal, difficulty)
}

// Each score-bearing field belongs to exactly one primary objective. Task
// associations are derived from the same map used to grade the evidence.
var labFields = map[string]map[string]string{
	"L1-1": {"S1.2.2": "reverseSpan", "S1.2.6": "evenPart oddPart", "S1.1.3": "energyWindows pulsePower", "S1.2.3": "peakTime width a peak", "S1.2.5": "height A", "K1.2.1": "C1", "S1.2.1": "shift", "K1.3.2": "C2", "S1.3.2": "pulseHeight width1 width2 height1 height2"},
	"L1-2": {"S2.6.5": "cascade parallel", "S1.4.2": "model outputHeight scaling alpha beta", "S1.4.3": "outputShift timing delay", "K1.4.2": "C1", "Q1.4.3": "C2"},
	"L1-3": {"S2.2.2": "wideRise narrowRise impulseJump", "S2.2.1": "initialFree", "S2.3.3": "source prediction observation total", "S2.3.1": "initial t zi", "S2.3.2": "A zs", "Q1.4.1": "test", "K2.3.1": "C1", "K2.3.2": "C2"},
	"L1-4": {"S2.6.2": "convArea truncatedArea", "S2.6.3": "factorDelays", "K1.4.4": "latestInput", "S1.4.6": "historyDelta", "S2.5.1": "windowCenter begin end area", "S2.5.2": "plateauMs", "S2.5.4": "ecgTiming ecgLag width1 width2 y1 y2", "S1.1.2": "noiseWindow", "Q3.8.2": "ecgPlan ecgNoise", "K1.1.2": "C1", "Q2.5.3": "C2"},
	"L2-1": {"S3.1.1": "projection", "S3.2.4": "sineSigns", "S3.2.3": "count highest", "S3.3.1": "amplitude", "S3.3.2": "negativeThird", "S1.1.2": "period", "K3.2.1": "C1", "K3.x.1": "C2 overshoot", "S3.x.1": "maximum7 maximum15"},
	"L2-2": {"S3.4.3": "inverseLow inverseHigh inverseLoss", "S3.5.3": "sidebands", "S3.4.1": "dc", "S3.4.2": "zero mainWidth zero1 zero2", "S3.5.1": "phase", "K3.5.1": "C1", "K3.5.2": "C2"},
	"L2-3": {"S3.5.5": "linearError wrappedFirst padding", "S3.7.1": "output10", "S4.5.2": "order center", "S3.8.2": "alpha", "S3.7.2": "keepRatio noiseRatio r2low r2high r40low r40high low high", "Q3.8.2": "feasible", "K4.5.2": "C1", "Q3.8.1": "C2"},
	"L2-4": {"S3.5.6": "gateSpectrum gateReason", "K1.1.1": "betweenSamples", "K1.4.7": "uniqueInput", "S3.9.1": "nyquist", "S3.9.2": "alias candidate difference", "S3.8.2": "amplitude attenuation order cutoff", "Q3.9.2": "position C2", "Q3.9.3": "C1"},
	"L3-1": {"S4.2.3": "poleShift rocShift", "S1.3.3": "gateValues", "S4.1.4": "c b", "S4.2.2": "d1 d2", "K4.2.2": "C1", "K1.3.1": "C2"},
	"L3-2": {"S4.2.8": "limitPair", "S4.2.4": "b0 b01 b02", "S4.3.1": "C D D1 D2", "S4.4.1": "y1 y2", "S2.4.5": "t90", "S2.4.3": "impulseArea", "K4.5.1": "C1", "K1.4.1": "C2"},
	"L3-3": {"S4.1.3": "rocStrip", "S4.3.4": "modePair", "K4.1.5": "axisInROC", "S4.5.2": "zeroImag poleReal poleImag zero real5 real60 realNegative center alpha", "S4.1.1": "roc", "S4.6.1": "stable stableNegative", "K4.6.1": "C1", "Q4.5.2": "C2", "S4.7.1": "low high"},
	"L3-4": {"S2.3.2": "lower peak peak1 peak2", "Q2.4.2": "grid previous pass failed passed C2", "K2.4.2": "C1"},
}

func LabAlignment(task, field string) QuestionMapping {
	for key, fields := range labFields[task] {
		if slices.Contains(strings.Fields(fields), field) {
			goal := map[byte]string{'S': Skill, 'K': Knowledge, 'Q': Quality}[key[0]]
			return Align(key[1:], goal, "applied")
		}
	}
	return QuestionMapping{}
}
func (p KnowledgePoint) LabTasks() []string {
	out := []string{}
	for task, groups := range labFields {
		for key := range groups {
			if key[1:] == p.Number {
				out = append(out, task)
				break
			}
		}
	}
	slices.Sort(out)
	return out
}

func indexAssignments(points map[string]string) {
	for i, row := range []string{
		"1.1.1 1.1.2 1.1.3 1.2.1 1.4.2 1.3.2 1.3.2 1.1.2 1.2.3 1.1.2",
		"1.2.3 1.2.3 2.6.1 2.6.2 1.2.3 1.4.3 2.6.1 2.5.4 1.x.3 1.3.4",
		"3.4.2 3.5.2 3.5.2 3.5.1 3.5.7 3.4.1 3.8.1 3.8.2 3.2.1 3.3.1",
		"4.1.1 4.1.4 1.3.1 4.2.2 4.2.2 4.2.4 4.2.8 4.1.4 4.x.1 4.3.2",
	} {
		for j, n := range strings.Fields(row) {
			points[fmt.Sprintf("hw%d-q%d", i+1, j+1)] = "point:" + n
		}
	}
	for _, item := range StageItems {
		points[item.Question.ID] = item.Point.ID()
		if item.Followup != nil {
			points[item.Followup.ID] = item.Point.ID()
		}
	}
	for _, p := range pointsByID {
		for _, q := range pointDrills(p.KnowledgePoint, 0) {
			points[q.ID] = p.ID()
		}
	}
	for _, key := range []string{"trace", "determinant", "output", "derivative"} {
		points["supp-state-"+key] = "point:4.x.3"
	}
}
