package classroom

import (
	"strings"
	"time"
	"unicode/utf8"
)

// The first member is the leader. Plans contain public student IDs only.
type GroupPlan struct {
	Name   string
	Groups [][]string
}

type DiscussionMember struct {
	ID, Name string
}

type Discussion struct {
	ID                        string
	ClassroomID               uint
	Title, Topic, Phase, Mode string
	Blind, Share, Graded      bool
	PeerGrading, GroupGrading bool
	TeacherWeight             int
	Deadline                  time.Time
	Groups                    [][]DiscussionMember
}

type DiscussionPost struct {
	ID, DiscussionID, Kind, Author, Target, Text string
	Group                                        int
	Score                                        *int
	CreatedAt                                    time.Time
}

func DiscussionGroups(groups [][]string, roster []Student, full bool) ([][]DiscussionMember, bool) {
	available := make(map[string]string, len(roster))
	for _, student := range roster {
		name := strings.TrimSpace(student.DisplayName)
		if name == "" {
			name = student.Username
		}
		available[student.PublicID] = name
	}
	result := make([][]DiscussionMember, len(groups))
	for i, ids := range groups {
		if len(ids) == 0 {
			return nil, false
		}
		for _, id := range ids {
			name, ok := available[id]
			if !ok || id == "" {
				return nil, false
			}
			result[i] = append(result[i], DiscussionMember{ID: id, Name: name})
			delete(available, id)
		}
	}
	return result, len(groups) > 0 && (!full || len(available) == 0)
}

func (d Discussion) Valid(now time.Time) bool {
	return strings.TrimSpace(d.Title) != "" && utf8.RuneCountInString(d.Title) <= 160 &&
		utf8.RuneCountInString(d.Topic) <= 1200 && d.Deadline.After(now) &&
		(d.Phase == "in_class" || d.Phase == "after_class") &&
		(d.Mode == "individual" || d.Mode == "group" || d.Mode == "both" || d.Mode == "members") &&
		(d.Mode != "individual" || len(d.Groups) == 1) && (!d.Share || d.NeedsConclusion()) &&
		(!d.PeerGrading || d.Share && len(d.Groups) > 1) &&
		(!d.GroupGrading || d.NeedsConclusion()) &&
		(!d.PeerGrading || !d.GroupGrading || d.TeacherWeight > 0 && d.TeacherWeight < 100) &&
		(!d.Blind || d.Mode != "group")
}

func (d Discussion) NeedsConclusion() bool { return d.Mode == "group" || d.Mode == "both" }

func (d Discussion) GroupOf(id string) int {
	for i, group := range d.Groups {
		for _, member := range group {
			if member.ID == id {
				return i + 1
			}
		}
	}
	return 0
}

type DiscussionProgress struct {
	Opinion, Conclusion, TargetConclusion bool
}

func (d Discussion) Progress(id string, group int, posts []DiscussionPost) DiscussionProgress {
	var progress DiscussionProgress
	for _, p := range posts {
		if p.Group != group {
			continue
		}
		if p.Kind == "conclusion" {
			progress.Conclusion = true
		}
		if p.Author == id && p.Kind == "opinion" {
			progress.Opinion = true
		}
	}
	return progress
}

func (d Discussion) Complete(progress DiscussionProgress) bool {
	return (d.Mode == "group" || progress.Opinion) && (!d.NeedsConclusion() || progress.Conclusion)
}

func (d Discussion) StudentView(id string, group int, posts []DiscussionPost) (Discussion, []DiscussionPost) {
	state := d.Progress(id, group, posts)
	visible := make([]DiscussionPost, 0)
	for _, p := range posts {
		if p.Kind == "review" {
			if p.Target == id {
				visible = append(visible, p)
			}
			continue
		}
		if d.Blind && !state.Opinion {
			continue
		}
		if p.Kind == "peer_review" {
			if p.Author == id {
				visible = append(visible, p)
			} else if p.Group == group {
				p.Author = ""
				visible = append(visible, p)
			}
			continue
		}
		if p.Kind == "group_review" {
			if p.Group == group {
				visible = append(visible, p)
			}
			continue
		}
		if p.Group == group {
			visible = append(visible, p)
		} else if p.Kind == "conclusion" && d.Share && state.Conclusion {
			p.Author = ""
			visible = append(visible, p)
		}
	}
	d.Groups = [][]DiscussionMember{d.Groups[group-1]}
	return d, visible
}

func (d Discussion) Accepts(p DiscussionPost, teacher bool, state DiscussionProgress) bool {
	if p.Group < 1 || p.Group > len(d.Groups) || utf8.RuneCountInString(p.Text) > 2000 {
		return false
	}
	if teacher && p.Kind == "review" {
		return d.GroupOf(p.Target) == p.Group && (p.Text != "" || p.Score != nil) &&
			(p.Score == nil || (d.Graded && *p.Score >= 0 && *p.Score <= 100))
	}
	if p.Kind == "peer_review" || p.Kind == "group_review" {
		if p.Target != "" || p.Score == nil || *p.Score < 0 || *p.Score > 100 || !state.TargetConclusion {
			return false
		}
		if p.Kind == "group_review" {
			return teacher && d.GroupGrading
		}
		group := d.GroupOf(p.Author)
		return !teacher && d.PeerGrading && d.Share && group > 0 && group != p.Group &&
			state.Conclusion && (!d.Blind || state.Opinion)
	}
	if p.Text == "" || p.Score != nil || p.Target != "" {
		return false
	}
	if teacher {
		return p.Kind == "comment"
	}
	if d.GroupOf(p.Author) != p.Group {
		return false
	}
	if p.Kind == "opinion" {
		return d.Mode != "group" && !state.Opinion
	}
	if d.Blind && !state.Opinion {
		return false
	}
	return p.Kind == "reply" || (p.Kind == "conclusion" && d.NeedsConclusion() && !state.Conclusion)
}

type DiscussionGrade struct {
	PeerCount    int
	PeerAverage  *float64
	TeacherScore *int
	Total        *float64
}

// A missing source leaves the combined grade pending. Zero is a valid mark.
func (d Discussion) Grade(group int, posts []DiscussionPost) *DiscussionGrade {
	if !d.PeerGrading && !d.GroupGrading {
		return nil
	}
	g := &DiscussionGrade{}
	sum := 0
	for _, p := range posts {
		if p.Group != group || p.Score == nil {
			continue
		}
		switch p.Kind {
		case "peer_review":
			g.PeerCount++
			sum += *p.Score
		case "group_review":
			g.TeacherScore = p.Score
		}
	}
	if g.PeerCount > 0 {
		avg := float64(sum) / float64(g.PeerCount)
		g.PeerAverage = &avg
	}
	if d.PeerGrading && g.PeerAverage == nil || d.GroupGrading && g.TeacherScore == nil {
		return g
	}
	total := 0.0
	if d.PeerGrading {
		total += *g.PeerAverage * float64(100-d.TeacherWeight)
	}
	if d.GroupGrading {
		total += float64(*g.TeacherScore * d.TeacherWeight)
	}
	total /= 100
	g.Total = &total
	return g
}
