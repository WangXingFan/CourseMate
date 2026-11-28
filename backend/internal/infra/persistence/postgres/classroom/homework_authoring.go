package classroom

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
)

func (r *Repo) TeacherQuestions(ctx context.Context, teacher uint) ([]domain.HomeworkQuestion, error) {
	var rows []models.TeacherHomeworkQuestion
	if err := r.db.WithContext(ctx).Where("teacher_id = ?", teacher).Order("updated_at DESC, id DESC").Find(&rows).Error; err != nil {
		return nil, err
	}
	items := make([]domain.HomeworkQuestion, 0, len(rows))
	for _, row := range rows {
		var q domain.HomeworkQuestion
		if err := json.Unmarshal([]byte(row.Payload), &q); err != nil {
			return nil, fmt.Errorf("teacher question %s: %w", row.ID, err)
		}
		items = append(items, q)
	}
	return items, nil
}
func (r *Repo) SaveTeacherQuestion(ctx context.Context, teacher uint, question domain.HomeworkQuestion, create bool) error {
	payload, err := json.Marshal(question)
	if err != nil {
		return err
	}
	db := r.db.WithContext(ctx)
	if create {
		return db.Create(&models.TeacherHomeworkQuestion{ID: question.ID, TeacherID: teacher, Payload: string(payload)}).Error
	}
	result := db.Model(&models.TeacherHomeworkQuestion{}).Where("id = ? AND teacher_id = ?", question.ID, teacher).Updates(map[string]any{"payload": string(payload), "updated_at": time.Now().UTC()})
	if result.Error == nil && result.RowsAffected == 0 {
		return repository.ErrNotFound
	}
	return result.Error
}
func (r *Repo) TeacherPapers(ctx context.Context, teacher uint) ([]domain.HomeworkPaper, error) {
	var rows []models.TeacherHomeworkPaper
	if err := r.db.WithContext(ctx).Where("teacher_id = ?", teacher).Order("updated_at DESC, id DESC").Find(&rows).Error; err != nil {
		return nil, err
	}
	items := make([]domain.HomeworkPaper, 0, len(rows))
	for _, row := range rows {
		var p domain.HomeworkPaper
		if err := json.Unmarshal([]byte(row.Payload), &p); err != nil {
			return nil, fmt.Errorf("teacher paper %s: %w", row.ID, err)
		}
		items = append(items, p)
	}
	return items, nil
}
func (r *Repo) SaveTeacherPaper(ctx context.Context, teacher uint, paper domain.HomeworkPaper, create bool) error {
	payload, err := json.Marshal(paper)
	if err != nil {
		return err
	}
	db := r.db.WithContext(ctx)
	if create {
		return db.Create(&models.TeacherHomeworkPaper{ID: paper.ID, TeacherID: teacher, Payload: string(payload)}).Error
	}
	result := db.Model(&models.TeacherHomeworkPaper{}).Where("id = ? AND teacher_id = ?", paper.ID, teacher).Updates(map[string]any{"payload": string(payload), "updated_at": time.Now().UTC()})
	if result.Error == nil && result.RowsAffected == 0 {
		return repository.ErrNotFound
	}
	return result.Error
}
func (r *Repo) DeleteTeacherMaterial(ctx context.Context, teacher uint, id string, paper bool) error {
	db := r.db.WithContext(ctx).Where("id = ? AND teacher_id = ?", id, teacher)
	if paper {
		return db.Delete(&models.TeacherHomeworkPaper{}).Error
	}
	return db.Delete(&models.TeacherHomeworkQuestion{}).Error
}
