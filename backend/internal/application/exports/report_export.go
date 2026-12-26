package exports

import (
	"context"
	"log/slog"
	"sync/atomic"
	"time"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/background"
	"go.uber.org/zap"
)

type reportExportKey struct {
	teacherID               uint
	classroomID, progressID string
}

type reportExport struct {
	completed atomic.Int64
	total     int
	done      chan struct{}
	file      *File // Published by closing done, after the ZIP writer has closed.
}

func (s *Service) prepareReports(d dataset, o Options) (reportExportKey, *reportExport, error) {
	key := reportExportKey{d.class.TeacherID, d.class.PublicID, o.progressID}
	// Validate before accepting the request, including for an empty roster.
	field, label := "实验", courseLabels[o.CourseID]
	if o.Kind == "homework_reports" {
		field, label = "作业", d.homeworks[0].item.Title
	}
	if _, err := pdfReportName(o.FilenameTemplate, d, class.Student{}, field, label); err != nil {
		return key, nil, err
	}
	job := &reportExport{total: len(d.students), done: make(chan struct{})}
	if o.progressID != "" {
		if _, loaded := s.reportExports.LoadOrStore(key, job); loaded {
			return key, nil, ErrInvalid
		}
	}
	return key, job, nil
}

func (s *Service) reports(ctx context.Context, d dataset, o Options) (*File, error) {
	key, job, err := s.prepareReports(d, o)
	if err != nil {
		return nil, err
	}
	if o.progressID != "" {
		defer s.reportExports.Delete(key)
	}
	return s.renderReports(ctx, d, o, job)
}

// StartReportExport takes the same authorized snapshot as a synchronous export.
// PDF rendering and model calls continue after the HTTP request ends.
func (s *Service) StartReportExport(ctx context.Context, actor uint, id string, o Options) error {
	if o.progressID == "" || (o.Kind != "reports" && o.Kind != "homework_reports") {
		return ErrInvalid
	}
	d, err := s.loadDataset(ctx, actor, id, o)
	if err != nil {
		return err
	}
	key, job, err := s.prepareReports(*d, o)
	if err != nil {
		return err
	}
	workCtx, cancel := background.WithTimeout(ctx, time.Hour)
	background.Go(zap.L(), "classroom_report_export", func() {
		defer cancel()
		defer func() {
			close(job.done)
			// Keep the result briefly so a failed transfer can be retried.
			time.AfterFunc(5*time.Minute, func() { s.reportExports.Delete(key) })
		}()
		file, err := s.renderReports(workCtx, *d, o, job)
		if err != nil {
			slog.ErrorContext(workCtx, "classroom report export failed", "classroom", id, "kind", o.Kind, "progress_id", o.progressID, "error", err)
			return
		}
		job.file = file
	})
	return nil
}

func (job *reportExport) status() string {
	select {
	case <-job.done:
		if job.file == nil {
			return "failed"
		}
		return "ready"
	default:
		return "running"
	}
}

func (s *Service) ReportProgress(actor uint, classroomID, progressID string) (completed, total int, status string) {
	value, ok := s.reportExports.Load(reportExportKey{actor, classroomID, progressID})
	if !ok {
		return 0, 0, "missing"
	}
	job := value.(*reportExport)
	status = job.status()
	return int(job.completed.Load()), job.total, status
}

func (s *Service) DownloadReportExport(ctx context.Context, actor uint, classroomID, progressID string) (*File, error) {
	value, ok := s.reportExports.Load(reportExportKey{actor, classroomID, progressID})
	if !ok {
		return nil, ErrReportExpired
	}
	job := value.(*reportExport)
	if job.status() != "ready" {
		return nil, ErrReportNotReady
	}
	if _, err := s.ownedClassroom(ctx, actor, classroomID); err != nil {
		return nil, err
	}
	return job.file, nil
}
