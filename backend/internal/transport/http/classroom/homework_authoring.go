package classroom

import (
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
	"strings"
)

type TeacherQuestionRequest struct {
	PointID     string   `json:"pointId,omitempty" binding:"max=32"`
	Goal        string   `json:"goal,omitempty" binding:"max=16"`
	Difficulty  string   `json:"difficulty,omitempty" binding:"max=16"`
	Kind        string   `json:"kind" binding:"required,oneof=single blank"`
	Prompt      string   `json:"prompt" binding:"required,max=6000"`
	Options     []string `json:"options" binding:"max=8,dive,max=2000"`
	Answer      string   `json:"answer" binding:"required,max=200"`
	Explanation string   `json:"explanation" binding:"max=6000"`
}
type TeacherPaperRequest struct {
	Title       string   `json:"title" binding:"required,max=120"`
	QuestionIDs []string `json:"questionIds" binding:"required,min=1,max=40,dive,required"`
	Points      []int    `json:"points" binding:"required,min=1,max=40,dive,min=1,max=100"`
}
type TeacherHomeworkLibraryResponse struct {
	Questions []HomeworkQuestionResponse `json:"questions"`
	Papers    []HomeworkPaperResponse    `json:"papers"`
}

func paperView(p domain.HomeworkPaper) HomeworkPaperResponse {
	v := HomeworkPaperResponse{ID: p.ID, Title: p.Title, Questions: homeworkQuestions(p.Questions, true)}
	for _, q := range p.Questions {
		v.Total += q.Points
	}
	return v
}

// TeacherHomeworkLibrary godoc
// @Summary List the teacher's personal questions and paper snapshots
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Success 200 {object} TeacherHomeworkLibraryResponse
// @Router /teacher/homework-library [get]
func (h *Handler) TeacherHomeworkLibrary(c *gin.Context) {
	qs, ps, err := h.service.TeacherHomeworkLibrary(c.Request.Context(), middleware.MustUserID(c))
	if err != nil {
		h.writeError(c, err)
		return
	}
	v := TeacherHomeworkLibraryResponse{Questions: homeworkQuestions(qs, true), Papers: []HomeworkPaperResponse{}}
	for _, p := range ps {
		v.Papers = append(v.Papers, paperView(p))
	}
	response.Success(c, v)
}

// SaveTeacherQuestion godoc
// @Summary Create or update an owned question
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string false "Question ID for update"
// @Param body body TeacherQuestionRequest true "Question and reference answer"
// @Success 200 {object} HomeworkQuestionResponse
// @Router /teacher/homework-questions [post]
// @Router /teacher/homework-questions/{id} [put]
func (h *Handler) SaveTeacherQuestion(c *gin.Context) {
	var req TeacherQuestionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	q, err := h.service.SaveTeacherQuestion(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), domain.HomeworkQuestion{PointID: req.PointID, Goal: req.Goal, Difficulty: req.Difficulty, Kind: req.Kind, Prompt: req.Prompt, Options: req.Options, Accepted: [][]string{{req.Answer}}, Explanation: req.Explanation})
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, homeworkQuestions([]domain.HomeworkQuestion{*q}, true)[0])
}

// SaveTeacherPaper godoc
// @Summary Assemble an owned paper from personal question snapshots
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string false "Paper ID for update"
// @Param body body TeacherPaperRequest true "Ordered question IDs and points"
// @Success 200 {object} HomeworkPaperResponse
// @Router /teacher/homework-papers [post]
// @Router /teacher/homework-papers/{id} [put]
func (h *Handler) SaveTeacherPaper(c *gin.Context) {
	var req TeacherPaperRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	p, err := h.service.SaveTeacherPaper(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), req.Title, req.QuestionIDs, req.Points)
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, paperView(*p))
}

// DeleteTeacherMaterial godoc
// @Summary Delete an owned question or paper without altering published homework
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "Material ID"
// @Success 200 {object} response.Envelope
// @Router /teacher/homework-questions/{id} [delete]
// @Router /teacher/homework-papers/{id} [delete]
func (h *Handler) DeleteTeacherMaterial(c *gin.Context) {
	err := h.service.DeleteTeacherMaterial(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), strings.HasSuffix(c.FullPath(), "/homework-papers/:id"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, nil)
}
