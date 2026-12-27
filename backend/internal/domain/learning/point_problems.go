package learning

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

// The same relation is used in both directions. In the text, @ stands
// for a known value in the first attempt and an unknown in the retest.
type numericCase struct {
	condition, target string
	evaluate          func(float64) float64
	method            string
}

type decisionCase struct {
	prompt, right, wrong, reason string
}

type conceptCase struct {
	statement string
	correct   bool
	reason    string
}

type problemSet struct {
	// Each pair has an initial question and a retest on the same concept.
	preview       [2]decisionCase
	corePreview   [2]decisionCase
	previewRetest CourseQuestion
	concept       conceptCase
	problems      []numericCase
	decision      decisionCase
}

var chapterProblems = map[byte]map[string]problemSet{
	'1': chapter1Problems, '2': chapter2Problems,
	'3': chapter3Problems, '4': chapter4Problems,
}

func (p KnowledgePoint) problems() problemSet {
	return chapterProblems[p.Number[0]][p.Number]
}

// Rotate the values 2..12 by point and exercise. A saved question ID must
// always produce the same prompt and answer when the bank is rebuilt.
func (p KnowledgePoint) parameter(i int) int {
	seed := 0
	for _, digit := range p.Number {
		if digit != '.' {
			seed = seed*10 + int(digit-'0')
		}
	}
	return 2 + (seed+3*i)%11
}

// Keep the given observation exact for inverse problems such as 1/3 s.
func problemNumber(v float64) string {
	for d := 1; d <= 256; d++ {
		numerator := v * float64(d)
		if math.Abs(numerator-math.Round(numerator)) < 1e-9 {
			if 1000%d == 0 {
				break
			}
			return fmt.Sprintf("%.0f/%d", numerator, d)
		}
	}
	return strconv.FormatFloat(v, 'g', 12, 64)
}

func numericQuestion(prompt, label string, answer float64, why string) CourseQuestion {
	return CourseQuestion{Prompt: prompt, Fields: []CourseField{{ID: "value", Label: label, Expected: answer}}, Explanation: why}
}

func (c numericCase) forward(n int) CourseQuestion {
	v := c.evaluate(float64(n))
	replace := strings.NewReplacer("@", strconv.Itoa(n))
	return numericQuestion(replace.Replace(c.condition+"。求"+c.target+"。"), "结果", v,
		replace.Replace(c.method)+"，结果为 "+problemNumber(v)+"。")
}

func (c numericCase) inverse(n int) CourseQuestion {
	v := problemNumber(c.evaluate(float64(n)))
	prompt := strings.ReplaceAll(c.condition+"。已知"+c.target+"为 "+v+"，求整数 N（2 ≤ N ≤ 12）。", "@", "N")
	why := strings.ReplaceAll(c.method, "@", "N") + "。令结果等于 " + v + "，解得 N = " + strconv.Itoa(n) + "。"
	check := strings.ReplaceAll(c.condition+"，"+c.target+"为 "+v+"。", "@", strconv.Itoa(n))
	why += "代回核对，" + check
	return numericQuestion(prompt, "N", float64(n), why)
}

func (c numericCase) compare(a, b int) CourseQuestion {
	first, second := c.evaluate(float64(a)), c.evaluate(float64(b))
	prompt := fmt.Sprintf("%s。分别取 N=%d 和 N=%d，求「%s」的变化量（后值减前值）。", c.condition, a, b, c.target)
	why := fmt.Sprintf("%s。两次结果依次为 %s、%s，后者减去前者得 %s。", c.method, problemNumber(first), problemNumber(second), problemNumber(second-first))
	return numericQuestion(strings.ReplaceAll(prompt, "@", "N"), "变化量", second-first, strings.ReplaceAll(why, "@", "N"))
}
