package classroom

import "testing"

func TestDiscussionGradeSources(t *testing.T) {
	zero, hundred := 0, 100
	posts := []DiscussionPost{
		{Group: 1, Kind: "peer_review", Score: &zero},
		{Group: 1, Kind: "peer_review", Score: &hundred},
		{Group: 1, Kind: "group_review", Score: &zero},
		{Group: 2, Kind: "peer_review", Score: &hundred},
		{Group: 1, Kind: "review", Score: &hundred},
	}
	for _, tt := range []struct {
		name string
		d    Discussion
		want float64
	}{
		{"peers only", Discussion{PeerGrading: true}, 50},
		{"teacher only", Discussion{GroupGrading: true, TeacherWeight: 100}, 0},
		{"combined", Discussion{PeerGrading: true, GroupGrading: true, TeacherWeight: 60}, 20},
	} {
		t.Run(tt.name, func(t *testing.T) {
			grade := tt.d.Grade(1, posts)
			if grade.Total == nil || *grade.Total != tt.want {
				t.Fatalf("grade %+v, want %v", grade, tt.want)
			}
		})
	}
	d := Discussion{PeerGrading: true, GroupGrading: true, TeacherWeight: 60}
	if grade := d.Grade(2, posts); grade.Total != nil || grade.PeerCount != 1 {
		t.Fatalf("missing teacher grade should remain pending: %+v", grade)
	}
}
