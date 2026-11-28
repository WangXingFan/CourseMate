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

func TestTeacherFeedbackMessageIsAtomicAndRevisionScoped(t *testing.T) {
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
	var messages []models.TeachingMessage
	if err := db.Find(&messages).Error; err != nil {
		t.Fatal(err)
	}
	if len(messages) != 2 {
		t.Fatalf("expected two actual changes: %+v", messages)
	}
	for _, message := range messages {
		if message.StudentID != 7 || message.TargetID != "report" || message.Kind != "lab_comment_updated" {
			t.Fatalf("wrong recipient or target: %+v", message)
		}
	}
	// A failed inbox write also rolls back the comment revision.
	if err := db.Migrator().DropTable(&models.TeachingMessage{}); err != nil {
		t.Fatal(err)
	}
	if err := repo.Comment(ctx, "report", 4, 10, "must roll back", time.Now()); err == nil {
		t.Fatal("missing inbox did not fail transaction")
	}
	row, err := repo.Get(ctx, "report")
	if err != nil || row.Revision != 4 || *row.TeacherComment != "revised feedback" || row.Snapshot != "snapshot" {
		t.Fatalf("partial feedback update: %+v %v", row, err)
	}
}
