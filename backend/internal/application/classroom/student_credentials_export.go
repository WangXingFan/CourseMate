package classroom

import (
	"context"

	domainuser "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/xuri/excelize/v2"
)

// ExportStudentCredentials formats the one-time credentials already held by the
// caller. It does not read, reset or persist any account passwords.
func (s *Service) ExportStudentCredentials(ctx context.Context, actor uint, credentials []StudentCredential) ([]byte, error) {
	u, err := s.actor(ctx, actor)
	if err != nil {
		return nil, err
	}
	if u.Role != domainuser.RoleTeacher && !domainuser.IsAdminRole(u.Role) {
		return nil, ErrForbidden
	}
	f := excelize.NewFile()
	defer f.Close() //nolint:errcheck
	style, err := f.NewStyle(&excelize.Style{NumFmt: 49})
	if err != nil {
		return nil, err
	}
	if err := f.SetColStyle("Sheet1", "A:C", style); err != nil {
		return nil, err
	}
	if err := f.SetColWidth("Sheet1", "A", "C", 28); err != nil {
		return nil, err
	}
	rows := [][3]string{{"username", "displayName", "initialPassword"}}
	for _, credential := range credentials {
		rows = append(rows, [3]string{credential.Username, credential.DisplayName, credential.InitialPassword})
	}
	for row, fields := range rows {
		for col, value := range fields {
			cell, err := excelize.CoordinatesToCellName(col+1, row+1)
			if err != nil {
				return nil, err
			}
			// Literal text preserves zeros and minus signs without adding
			// CSV formula-escape characters to the actual credentials.
			if err := f.SetCellStr("Sheet1", cell, value); err != nil {
				return nil, err
			}
		}
	}
	buffer, err := f.WriteToBuffer()
	if err != nil {
		return nil, err
	}
	return buffer.Bytes(), nil
}
