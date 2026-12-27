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
)

func (r *Repo) SetSurveyOpen(ctx context.Context, classroomID uint, surveyID string, open bool) error {
	row := models.ClassroomSurvey{ClassroomID: classroomID, SurveyID: surveyID, Open: open}
	db := r.db.WithContext(ctx)
	if !open {
		result := db.Model(&row).Update("open", false)
		if result.Error == nil && result.RowsAffected == 0 {
			return repository.ErrNotFound
		}
		return dberror.Translate(result.Error)
	}
	return dberror.Translate(db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "classroom_id"}, {Name: "survey_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"open"}),
	}).Create(&row).Error)
}

func (r *Repo) SurveyStatus(ctx context.Context, classroomID uint, surveyID string) (string, error) {
	var row models.ClassroomSurvey
	err := r.db.WithContext(ctx).Where("classroom_id = ? AND survey_id = ?", classroomID, surveyID).First(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return "draft", nil
	}
	if err != nil {
		return "", dberror.Translate(err)
	}
	if row.Open {
		return "open", nil
	}
	return "closed", nil
}

func (r *Repo) SurveySubmissions(ctx context.Context, classroomID uint, surveyID string, studentID uint) (map[uint]domain.SurveySubmission, error) {
	query := r.db.WithContext(ctx).Where("classroom_id = ? AND survey_id = ?", classroomID, surveyID)
	if studentID != 0 {
		query = query.Where("student_id = ?", studentID)
	}
	var rows []models.ClassroomSurveySubmission
	if err := query.Find(&rows).Error; err != nil {
		return nil, dberror.Translate(err)
	}
	items := make(map[uint]domain.SurveySubmission, len(rows))
	for _, row := range rows {
		item := domain.SurveySubmission{StudentID: row.StudentID, SubmittedAt: row.SubmittedAt}
		if err := json.Unmarshal([]byte(row.Answers), &item.Answers); err != nil {
			return nil, fmt.Errorf("survey %s classroom %d student %d: %w", surveyID, classroomID, row.StudentID, err)
		}
		items[row.StudentID] = item
	}
	return items, nil
}

func (r *Repo) CreateSurveySubmission(ctx context.Context, classroomID uint, surveyID string, submission domain.SurveySubmission) error {
	answers, err := json.Marshal(submission.Answers)
	if err != nil {
		return err
	}
	return dberror.Translate(r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var survey models.ClassroomSurvey
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("classroom_id = ? AND survey_id = ? AND open = ?", classroomID, surveyID, true).First(&survey).Error; err != nil {
			return err
		}
		var member models.ClassroomStudent
		if err := tx.Where("classroom_id = ? AND student_id = ?", classroomID, submission.StudentID).First(&member).Error; err != nil {
			return err
		}
		return tx.Create(&models.ClassroomSurveySubmission{
			ClassroomID: classroomID, SurveyID: surveyID, StudentID: submission.StudentID,
			Answers: string(answers), SubmittedAt: submission.SubmittedAt,
		}).Error
	}))
}
