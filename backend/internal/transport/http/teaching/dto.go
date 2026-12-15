package teaching

import (
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"time"
)

type GraphResource struct {
	Title  string `json:"title"`
	URL    string `json:"url"`
	Source string `json:"source"`
}

type GraphNode struct {
	ID          string          `json:"id"`
	Kind        string          `json:"kind"`
	Title       string          `json:"title"`
	Description string          `json:"description"`
	Chapter     string          `json:"chapter"`
	LessonID    string          `json:"lessonId"`
	Resources   []GraphResource `json:"resources"`
}

type GraphEdge struct {
	From string `json:"from"`
	To   string `json:"to"`
	Kind string `json:"kind"`
}

type CourseGraph struct {
	Version int         `json:"version"`
	Nodes   []GraphNode `json:"nodes"`
	Edges   []GraphEdge `json:"edges"`
}

type HistoricalResult struct {
	Title       string   `json:"title"`
	Kind        string   `json:"kind"`
	SourceKey   string   `json:"sourceKey"`
	Score       *float64 `json:"score" extensions:"x-nullable"`
	SubmittedAt string   `json:"submittedAt"`
	Status      string   `json:"status"`
}

type HistoricalResource struct {
	Chapter string            `json:"chapter"`
	Title   string            `json:"title"`
	Kind    string            `json:"kind"`
	Values  map[string]string `json:"values"`
}

type HistoricalStudent struct {
	ID             uint                 `json:"id"`
	CohortID       uint                 `json:"cohortId"`
	CohortName     string               `json:"cohortName"`
	Term           string               `json:"term"`
	SourceUID      string               `json:"sourceUid"`
	StudentNumber  string               `json:"studentNumber"`
	Name           string               `json:"name"`
	IdentityStatus string               `json:"identityStatus"`
	Profile        map[string]string    `json:"profile"`
	Scores         map[string]*float64  `json:"scores"`
	Final          *float64             `json:"final" extensions:"x-nullable"`
	Progress       map[string]string    `json:"progress"`
	Discussion     map[string]string    `json:"discussion"`
	Results        []HistoricalResult   `json:"results"`
	Resources      []HistoricalResource `json:"resources"`
}

type HistoricalCohort struct {
	ID          uint                `json:"id"`
	SourceID    string              `json:"sourceId"`
	Name        string              `json:"name"`
	Term        string              `json:"term"`
	TeacherName string              `json:"teacherName"`
	SourceFile  string              `json:"sourceFile"`
	Fingerprint string              `json:"fingerprint"`
	ExportedAt  string              `json:"exportedAt"`
	Baseline    bool                `json:"baseline"`
	Status      string              `json:"status"`
	Weights     map[string]float64  `json:"weights"`
	Daily       []map[string]string `json:"daily"`
	Students    []HistoricalStudent `json:"students"`
	ImportedAt  time.Time           `json:"importedAt"`
}

type HistoricalAssessment struct {
	Title        string  `json:"title"`
	Kind         string  `json:"kind"`
	Expected     int     `json:"expected"`
	Submitted    int     `json:"submitted"`
	Graded       int     `json:"graded"`
	ScoreSum     float64 `json:"scoreSum"`
	Distribution [5]int  `json:"distribution"`
}

type HistoricalOverview struct {
	Cohorts     []HistoricalCohort        `json:"cohorts"`
	Assessments []HistoricalAssessment    `json:"assessments"`
	Enrollments int                       `json:"enrollments"`
	People      int                       `json:"people"`
	Comparison  []HistoricalCohortSummary `json:"comparison"`
	Resources   HistoricalResourceSummary `json:"resources"`
}

type HistoricalCohortSummary struct {
	ID           uint                   `json:"id"`
	Name         string                 `json:"name"`
	Term         string                 `json:"term"`
	Baseline     bool                   `json:"baseline"`
	Enrollments  int                    `json:"enrollments"`
	Graded       int                    `json:"graded"`
	Mean         *float64               `json:"mean" extensions:"x-nullable"`
	Distribution [5]int                 `json:"distribution"`
	Assessments  []HistoricalAssessment `json:"assessments"`
}

type HistoricalResourceSummary struct {
	TaskRecords    int            `json:"taskRecords"`
	CompletedTasks int            `json:"completedTasks"`
	VideoRecords   int            `json:"videoRecords"`
	WatchedVideos  int            `json:"watchedVideos"`
	WatchMinutes   float64        `json:"watchMinutes"`
	Attendance     map[string]int `json:"attendance"`
}

type ImportSummary struct {
	SourceFile string   `json:"sourceFile"`
	CohortName string   `json:"cohortName"`
	Term       string   `json:"term"`
	Students   int      `json:"students"`
	Created    int      `json:"created"`
	Linked     int      `json:"linked"`
	Unresolved int      `json:"unresolved"`
	Unchanged  bool     `json:"unchanged"`
	Warnings   []string `json:"warnings"`
}

type TeachingClassroom struct {
	ID      uint          `json:"id"`
	Name    string        `json:"name"`
	Members []StudyMember `json:"members"`
}

type ProjectCriterion struct {
	ID          string  `json:"id"`
	Title       string  `json:"title"`
	Description string  `json:"description"`
	Maximum     float64 `json:"maximum"`
}

type TeachingProject struct {
	ID           string             `json:"id"`
	Version      int                `json:"version"`
	ClassroomID  uint               `json:"classroomId"`
	Term         string             `json:"term"`
	Title        string             `json:"title"`
	LessonID     string             `json:"lessonId"`
	Level        string             `json:"level"`
	Instructions string             `json:"instructions"`
	Resources    []GraphResource    `json:"resources"`
	Criteria     []ProjectCriterion `json:"criteria"`
	Members      []StudyMember      `json:"members"`
	Deadline     string             `json:"deadline"`
	Phase        string             `json:"phase"`
	CreatedAt    time.Time          `json:"createdAt"`
}

type ProjectGrade struct {
	Scores   []float64 `json:"scores"`
	Comment  string    `json:"comment"`
	AuthorID uint      `json:"authorId"`
	At       time.Time `json:"at"`
}

type ProjectSubmission struct {
	ID           string         `json:"id"`
	ProjectID    string         `json:"projectId"`
	UserID       uint           `json:"userId"`
	Prediction   string         `json:"prediction"`
	Parameters   string         `json:"parameters"`
	Observations string         `json:"observations"`
	Explanation  string         `json:"explanation"`
	Revision     string         `json:"revision"`
	AIAdvice     string         `json:"aiAdvice"`
	Verification string         `json:"verification"`
	EvidenceURL  string         `json:"evidenceUrl"`
	SelfScores   []float64      `json:"selfScores"`
	SubmittedAt  time.Time      `json:"submittedAt"`
	Grades       []ProjectGrade `json:"grades"`
}

type ProjectReview struct {
	ID        string       `json:"id"`
	ProjectID string       `json:"projectId"`
	TargetID  uint         `json:"targetId"`
	UserID    uint         `json:"userId"`
	Grade     ProjectGrade `json:"grade"`
}

type ProjectView struct {
	Project    TeachingProject    `json:"project"`
	Submission *ProjectSubmission `json:"submission" extensions:"x-nullable"`
	Peer       *ProjectSubmission `json:"peer" extensions:"x-nullable"`
	Review     *ProjectReview     `json:"review" extensions:"x-nullable"`
}

type ProjectReport struct {
	Project        TeachingProject     `json:"project"`
	Submissions    []ProjectSubmission `json:"submissions"`
	Reviews        []ProjectReview     `json:"reviews"`
	CriterionMeans []*float64          `json:"criterionMeans"`
	Graded         int                 `json:"graded"`
}

type QualityEntry struct {
	ID       string  `json:"id"`
	Kind     string  `json:"kind"`
	LessonID string  `json:"lessonId"`
	Title    string  `json:"title"`
	Evidence string  `json:"evidence"`
	Action   string  `json:"action"`
	Followup string  `json:"followup"`
	Date     string  `json:"date"`
	Count    int     `json:"count"`
	Minutes  float64 `json:"minutes"`
}

type TeachingPortfolio struct {
	ID          string             `json:"id"`
	Version     int                `json:"version"`
	ClassroomID uint               `json:"classroomId"`
	Term        string             `json:"term"`
	Threshold   float64            `json:"threshold"`
	RulesLocked bool               `json:"rulesLocked"`
	Weights     map[string]float64 `json:"weights"`
	Entries     []QualityEntry     `json:"entries"`
	Resources   []GraphResource    `json:"resources"`
}

type StudyMember struct {
	UserID      uint   `json:"userId"`
	Number      string `json:"number"`
	Name        string `json:"name"`
	AnonymousID string `json:"anonymousId"`
	Order       string `json:"order"`
}

type Study struct {
	MissingReasons map[string]string `json:"missingReasons"`
	ID             string            `json:"id"`
	Version        int               `json:"version"`
	Title          string            `json:"title"`
	Term           string            `json:"term"`
	ClassroomID    uint              `json:"classroomId"`
	Phase          string            `json:"phase"`
	Threshold      float64           `json:"threshold"`
	AIEnabledAt    string            `json:"aiEnabledAt"`
	DelayedAt      string            `json:"delayedAt"`
	RubricVersion  string            `json:"rubricVersion"`
	Members        []StudyMember     `json:"members"`
	Changes        []StudyChange     `json:"changes"`
}

type StudyChange struct {
	Phase string    `json:"phase"`
	At    time.Time `json:"at"`
}

type StudyQuestion struct {
	ID      string  `json:"id"`
	Title   string  `json:"title"`
	Prompt  string  `json:"prompt"`
	Maximum float64 `json:"maximum"`
}

type StudyForm struct {
	Code      string          `json:"code"`
	Context   string          `json:"context"`
	Questions []StudyQuestion `json:"questions"`
}

type StudyGrade struct {
	Scores   []float64      `json:"scores"`
	Rubric   []RubricRating `json:"rubric"`
	Reason   string         `json:"reason"`
	GradedBy uint           `json:"gradedBy"`
	GradedAt time.Time      `json:"gradedAt"`
}

type RubricRating struct {
	Score *float64 `json:"score" extensions:"x-nullable"`
}

type StudyAnswer struct {
	ID              string       `json:"id"`
	StudyID         string       `json:"studyId"`
	UserID          uint         `json:"userId"`
	Stage           string       `json:"stage"`
	FormCode        string       `json:"formCode"`
	Answers         []string     `json:"answers"`
	StartedAt       time.Time    `json:"startedAt"`
	SubmittedAt     time.Time    `json:"submittedAt"`
	Independent     bool         `json:"independent"`
	OriginalAttempt string       `json:"originalAttempt"`
	AIAdvice        string       `json:"aiAdvice"`
	Verification    string       `json:"verification"`
	Source          string       `json:"source"`
	ExternalAI      string       `json:"externalAi"`
	Feedback        string       `json:"feedback"`
	Grades          []StudyGrade `json:"grades"`
}

type StudyStudentView struct {
	Study       Study        `json:"study"`
	AnonymousID string       `json:"anonymousId"`
	Form        *StudyForm   `json:"form" extensions:"x-nullable"`
	Answer      *StudyAnswer `json:"answer" extensions:"x-nullable"`
}

type StudyPair struct {
	AnonymousID string   `json:"anonymousId"`
	Order       string   `json:"order"`
	Pre         *float64 `json:"pre" extensions:"x-nullable"`
	Post        *float64 `json:"post" extensions:"x-nullable"`
	Delayed     *float64 `json:"delayed" extensions:"x-nullable"`
	Difference  *float64 `json:"difference" extensions:"x-nullable"`
	DelayedDays *float64 `json:"delayedDays" extensions:"x-nullable"`
}

type StudyMetric struct {
	Name       string   `json:"name"`
	Paired     int      `json:"paired"`
	PreMean    *float64 `json:"preMean" extensions:"x-nullable"`
	PostMean   *float64 `json:"postMean" extensions:"x-nullable"`
	Difference *float64 `json:"difference" extensions:"x-nullable"`
}

type StudyReport struct {
	Study             Study         `json:"study"`
	Registered        int           `json:"registered"`
	PreCount          int           `json:"preCount"`
	PostCount         int           `json:"postCount"`
	DelayedCount      int           `json:"delayedCount"`
	PreSubmitted      int           `json:"preSubmitted"`
	PostSubmitted     int           `json:"postSubmitted"`
	DelayedSubmitted  int           `json:"delayedSubmitted"`
	LearningSubmitted int           `json:"learningSubmitted"`
	Paired            int           `json:"paired"`
	Triple            int           `json:"triple"`
	Improved          int           `json:"improved"`
	Same              int           `json:"same"`
	Declined          int           `json:"declined"`
	PreMean           *float64      `json:"preMean" extensions:"x-nullable"`
	PostMean          *float64      `json:"postMean" extensions:"x-nullable"`
	Difference        *float64      `json:"difference" extensions:"x-nullable"`
	TriplePostMean    *float64      `json:"triplePostMean" extensions:"x-nullable"`
	DelayedMean       *float64      `json:"delayedMean" extensions:"x-nullable"`
	Attained          int           `json:"attained"`
	Pairs             []StudyPair   `json:"pairs"`
	Metrics           []StudyMetric `json:"metrics"`
}

func toGraphResource(v domain.GraphResource) GraphResource {
	return GraphResource{
		Title:  v.Title,
		URL:    v.URL,
		Source: v.Source,
	}
}

func fromGraphResource(v GraphResource) domain.GraphResource {
	return domain.GraphResource{
		Title:  v.Title,
		URL:    v.URL,
		Source: v.Source,
	}
}

func toGraphNode(v domain.GraphNode) GraphNode {
	return GraphNode{
		ID:          v.ID,
		Kind:        v.Kind,
		Title:       v.Title,
		Description: v.Description,
		Chapter:     v.Chapter,
		LessonID:    v.LessonID,
		Resources:   mapTeachingSlice(v.Resources, toGraphResource),
	}
}

func fromGraphNode(v GraphNode) domain.GraphNode {
	return domain.GraphNode{
		ID:          v.ID,
		Kind:        v.Kind,
		Title:       v.Title,
		Description: v.Description,
		Chapter:     v.Chapter,
		LessonID:    v.LessonID,
		Resources:   mapTeachingSlice(v.Resources, fromGraphResource),
	}
}

func toGraphEdge(v domain.GraphEdge) GraphEdge {
	return GraphEdge{
		From: v.From,
		To:   v.To,
		Kind: v.Kind,
	}
}

func fromGraphEdge(v GraphEdge) domain.GraphEdge {
	return domain.GraphEdge{
		From: v.From,
		To:   v.To,
		Kind: v.Kind,
	}
}

func toCourseGraph(v domain.CourseGraph) CourseGraph {
	return CourseGraph{
		Version: v.Version,
		Nodes:   mapTeachingSlice(v.Nodes, toGraphNode),
		Edges:   mapTeachingSlice(v.Edges, toGraphEdge),
	}
}

func fromCourseGraph(v CourseGraph) domain.CourseGraph {
	return domain.CourseGraph{
		Version: v.Version,
		Nodes:   mapTeachingSlice(v.Nodes, fromGraphNode),
		Edges:   mapTeachingSlice(v.Edges, fromGraphEdge),
	}
}

func toHistoricalResult(v domain.HistoricalResult) HistoricalResult {
	return HistoricalResult{
		Title:       v.Title,
		Kind:        v.Kind,
		SourceKey:   v.SourceKey,
		Score:       v.Score,
		SubmittedAt: v.SubmittedAt,
		Status:      v.Status,
	}
}

func toHistoricalResource(v domain.HistoricalResource) HistoricalResource {
	return HistoricalResource{
		Chapter: v.Chapter,
		Title:   v.Title,
		Kind:    v.Kind,
		Values:  v.Values,
	}
}

func toHistoricalStudent(v domain.HistoricalStudent) HistoricalStudent {
	return HistoricalStudent{
		ID:             v.ID,
		CohortID:       v.CohortID,
		CohortName:     v.CohortName,
		Term:           v.Term,
		SourceUID:      v.SourceUID,
		StudentNumber:  v.StudentNumber,
		Name:           v.Name,
		IdentityStatus: v.IdentityStatus,
		Profile:        v.Profile,
		Scores:         v.Scores,
		Final:          v.Final,
		Progress:       v.Progress,
		Discussion:     v.Discussion,
		Results:        mapTeachingSlice(v.Results, toHistoricalResult),
		Resources:      mapTeachingSlice(v.Resources, toHistoricalResource),
	}
}

func toHistoricalCohort(v domain.HistoricalCohort) HistoricalCohort {
	return HistoricalCohort{
		ID:          v.ID,
		SourceID:    v.SourceID,
		Name:        v.Name,
		Term:        v.Term,
		TeacherName: v.TeacherName,
		SourceFile:  v.SourceFile,
		Fingerprint: v.Fingerprint,
		ExportedAt:  v.ExportedAt,
		Baseline:    v.Baseline,
		Status:      v.Status,
		Weights:     v.Weights,
		Daily:       v.Daily,
		Students:    mapTeachingSlice(v.Students, toHistoricalStudent),
		ImportedAt:  v.ImportedAt,
	}
}

func toHistoricalAssessment(v domain.HistoricalAssessment) HistoricalAssessment {
	return HistoricalAssessment{
		Title:        v.Title,
		Kind:         v.Kind,
		Expected:     v.Expected,
		Submitted:    v.Submitted,
		Graded:       v.Graded,
		ScoreSum:     v.ScoreSum,
		Distribution: v.Distribution,
	}
}

func toHistoricalOverview(v domain.HistoricalOverview) HistoricalOverview {
	return HistoricalOverview{
		Cohorts:     mapTeachingSlice(v.Cohorts, toHistoricalCohort),
		Assessments: mapTeachingSlice(v.Assessments, toHistoricalAssessment),
		Enrollments: v.Enrollments,
		People:      v.People,
		Comparison:  mapTeachingSlice(v.Comparison, toHistoricalCohortSummary),
		Resources:   toHistoricalResourceSummary(v.Resources),
	}
}

func toHistoricalCohortSummary(v domain.HistoricalCohortSummary) HistoricalCohortSummary {
	return HistoricalCohortSummary{
		ID:           v.ID,
		Name:         v.Name,
		Term:         v.Term,
		Baseline:     v.Baseline,
		Enrollments:  v.Enrollments,
		Graded:       v.Graded,
		Mean:         v.Mean,
		Distribution: v.Distribution,
		Assessments:  mapTeachingSlice(v.Assessments, toHistoricalAssessment),
	}
}

func toHistoricalResourceSummary(v domain.HistoricalResourceSummary) HistoricalResourceSummary {
	return HistoricalResourceSummary{
		TaskRecords:    v.TaskRecords,
		CompletedTasks: v.CompletedTasks,
		VideoRecords:   v.VideoRecords,
		WatchedVideos:  v.WatchedVideos,
		WatchMinutes:   v.WatchMinutes,
		Attendance:     v.Attendance,
	}
}

func toTeachingClassroom(v domain.TeachingClassroom) TeachingClassroom {
	return TeachingClassroom{
		ID:      v.ID,
		Name:    v.Name,
		Members: mapTeachingSlice(v.Members, toStudyMember),
	}
}

func toProjectCriterion(v domain.ProjectCriterion) ProjectCriterion {
	return ProjectCriterion{
		ID:          v.ID,
		Title:       v.Title,
		Description: v.Description,
		Maximum:     v.Maximum,
	}
}

func fromProjectCriterion(v ProjectCriterion) domain.ProjectCriterion {
	return domain.ProjectCriterion{
		ID:          v.ID,
		Title:       v.Title,
		Description: v.Description,
		Maximum:     v.Maximum,
	}
}

func toTeachingProject(v domain.TeachingProject) TeachingProject {
	return TeachingProject{
		ID:           v.ID,
		Version:      v.Version,
		ClassroomID:  v.ClassroomID,
		Term:         v.Term,
		Title:        v.Title,
		LessonID:     v.LessonID,
		Level:        v.Level,
		Instructions: v.Instructions,
		Resources:    mapTeachingSlice(v.Resources, toGraphResource),
		Criteria:     mapTeachingSlice(v.Criteria, toProjectCriterion),
		Members:      mapTeachingSlice(v.Members, toStudyMember),
		Deadline:     v.Deadline,
		Phase:        v.Phase,
		CreatedAt:    v.CreatedAt,
	}
}

func fromTeachingProject(v TeachingProject) domain.TeachingProject {
	return domain.TeachingProject{
		ID:           v.ID,
		Version:      v.Version,
		ClassroomID:  v.ClassroomID,
		Term:         v.Term,
		Title:        v.Title,
		LessonID:     v.LessonID,
		Level:        v.Level,
		Instructions: v.Instructions,
		Resources:    mapTeachingSlice(v.Resources, fromGraphResource),
		Criteria:     mapTeachingSlice(v.Criteria, fromProjectCriterion),
		Members:      mapTeachingSlice(v.Members, fromStudyMember),
		Deadline:     v.Deadline,
		Phase:        v.Phase,
		CreatedAt:    v.CreatedAt,
	}
}

func toProjectGrade(v domain.ProjectGrade) ProjectGrade {
	return ProjectGrade{
		Scores:   v.Scores,
		Comment:  v.Comment,
		AuthorID: v.AuthorID,
		At:       v.At,
	}
}

func fromProjectGrade(v ProjectGrade) domain.ProjectGrade {
	return domain.ProjectGrade{
		Scores:   v.Scores,
		Comment:  v.Comment,
		AuthorID: v.AuthorID,
		At:       v.At,
	}
}

func toProjectSubmission(v domain.ProjectSubmission) ProjectSubmission {
	return ProjectSubmission{
		ID:           v.ID,
		ProjectID:    v.ProjectID,
		UserID:       v.UserID,
		Prediction:   v.Prediction,
		Parameters:   v.Parameters,
		Observations: v.Observations,
		Explanation:  v.Explanation,
		Revision:     v.Revision,
		AIAdvice:     v.AIAdvice,
		Verification: v.Verification,
		EvidenceURL:  v.EvidenceURL,
		SelfScores:   v.SelfScores,
		SubmittedAt:  v.SubmittedAt,
		Grades:       mapTeachingSlice(v.Grades, toProjectGrade),
	}
}

func fromProjectSubmission(v ProjectSubmission) domain.ProjectSubmission {
	return domain.ProjectSubmission{
		ID:           v.ID,
		ProjectID:    v.ProjectID,
		UserID:       v.UserID,
		Prediction:   v.Prediction,
		Parameters:   v.Parameters,
		Observations: v.Observations,
		Explanation:  v.Explanation,
		Revision:     v.Revision,
		AIAdvice:     v.AIAdvice,
		Verification: v.Verification,
		EvidenceURL:  v.EvidenceURL,
		SelfScores:   v.SelfScores,
		SubmittedAt:  v.SubmittedAt,
		Grades:       mapTeachingSlice(v.Grades, fromProjectGrade),
	}
}

func toProjectReview(v domain.ProjectReview) ProjectReview {
	return ProjectReview{
		ID:        v.ID,
		ProjectID: v.ProjectID,
		TargetID:  v.TargetID,
		UserID:    v.UserID,
		Grade:     toProjectGrade(v.Grade),
	}
}

func fromProjectReview(v ProjectReview) domain.ProjectReview {
	return domain.ProjectReview{
		ID:        v.ID,
		ProjectID: v.ProjectID,
		TargetID:  v.TargetID,
		UserID:    v.UserID,
		Grade:     fromProjectGrade(v.Grade),
	}
}

func toProjectView(v domain.ProjectView) ProjectView {
	if v.Submission != nil {
		submission := *v.Submission
		submission.Grades = nil
		submission.SelfScores = nil
		v.Submission = &submission
	}
	return ProjectView{
		Project:    toTeachingProject(v.Project),
		Submission: mapTeachingPointer(v.Submission, toProjectSubmission),
		Peer:       mapTeachingPointer(v.Peer, toProjectSubmission),
		Review:     mapTeachingPointer(v.Review, toProjectReview),
	}
}

func toProjectReport(v domain.ProjectReport) ProjectReport {
	return ProjectReport{
		Project:        toTeachingProject(v.Project),
		Submissions:    mapTeachingSlice(v.Submissions, toProjectSubmission),
		Reviews:        mapTeachingSlice(v.Reviews, toProjectReview),
		CriterionMeans: v.CriterionMeans,
		Graded:         v.Graded,
	}
}

func toQualityEntry(v domain.QualityEntry) QualityEntry {
	return QualityEntry{
		ID:       v.ID,
		Kind:     v.Kind,
		LessonID: v.LessonID,
		Title:    v.Title,
		Evidence: v.Evidence,
		Action:   v.Action,
		Followup: v.Followup,
		Date:     v.Date,
		Count:    v.Count,
		Minutes:  v.Minutes,
	}
}

func fromQualityEntry(v QualityEntry) domain.QualityEntry {
	return domain.QualityEntry{
		ID:       v.ID,
		Kind:     v.Kind,
		LessonID: v.LessonID,
		Title:    v.Title,
		Evidence: v.Evidence,
		Action:   v.Action,
		Followup: v.Followup,
		Date:     v.Date,
		Count:    v.Count,
		Minutes:  v.Minutes,
	}
}

func toTeachingPortfolio(v domain.TeachingPortfolio) TeachingPortfolio {
	return TeachingPortfolio{
		ID:          v.ID,
		Version:     v.Version,
		ClassroomID: v.ClassroomID,
		Term:        v.Term,
		Threshold:   v.Threshold,
		RulesLocked: v.RulesLocked,
		Weights:     v.Weights,
		Entries:     mapTeachingSlice(v.Entries, toQualityEntry),
		Resources:   mapTeachingSlice(v.Resources, toGraphResource),
	}
}

func fromTeachingPortfolio(v TeachingPortfolio) domain.TeachingPortfolio {
	return domain.TeachingPortfolio{
		ID:          v.ID,
		Version:     v.Version,
		ClassroomID: v.ClassroomID,
		Term:        v.Term,
		Threshold:   v.Threshold,
		RulesLocked: v.RulesLocked,
		Weights:     v.Weights,
		Entries:     mapTeachingSlice(v.Entries, fromQualityEntry),
		Resources:   mapTeachingSlice(v.Resources, fromGraphResource),
	}
}

func toStudyMember(v domain.StudyMember) StudyMember {
	return StudyMember{
		UserID:      v.UserID,
		Number:      v.Number,
		Name:        v.Name,
		AnonymousID: v.AnonymousID,
		Order:       v.Order,
	}
}

func fromStudyMember(v StudyMember) domain.StudyMember {
	return domain.StudyMember{
		UserID:      v.UserID,
		Number:      v.Number,
		Name:        v.Name,
		AnonymousID: v.AnonymousID,
		Order:       v.Order,
	}
}

func toStudy(v domain.Study) Study {
	return Study{
		MissingReasons: v.MissingReasons,
		ID:             v.ID,
		Version:        v.Version,
		Title:          v.Title,
		Term:           v.Term,
		ClassroomID:    v.ClassroomID,
		Phase:          v.Phase,
		Threshold:      v.Threshold,
		AIEnabledAt:    v.AIEnabledAt,
		DelayedAt:      v.DelayedAt,
		RubricVersion:  v.RubricVersion,
		Members:        mapTeachingSlice(v.Members, toStudyMember),
		Changes:        mapTeachingSlice(v.Changes, toStudyChange),
	}
}

func fromStudy(v Study) domain.Study {
	return domain.Study{
		MissingReasons: v.MissingReasons,
		ID:             v.ID,
		Version:        v.Version,
		Title:          v.Title,
		Term:           v.Term,
		ClassroomID:    v.ClassroomID,
		Phase:          v.Phase,
		Threshold:      v.Threshold,
		AIEnabledAt:    v.AIEnabledAt,
		DelayedAt:      v.DelayedAt,
		RubricVersion:  v.RubricVersion,
		Members:        mapTeachingSlice(v.Members, fromStudyMember),
		Changes:        mapTeachingSlice(v.Changes, fromStudyChange),
	}
}

func toStudyChange(v domain.StudyChange) StudyChange {
	return StudyChange{
		Phase: v.Phase,
		At:    v.At,
	}
}

func fromStudyChange(v StudyChange) domain.StudyChange {
	return domain.StudyChange{
		Phase: v.Phase,
		At:    v.At,
	}
}

func toStudyQuestion(v domain.StudyQuestion) StudyQuestion {
	return StudyQuestion{
		ID:      v.ID,
		Title:   v.Title,
		Prompt:  v.Prompt,
		Maximum: v.Maximum,
	}
}

func toStudyForm(v domain.StudyForm) StudyForm {
	return StudyForm{
		Code:      v.Code,
		Context:   v.Context,
		Questions: mapTeachingSlice(v.Questions, toStudyQuestion),
	}
}

func toStudyGrade(v domain.StudyGrade) StudyGrade {
	return StudyGrade{
		Scores:   v.Scores,
		Rubric:   mapTeachingSlice(v.Rubric, toRubricRating),
		Reason:   v.Reason,
		GradedBy: v.GradedBy,
		GradedAt: v.GradedAt,
	}
}

func fromStudyGrade(v StudyGrade) domain.StudyGrade {
	return domain.StudyGrade{
		Scores:   v.Scores,
		Rubric:   mapTeachingSlice(v.Rubric, fromRubricRating),
		Reason:   v.Reason,
		GradedBy: v.GradedBy,
		GradedAt: v.GradedAt,
	}
}

func toRubricRating(v domain.RubricRating) RubricRating {
	return RubricRating{
		Score: v.Score,
	}
}

func fromRubricRating(v RubricRating) domain.RubricRating {
	return domain.RubricRating{
		Score: v.Score,
	}
}

func toStudyAnswer(v domain.StudyAnswer) StudyAnswer {
	return StudyAnswer{
		ID:              v.ID,
		StudyID:         v.StudyID,
		UserID:          v.UserID,
		Stage:           v.Stage,
		FormCode:        v.FormCode,
		Answers:         v.Answers,
		StartedAt:       v.StartedAt,
		SubmittedAt:     v.SubmittedAt,
		Independent:     v.Independent,
		OriginalAttempt: v.OriginalAttempt,
		AIAdvice:        v.AIAdvice,
		Verification:    v.Verification,
		Source:          v.Source,
		ExternalAI:      v.ExternalAI,
		Feedback:        v.Feedback,
		Grades:          mapTeachingSlice(v.Grades, toStudyGrade),
	}
}

func fromStudyAnswer(v StudyAnswer) domain.StudyAnswer {
	return domain.StudyAnswer{
		ID:              v.ID,
		StudyID:         v.StudyID,
		UserID:          v.UserID,
		Stage:           v.Stage,
		FormCode:        v.FormCode,
		Answers:         v.Answers,
		StartedAt:       v.StartedAt,
		SubmittedAt:     v.SubmittedAt,
		Independent:     v.Independent,
		OriginalAttempt: v.OriginalAttempt,
		AIAdvice:        v.AIAdvice,
		Verification:    v.Verification,
		Source:          v.Source,
		ExternalAI:      v.ExternalAI,
		Feedback:        v.Feedback,
		Grades:          mapTeachingSlice(v.Grades, fromStudyGrade),
	}
}

func toStudyStudentView(v domain.StudyStudentView) StudyStudentView {
	return StudyStudentView{
		Study:       toStudy(v.Study),
		AnonymousID: v.AnonymousID,
		Form:        mapTeachingPointer(v.Form, toStudyForm),
		Answer:      mapTeachingPointer(v.Answer, toStudyAnswer),
	}
}

func toStudyPair(v domain.StudyPair) StudyPair {
	return StudyPair{
		AnonymousID: v.AnonymousID,
		Order:       v.Order,
		Pre:         v.Pre,
		Post:        v.Post,
		Delayed:     v.Delayed,
		Difference:  v.Difference,
		DelayedDays: v.DelayedDays,
	}
}

func toStudyMetric(v domain.StudyMetric) StudyMetric {
	return StudyMetric{
		Name:       v.Name,
		Paired:     v.Paired,
		PreMean:    v.PreMean,
		PostMean:   v.PostMean,
		Difference: v.Difference,
	}
}

func toStudyReport(v domain.StudyReport) StudyReport {
	return StudyReport{
		Study:             toStudy(v.Study),
		Registered:        v.Registered,
		PreCount:          v.PreCount,
		PostCount:         v.PostCount,
		DelayedCount:      v.DelayedCount,
		PreSubmitted:      v.PreSubmitted,
		PostSubmitted:     v.PostSubmitted,
		DelayedSubmitted:  v.DelayedSubmitted,
		LearningSubmitted: v.LearningSubmitted,
		Paired:            v.Paired,
		Triple:            v.Triple,
		Improved:          v.Improved,
		Same:              v.Same,
		Declined:          v.Declined,
		PreMean:           v.PreMean,
		PostMean:          v.PostMean,
		Difference:        v.Difference,
		TriplePostMean:    v.TriplePostMean,
		DelayedMean:       v.DelayedMean,
		Attained:          v.Attained,
		Pairs:             mapTeachingSlice(v.Pairs, toStudyPair),
		Metrics:           mapTeachingSlice(v.Metrics, toStudyMetric),
	}
}

func mapTeachingSlice[A, B any](values []A, convert func(A) B) []B {
	result := make([]B, 0, len(values))
	for _, value := range values {
		result = append(result, convert(value))
	}
	return result
}
func mapTeachingPointer[A, B any](value *A, convert func(A) B) *B {
	if value == nil {
		return nil
	}
	result := convert(*value)
	return &result
}
