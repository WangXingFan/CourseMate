package teaching

import (
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/apperr"
)

var (
	ErrForbidden = apperr.New("teaching.forbidden", "teaching record unavailable")
	ErrInvalid   = apperr.New("teaching.invalid", "invalid teaching data")
	ErrNotFound  = repository.ErrNotFound
)
