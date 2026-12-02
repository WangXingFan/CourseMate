package teaching

import (
	"context"
	"errors"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func document(row models.TeachingDocument) repository.TeachingDocument {
	return repository.TeachingDocument{ID: row.ID, Kind: row.Kind, TeacherID: row.TeacherID, ClassroomID: row.ClassroomID, Version: row.Version, Data: row.Data, UpdatedAt: row.UpdatedAt}
}
func (r *Repo) Document(ctx context.Context, id string) (*repository.TeachingDocument, error) {
	var row models.TeachingDocument
	err := r.db.WithContext(ctx).First(&row, "id = ?", id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, repository.ErrNotFound
	}
	result := document(row)
	return &result, err
}
func (r *Repo) Documents(ctx context.Context, kind string, teacher, class uint) ([]repository.TeachingDocument, error) {
	query := r.db.WithContext(ctx).Where("kind = ?", kind)
	if teacher != 0 {
		query = query.Where("teacher_id = ?", teacher)
	}
	if class != 0 {
		query = query.Where("classroom_id = ?", class)
	}
	var rows []models.TeachingDocument
	if err := query.Order("updated_at DESC").Find(&rows).Error; err != nil {
		return nil, err
	}
	result := []repository.TeachingDocument{}
	for _, row := range rows {
		result = append(result, document(row))
	}
	return result, nil
}
func (r *Repo) SaveDocument(ctx context.Context, item repository.TeachingDocument) error {
	row := models.TeachingDocument{ID: item.ID, Kind: item.Kind, TeacherID: item.TeacherID, ClassroomID: item.ClassroomID, Version: item.Version + 1, Data: item.Data, UpdatedAt: time.Now().UTC()}
	if item.Version == 0 {
		result := r.db.WithContext(ctx).Clauses(clause.OnConflict{DoNothing: true}).Create(&row)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return repository.ErrConflict
		}
		return nil
	}
	query := r.db.WithContext(ctx).Model(&models.TeachingDocument{}).Where("id = ? AND version = ?", item.ID, item.Version).Updates(map[string]any{"data": row.Data, "version": row.Version, "updated_at": row.UpdatedAt})
	if query.Error != nil {
		return query.Error
	}
	if query.RowsAffected != 1 {
		return repository.ErrConflict
	}
	return nil
}
func (r *Repo) Evidence(ctx context.Context, id string) ([]repository.TeachingEvidence, error) {
	var rows []models.TeachingEvidence
	if err := r.db.WithContext(ctx).Where("document_id = ?", id).Order("submitted_at,id").Find(&rows).Error; err != nil {
		return nil, err
	}
	result := []repository.TeachingEvidence{}
	for _, row := range rows {
		result = append(result, repository.TeachingEvidence{Version: row.Version, ID: row.ID, DocumentID: row.DocumentID, UserID: row.UserID, Stage: row.Stage, Data: row.Data, SubmittedAt: row.SubmittedAt})
	}
	return result, nil
}
func (r *Repo) SaveEvidence(ctx context.Context, item repository.TeachingEvidence, grading bool) error {
	row := models.TeachingEvidence{ID: item.ID, DocumentID: item.DocumentID, UserID: item.UserID, Stage: item.Stage, Data: item.Data, SubmittedAt: item.SubmittedAt, UpdatedAt: time.Now().UTC()}
	if grading {
		res := r.db.WithContext(ctx).Model(&models.TeachingEvidence{}).Where("id = ? AND document_id = ? AND user_id = ? AND version = ?", item.ID, item.DocumentID, item.UserID, item.Version).Updates(map[string]any{"data": item.Data, "version": item.Version + 1, "updated_at": row.UpdatedAt})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != 1 {
			return repository.ErrConflict
		}
		return nil
	}
	// Retry with the same payload succeeds; a second answer never replaces the first.
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Phase advancement and first submission serialize on the study document.
		if item.DocumentVersion != 0 {
			var parent models.TeachingDocument
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&parent, "id = ?", item.DocumentID).Error; err != nil {
				return err
			}
			if parent.Version != item.DocumentVersion {
				return repository.ErrConflict
			}
		}
		var existing models.TeachingEvidence
		err := tx.Where("document_id = ? AND user_id = ? AND stage = ?", item.DocumentID, item.UserID, item.Stage).First(&existing).Error
		if err == nil {
			if existing.ID == item.ID && existing.Data == item.Data {
				return nil
			}
			return repository.ErrConflict
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		result := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&row)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return repository.ErrConflict
		}
		return nil
	})
	return err
}
