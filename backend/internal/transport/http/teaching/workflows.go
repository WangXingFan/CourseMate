package teaching

import (
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type MissingReasonRequest struct {
	AnonymousID string `json:"anonymousId"`
	Stage       string `json:"stage"`
	Reason      string `json:"reason"`
	Version     int    `json:"version"`
}

// StudyMissingReason godoc
// @Summary Record a student's missing-test reason without assigning zero
// @Tags teaching
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path string true "Study ID"
// @Param body body MissingReasonRequest true "Missing test"
// @Success 200 {object} SavedResponse
// @Router /teaching/studies/{id}/missing [put]
func (m *Module) StudyMissingReason(c *gin.Context) {
	var input MissingReasonRequest
	if !bind(c, &input) {
		return
	}
	err := m.service.StudyMissingReason(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), input.AnonymousID, input.Stage, input.Reason, input.Version)
	success(c, SavedResponse{err == nil}, err)
}

// Studies godoc
// @Summary Studies
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Success 200 {object} StudiesResponse
// @Router /teaching/studies [get]
func (m *Module) Studies(c *gin.Context) {
	items, err := m.service.Studies(c.Request.Context(), middleware.MustUserID(c))
	success(c, StudiesResponse{mapTeachingSlice(items, toStudy)}, err)
}

// CreateStudy godoc
// @Summary CreateStudy
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body Study true "Input"
// @Success 200 {object} Study
// @Router /teaching/studies [post]
func (m *Module) CreateStudy(c *gin.Context) {
	var input Study
	if !bind(c, &input) {
		return
	}
	item, err := m.service.CreateStudy(c.Request.Context(), middleware.MustUserID(c), fromStudy(input))
	success(c, mapTeachingPointer(item, toStudy), err)
}

// Study godoc
// @Summary Study
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Param id path string true "Record ID"
// @Success 200 {object} StudyResponse
// @Router /teaching/studies/{id} [get]
func (m *Module) Study(c *gin.Context) {
	item, answers, err := m.service.Study(c.Request.Context(), middleware.MustUserID(c), c.Param("id"))
	if err != nil {
		writeError(c, err)
		return
	}
	success(c, StudyResponse{toStudy(*item), mapTeachingSlice(answers, toStudyAnswer), toStudyReport(domain.BuildStudyReport(*item, answers))}, nil)
}

// StudyPhase godoc
// @Summary StudyPhase
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body PhaseRequest true "Input"
// @Param id path string true "Record ID"
// @Success 200 {object} Study
// @Router /teaching/studies/{id}/phase [put]
func (m *Module) StudyPhase(c *gin.Context) {
	var input PhaseRequest
	if !bind(c, &input) {
		return
	}
	item, err := m.service.StudyPhase(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), input.Phase, input.Version)
	success(c, mapTeachingPointer(item, toStudy), err)
}

// GradeStudy godoc
// @Summary GradeStudy
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body StudyGrade true "Input"
// @Param id path string true "Record ID"
// @Param answer path string true "Record ID"
// @Success 200 {object} SavedResponse
// @Router /teaching/studies/{id}/grades/{answer} [post]
func (m *Module) GradeStudy(c *gin.Context) {
	var input StudyGrade
	if !bind(c, &input) {
		return
	}
	err := m.service.GradeStudy(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("answer"), fromStudyGrade(input))
	success(c, SavedResponse{err == nil}, err)
}

// StudentStudies godoc
// @Summary StudentStudies
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Success 200 {object} StudentStudiesResponse
// @Router /teaching/student/studies [get]
func (m *Module) StudentStudies(c *gin.Context) {
	items, err := m.service.StudentStudies(c.Request.Context(), middleware.MustUserID(c))
	success(c, StudentStudiesResponse{mapTeachingSlice(items, toStudyStudentView)}, err)
}

// SubmitStudy godoc
// @Summary SubmitStudy
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body StudyAnswer true "Input"
// @Success 200 {object} SavedResponse
// @Router /teaching/student/studies/answers [post]
func (m *Module) SubmitStudy(c *gin.Context) {
	var input StudyAnswer
	if !bind(c, &input) {
		return
	}
	err := m.service.SubmitStudy(c.Request.Context(), middleware.MustUserID(c), fromStudyAnswer(input))
	success(c, SavedResponse{err == nil}, err)
}

// Projects godoc
// @Summary Projects
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Success 200 {object} ProjectsResponse
// @Router /teaching/projects [get]
func (m *Module) Projects(c *gin.Context) {
	items, err := m.service.Projects(c.Request.Context(), middleware.MustUserID(c))
	success(c, ProjectsResponse{mapTeachingSlice(items, toTeachingProject), mapTeachingSlice(domain.ProjectTemplates(), toTeachingProject)}, err)
}

// CreateProject godoc
// @Summary CreateProject
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body TeachingProject true "Input"
// @Success 200 {object} TeachingProject
// @Router /teaching/projects [post]
func (m *Module) CreateProject(c *gin.Context) {
	var input TeachingProject
	if !bind(c, &input) {
		return
	}
	item, err := m.service.CreateProject(c.Request.Context(), middleware.MustUserID(c), fromTeachingProject(input))
	success(c, mapTeachingPointer(item, toTeachingProject), err)
}

// ProjectReport godoc
// @Summary ProjectReport
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Param id path string true "Record ID"
// @Success 200 {object} ProjectReport
// @Router /teaching/projects/{id} [get]
func (m *Module) ProjectReport(c *gin.Context) {
	item, err := m.service.ProjectReport(c.Request.Context(), middleware.MustUserID(c), c.Param("id"))
	success(c, mapTeachingPointer(item, toProjectReport), err)
}

// GradeProject godoc
// @Summary GradeProject
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body ProjectGrade true "Input"
// @Param id path string true "Record ID"
// @Param answer path string true "Record ID"
// @Success 200 {object} SavedResponse
// @Router /teaching/projects/{id}/grades/{answer} [post]
func (m *Module) GradeProject(c *gin.Context) {
	var input ProjectGrade
	if !bind(c, &input) {
		return
	}
	err := m.service.GradeProject(c.Request.Context(), middleware.MustUserID(c), c.Param("id"), c.Param("answer"), fromProjectGrade(input))
	success(c, SavedResponse{err == nil}, err)
}

// StudentProjects godoc
// @Summary StudentProjects
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Success 200 {object} StudentProjectsResponse
// @Router /teaching/student/projects [get]
func (m *Module) StudentProjects(c *gin.Context) {
	items, err := m.service.StudentProjects(c.Request.Context(), middleware.MustUserID(c))
	success(c, StudentProjectsResponse{mapTeachingSlice(items, toProjectView)}, err)
}

// SubmitProject godoc
// @Summary SubmitProject
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body ProjectSubmission true "Input"
// @Success 200 {object} SavedResponse
// @Router /teaching/student/projects/answers [post]
func (m *Module) SubmitProject(c *gin.Context) {
	var input ProjectSubmission
	if !bind(c, &input) {
		return
	}
	err := m.service.SubmitProject(c.Request.Context(), middleware.MustUserID(c), fromProjectSubmission(input))
	success(c, SavedResponse{err == nil}, err)
}

// ReviewProject godoc
// @Summary ReviewProject
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body ProjectReview true "Input"
// @Success 200 {object} SavedResponse
// @Router /teaching/student/projects/reviews [post]
func (m *Module) ReviewProject(c *gin.Context) {
	var input ProjectReview
	if !bind(c, &input) {
		return
	}
	err := m.service.ReviewProject(c.Request.Context(), middleware.MustUserID(c), fromProjectReview(input))
	success(c, SavedResponse{err == nil}, err)
}

// Portfolios godoc
// @Summary Portfolios
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Success 200 {object} PortfoliosResponse
// @Router /teaching/portfolios [get]
func (m *Module) Portfolios(c *gin.Context) {
	items, err := m.service.Portfolios(c.Request.Context(), middleware.MustUserID(c))
	success(c, PortfoliosResponse{mapTeachingSlice(items, toTeachingPortfolio)}, err)
}

// SavePortfolio godoc
// @Summary SavePortfolio
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Accept json
// @Param body body TeachingPortfolio true "Input"
// @Success 200 {object} TeachingPortfolio
// @Router /teaching/portfolios [put]
func (m *Module) SavePortfolio(c *gin.Context) {
	var input TeachingPortfolio
	if !bind(c, &input) {
		return
	}
	item, err := m.service.SavePortfolio(c.Request.Context(), middleware.MustUserID(c), fromTeachingPortfolio(input))
	success(c, mapTeachingPointer(item, toTeachingPortfolio), err)
}
