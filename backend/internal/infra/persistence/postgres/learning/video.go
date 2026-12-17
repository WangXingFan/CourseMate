package learning

import (
	"context"
	"encoding/json"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func decodeVideo(row models.LearningVideoProgress) (domain.VideoProgress, error) {
	v := domain.VideoProgress{PositionMS: row.PositionMS}
	err := json.Unmarshal([]byte(row.Ranges), &v.Ranges)
	return v, err
}

func (r *Repo) VideoProgress(ctx context.Context, users []uint, lessonID string) (map[uint]domain.VideoProgress, error) {
	out := make(map[uint]domain.VideoProgress, len(users))
	if len(users) == 0 {
		return out, nil
	}
	var rows []models.LearningVideoProgress
	if err := r.db.WithContext(ctx).Where("lesson_id = ? AND user_id IN ?", lessonID, users).Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, row := range rows {
		v, err := decodeVideo(row)
		if err != nil {
			return nil, err
		}
		out[row.UserID] = v
	}
	return out, nil
}

func (r *Repo) SaveVideoProgress(ctx context.Context, user uint, lessonID string, next domain.VideoProgress) (domain.VideoProgress, error) {
	var merged domain.VideoProgress
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		row := models.LearningVideoProgress{UserID: user, LessonID: lessonID, Ranges: "[]"}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&row).Error; err != nil {
			return err
		}
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("user_id = ? AND lesson_id = ?", user, lessonID).First(&row).Error; err != nil {
			return err
		}
		current, err := decodeVideo(row)
		if err != nil {
			return err
		}
		current.Merge(next)
		merged = current
		payload, err := json.Marshal(current.Ranges)
		if err != nil {
			return err
		}
		return tx.Model(&row).Updates(map[string]any{"position_ms": current.PositionMS, "ranges": string(payload)}).Error
	})
	return merged, err
}
