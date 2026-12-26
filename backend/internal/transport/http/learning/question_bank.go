package learning

import (
	"net/http"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/learning"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	domainuser "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/learningview"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type QuestionBankText struct {
	Prompt      string   `json:"prompt"`
	Options     []string `json:"options"`
	Explanation string   `json:"explanation"`
}

type QuestionBankPartResponse struct {
	Alignment   learningview.QuestionMapping `json:"alignment"`
	Unit        string                       `json:"unit"`
	Calculated  bool                         `json:"calculated"`
	Label       string                       `json:"label"`
	Options     []string                     `json:"options"`
	Answers     []string                     `json:"answers"`
	Explanation string                       `json:"explanation"`
}

type QuestionBankItemResponse struct {
	Translation *QuestionBankText          `json:"translation,omitempty"`
	ID          string                     `json:"id"`
	Category    string                     `json:"category"`
	Title       string                     `json:"title"`
	Prompt      string                     `json:"prompt"`
	Formula     string                     `json:"formula"`
	Explanation string                     `json:"explanation"`
	Language    string                     `json:"language"`
	LessonURL   string                     `json:"lessonUrl"`
	Parts       []QuestionBankPartResponse `json:"parts"`
}

type QuestionBankCategoryResponse struct {
	ID    string `json:"id"`
	Count int    `json:"count"`
}

type QuestionBankResponse struct {
	Questions  []QuestionBankItemResponse     `json:"questions"`
	Categories []QuestionBankCategoryResponse `json:"categories"`
	Total      int                            `json:"total"`
	Page       int                            `json:"page"`
	PageSize   int                            `json:"pageSize"`
}

// QuestionBank godoc
// @Summary Browse all authored questions, answers and explanations (teacher/admin only)
// @Tags learning
// @Produce json
// @Security BearerAuth
// @Param category query string false "Question bank category"
// @Param q query string false "Keywords in question, answer, explanation or identifier"
// @Param locale query string false "Preferred language (zh-CN or en-US)"
// @Param page query int false "Page number, starting at 1"
// @Param pageSize query int false "Items per page (1–100, default 20)"
// @Success 200 {object} QuestionBankResponse
// @Failure 400 {object} response.Envelope
// @Failure 401 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Router /learning/question-bank [get]
func (m *Module) QuestionBank(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	role := middleware.MustUserRole(c)
	if !app.CanReadQuestionBank(role) {
		response.ErrorFrom(c, http.StatusForbidden, app.ErrQuestionBankForbidden)
		return
	}
	query := struct {
		Category string `form:"category" binding:"max=64"`
		Q        string `form:"q" binding:"max=200"`
		Locale   string `form:"locale" binding:"max=16"`
		Page     int    `form:"page" binding:"min=1"`
		PageSize int    `form:"pageSize" binding:"min=1,max=100"`
	}{Page: 1, PageSize: 20}
	if err := c.ShouldBindQuery(&query); err != nil {
		response.ErrorFrom(c, http.StatusBadRequest, app.ErrInvalid)
		return
	}
	bank, err := m.service.QuestionBank(c.Request.Context(), role, query.Locale, query.Category, query.Q, query.Page, query.PageSize)
	if err != nil {
		writeError(c, err)
		return
	}
	view := QuestionBankResponse{Questions: []QuestionBankItemResponse{}, Categories: []QuestionBankCategoryResponse{}, Total: bank.Total, Page: bank.Page, PageSize: bank.PageSize}
	for _, category := range bank.Categories {
		view.Categories = append(view.Categories, QuestionBankCategoryResponse{ID: category.ID, Count: category.Count})
	}
	for _, q := range bank.Questions {
		view.Questions = append(view.Questions, bankItem(q))
	}
	response.Success(c, view)
}

func bankItem(q domain.BankQuestion) QuestionBankItemResponse {
	item := QuestionBankItemResponse{ID: q.ID, Category: q.Category, Title: q.Title, Prompt: q.Prompt, Formula: q.Formula, Explanation: q.Explanation, Language: q.Language, LessonURL: q.LessonURL, Parts: []QuestionBankPartResponse{}}
	if other := q.Translation; other != nil {
		item.Translation = &QuestionBankText{Prompt: other.Prompt, Options: other.Options, Explanation: other.Explanation}
	}
	for _, part := range q.Parts {
		item.Parts = append(item.Parts, QuestionBankPartResponse{Alignment: learningview.QuestionMapping(part.Alignment), Label: part.Label, Options: append([]string{}, part.Options...), Answers: part.Answers, Explanation: part.Explanation, Unit: part.Unit, Calculated: part.Kind == "alpha" || part.Kind == "ratio"})
	}
	return item
}

type QuestionBankUpdateRequest struct {
	Language    string                     `json:"language" binding:"required,oneof=zh-CN en-US"`
	Prompt      string                     `json:"prompt" binding:"required,max=6000"`
	Formula     string                     `json:"formula"`
	Explanation string                     `json:"explanation"`
	Parts       []QuestionBankPartResponse `json:"parts" binding:"required,min=1,max=40"`
	Translation *QuestionBankText          `json:"translation,omitempty"`
}

// UpdateQuestion godoc
// @Summary Update a built-in question and its grading key for all users (admin only)
// @Tags learning
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Question ID"
// @Param body body QuestionBankUpdateRequest true "Question content in its original structure"
// @Success 200 {object} QuestionBankItemResponse
// @Failure 400 {object} response.Envelope
// @Failure 401 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /learning/question-bank/{id} [put]
func (m *Module) UpdateQuestion(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	role := middleware.MustUserRole(c)
	if !domainuser.IsAdminRole(role) {
		writeError(c, app.ErrQuestionEditForbidden)
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 256<<10)
	var input QuestionBankUpdateRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		writeError(c, app.ErrInvalidQuestion)
		return
	}
	q := domain.BankQuestion{ID: c.Param("id"), Language: input.Language, Prompt: input.Prompt, Formula: input.Formula, Explanation: input.Explanation}
	if other := input.Translation; other != nil {
		q.Translation = &domain.VariantText{Prompt: other.Prompt, Options: other.Options, Explanation: other.Explanation}
	}
	for _, part := range input.Parts {
		q.Parts = append(q.Parts, domain.BankPart{Label: part.Label, Options: part.Options, Answers: part.Answers, Explanation: part.Explanation})
	}
	updated, err := m.service.UpdateQuestion(c.Request.Context(), middleware.MustUserID(c), role, q)
	if err != nil {
		writeError(c, err)
		return
	}
	response.Success(c, bankItem(updated))
}
