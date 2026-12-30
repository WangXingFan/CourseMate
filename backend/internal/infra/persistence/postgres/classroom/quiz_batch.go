package classroom

import (
	"context"
	"errors"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/dberror"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"sort"
	"time"
)

func (r *Repo) CopyQuizzes(ctx context.Context, source string, teacher uint, inputs []domain.Quiz) ([]domain.Quiz, error) {
	items := make([]domain.Quiz, 0, len(inputs))
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Lock destinations in a stable order; deletion and roster changes use these locks too.
		ids := make([]uint, 0, len(inputs))
		for _, input := range inputs {
			ids = append(ids, input.ClassroomID)
		}
		sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })
		for _, id := range ids {
			var class models.Classroom
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ? AND teacher_id = ? AND archived_at IS NULL", id, teacher).First(&class).Error; err != nil {
				return err
			}
		}
		var original models.ClassroomQuiz
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("public_id = ? AND teacher_id = ?", source, teacher).First(&original).Error; err != nil {
			return err
		}
		repo := NewRepo(tx)
		for _, input := range inputs {
			previous, err := repo.GetOwnedQuiz(ctx, input.PublicID, teacher)
			if err == nil {
				items = append(items, *previous)
				continue
			}
			if !errors.Is(err, repository.ErrNotFound) {
				return err
			}
			if input.Purpose == "remediation" {
				var count int64
				if err := tx.Model(&models.ClassroomStudent{}).Where("classroom_id = ? AND student_id IN ?", input.ClassroomID, input.TargetStudentIDs).Count(&count).Error; err != nil {
					return err
				}
				if int(count) != len(input.TargetStudentIDs) {
					return repository.ErrInvalidInput
				}
			}
			item, err := repo.CreateQuiz(ctx, input)
			if err != nil {
				return err
			}
			items = append(items, *item)
		}
		return nil
	})
	return items, dberror.Translate(err)
}

func (r *Repo) UpdateQuizDraft(ctx context.Context, id string, teacher uint, title string, start, deadline *time.Time) error {
	return dberror.Translate(r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var row models.ClassroomQuiz
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("public_id = ? AND teacher_id = ?", id, teacher).First(&row).Error; err != nil {
			return err
		}
		if row.Status != domain.QuizStatusDraft {
			return repository.ErrInvalidInput
		}
		return tx.Model(&row).Updates(map[string]any{"title": title, "starts_at": start, "deadline": deadline}).Error
	}))
}
