// import-learning-history previews or imports a local Chaoxing export directory.
package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"

	teaching "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/teaching"
	userapp "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/user"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/config"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence"
	teachingrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/teaching"
	userrepo "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/postgres/user"
)

type manifestEntry struct {
	Term     string `json:"term"`
	Teacher  string `json:"teacher"`
	Baseline *bool  `json:"baseline"`
	Status   string `json:"status"`
}

func run() error {
	source := flag.String("source", "", "directory containing exported XLSX workbooks")
	teacher := flag.String("teacher", "", "existing teacher account username")
	manifest := flag.String("manifest", "", "optional JSON mapping source class ID to term, teacher, baseline and status")
	apply := flag.Bool("apply", false, "write to the configured database")
	local := flag.String("data-dir", "", "optional local SQLite data directory")
	flag.Parse()
	if *source == "" {
		return fmt.Errorf("--source is required")
	}
	options := map[string]manifestEntry{}
	if *manifest != "" {
		raw, err := os.ReadFile(*manifest)
		if err != nil {
			return err
		}
		if err := json.Unmarshal(raw, &options); err != nil {
			return err
		}
	}
	paths, err := filepath.Glob(filepath.Join(*source, "*.xlsx"))
	if err != nil {
		return err
	}
	if len(paths) == 0 {
		return fmt.Errorf("no XLSX files in source directory")
	}
	cohorts := []domain.HistoricalCohort{}
	reports := []domain.ImportSummary{}
	for _, path := range paths {
		cohort, err := teaching.ReadChaoxing(path, "")
		if err != nil {
			return err
		}
		if cohort == nil {
			reports = append(reports, domain.ImportSummary{SourceFile: filepath.Base(path), Warnings: []string{"empty class"}})
			continue
		}
		option := options[cohort.SourceID]
		if option.Term != "" {
			cohort.Term = option.Term
		}
		if option.Baseline != nil {
			cohort.Baseline = *option.Baseline
		}
		if option.Status != "" {
			cohort.Status = option.Status
		}
		unresolved := 0
		for _, student := range cohort.Students {
			if student.StudentNumber == "" {
				unresolved++
			}
		}
		cohorts = append(cohorts, *cohort)
		reports = append(reports, domain.ImportSummary{SourceFile: cohort.SourceFile, CohortName: cohort.Name, Term: cohort.Term, Students: len(cohort.Students), Unresolved: unresolved, Warnings: []string{"term inferred from submission dates unless overridden in manifest"}})
	}
	if *apply {
		password, err := userapp.NormalizePassword(os.Getenv("COURSEMATE_IMPORT_PASSWORD"))
		if err != nil {
			return fmt.Errorf("COURSEMATE_IMPORT_PASSWORD must satisfy the account password policy")
		}
		if len([]byte(password)) > 72 {
			return fmt.Errorf("initial password exceeds bcrypt's 72-byte limit")
		}
		cfg := config.Load()
		if *local != "" {
			if err := cfg.ApplyLocalMode(*local); err != nil {
				return err
			}
		}
		db, err := persistence.Open(cfg)
		if err != nil {
			return err
		}
		connection, err := db.DB()
		if err != nil {
			return err
		}
		defer connection.Close()
		repo, users := teachingrepo.NewRepo(db), userrepo.NewRepo(db)
		reports = nil
		for _, cohort := range cohorts {
			username := *teacher
			if value := options[cohort.SourceID].Teacher; value != "" {
				username = value
			}
			if username == "" {
				return fmt.Errorf("teacher account required for source class %s", cohort.SourceID)
			}
			owner, err := users.GetByUsername(context.Background(), username)
			if err != nil {
				return fmt.Errorf("teacher account for class %s: %w", cohort.SourceID, err)
			}
			cohort.TeacherID = owner.ID
			report, err := repo.ImportHistoricalCohort(context.Background(), cohort, password)
			if err != nil {
				return err
			}
			reports = append(reports, *report)
		}
	}
	baseline := []domain.HistoricalCohort{}
	for _, cohort := range cohorts {
		if cohort.Baseline {
			baseline = append(baseline, cohort)
		}
	}
	statistics := domain.HistoricalStatistics(baseline)
	return json.NewEncoder(os.Stdout).Encode(struct {
		Applied             bool                          `json:"applied"`
		Files               []domain.ImportSummary        `json:"files"`
		BaselineEnrollments int                           `json:"baselineEnrollments"`
		BaselinePeople      int                           `json:"baselinePeople"`
		Assessments         []domain.HistoricalAssessment `json:"assessments"`
	}{*apply, reports, statistics.Enrollments, statistics.People, statistics.Assessments})
}
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
