package classroom

import (
	"fmt"
	"math"
	"strings"
	"unicode/utf8"
)

// GradeAdjustment applies either a signed offset or a multiplier to the current grade.
type GradeAdjustment struct {
	Delta  float64
	Factor float64
	Reason string
}

func (a GradeAdjustment) Valid(maximum float64) bool {
	if strings.TrimSpace(a.Reason) == "" || utf8.RuneCountInString(a.Reason) > 500 {
		return false
	}
	if a.Factor != 0 {
		return a.Delta == 0 && a.Factor > 0 && a.Factor != 1 && !math.IsInf(a.Factor, 0)
	}
	return a.Delta != 0 && math.Abs(a.Delta) <= maximum
}

func (a GradeAdjustment) Apply(score, maximum float64) float64 {
	if a.Factor != 0 {
		score *= a.Factor
	} else {
		score += a.Delta
	}
	return math.Max(0, math.Min(maximum, score))
}

func (a GradeAdjustment) Label() string {
	if a.Factor != 0 {
		return fmt.Sprintf("×%g", a.Factor)
	}
	return fmt.Sprintf("%+g", a.Delta)
}
