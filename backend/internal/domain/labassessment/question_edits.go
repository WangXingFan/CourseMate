package labassessment

import (
	"fmt"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"math"
)

// Apply edits to a newly generated paper before it becomes an attempt snapshot.
// Field IDs and the randomized order of concept choices stay server-owned.
func (p *Paper) ApplyEdits(edits learning.BankEdits, checkpoint int) {
	if len(edits) == 0 {
		return
	}
	id := fmt.Sprintf("%s-version-%02d", p.TaskID, p.Variant+1)
	if checkpoint > 0 {
		id = fmt.Sprintf("%s-checkpoint-%d", p.TaskID, checkpoint)
	}
	q, edited := edits[id]
	if edited {
		p.Prompt, p.Formula, p.Explanation = q.Prompt, q.Formula, q.Explanation
	}
	for i := range p.Fields {
		f := &p.Fields[i]
		if f.ID == "C1" || f.ID == "C2" {
			index := int(f.ID[1] - '1')
			concept, ok := edits[fmt.Sprintf("%s-concept-%d-%d", p.TaskID, index+1, p.Variant%2+1)]
			if !ok {
				continue
			}
			part := concept.Parts[0]
			correct := part.Choice()
			others := append([]string{}, part.Options[:correct]...)
			others = append(others, part.Options[correct+1:]...)
			*f = choice(f.ID, concept.Prompt, f.Points, part.Options[correct], others, p.Variant*17+index+9)
			f.Explanation = concept.Explanation
			continue
		}
		// Earlier checkpoint edits cover only the original fields.
		if !edited || (checkpoint > 0 && i >= len(q.Parts)) {
			continue
		}
		part := q.Parts[i]
		f.Label, f.Expected = part.Label, part.Expected
		f.Explanation = part.Explanation
		if f.Explanation == "" {
			f.Explanation = q.Explanation
		}
		if p.TaskID == "L3-3" && f.Unit == "Hz" && part.Unit == "rad/s" && (f.ID == "zeroImag" || f.ID == "poleImag") {
			// Teacher edits saved before the Hz change still contain angular values.
			f.Expected /= 2 * math.Pi
			f.Label += "对应频率"
			f.Explanation = "按工作台的 Hz 坐标填写，正虚部对应频率为 Im(s)/(2π)。"
		}
		if f.Kind == "choice" {
			for j, text := range part.Options {
				f.Options[j].Label = text
			}
			f.Answer = f.Options[part.Choice()].ID
		}
	}
}

func EditedCheckpoints(task, version string, edits learning.BankEdits) []Checkpoint {
	points := CheckpointsFor(task, version)
	for i := range points {
		points[i].Paper.ApplyEdits(edits, i+1)
	}
	return points
}
