package classroom

import (
	"context"
	"time"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/dberror"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func (r *Repo) SetClassroomArchived(ctx context.Context, id string, teacher uint, archived bool) error {
	return dberror.Translate(r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var c models.Classroom
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("public_id = ? AND teacher_id = ?", id, teacher).First(&c).Error; err != nil {
			return err
		}
		if (c.ArchivedAt != nil) == archived {
			return nil
		}

		// The active roster's primary key rejects restores that would displace a new class.
		from, to := "classroom_students", "classroom_archived_students"
		var at *time.Time
		if archived {
			now := time.Now().UTC()
			at = &now
		} else {
			from, to = to, from
		}
		if err := tx.Exec("INSERT INTO "+to+" (classroom_id, student_id, created_at) "+
			"SELECT classroom_id, student_id, created_at FROM "+from+" WHERE classroom_id = ?", c.ID).Error; err != nil {
			return err
		}
		if err := tx.Exec("DELETE FROM "+from+" WHERE classroom_id = ?", c.ID).Error; err != nil {
			return err
		}
		return tx.Model(&c).Update("archived_at", at).Error
	}))
}

// IsArchivedStudent leaves never-enrolled accounts and students in a new class
// subject to their normal model permissions.
func (r *Repo) IsArchivedStudent(ctx context.Context, id uint) (bool, error) {
	var count int64
	err := r.db.WithContext(ctx).Model(&models.ArchivedClassroomStudent{}).
		Joins("JOIN identity_users u ON u.id = classroom_archived_students.student_id").
		Where("u.id = ? AND u.role = 'student'", id).
		Where("NOT EXISTS (SELECT 1 FROM classroom_students m WHERE m.student_id = u.id)").
		Count(&count).Error
	return count > 0, err
}
