package learning

import (
	"context"
	"encoding/json"
	"fmt"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"gorm.io/gorm/clause"
)

func (r *Repo) QuestionEdits(ctx context.Context, categories ...string) (domain.BankEdits, error) {
	var rows []models.QuestionBankEdit
	query := r.db.WithContext(ctx)
	if len(categories) > 0 {
		query = query.Where("category IN ?", categories)
	}
	if err := query.Find(&rows).Error; err != nil {
		return nil, err
	}
	edits := make(domain.BankEdits, len(rows))
	for _, row := range rows {
		var q domain.BankQuestion
		if err := json.Unmarshal([]byte(row.Payload), &q); err != nil {
			return nil, fmt.Errorf("question %s: %w", row.QuestionID, err)
		}
		edits[row.QuestionID] = q
	}
	return edits, nil
}

func (r *Repo) SaveQuestionEdit(ctx context.Context, actor uint, q domain.BankQuestion) error {
	// Alignment is derived from the current catalog, not part of the saved edit.
	type storedPart struct {
		Label, Explanation string
		Options, Answers   []string
		Unit, Kind         string
		Expected           float64
	}
	parts := make([]storedPart, len(q.Parts))
	for i, p := range q.Parts {
		parts[i] = storedPart{
			Label: p.Label, Explanation: p.Explanation, Options: p.Options, Answers: p.Answers,
			Unit: p.Unit, Kind: p.Kind, Expected: p.Expected,
		}
	}
	payload, err := json.Marshal(struct {
		domain.BankQuestion
		Parts []storedPart
	}{q, parts})
	if err != nil {
		return err
	}
	row := models.QuestionBankEdit{QuestionID: q.ID, Category: q.Category, Payload: string(payload), UpdatedBy: actor}
	return r.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "question_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"payload", "updated_by", "updated_at"}),
	}).Create(&row).Error
}
