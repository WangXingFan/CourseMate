package classroom

import (
	"math/big"
	"strconv"
	"strings"
	"unicode/utf8"
)

// Teacher-authored questions use the existing homework representation and
// grader. Numeric questions are single blanks with an exact rational answer.
func ValidAuthoredQuestion(q HomeworkQuestion) bool {
	if strings.TrimSpace(q.Prompt) == "" || utf8.RuneCountInString(q.Prompt) > 6000 || utf8.RuneCountInString(q.Explanation) > 6000 || len(q.Accepted) != 1 || len(q.Accepted[0]) != 1 {
		return false
	}
	if q.PointID != "" || q.Goal != "" || q.Difficulty != "" {
		if q.PointID == "" || q.Mapping().PointID != q.PointID ||
			(q.Goal != "knowledge" && q.Goal != "skill" && q.Goal != "quality") ||
			(q.Difficulty != "easy" && q.Difficulty != "medium" && q.Difficulty != "applied") {
			return false
		}
	}
	answer := q.Accepted[0][0]
	if len(answer) > 200 {
		return false
	}
	switch q.Kind {
	case "single":
		if len(q.Options) < 2 || len(q.Options) > 8 {
			return false
		}
		for _, option := range q.Options {
			if strings.TrimSpace(option) == "" || utf8.RuneCountInString(option) > 2000 {
				return false
			}
		}
		i, err := strconv.Atoi(answer)
		return err == nil && i >= 0 && i < len(q.Options)
	case "blank":
		_, ok := new(big.Rat).SetString(normalizeHomeworkAnswer(answer))
		return len(q.Options) == 0 && ok
	}
	return false
}
