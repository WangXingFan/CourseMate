package labreport

import (
	"context"
	"fmt"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"path/filepath"
	"testing"
	"time"
)

func TestFiltersApplyBeforePaginationAndPreserveScope(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "reports.db")), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err = db.AutoMigrate(&models.LabReport{}); err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	for i := 0; i < 65; i++ {
		row := models.LabReport{ID: fmt.Sprint(i), UserID: 1, Fingerprint: fmt.Sprint(i), ClassroomID: "own", CourseID: "L1", StudentName: "Alice", StudentNumber: "S001", CreatedAt: now.Add(time.Duration(i) * time.Minute), Snapshot: "private"}
		if i >= 32 {
			row.CourseID = "L2"
		}
		if i == 0 {
			comment := "Reviewed"
			row.TeacherComment = &comment
		}
		if i == 1 {
			row.ClassroomID = "foreign"
		}
		if err = db.Create(&row).Error; err != nil {
			t.Fatal(err)
		}
	}
	filter := domain.ListFilter{Search: "s001", CourseID: "L1", Unreviewed: true}
	rows, err := NewRepo(db).List(context.Background(), "own", 0, 30, 0, filter)
	if err != nil || len(rows) != 30 {
		t.Fatalf("filter before pagination: %d %v", len(rows), err)
	}
	for _, row := range rows {
		if row.ClassroomID != "own" || row.TeacherComment != nil || row.CourseID != "L1" || row.Snapshot != "" {
			t.Fatal("filter/scope failure", row.ID)
		}
	}
	rows, err = NewRepo(db).List(context.Background(), "own", 0, 30, 30, filter)
	if err != nil || len(rows) != 0 {
		t.Fatalf("last page: %d %v", len(rows), err)
	}
	rows, err = NewRepo(db).List(context.Background(), "", 2, 30, 0, domain.ListFilter{})
	if err != nil || len(rows) != 0 {
		t.Fatal("student scope leaked", err)
	}
}
