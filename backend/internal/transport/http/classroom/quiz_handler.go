package classroom

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	appclassroom "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/classroom"
	domainclassroom "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/learningview"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

// ListQuizzes godoc
// @Summary 查询班级小测
// @Description 教师查询自己班级内的小测，包含正确答案与提交人数。
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级公开 ID"
// @Success 200 {object} QuizListResponse
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /classrooms/{id}/quizzes [get]
func (h *Handler) ListQuizzes(c *gin.Context) {
	classroomID, ok := classroomIDFromPath(c)
	if !ok {
		return
	}
	items, err := h.service.Quizzes(c.Request.Context(), middleware.MustUserID(c), classroomID)
	if err != nil {
		h.writeError(c, err)
		return
	}
	views := make([]QuizResponse, 0, len(items))
	for _, item := range items {
		views = append(views, toQuizResponse(item))
	}
	response.Success(c, QuizListResponse{Quizzes: views})
}

// ListQuizLessons godoc
// @Summary 查询可下发的课程阶段习题
// @Description 教师按课前预习、课中练习或课后巩固选择习题，省略阶段时返回课前预习。
// @Param phase query string false "活动类型" Enums(pre_class,in_class,after_class)
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级公开 ID"
// @Success 200 {object} QuizLessonListResponse
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Router /classrooms/{id}/quiz-lessons [get]
func (h *Handler) ListQuizLessons(c *gin.Context) {
	classroomID, ok := classroomIDFromPath(c)
	if !ok {
		return
	}
	items, err := h.service.QuizLessons(c.Request.Context(), middleware.MustUserID(c), classroomID, c.Query("phase"))
	if err != nil {
		h.writeError(c, err)
		return
	}
	views := make([]QuizLessonResponse, 0, len(items))
	for _, item := range items {
		views = append(views, QuizLessonResponse{
			Goal: item.Goal, Difficulty: item.Difficulty, PointID: item.PointID,
			Formula: item.Formula, Fields: quizFields(item.Fields),
			ID: item.ID, Number: item.Number, Title: item.Title, Chapter: item.Chapter,
			Prompt: item.Prompt, Options: item.Options, Answer: item.Answer, Explanation: item.Explanation, Followup: toOptionalQuizQuestion(item.Followup),
		})
	}
	response.Success(c, QuizLessonListResponse{Lessons: views})
}

// CreateQuiz godoc
// @Summary 创建班级小测
// @Description 教师选择课程小节及活动类型，系统保存对应习题快照；发布后学生才能作答。
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "班级公开 ID"
// @Param body body CreateQuizRequest true "小测内容"
// @Success 200 {object} QuizDataResponse
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /classrooms/{id}/quizzes [post]
func (h *Handler) CreateQuiz(c *gin.Context) {
	classroomID, ok := classroomIDFromPath(c)
	if !ok {
		return
	}
	var req CreateQuizRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	item, err := h.service.CreateQuiz(
		c.Request.Context(),
		middleware.MustUserID(c),
		classroomID,
		req.Title,
		req.LessonIDs,
		req.Phase,
	)
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, QuizDataResponse{Quiz: toQuizResponse(*item)})
}

// OpenQuiz godoc
// @Summary 发布班级小测
// @Description 教师发布小测后，班级学生可在学生端看到题目。
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "小测公开 ID"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /quizzes/{id}/open [post]
func (h *Handler) OpenQuiz(c *gin.Context) {
	h.mutateQuiz(c, h.service.OpenQuiz)
}

// CloseQuiz godoc
// @Summary 截止班级小测
// @Description 教师截止小测后，学生不能再提交答案。
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "小测公开 ID"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /quizzes/{id}/close [post]
func (h *Handler) CloseQuiz(c *gin.Context) {
	h.mutateQuiz(c, h.service.CloseQuiz)
}

// WithdrawQuiz godoc
// @Summary 撤回课堂活动
// @Description 教师将已发布或已截止的活动退回草稿，保留已有答卷。有关联复测时须先删除复测。
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "小测公开 ID"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /quizzes/{id}/withdraw [post]
func (h *Handler) WithdrawQuiz(c *gin.Context) {
	h.mutateQuiz(c, h.service.WithdrawQuiz)
}

// DeleteQuiz godoc
// @Summary 删除课堂活动
// @Description 教师删除自己创建的活动及全部答卷。有关联复测时须先删除复测。
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "小测公开 ID"
// @Success 200 {object} ClassroomMutationResponse
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /quizzes/{id} [delete]
func (h *Handler) DeleteQuiz(c *gin.Context) {
	h.mutateQuiz(c, h.service.DeleteQuiz)
}

func (h *Handler) mutateQuiz(c *gin.Context, mutate func(context.Context, uint, string) error) {
	quizID, ok := quizIDFromPath(c)
	if !ok {
		return
	}
	if err := mutate(c.Request.Context(), middleware.MustUserID(c), quizID); err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, ClassroomMutationResponse{Updated: true})
}

// QuizReport godoc
// @Summary 查询小测统计
// @Description 教师查看提交率、选项分布、未提交名单与逐份提交记录。
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Param id path string true "小测公开 ID"
// @Success 200 {object} QuizReportResponse
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /quizzes/{id}/submissions [get]
func (h *Handler) QuizReport(c *gin.Context) {
	quizID, ok := quizIDFromPath(c)
	if !ok {
		return
	}
	report, err := h.service.QuizReport(c.Request.Context(), middleware.MustUserID(c), quizID)
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, toQuizReportResponse(*report))
}

// StudentQuizzes godoc
// @Summary 查询学生端小测
// @Description 学生查询当前班级已发布的小测；响应不包含正确答案。
// @Tags classrooms
// @Produce json
// @Security BearerAuth
// @Success 200 {object} StudentQuizListResponse
// @Failure 403 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /student/quizzes [get]
func (h *Handler) StudentQuizzes(c *gin.Context) {
	classroom, items, err := h.service.StudentQuizzes(c.Request.Context(), middleware.MustUserID(c))
	if err != nil {
		h.writeError(c, err)
		return
	}
	views := make([]StudentQuizResponse, 0, len(items))
	for _, item := range items {
		views = append(views, toStudentQuizResponse(item))
	}
	response.Success(c, StudentQuizListResponse{
		ServerTime: time.Now().UTC(),
		Classroom:  toClassroomResponse(*classroom),
		Quizzes:    views,
	})
}

// SubmitQuiz godoc
// @Summary 提交小测答案
// @Description 学生提交一次答案并得到得分；重复提交返回 409。
// @Tags classrooms
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "小测公开 ID"
// @Param body body SubmitQuizRequest true "答案"
// @Success 200 {object} QuizSubmissionResultResponse
// @Failure 400 {object} response.Envelope
// @Failure 403 {object} response.Envelope
// @Failure 404 {object} response.Envelope
// @Failure 409 {object} response.Envelope
// @Failure 500 {object} response.Envelope
// @Router /quizzes/{id}/submissions [post]
func (h *Handler) SubmitQuiz(c *gin.Context) {
	quizID, ok := quizIDFromPath(c)
	if !ok {
		return
	}
	var req SubmitQuizRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.InvalidRequestBody(c, err)
		return
	}
	result, err := h.service.SubmitQuiz(c.Request.Context(), middleware.MustUserID(c), quizID, req.Answers, req.FieldAnswers)
	if err != nil {
		h.writeError(c, err)
		return
	}
	response.Success(c, QuizSubmissionResultResponse{
		Submitted: result.Submitted,
	})
}

func quizIDFromPath(c *gin.Context) (string, bool) {
	quizID := strings.TrimSpace(c.Param("id"))
	if quizID == "" {
		response.ErrorFrom(c, http.StatusBadRequest, errInvalidQuizID)
		return "", false
	}
	return quizID, true
}

func toQuizResponse(item domainclassroom.Quiz) QuizResponse {
	questions := make([]QuizQuestionResponse, 0, len(item.Questions))
	for _, question := range item.Questions {
		questions = append(questions, QuizQuestionResponse{
			Alignment: learningview.QuestionMapping(learning.QuestionAlignment(question.ID)),
			Formula:   question.Formula, Fields: quizFields(question.Fields),
			ID:       question.ID,
			LessonID: question.LessonID, ConceptID: question.ConceptID, ConceptTitle: question.ConceptTitle, Explanation: question.Explanation,
			Prompt:  question.Prompt,
			Options: append([]string{}, question.Options...),
			Answer:  question.Answer,
		})
	}
	return QuizResponse{
		HasGoalBaseline: item.GoalBaseline != nil,
		StartsAt:        item.StartsAt, Deadline: item.Deadline,
		Purpose: item.Purpose, TargetCount: len(item.TargetStudentIDs),
		ID:              item.PublicID,
		SourceQuizID:    item.SourceQuizID,
		Title:           item.Title,
		Phase:           item.Phase,
		Status:          item.Status,
		Questions:       questions,
		SubmissionCount: item.SubmissionCount,
		CreatedAt:       item.CreatedAt,
		OpenedAt:        item.OpenedAt,
		ClosedAt:        item.ClosedAt,
	}
}

func toStudentQuizResponse(item domainclassroom.Quiz) StudentQuizResponse {
	questions := make([]StudentQuizQuestionResponse, 0, len(item.Questions))
	for _, question := range item.Questions {
		fields := make([]StudentQuizFieldResponse, 0, len(question.Fields))
		for _, field := range question.Fields {
			fields = append(fields, StudentQuizFieldResponse{ID: field.ID, Label: field.Label, Unit: field.Unit})
		}
		questions = append(questions, StudentQuizQuestionResponse{
			Alignment: learningview.QuestionMapping(learning.QuestionAlignment(question.ID)),
			Formula:   question.Formula, Fields: fields,
			ID:      question.ID,
			Prompt:  question.Prompt,
			Options: append([]string{}, question.Options...),
		})
	}
	return StudentQuizResponse{
		StartsAt: item.StartsAt, Deadline: item.Deadline,
		Purpose:      item.Purpose,
		SourceQuizID: item.SourceQuizID, FieldAnswers: item.FieldAnswers,
		ID:        item.PublicID,
		Title:     item.Title,
		Phase:     item.Phase,
		Status:    item.Status,
		Questions: questions,
		OpenedAt:  item.OpenedAt,
		Submitted: item.Submitted,
		Answers:   item.Answers,
	}
}

func toQuizReportResponse(report appclassroom.QuizReport) QuizReportResponse {
	students := make([]StudentResponse, 0, len(report.Students))
	for _, item := range report.Students {
		students = append(students, toStudentResponse(item))
	}
	missing := make([]StudentResponse, 0, len(report.Missing))
	for _, item := range report.Missing {
		missing = append(missing, toStudentResponse(item))
	}
	submissions := make([]QuizSubmissionResponse, 0, len(report.Submissions))
	for _, item := range report.Submissions {
		submissions = append(submissions, QuizSubmissionResponse{
			FieldAnswers: item.FieldAnswers,
			StudentID:    item.StudentPublicID,
			StudentName:  item.StudentName,
			Username:     item.Username,
			Answers:      item.Answers,
			Score:        item.Score,
			SubmittedAt:  item.SubmittedAt,
		})
	}
	questions := make([]QuizQuestionStatisticsResponse, 0, len(report.Questions))
	for _, item := range report.Questions {
		questions = append(questions, QuizQuestionStatisticsResponse{
			Formula: item.Question.Formula, Fields: quizFields(item.Question.Fields),
			ID:           item.Question.ID,
			ConceptTitle: item.Question.ConceptTitle, Explanation: item.Question.Explanation,
			Prompt:       item.Question.Prompt,
			Options:      append([]string{}, item.Question.Options...),
			Answer:       item.Question.Answer,
			OptionCounts: item.OptionCounts,
			CorrectCount: item.CorrectCount,
		})
	}
	return QuizReportResponse{
		GoalComparison: (*GoalComparison)(report.Quiz.CompareGoal(report.Submissions)),
		Comparison:     toComparisonResponse(report.Comparison),
		Quiz:           toQuizResponse(report.Quiz),
		Students:       students,
		Submissions:    submissions,
		Missing:        missing,
		Statistics: QuizStatisticsResponse{
			StudentCount:    report.StudentCount,
			SubmissionCount: report.SubmissionCount,
			AverageScore:    report.AverageScore,
			Questions:       questions,
		},
	}
}

func toStudentResponse(item domainclassroom.Student) StudentResponse {
	return StudentResponse{
		ID:          item.PublicID,
		Username:    item.Username,
		DisplayName: item.DisplayName,
	}
}

func (h *Handler) writeQuizError(c *gin.Context, err error) bool {
	switch {
	case errors.Is(err, appclassroom.ErrQuizNotFound):
		response.ErrorFrom(c, http.StatusNotFound, err)
	case errors.Is(err, appclassroom.ErrQuizInvalid):
		response.ErrorFrom(c, http.StatusBadRequest, err)
	case errors.Is(err, appclassroom.ErrQuizClosed), errors.Is(err, appclassroom.ErrQuizSubmitted):
		response.ErrorFrom(c, http.StatusConflict, err)
	case errors.Is(err, appclassroom.ErrNotInClassroom), errors.Is(err, appclassroom.ErrCourseEnded):
		response.ErrorFrom(c, http.StatusForbidden, err)
	default:
		return false
	}
	return true
}

func toOptionalQuizQuestion(q *domainclassroom.QuizQuestion) *QuizQuestionResponse {
	if q == nil {
		return nil
	}
	return &QuizQuestionResponse{Alignment: learningview.QuestionMapping(learning.QuestionAlignment(q.ID)), Formula: q.Formula, Fields: quizFields(q.Fields), ID: q.ID, Prompt: q.Prompt, Options: append([]string{}, q.Options...), Answer: q.Answer, LessonID: q.LessonID, ConceptID: q.ConceptID, ConceptTitle: q.ConceptTitle, Explanation: q.Explanation}
}

func quizFields(fields []domainclassroom.QuizField) []QuizFieldResponse {
	result := make([]QuizFieldResponse, 0, len(fields))
	for _, field := range fields {
		result = append(result, QuizFieldResponse{ID: field.ID, Label: field.Label, Unit: field.Unit, Expected: field.Expected})
	}
	return result
}
