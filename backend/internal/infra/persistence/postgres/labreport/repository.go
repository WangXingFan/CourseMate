package labreport

import (
	"context"
	"errors"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"strings"
	"time"
)

type Repo struct{ db *gorm.DB }

func NewRepo(db *gorm.DB) *Repo { return &Repo{db} }

func (r *Repo) Create(ctx context.Context, report domain.Report) (domain.Report, error) {
	row := models.LabReport(report)
	db := r.db.WithContext(ctx)
	if err := db.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "user_id"}, {Name: "fingerprint"}}, DoNothing: true}).Create(&row).Error; err != nil {
		return domain.Report{}, err
	}
	row = models.LabReport{}
	err := db.First(&row, "user_id = ? AND fingerprint = ?", report.UserID, report.Fingerprint).Error
	return domain.Report(row), err
}
func (r *Repo) Get(ctx context.Context, id string) (domain.Report, error) {
	var row models.LabReport
	err := r.db.WithContext(ctx).First(&row, "id = ?", id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		err = domain.ErrNotFound
	}
	return domain.Report(row), err
}
func (r *Repo) List(ctx context.Context, classroom string, owner uint, limit, offset int, filter domain.ListFilter) ([]domain.Report, error) {
	db := r.db.WithContext(ctx).Omit("snapshot")
	if classroom != "" {
		db = db.Where("classroom_id = ?", classroom)
	} else {
		// The server serializes the export source as the first field of the snapshot.
		db = db.Where("user_id = ? AND snapshot NOT LIKE ?", owner, `{"source":"export",%`)
	}
	if filter.Search != "" {
		pattern := "%" + strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(strings.ToLower(filter.Search)) + "%"
		db = db.Where("(LOWER(student_name) LIKE ? ESCAPE '!' OR LOWER(student_number) LIKE ? ESCAPE '!')", pattern, pattern)
	}
	if filter.CourseID != "" {
		db = db.Where("course_id = ?", filter.CourseID)
	}
	if filter.Unreviewed {
		db = db.Where("teacher_comment IS NULL")
	}
	var rows []models.LabReport
	err := db.Order("created_at DESC, id DESC").Limit(limit).Offset(offset).Find(&rows).Error
	result := make([]domain.Report, 0, len(rows))
	for _, row := range rows {
		result = append(result, domain.Report(row))
	}
	return result, err
}
func (r *Repo) Claim(ctx context.Context, id string, now time.Time) (bool, error) {
	result := r.db.WithContext(ctx).Model(&models.LabReport{}).Where("id = ? AND teacher_comment IS NULL AND (status IN ? OR (status = ? AND updated_at < ?))", id, []string{"pending", "failed"}, "generating", now.Add(-2*time.Minute)).Updates(map[string]any{"status": "generating", "failure": "", "updated_at": now})
	return result.RowsAffected == 1, result.Error
}
func (r *Repo) Finish(ctx context.Context, id, model, comment, failure string, now time.Time) error {
	status := "ready"
	if failure != "" {
		status = "failed"
	}
	return r.db.WithContext(ctx).Model(&models.LabReport{}).Where("id = ?", id).Updates(map[string]any{"model": model, "ai_comment": comment, "failure": failure, "status": status, "updated_at": now}).Error
}
func (r *Repo) Comment(ctx context.Context, id string, revision uint64, actor uint, comment string, now time.Time) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var row models.LabReport
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&row, "id = ?", id).Error; err != nil {
			return err
		}
		result := tx.Model(&models.LabReport{}).Where("id = ? AND revision = ?", id, revision).Updates(map[string]any{"teacher_comment": comment, "editor_id": actor, "revision": revision + 1, "updated_at": now})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return domain.ErrConflict
		}
		if row.TeacherComment != nil && *row.TeacherComment == comment {
			return nil
		}
		return tx.Create(&models.TeachingMessage{ID: uuid.NewString(), StudentID: row.UserID, Kind: "lab_comment_updated", TargetKind: "lab_report", TargetID: row.ID, Title: row.Project, CreatedAt: now}).Error
	})
}
