package learning

import (
	"cmp"
	_ "embed"
	"encoding/json"
	"slices"
)

//go:embed content/video-durations.json
var videoJSON []byte

var videoLengths = func() map[string]int {
	var lengths map[string]int
	if err := json.Unmarshal(videoJSON, &lengths); err != nil {
		panic(err)
	}
	return lengths
}()

func VideoDurationMS(lessonID string) int { return videoLengths[lessonID] }

const VideoCompletionPercent = 90

type VideoRange struct{ StartMS, EndMS int }
type VideoProgress struct {
	PositionMS int
	Ranges     []VideoRange
}

func (v VideoProgress) Valid(duration int) bool {
	if duration <= 0 || v.PositionMS < 0 || v.PositionMS > duration || len(v.Ranges) == 0 || len(v.Ranges) > 256 {
		return false
	}
	for _, r := range v.Ranges {
		if r.StartMS < 0 || r.EndMS <= r.StartMS || r.EndMS > duration {
			return false
		}
	}
	return true
}

// Replays and retries never count twice. Seeking changes only the resume point.
func (v *VideoProgress) Merge(next VideoProgress) {
	v.PositionMS = next.PositionMS
	ranges := append(v.Ranges, next.Ranges...)
	slices.SortFunc(ranges, func(a, b VideoRange) int { return cmp.Compare(a.StartMS, b.StartMS) })
	v.Ranges = ranges[:0]
	for _, r := range ranges {
		n := len(v.Ranges)
		if n == 0 || r.StartMS > v.Ranges[n-1].EndMS {
			v.Ranges = append(v.Ranges, r)
		} else {
			v.Ranges[n-1].EndMS = max(v.Ranges[n-1].EndMS, r.EndMS)
		}
	}
}

func (v VideoProgress) WatchedMS() int {
	total := 0
	for _, r := range v.Ranges {
		total += r.EndMS - r.StartMS
	}
	return total
}

func (v VideoProgress) Completed(duration int) bool {
	return duration > 0 && v.WatchedMS()*100 >= duration*VideoCompletionPercent
}
