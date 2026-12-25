package labreport

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func TestTeacherCommentChecksRevisionWithoutNotifyingStudent(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "feedback.db")), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	connection, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = connection.Close() })
	if err := db.AutoMigrate(&models.LabReport{}, &models.TeachingMessage{}); err != nil {
		t.Fatal(err)
	}
	repo := NewRepo(db)
	ctx := context.Background()
	_, err = repo.Create(ctx, domain.Report{ID: "report", UserID: 7, ClassroomID: "class", CourseID: "L1", Project: "Lab", Fingerprint: "one", Snapshot: "snapshot", Revision: 1})
	if err != nil {
		t.Fatal(err)
	}
	if err := repo.Comment(ctx, "report", 1, 10, "first feedback", time.Now()); err != nil {
		t.Fatal(err)
	}
	if err := repo.Comment(ctx, "report", 1, 10, "stale update", time.Now()); err != domain.ErrConflict {
		t.Fatalf("stale update: %v", err)
	}
	if err := repo.Comment(ctx, "report", 2, 10, "first feedback", time.Now()); err != nil {
		t.Fatal(err)
	}
	if err := repo.Comment(ctx, "report", 3, 10, "revised feedback", time.Now()); err != nil {
		t.Fatal(err)
	}
	var messages int64
	if err := db.Model(&models.TeachingMessage{}).Count(&messages).Error; err != nil || messages != 0 {
		t.Fatalf("comment notifications: count=%d err=%v", messages, err)
	}
	row, err := repo.Get(ctx, "report")
	if err != nil || row.Revision != 4 || row.TeacherComment == nil || *row.TeacherComment != "revised feedback" || row.Snapshot != "snapshot" {
		t.Fatalf("partial feedback update: %+v %v", row, err)
	}
}
