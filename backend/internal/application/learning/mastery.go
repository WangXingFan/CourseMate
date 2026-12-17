package learning

import (
	"context"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"strings"
)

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
	edits, err := repository.QuestionEdits(ctx, s.bank, "quick", "review", "preview", "in_class", "after_class")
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
	profiles := map[uint]domain.MasteryProfile{}
	for _, user := range users {
		profiles[user] = domain.BuildMastery(byUser[user], now, period)
	}
	return profiles, nil
}
