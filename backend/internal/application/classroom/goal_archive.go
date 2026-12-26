package classroom

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
)

const goalArchiveKind = "goal-archive"

// Bump when the evidence selection, denominators or bands change. An archive
// keeps the calculated results as well as the records used to explain them.
const GoalStatisticsVersion = "signals-goals-v1"

type GoalArchiveHeader struct {
	ID, ClassroomID, ClassroomName, Term, Title, Rules string
	CreatedAt                                          time.Time
	Period                                             learning.MasteryPeriod
	Roster                                             int
}

type PointStatistics struct {
	Number, Title                                 string
	Average, Aggregate, Knowledge, Skill, Quality *float64
	Graded, Lost                                  int
	Bands                                         [5]int
	Weekly                                        map[string]float64
}

type ArchivedStudent struct {
	ID, Name, Username string
	Attainment         learning.Attainment
	Evidence           []learning.GoalEvidence
	Rates              map[string]float64
}

type GoalArchive struct {
	Header     GoalArchiveHeader
	Weights    learning.GoalWeights
	Attainment learning.Attainment
	Points     []PointStatistics
	Students   []ArchivedStudent
	Practices  []TeachingPractice
}

func (s *Service) SaveGoalArchive(ctx context.Context, actor uint, snapshot *GoalArchive) error {
	header := &snapshot.Header
	class, err := s.owned(ctx, actor, header.ClassroomID)
	if err != nil {
		return err
	}
	header.Term, header.Title = strings.TrimSpace(header.Term), strings.TrimSpace(header.Title)
	if header.Term == "" || utf8.RuneCountInString(header.Term) > 64 || header.Title == "" || utf8.RuneCountInString(header.Title) > 120 {
		return ErrInvalid
	}
	if snapshot.Attainment.Covered == 0 {
		return ErrArchiveEmpty
	}
	header.ID, header.CreatedAt = uuid.NewString(), time.Now().UTC()
	header.Rules, header.Roster = GoalStatisticsVersion, len(snapshot.Students)
	data, err := json.Marshal(snapshot)
	if err != nil {
		return err
	}
	return s.goalDocuments.SaveDocument(ctx, repository.TeachingDocument{ID: header.ID, Kind: goalArchiveKind,
		ClassroomID: class.ID, TeacherID: actor, Data: string(data)})
}

func (s *Service) GoalArchives(ctx context.Context, actor uint, id string) ([]GoalArchiveHeader, error) {
	class, err := s.readable(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	rows, err := s.goalDocuments.Documents(ctx, goalArchiveKind, 0, class.ID)
	if err != nil {
		return nil, err
	}
	headers := make([]GoalArchiveHeader, 0, len(rows))
	for _, row := range rows {
		var record struct{ Header GoalArchiveHeader }
		if err := json.Unmarshal([]byte(row.Data), &record); err != nil {
			return nil, err
		}
		headers = append(headers, record.Header)
	}
	return headers, nil
}

func (s *Service) GoalArchive(ctx context.Context, actor uint, id, archiveID string) (*GoalArchive, error) {
	class, err := s.readable(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	record, err := s.goalDocuments.Document(ctx, archiveID)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if record.Kind != goalArchiveKind || record.ClassroomID != class.ID {
		return nil, ErrNotFound
	}
	var archive GoalArchive
	if err := json.Unmarshal([]byte(record.Data), &archive); err != nil {
		return nil, err
	}
	return &archive, nil
}
