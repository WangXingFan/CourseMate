package exports

import (
	"archive/zip"
	"bytes"
	"context"
	_ "embed"
	"fmt"
	"strings"
	"sync/atomic"
	"unicode"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"golang.org/x/sync/errgroup"
)

// Noto Sans SC, SIL Open Font License. Embedded for identical CJK output in
// Windows previews and Linux images, independent of installed server fonts.
//
//go:embed fonts/NotoSansSC-Regular.ttf
var reportFont []byte

func safeName(raw string) string {
	raw = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || strings.ContainsRune(`<>:"/\|?*`, r) {
			return '_'
		}
		return r
	}, raw)
	runes := []rune(strings.Trim(raw, " ."))
	if len(runes) > 100 {
		runes = runes[:100]
	}
	name := string(runes)
	if name == "" {
		name = "实验报告"
	}
	// A prefix also makes Windows reserved device names safe.
	base := strings.ToUpper(strings.Split(name, ".")[0])
	if base == "CON" || base == "PRN" || base == "AUX" || base == "NUL" || len(base) == 4 && (strings.HasPrefix(base, "COM") || strings.HasPrefix(base, "LPT")) {
		name = "_" + name
	}
	return name
}

var courseLabels = map[string]string{"L1": "实验一", "L2": "实验二", "L3": "实验三"}

func reportName(template string, d dataset, st class.Student, courseID string) (string, error) {
	return pdfReportName(template, d, st, "实验", courseLabels[courseID])
}

func pdfReportName(template string, d dataset, st class.Student, field, label string) (string, error) {
	if template == "" {
		template = "{班级}_{学号}_{姓名}_{" + field + "}"
	}
	if len([]rune(template)) > 120 {
		return "", ErrInvalid
	}
	remaining := strings.NewReplacer("{班级}", "", "{学号}", "", "{姓名}", "", "{日期}", "", "{"+field+"}", "").Replace(template)
	if strings.ContainsAny(remaining, "{}") {
		return "", ErrInvalid
	}
	name := strings.NewReplacer("{班级}", d.class.Name, "{学号}", st.Username, "{姓名}", st.DisplayName, "{日期}", d.now.In(beijing).Format("2006-01-02"), "{"+field+"}", label).Replace(template)
	return safeName(strings.TrimSuffix(name, ".pdf")), nil
}

type reportExportKey struct {
	teacherID               uint
	classroomID, progressID string
}

type reportExportProgress struct {
	completed atomic.Int64
	total     int
}

func (s *Service) ReportProgress(actor uint, classroomID, progressID string) (completed, total int) {
	value, ok := s.reportExports.Load(reportExportKey{actor, classroomID, progressID})
	if !ok {
		return 0, 0
	}
	progress := value.(*reportExportProgress)
	return int(progress.completed.Load()), progress.total
}

func (s *Service) reports(ctx context.Context, d dataset, o Options) (*File, error) {
	// Validate the template even for an empty roster.
	if _, err := reportName(o.FilenameTemplate, d, class.Student{}, o.CourseID); err != nil {
		return nil, err
	}
	progress := &reportExportProgress{total: len(d.students)}
	if o.ProgressID != "" {
		key := reportExportKey{d.class.TeacherID, d.class.PublicID, o.ProgressID}
		if _, loaded := s.reportExports.LoadOrStore(key, progress); loaded {
			return nil, ErrInvalid
		}
		defer s.reportExports.Delete(key)
	}
	// Keep model calls bounded while retaining roster order in the archive.
	pdfs := make([][]byte, len(d.students))
	group, workCtx := errgroup.WithContext(ctx)
	group.SetLimit(3)
	for index, st := range d.students {
		group.Go(func() error {
			if err := workCtx.Err(); err != nil {
				return err
			}
			p, content, err := reportBody(d, st, o.CourseID)
			if err != nil {
				return fmt.Errorf("student %d PDF: %w", st.ID, err)
			}
			comment, failure := "", "not_configured"
			_, submitted := labScore(reportState(d, st, o.CourseID), o.CourseID)
			if submitted == 0 {
				failure = "not_submitted"
			}
			if s.reviewer != nil && submitted > 0 {
				review, err := s.reviewer.CreateExport(workCtx, d.class.TeacherID, d.class.PublicID, st.ID, o.CourseID, courseNames[o.CourseID], content)
				if err != nil {
					return fmt.Errorf("student %d report review: %w", st.ID, err)
				}
				comment, failure = review.AIComment, review.Failure
				if review.TeacherComment != nil {
					comment = *review.TeacherComment
				}
			}
			reportComment(p, comment, failure)
			var output bytes.Buffer
			if err := p.Output(&output); err != nil {
				return fmt.Errorf("student %d PDF: %w", st.ID, err)
			}
			pdfs[index] = output.Bytes()
			progress.completed.Add(1)
			return nil
		})
	}
	if err := group.Wait(); err != nil {
		return nil, err
	}
	var buffer bytes.Buffer
	archive := zip.NewWriter(&buffer)
	names := map[string]bool{}
	for index, st := range d.students {
		base, _ := reportName(o.FilenameTemplate, d, st, o.CourseID)
		name := base + ".pdf"
		for i := 2; names[strings.ToLower(name)]; i++ {
			name = fmt.Sprintf("%s_%d.pdf", base, i)
		}
		names[strings.ToLower(name)] = true
		entry, err := archive.Create(name)
		if err != nil {
			return nil, err
		}
		if _, err = entry.Write(pdfs[index]); err != nil {
			return nil, err
		}
	}
	if err := archive.Close(); err != nil {
		return nil, err
	}
	return &File{safeName(d.class.Name+"_"+courseLabels[o.CourseID]+"_实验报告") + ".zip", "application/zip", buffer.Bytes()}, nil
}
