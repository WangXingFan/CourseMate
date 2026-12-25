package learning

import (
	"context"
	"encoding/json"
	"errors"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"strings"
	"time"
)

type goalReader interface {
	GoalEvidence(context.Context, []uint, uint, time.Time) ([]domain.GoalEvidence, error)
}

func (s *Service) SetGoals(docs repository.TeachingRepository, scores goalReader) {
	s.goalDocuments = docs
	s.goalScores = scores
}
func (s *Service) GoalWeights(ctx context.Context, classID uint) (domain.GoalWeights, error) {
	w := domain.DefaultWeights()
	if s.goalDocuments == nil || classID == 0 {
		return w, nil
	}
	doc, err := s.goalDocuments.Document(ctx, domain.WeightKey(classID))
	if errors.Is(err, repository.ErrNotFound) {
		return w, nil
	}
	if err != nil {
		return w, err
	}
	if err = json.Unmarshal([]byte(doc.Data), &w); err != nil {
		return w, err
	}
	w.Version = doc.Version
	return w, nil
}
func (s *Service) Mastery(ctx context.Context, userID uint, period domain.MasteryPeriod) (domain.MasteryProfile, error) {
	if userID == 0 {
		return domain.MasteryProfile{}, ErrInvalid
	}
	profiles, err := s.MasteryProfiles(ctx, []uint{userID}, 0, period)
	return profiles[userID], err
}

// The classroom service authorizes the current roster before requesting this
// bulk read, so report size does not cause one database query per student.
func (s *Service) MasteryProfiles(ctx context.Context, users []uint, classroomID uint, period domain.MasteryPeriod) (map[uint]domain.MasteryProfile, error) {
	repo, ok := s.repo.(repository.LearningMasteryRepository)
	if !ok {
		return nil, ErrInvalid
	}
	now := s.now().UTC()
	evidence, err := repo.MasteryEvidence(ctx, users, classroomID, period)
	if err != nil {
		return nil, err
	}
	edits, err := repository.QuestionEdits(ctx, s.bank, "quick", "review", "practice", "preview", "in_class", "after_class")
	if err != nil {
		return nil, err
	}
	byUser := map[uint][]domain.MasteryEvidence{}
	for _, item := range evidence {
		if item.Source == "course" || item.Source == "practice" || item.Source == "review" {
			_, id, _ := strings.Cut(item.QuestionID, ":")
			if q, ok := edits.Localized(id, "zh-CN"); ok {
				item.Prompt = q.Prompt
			}
		}
		byUser[item.UserID] = append(byUser[item.UserID], item)
	}
	scope := classroomID
	if scope == 0 && s.goalDocuments != nil && len(users) == 1 {
		scope, err = s.goalDocuments.StudentClassroom(ctx, users[0])
		if err != nil && !errors.Is(err, repository.ErrNotFound) {
			return nil, err
		}
	}
	weights, err := s.GoalWeights(ctx, scope)
	if err != nil {
		return nil, err
	}
	formal := map[uint][]domain.GoalEvidence{}
	if scope != 0 && s.goalScores != nil {
		rows, err := s.goalScores.GoalEvidence(ctx, users, scope, now)
		if err != nil {
			return nil, err
		}
		for _, row := range rows {
			formal[row.UserID] = append(formal[row.UserID], row)
		}
	}
	profiles := map[uint]domain.MasteryProfile{}
	for _, user := range users {
		profile := domain.BuildMastery(byUser[user], now, period)
		profile.ApplyGoals(formal[user], weights, now, period)
		profiles[user] = profile
	}
	return profiles, nil
}
