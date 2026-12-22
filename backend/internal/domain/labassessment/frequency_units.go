package labassessment

import (
	"math"
	"strconv"
	"strings"
)

// Attempts already in progress keep their saved grading units. Convert only the
// current question and its answer so students consistently work in Hz.
func (p Paper) UsesLegacyFrequency(field Field) bool {
	return p.TaskID == "L3-3" && field.Unit == "rad/s" && (field.ID == "zeroImag" || field.ID == "poleImag")
}

func (p Paper) QuestionInHz(answer string) (Paper, string) {
	if p.TaskID == "L3-3" {
		p.Prompt = strings.ReplaceAll(p.Prompt, "虚部按 rad/s 填写。", "零点和极点的正虚部均按 Im(s)/(2π) 对应的频率（Hz）填写，与工作台一致。")
	}
	field := p.Fields[0]
	if !p.UsesLegacyFrequency(field) {
		return p, answer
	}
	field.Unit, field.Label = "Hz", field.Label+"对应频率"
	p.Fields = []Field{field}
	if value, ok := parseNumber(answer, "rad/s"); ok {
		answer = strconv.FormatFloat(value/(2*math.Pi), 'g', 12, 64)
	}
	return p, answer
}

func (p Paper) StoredFrequencyAnswer(field Field, answer string) (string, error) {
	if !p.UsesLegacyFrequency(field) || strings.TrimSpace(answer) == "" {
		return answer, nil
	}
	value, ok := parseNumber(answer, "Hz")
	if !ok {
		return "", ErrInvalid
	}
	return strconv.FormatFloat(value*2*math.Pi, 'g', 17, 64), nil
}
