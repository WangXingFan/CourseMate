package teaching

import (
	"errors"
	"net/http"
	"strconv"

	app "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/teaching"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/shared/response"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/transport/http/middleware"
	"github.com/gin-gonic/gin"
)

type Module struct{ service *app.Service }

func NewModule(s *app.Service) *Module { return &Module{service: s} }
func (m *Module) RegisterRoutes(g *gin.RouterGroup) {
	g.GET("/teaching/history", m.History)
	g.GET("/teaching/history/export", m.HistoryExport)
	g.GET("/teaching/classrooms", m.Classrooms)
	g.GET("/teaching/graph", m.Graph)
	g.PUT("/teaching/graph", m.SaveGraph)
	g.GET("/teaching/studies", m.Studies)
	g.POST("/teaching/studies", m.CreateStudy)
	g.GET("/teaching/studies/:id", m.Study)
	g.PUT("/teaching/studies/:id/phase", m.StudyPhase)
	g.PUT("/teaching/studies/:id/missing", m.StudyMissingReason)
	g.POST("/teaching/studies/:id/grades/:answer", m.GradeStudy)
	g.GET("/teaching/studies/:id/export", m.StudyExport)
	g.GET("/teaching/student/studies", m.StudentStudies)
	g.POST("/teaching/student/studies/answers", m.SubmitStudy)
	g.GET("/teaching/projects", m.Projects)
	g.POST("/teaching/projects", m.CreateProject)
	g.GET("/teaching/projects/:id", m.ProjectReport)
	g.POST("/teaching/projects/:id/grades/:answer", m.GradeProject)
	g.GET("/teaching/student/projects", m.StudentProjects)
	g.POST("/teaching/student/projects/answers", m.SubmitProject)
	g.POST("/teaching/student/projects/reviews", m.ReviewProject)
	g.GET("/teaching/portfolios", m.Portfolios)
	g.PUT("/teaching/portfolios", m.SavePortfolio)
	g.GET("/teaching/portfolios/:id/export", m.PortfolioExport)
}
func writeError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, app.ErrForbidden):
		response.ErrorFrom(c, http.StatusForbidden, err)
	case errors.Is(err, app.ErrInvalid):
		response.ErrorFrom(c, http.StatusBadRequest, err)
	case app.IsMissing(err):
		response.ErrorFrom(c, http.StatusNotFound, err)
	case app.IsConflict(err):
		response.ErrorFrom(c, http.StatusConflict, err)
	default:
		_ = c.Error(err)
		response.InternalError(c)
	}
}
func success(c *gin.Context, result any, err error) {
	if err != nil {
		writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	response.Success(c, result)
}
func bind(c *gin.Context, target any) bool {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 2<<20)
	if err := c.ShouldBindJSON(target); err != nil {
		response.InvalidRequestBody(c, err)
		return false
	}
	return true
}
func historyFilter(c *gin.Context) (domain.HistoryFilter, error) {
	id := uint64(0)
	if v := c.Query("cohortId"); v != "" {
		n, err := strconv.ParseUint(v, 10, 32)
		if err != nil {
			return domain.HistoryFilter{}, app.ErrInvalid
		}
		id = n
	}
	return domain.HistoryFilter{CohortID: uint(id), Term: c.Query("term"), Query: c.Query("q"), BaselineOnly: c.Query("baseline") == "true"}, nil
}

type HistoryResponse struct {
	Overview HistoricalOverview `json:"overview"`
	Cohorts  []HistoricalCohort `json:"cohorts"`
}
type GraphResponse struct {
	Graph CourseGraph `json:"graph"`
}
type TeachingClassroomsResponse struct {
	Classrooms []TeachingClassroom `json:"classrooms"`
}
type StudiesResponse struct {
	Studies []Study `json:"studies"`
}
type StudyResponse struct {
	Study   Study         `json:"study"`
	Answers []StudyAnswer `json:"answers"`
	Report  StudyReport   `json:"report"`
}
type PhaseRequest struct {
	Phase   string `json:"phase"`
	Version int    `json:"version"`
}
type StudentStudiesResponse struct {
	Studies []StudyStudentView `json:"studies"`
}
type ProjectsResponse struct {
	Projects  []TeachingProject `json:"projects"`
	Templates []TeachingProject `json:"templates"`
}
type StudentProjectsResponse struct {
	Projects []ProjectView `json:"projects"`
}
type PortfoliosResponse struct {
	Portfolios []TeachingPortfolio `json:"portfolios"`
}
type SavedResponse struct {
	Saved bool `json:"saved"`
}

// History godoc
// @Summary Historical student records and cohort statistics
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Param cohortId query int false "Historical cohort"
// @Param term query string false "Academic term"
// @Param q query string false "Student number or name"
// @Param baseline query bool false "Completed baseline cohorts only"
// @Success 200 {object} HistoryResponse
// @Router /teaching/history [get]
func (m *Module) History(c *gin.Context) {
	filter, err := historyFilter(c)
	if err != nil {
		writeError(c, err)
		return
	}
	cohorts, err := m.service.History(c.Request.Context(), middleware.MustUserID(c), filter)
	overview := domain.HistoricalStatistics(cohorts)
	if filter.CohortID == 0 && filter.Query == "" {
		for i := range cohorts {
			cohorts[i].Students = nil
			cohorts[i].Daily = nil
		}
	}
	success(c, HistoryResponse{Overview: toHistoricalOverview(overview), Cohorts: mapTeachingSlice(cohorts, toHistoricalCohort)}, err)
}

// HistoryExport godoc
// @Summary Export historical grades and evidence workbook
// @Tags teaching
// @Produce application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
// @Security BearerAuth
// @Param cohortId query int false "Historical cohort"
// @Param term query string false "Academic term"
// @Param baseline query bool false "Baseline only"
// @Param q query string false "Student number or name"
// @Success 200 {file} file
// @Router /teaching/history/export [get]
func (m *Module) HistoryExport(c *gin.Context) {
	filter, err := historyFilter(c)
	if err != nil {
		writeError(c, err)
		return
	}
	cohorts, err := m.service.History(c.Request.Context(), middleware.MustUserID(c), filter)
	if err != nil {
		writeError(c, err)
		return
	}
	data, err := app.HistoryWorkbook(cohorts)
	if err != nil {
		writeError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	c.Header("Content-Disposition", "attachment; filename=historical-grades.xlsx")
	c.Data(200, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data)
}

// Classrooms godoc
// @Summary Teaching class roster for task creation
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Success 200 {object} TeachingClassroomsResponse
// @Router /teaching/classrooms [get]
func (m *Module) Classrooms(c *gin.Context) {
	items, err := m.service.Classrooms(c.Request.Context(), middleware.MustUserID(c))
	success(c, TeachingClassroomsResponse{mapTeachingSlice(items, toTeachingClassroom)}, err)
}

// Graph godoc
// @Summary Published signals course graph
// @Tags teaching
// @Produce json
// @Security BearerAuth
// @Success 200 {object} GraphResponse
// @Router /teaching/graph [get]
func (m *Module) Graph(c *gin.Context) {
	graph, err := m.service.Graph(c.Request.Context())
	if err != nil {
		writeError(c, err)
		return
	}
	success(c, GraphResponse{toCourseGraph(*graph)}, nil)
}

// SaveGraph godoc
// @Summary Publish updated course graph with optimistic version
// @Tags teaching
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param body body CourseGraph true "Graph"
// @Success 200 {object} GraphResponse
// @Router /teaching/graph [put]
func (m *Module) SaveGraph(c *gin.Context) {
	var input CourseGraph
	if !bind(c, &input) {
		return
	}
	graph, err := m.service.SaveGraph(c.Request.Context(), middleware.MustUserID(c), fromCourseGraph(input))
	if err != nil {
		writeError(c, err)
		return
	}
	success(c, GraphResponse{toCourseGraph(*graph)}, nil)
}
