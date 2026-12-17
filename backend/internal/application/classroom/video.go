package classroom

import (
	"context"
	"errors"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

type videoReader interface {
	VideoProgress(context.Context, []uint, string) (map[uint]domain.VideoProgress, error)
}

func (s *Service) SetVideoReader(reader videoReader) { s.videos = reader }

type VideoStudent struct {
	ID, Name, Username string
	WatchedMS          int
	Completed          bool
}

func (s *Service) VideoReport(ctx context.Context, actor uint, classroomID, lessonID string) ([]VideoStudent, error) {
	students, err := s.Students(ctx, actor, classroomID)
	if err != nil {
		return nil, err
	}
	duration := domain.VideoDurationMS(lessonID)
	if duration <= 0 {
		return nil, ErrInvalid
	}
	if s.videos == nil {
		return nil, errors.New("video progress reader not configured")
	}
	ids := make([]uint, 0, len(students))
	for _, student := range students {
		ids = append(ids, student.ID)
	}
	progress, err := s.videos.VideoProgress(ctx, ids, lessonID)
	if err != nil {
		return nil, err
	}
	rows := make([]VideoStudent, 0, len(students))
	for _, student := range students {
		item := progress[student.ID]
		rows = append(rows, VideoStudent{ID: student.PublicID, Name: student.DisplayName, Username: student.Username, WatchedMS: item.WatchedMS(), Completed: item.Completed(duration)})
	}
	return rows, nil
}
