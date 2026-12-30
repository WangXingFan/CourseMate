package classroom

import (
	"context"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

func (r *Repo) studentMessages(ctx context.Context, student uint) *gorm.DB {
	// Exclude old grade and lab comment notifications before counting and paging.
	return r.db.WithContext(ctx).Model(&models.TeachingMessage{}).Where("student_id = ?", student).
		Where("kind NOT IN (?, ?)", "score_changed", "lab_comment_updated").
		Where("target_kind <> 'homework' OR target_id NOT IN (SELECT public_id FROM classroom_homeworks h JOIN classroom_archived_students a ON a.classroom_id = h.classroom_id WHERE a.student_id = ?)", student)
}

func (r *Repo) ListTeachingMessages(ctx context.Context, student uint, unread bool, offset int) ([]domain.TeachingMessage, int64, error) {
	query := r.studentMessages(ctx, student)
	var count int64
	if err := query.Session(&gorm.Session{}).Where("read_at IS NULL").Count(&count).Error; err != nil {
		return nil, 0, err
	}
	if unread {
		query = query.Where("read_at IS NULL")
	}
	var rows []models.TeachingMessage
	if err := query.Order("created_at DESC, id DESC").Limit(30).Offset(offset).Find(&rows).Error; err != nil {
		return nil, 0, err
	}
	items := make([]domain.TeachingMessage, 0, len(rows))
	for _, row := range rows {
		items = append(items, domain.TeachingMessage(row))
	}
	return items, count, nil
}

func (r *Repo) ReadTeachingMessage(ctx context.Context, student uint, id string) error {
	var row models.TeachingMessage
	if err := r.studentMessages(ctx, student).Where("id = ?", id).First(&row).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return repository.ErrNotFound
		}
		return err
	}
	return r.db.WithContext(ctx).Model(&models.TeachingMessage{}).Where("id = ? AND student_id = ? AND read_at IS NULL", id, student).Update("read_at", time.Now().UTC()).Error
}

// Called inside the same transaction as the homework change. Recipient rules
// use the pre-change deadline, so a later enrolment never receives old work.
func notifyHomework(tx *gorm.DB, before domain.Homework, kind string, studentID uint, deadline time.Time, at time.Time) error {
	var roster []models.ClassroomStudent
	if err := tx.Where("classroom_id = ?", before.ClassroomID).Find(&roster).Error; err != nil {
		return err
	}
	var submissions []models.ClassroomHomeworkSubmission
	if err := tx.Where("homework_id = ?", before.ID).Find(&submissions).Error; err != nil {
		return err
	}
	submitted := map[uint]bool{}
	for _, sub := range submissions {
		submitted[sub.StudentID] = true
	}
	for _, student := range roster {
		if studentID != 0 && student.StudentID != studentID {
			continue
		}
		if !before.AppliesTo(student.CreatedAt) && !submitted[student.StudentID] {
			continue
		}
		if kind == "deadline_changed" || kind == "makeup_opened" {
			if submitted[student.StudentID] || !deadline.After(before.StudentDeadline(student.StudentID)) {
				continue
			}
		}
		if err := tx.Create(&models.TeachingMessage{ID: uuid.NewString(), StudentID: student.StudentID, Kind: kind, TargetKind: "homework", TargetID: before.PublicID, Title: before.Title, CreatedAt: at}).Error; err != nil {
			return err
		}
	}
	return nil
}
