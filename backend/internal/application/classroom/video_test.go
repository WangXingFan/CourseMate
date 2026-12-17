package classroom

import (
	"context"
	"errors"
	"testing"

	classroom "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

type videoFixture struct{}

func (videoFixture) VideoProgress(_ context.Context, ids []uint, lesson string) (map[uint]domain.VideoProgress, error) {
	return map[uint]domain.VideoProgress{4: {Ranges: []domain.VideoRange{{EndMS: domain.VideoDurationMS(lesson)}}}}, nil
}
func TestVideoReportUsesClassroomPermissionsAndRoster(t *testing.T) {
	s, r := newClassroomTestService()
	s.SetVideoReader(videoFixture{})
	r.students[10] = []classroom.Student{{ID: 4, PublicID: "first"}, {ID: 6, PublicID: "second"}}
	for _, actor := range []uint{1, 3} {
		rows, err := s.VideoReport(t.Context(), actor, "class_one", "ss-a-6")
		if err != nil || len(rows) != 2 || !rows[0].Completed || rows[1].Completed || rows[1].WatchedMS != 0 {
			t.Fatalf("%+v, %v", rows, err)
		}
	}
	if _, err := s.VideoReport(t.Context(), 2, "class_one", "ss-a-6"); !errors.Is(err, ErrNotFound) {
		t.Fatal(err)
	}
	if _, err := s.VideoReport(t.Context(), 4, "class_one", "ss-a-6"); !errors.Is(err, ErrForbidden) {
		t.Fatal(err)
	}
}
