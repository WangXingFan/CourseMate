package repository

import (
	"context"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labreport"
)

type LabReportRepository interface {
	Create(context.Context, domain.Report) (domain.Report, error)
	Get(context.Context, string) (domain.Report, error)
	List(context.Context, string, uint, int, int, domain.ListFilter) ([]domain.Report, error)
	Claim(context.Context, string, time.Time) (bool, error)
	Finish(context.Context, string, string, string, string, time.Time) error
	Comment(context.Context, string, uint64, uint, string, time.Time) error
}
