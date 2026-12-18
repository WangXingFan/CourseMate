package exports

import (
	"context"
	"io"
	"math"
	"strconv"
	"strings"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/xuri/excelize/v2"
)

func (s *Service) attachBaseline(ctx context.Context, actor uint, r *analysisReport, upload io.Reader) error {
	o := r.options
	if upload == nil && o.CohortID == 0 {
		return nil
	}
	if upload != nil {
		if o.CohortID != 0 || strings.TrimSpace(o.UploadName) == "" {
			return ErrBaseline
		}
		r.preview.Baseline = strings.TrimSpace(o.UploadName) + "（Excel）"
		if err := readComparisonSheet(upload, r.labs); err != nil {
			return err
		}
	} else {
		if s.history == nil {
			return ErrBaseline
		}
		cohorts, err := s.history.History(ctx, actor, teaching.HistoryFilter{CohortID: o.CohortID})
		if err != nil {
			return err
		}
		if len(cohorts) != 1 || cohorts[0].TeacherID != actor || cohorts[0].ID != o.CohortID {
			return ErrNotFound
		}
		c := cohorts[0]
		r.preview.Baseline = strings.TrimSpace(c.Term+" "+c.Name) + "（历史学情）"
		used := map[string]bool{}
		for _, l := range r.labs {
			title := o.Mapping[l.Course]
			if title == "" {
				continue
			}
			if used[title] {
				return ErrBaseline
			}
			used[title] = true
			l.source = title
			for _, student := range c.Students {
				matched := false
				for _, v := range student.Results {
					if v.Kind != "lab" || v.Title != title {
						continue
					}
					if matched {
						return ErrBaseline
					}
					matched = true
					if v.Score != nil {
						if !validMark(*v.Score) {
							return ErrBaseline
						}
						l.previous.add(*v.Score)
					}
				}
			}
		}
	}
	usable := false
	for _, l := range r.labs {
		l.BeforeN = len(l.previous.values)
		l.Before = l.previous.avg()
		usable = usable || l.BeforeN > 0
	}
	if !usable {
		return ErrBaseline
	}
	return nil
}
func validMark(v float64) bool { return !math.IsNaN(v) && v >= 0 && v <= 100 }

// Reuse a standalone register, or a one-row-per-student percentage sheet.
// Names and identifiers are never copied to the published comparison.
func readComparisonSheet(upload io.Reader, labs []*labSummary) error {
	book, err := excelize.OpenReader(upload, excelize.Options{UnzipSizeLimit: 64 << 20, UnzipXMLSizeLimit: 8 << 20})
	if err != nil {
		return ErrBaseline
	}
	defer book.Close()
	sheets := book.GetSheetList()
	if len(sheets) == 0 {
		return ErrBaseline
	}
	name := sheets[0]
	header, start := 0, 1
	for _, sheet := range sheets {
		if sheet == registerNames["labs"] {
			name = sheet
			header = 4
			start = 7
			break
		}
	}
	rows, err := book.GetRows(name, excelize.Options{RawCellValue: true})
	if err != nil || len(rows) <= start {
		return ErrBaseline
	}
	for _, l := range labs {
		for i, h := range rows[header] {
			h = strings.TrimSpace(h)
			if h != l.Course && h != courseLabels[l.Course] && h != courseLabels[l.Course]+"总分" {
				continue
			}
			if l.source != "" {
				return ErrBaseline
			}
			l.source = h
			for _, row := range rows[start:] {
				if i >= len(row) {
					continue
				}
				cell := strings.TrimSpace(row[i])
				if cell == "" || cell == "缺测" || cell == "未提交" || cell == "不适用" || cell == "—" {
					continue
				}
				value, err := strconv.ParseFloat(cell, 64)
				if err != nil || !validMark(value) {
					return ErrBaseline
				}
				l.previous.add(value)
			}
		}
	}
	return nil
}
