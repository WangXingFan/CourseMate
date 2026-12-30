package teaching

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	domainuser "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	userrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type Repo struct{ db *gorm.DB }

func NewRepo(db *gorm.DB) *Repo { return &Repo{db: db} }

func (r *Repo) Classrooms(ctx context.Context, teacher uint) ([]domain.TeachingClassroom, error) {
	q := r.db.WithContext(ctx).Model(&models.Classroom{}).Select("id,name").Where("archived_at IS NULL")
	if teacher != 0 {
		q = q.Where("teacher_id = ?", teacher)
	}
	var records []models.Classroom
	if err := q.Order("id DESC").Find(&records).Error; err != nil {
		return nil, err
	}
	rows := make([]domain.TeachingClassroom, len(records))
	for i, row := range records {
		rows[i] = domain.TeachingClassroom{ID: row.ID, Name: row.Name}
	}
	for i := range rows {
		members, err := r.ClassroomMembers(ctx, rows[i].ID)
		if err != nil {
			return nil, err
		}
		rows[i].Members = []domain.StudyMember{}
		for _, m := range members {
			rows[i].Members = append(rows[i].Members, domain.StudyMember{UserID: m.ID, Number: m.Number, Name: m.Name})
		}
	}
	return rows, nil
}

func (r *Repo) HistoricalCohorts(ctx context.Context, f domain.HistoryFilter) ([]domain.HistoricalCohort, error) {
	query := r.db.WithContext(ctx)
	if f.TeacherID != 0 {
		query = query.Where("teacher_id = ?", f.TeacherID)
	}
	if f.CohortID != 0 {
		query = query.Where("id = ?", f.CohortID)
	}
	if f.Term != "" {
		query = query.Where("term = ?", f.Term)
	}
	if f.BaselineOnly {
		query = query.Where("baseline = ?", true)
	}
	var rows []models.HistoricalCohort
	if err := query.Order("term, name").Find(&rows).Error; err != nil {
		return nil, err
	}
	result := []domain.HistoricalCohort{}
	for _, row := range rows {
		var item domain.HistoricalCohort
		if err := json.Unmarshal([]byte(row.Data), &item); err != nil {
			return nil, fmt.Errorf("historical cohort %d: %w", row.ID, err)
		}
		item.ID = row.ID
		item.TeacherID = row.TeacherID
		item.ImportedAt = row.ImportedAt
		item.Students = []domain.HistoricalStudent{}
		eq := r.db.WithContext(ctx).Where("cohort_id = ?", row.ID)
		if f.Query != "" {
			eq = eq.Where("student_number = ? OR name LIKE ?", f.Query, "%"+f.Query+"%")
		}
		var enrollments []models.HistoricalEnrollment
		if err := eq.Order("student_number, id").Find(&enrollments).Error; err != nil {
			return nil, err
		}
		for _, enrollment := range enrollments {
			var student domain.HistoricalStudent
			if err := json.Unmarshal([]byte(enrollment.Data), &student); err != nil {
				return nil, fmt.Errorf("historical enrollment %d: %w", enrollment.ID, err)
			}
			student.ID = enrollment.ID
			student.UserID = enrollment.UserID
			student.CohortID = item.ID
			student.CohortName = item.Name
			student.Term = item.Term
			item.Students = append(item.Students, student)
		}
		result = append(result, item)
	}
	return result, nil
}

func (r *Repo) ImportHistoricalCohort(ctx context.Context, source domain.HistoricalCohort, password string) (*domain.ImportSummary, error) {
	report := &domain.ImportSummary{SourceFile: source.SourceFile, CohortName: source.Name, Term: source.Term, Students: len(source.Students), Warnings: []string{}}
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var owner models.User
		if err := tx.Where("id = ? AND role IN ?", source.TeacherID, []string{"teacher", "admin", "superadmin"}).First(&owner).Error; err != nil {
			return fmt.Errorf("import teacher: %w", err)
		}
		students := source.Students
		source.Students = nil
		payload, err := json.Marshal(source)
		if err != nil {
			return err
		}
		row := models.HistoricalCohort{SourceID: source.SourceID, Term: source.Term, Name: source.Name, TeacherID: source.TeacherID,
			Baseline: source.Baseline, Fingerprint: source.Fingerprint, Data: string(payload), ImportedAt: time.Now().UTC()}
		// The unique source/term key serializes concurrent replacements.
		if err := tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "source_id"}, {Name: "term"}}, DoNothing: true}).Create(&row).Error; err != nil {
			return err
		}
		var existing models.HistoricalCohort
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("source_id = ? AND term = ?", source.SourceID, source.Term).First(&existing).Error; err != nil {
			return err
		}
		var count int64
		if err := tx.Model(&models.HistoricalEnrollment{}).Where("cohort_id = ?", existing.ID).Count(&count).Error; err != nil {
			return err
		}
		var unresolved int64
		if err := tx.Model(&models.HistoricalEnrollment{}).Where("cohort_id = ? AND user_id = 0", existing.ID).Count(&unresolved).Error; err != nil {
			return err
		}
		if unresolved == 0 && existing.Data == row.Data && count == int64(len(students)) {
			report.Unchanged = true
			return nil
		}
		row.ID = existing.ID
		if err := tx.Save(&row).Error; err != nil {
			return err
		}
		if err := tx.Where("cohort_id = ?", row.ID).Delete(&models.HistoricalEnrollment{}).Error; err != nil {
			return err
		}
		users := userrepo.NewRepo(tx)
		for i, student := range students {
			key := student.StudentNumber
			if key == "" {
				key = "uid:" + student.SourceUID
			}
			if key == "uid:" {
				key = fmt.Sprintf("row:%d", i)
			}
			student.IdentityStatus = "unresolved"
			if student.StudentNumber != "" {
				user, err := users.GetByUsername(ctx, student.StudentNumber)
				switch {
				case errors.Is(err, repository.ErrNotFound):
					hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
					if err != nil {
						return err
					}
					now := time.Now()
					created, err := users.ImportUsersWithCredentials(ctx, []repository.UserImportRecord{{
						User:       domainuser.User{PublicID: strings.ReplaceAll(uuid.NewString(), "-", ""), Username: student.StudentNumber, DisplayName: student.Name, Role: "student", Status: "active", Timezone: "Asia/Shanghai", Locale: "zh-CN"},
						Credential: domainuser.Credential{PasswordHash: string(hash), PasswordEnabled: true, PasswordAlgo: "bcrypt", PasswordOrigin: domainuser.PasswordOriginAdminCreated, MustResetPassword: true, PasswordUpdatedAt: &now, PasswordSetAt: &now},
					}})
					if err != nil {
						return fmt.Errorf("import %s roster row %d: %w", source.SourceFile, i+4, err)
					}
					student.UserID = created[0].ID
					student.IdentityStatus = "linked"
					report.Created++
				case err != nil:
					return err
				case user.Role == "student" && user.DisplayName == student.Name:
					student.UserID = user.ID
					student.IdentityStatus = "linked"
					report.Linked++
				default:
					report.Warnings = append(report.Warnings, fmt.Sprintf("row %d: existing account needs identity review", i+4))
				}
			}
			if student.IdentityStatus == "unresolved" {
				report.Unresolved++
			}
			encoded, err := json.Marshal(student)
			if err != nil {
				return err
			}
			enrollment := models.HistoricalEnrollment{CohortID: row.ID, SourceKey: key, StudentNumber: student.StudentNumber, Name: student.Name, UserID: student.UserID, Data: string(encoded)}
			if err := tx.Create(&enrollment).Error; err != nil {
				return err
			}
		}
		return nil
	})
	return report, err
}

func (r *Repo) ClassroomOwner(ctx context.Context, id uint) (uint, error) {
	var row models.Classroom
	err := r.db.WithContext(ctx).First(&row, id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return 0, repository.ErrNotFound
	}
	return row.TeacherID, err
}
func (r *Repo) ClassroomMembers(ctx context.Context, id uint) ([]repository.TeachingMember, error) {
	rows := []repository.TeachingMember{}
	err := r.db.WithContext(ctx).Table("identity_users u").Select("u.id, u.username AS number, u.display_name AS name").
		Joins("JOIN classroom_students s ON s.student_id = u.id").Where("s.classroom_id = ? AND u.deleted_at IS NULL AND u.role = ?", id, "student").Order("u.username").Scan(&rows).Error
	return rows, err
}
func (r *Repo) StudentClassroom(ctx context.Context, id uint) (uint, error) {
	var row models.ClassroomStudent
	err := r.db.WithContext(ctx).Where("student_id = ?", id).First(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return 0, repository.ErrNotFound
	}
	return row.ClassroomID, err
}
