package conversation

import (
	"context"
	"math"
	"sort"
	"strings"
	"unicode"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/conversation"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/dberror"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
)

// localTextSearch uses the same authorized chunk corpus on PostgreSQL and
// SQLite. Chinese bigrams avoid requiring a separate tokenizer service.
func (r *Repo) localTextSearch(ctx context.Context, userID uint, fileIDs []uint, query string, topK int) ([]domain.FileChunkSearchResult, error) {
	terms := textSearchTerms(query)
	if len(terms) == 0 {
		return nil, nil
	}
	if len(terms) > 64 {
		terms = terms[:64]
	}
	conditions := make([]string, 0, len(terms))
	weights := make([]string, 0, len(terms))
	args := make([]any, 0, len(terms))
	for _, term := range terms {
		conditions = append(conditions, "LOWER(content) LIKE ? ESCAPE '!'")
		weights = append(weights, "CASE WHEN LOWER(content) LIKE ? ESCAPE '!' THEN 1 ELSE 0 END")
		term = strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(term)
		args = append(args, "%"+term+"%")
	}
	var rows []models.FileChunk
	// ResolveFiles already scopes the file IDs; enforce ownership/sharing again
	// here so direct repository callers cannot search another user's material.
	err := r.db.WithContext(ctx).Select("file_chunks.*, ("+strings.Join(weights, " + ")+") AS text_match_count", args...).Where("file_obj_id IN ?", fileIDs).
		Where(`file_chunks.user_id = ? OR EXISTS (
			SELECT 1 FROM knowledge_base_files kbf JOIN knowledge_bases kb ON kb.id = kbf.knowledge_base_id
			WHERE kbf.file_object_id = file_chunks.file_obj_id AND kb.enabled = ? AND (
				kb.scope = 'builtin' OR (kb.scope = 'user' AND kb.owner_user_id IN (
					SELECT c.teacher_id FROM classrooms c JOIN classroom_students cs ON cs.classroom_id = c.id
					JOIN identity_users teacher ON teacher.id = c.teacher_id AND teacher.role = 'teacher' AND teacher.deleted_at IS NULL
					WHERE cs.student_id = ?
				))
			))`, userID, true, userID).
		Where("("+strings.Join(conditions, " OR ")+")", args...).
		Order("text_match_count DESC, file_chunks.id ASC").Limit(1000).Find(&rows).Error
	if err != nil {
		return nil, dberror.Translate(err)
	}
	return rankTextChunks(rows, terms, topK), nil
}

func textSearchTerms(text string) []string {
	var terms []string
	var word []rune
	var chinese []rune
	flush := func() {
		if len(word) > 0 {
			terms = append(terms, string(word))
			word = nil
		}
		if len(chinese) == 1 {
			terms = append(terms, string(chinese))
		}
		for i := 1; i < len(chinese); i++ {
			terms = append(terms, string(chinese[i-1:i+1]))
		}
		chinese = nil
	}
	for _, char := range strings.ToLower(text) {
		switch {
		case unicode.Is(unicode.Han, char):
			if len(word) > 0 {
				flush()
			}
			chinese = append(chinese, char)
		case unicode.IsLetter(char) || unicode.IsDigit(char):
			if len(chinese) > 0 {
				flush()
			}
			word = append(word, char)
		default:
			flush()
		}
	}
	flush()
	return terms
}

func rankTextChunks(rows []models.FileChunk, terms []string, topK int) []domain.FileChunkSearchResult {
	frequencies := make([]map[string]int, len(rows))
	lengths := make([]int, len(rows))
	documents := make(map[string]int)
	queryTerms := make(map[string]bool)
	for _, term := range terms {
		queryTerms[term] = true
	}
	var totalLength int
	for i, row := range rows {
		tokens := textSearchTerms(row.Content)
		lengths[i] = len(tokens)
		totalLength += len(tokens)
		frequencies[i] = make(map[string]int)
		for _, token := range tokens {
			if queryTerms[token] {
				frequencies[i][token]++
			}
		}
		for token := range frequencies[i] {
			documents[token]++
		}
	}
	averageLength := float64(totalLength) / math.Max(1, float64(len(rows)))
	results := make([]domain.FileChunkSearchResult, 0, len(rows))
	for i, row := range rows {
		var score float64
		for term, count := range frequencies[i] {
			idf := math.Log(1 + (float64(len(rows)-documents[term])+0.5)/(float64(documents[term])+0.5))
			frequency := float64(count)
			score += idf * frequency * 2.2 / (frequency + 1.2*(0.25+0.75*float64(lengths[i])/math.Max(1, averageLength)))
		}
		if score <= 0 {
			continue
		}
		results = append(results, domain.FileChunkSearchResult{
			FileChunk:  domain.FileChunk{ID: row.ID, FileObjID: row.FileObjID, UserID: row.UserID, ChunkIndex: row.ChunkIndex, PageNum: row.PageNum, CharOffset: row.CharOffset, Content: row.Content, TokenCount: row.TokenCount, Modality: row.Modality, CreatedAt: row.CreatedAt},
			Similarity: float32(score / (score + 1)),
		})
	}
	sort.Slice(results, func(i, j int) bool {
		if results[i].Similarity == results[j].Similarity {
			return results[i].ID < results[j].ID
		}
		return results[i].Similarity > results[j].Similarity
	})
	if len(results) > topK {
		results = results[:topK]
	}
	return results
}
