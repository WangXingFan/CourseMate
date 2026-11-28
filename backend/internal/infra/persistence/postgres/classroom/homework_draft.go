package classroom

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/dberror"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"time"
)

func (r *Repo) HomeworkDraft(ctx context.Context, homework, student uint) (*domain.HomeworkDraft, error) {
	var row models.HomeworkDraft
	err := r.db.WithContext(ctx).Where("homework_id = ? AND student_id = ?", homework, student).First(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	draft := domain.HomeworkDraft{Revision: row.Revision, UpdatedAt: row.UpdatedAt}
	if err := json.Unmarshal([]byte(row.Answers), &draft.Answers); err != nil {
		return nil, fmt.Errorf("decode homework draft %d/%d: %w", homework, student, err)
	}
	return &draft, nil
}

func (r *Repo) SaveHomeworkDraft(ctx context.Context, homework, student uint, draft domain.HomeworkDraft) (*domain.HomeworkDraft, error) {
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var row models.ClassroomHomework
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&row, homework).Error; err != nil {
			return err
		}
		item, err := homeworkFromRow(row)
		if err != nil {
			return err
		}
		now := time.Now().UTC()
		if item.Withdrawn || item.FeedbackAt != nil || now.Before(item.StartsAt) || !now.Before(item.StudentDeadline(student)) {
			return repository.ErrInvalidInput
		}
		var membership models.ClassroomStudent
		if err := tx.Where("classroom_id = ? AND student_id = ?", row.ClassroomID, student).First(&membership).Error; err != nil {
			return err
		}
		if !item.AppliesTo(membership.CreatedAt) {
			return repository.ErrNotFound
		}
		var submitted int64
		if err := tx.Model(&models.ClassroomHomeworkSubmission{}).Where("homework_id = ? AND student_id = ?", homework, student).Count(&submitted).Error; err != nil {
			return err
		}
		if submitted > 0 {
			return repository.ErrInvalidInput
		}
		var previous models.HomeworkDraft
		err = tx.Where("homework_id = ? AND student_id = ?", homework, student).First(&previous).Error
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if previous.Revision != draft.Revision {
			return repository.ErrConflict
		}
		raw, err := json.Marshal(draft.Answers)
		if err != nil {
			return err
		}
		draft.Revision++
		draft.UpdatedAt = now
		return tx.Save(&models.HomeworkDraft{HomeworkID: homework, StudentID: student, Answers: string(raw), Revision: draft.Revision, UpdatedAt: now}).Error
	})
	return &draft, dberror.Translate(err)
}
