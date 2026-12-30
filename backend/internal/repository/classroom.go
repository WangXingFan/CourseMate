package repository

import (
	"context"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
)

type ClassroomRepository interface {
	GroupPlans(context.Context, uint) ([]domain.GroupPlan, error)
	SaveGroupPlan(context.Context, uint, domain.GroupPlan) error
	CreateDiscussion(context.Context, domain.Discussion) error
	Discussions(ctx context.Context, classroomID uint, id string) ([]domain.Discussion, error)
	DiscussionPosts(ctx context.Context, ids []string, summary bool) (map[string][]domain.DiscussionPost, error)
	SaveDiscussionPost(context.Context, domain.DiscussionPost) error
	SetDiscussionDeadline(ctx context.Context, id, phase string, deadline time.Time) error
	SetSurveyOpen(ctx context.Context, classroomID uint, surveyID string, open bool) error
	SurveyStatus(ctx context.Context, classroomID uint, surveyID string) (string, error)
	SurveySubmissions(ctx context.Context, classroomID uint, surveyID string, studentID uint) (map[uint]domain.SurveySubmission, error)
	CreateSurveySubmission(ctx context.Context, classroomID uint, surveyID string, submission domain.SurveySubmission) error
	TeacherQuestions(context.Context, uint) ([]domain.HomeworkQuestion, error)
	SaveTeacherQuestion(context.Context, uint, domain.HomeworkQuestion, bool) error
	TeacherPapers(context.Context, uint) ([]domain.HomeworkPaper, error)
	SaveTeacherPaper(context.Context, uint, domain.HomeworkPaper, bool) error
	DeleteTeacherMaterial(context.Context, uint, string, bool) error
	StudentHomeworkRecords(ctx context.Context, homeworkIDs []uint, student uint) (map[uint]*domain.HomeworkSubmission, map[uint]*domain.HomeworkDraft, error)
	SaveHomeworkDraft(context.Context, uint, uint, domain.HomeworkDraft) (*domain.HomeworkDraft, error)
	ListTeachingMessages(context.Context, uint, bool, int) ([]domain.TeachingMessage, int64, error)
	ReadTeachingMessage(context.Context, uint, string) error
	CreatePracticeAssignment(context.Context, domain.PracticeAssignment) (*domain.PracticeAssignment, error)
	ListPracticeAssignments(context.Context, uint) ([]domain.PracticeAssignment, error)
	GetPracticeAssignment(context.Context, string) (*domain.PracticeAssignment, error)
	ListPracticeSubmissions(context.Context, uint, uint) ([]domain.PracticeSubmission, error)
	CreatePracticeSubmission(context.Context, domain.PracticeSubmission) error
	GetExportProfile(context.Context, uint) (domain.ExportProfile, error)
	SaveExportProfile(context.Context, uint, uint, domain.ExportProfile) error
	SaveGradeRecord(context.Context, domain.GradeRecord) error
	ListGradeRecords(context.Context, uint) ([]domain.GradeRecord, error)
	GetGradeRecord(context.Context, uint, string) (*domain.GradeRecord, error)
	ListAIActivityEvents(context.Context, []uint, time.Time) ([]domain.AIActivityEvent, error)
	SavePerformanceRecord(context.Context, domain.PerformanceRecord) error
	ListPerformanceRecords(context.Context, uint) ([]domain.PerformanceRecord, error)
	GetPerformanceRecord(context.Context, uint, string) (*domain.PerformanceRecord, error)
	ListClassrooms(context.Context, uint, bool) ([]domain.Classroom, error)
	CreateClassroom(context.Context, domain.Classroom) (*domain.Classroom, error)
	GetClassroom(context.Context, string) (*domain.Classroom, error)
	GetOwnedClassroom(context.Context, string, uint) (*domain.Classroom, error)
	UpdateClassroom(context.Context, string, uint, string, string, *string, *string) error
	SetClassroomExperiment(context.Context, string, uint, string, bool) error
	SetClassroomArchived(context.Context, string, uint, bool) error
	IsArchivedStudent(context.Context, uint) (bool, error)
	DeleteClassroom(context.Context, string, uint) error
	ListClassroomStudents(context.Context, uint) ([]domain.Student, error)
	AddClassroomStudent(context.Context, uint, uint, string) error
	CreateClassroomStudentAccount(context.Context, uint, uint, UserImportRecord) error
	ResetClassroomStudentPassword(context.Context, uint, uint, string, string, AuthEventInput) error
	RemoveClassroomStudent(context.Context, uint, uint, string) error
	GetStudentClassroom(context.Context, uint) (*domain.Classroom, error)
	CreateQuiz(context.Context, domain.Quiz) (*domain.Quiz, error)
	CopyQuizzes(context.Context, string, uint, []domain.Quiz) ([]domain.Quiz, error)
	UpdateQuizDraft(context.Context, string, uint, string, *time.Time, *time.Time) error
	ListQuizzes(context.Context, uint) ([]domain.Quiz, error)
	GetQuiz(context.Context, string) (*domain.Quiz, error)
	GetOwnedQuiz(context.Context, string, uint) (*domain.Quiz, error)
	UpdateQuizStatus(context.Context, string, uint, string) error
	DeleteQuiz(context.Context, string, uint) error
	ListStudentQuizzes(context.Context, uint, uint) ([]domain.Quiz, error)
	CreateQuizSubmission(context.Context, domain.QuizSubmission) error
	ListQuizSubmissions(context.Context, uint) ([]domain.QuizSubmission, error)
	CreateHomework(context.Context, domain.Homework) (*domain.Homework, error)
	ListHomeworks(context.Context, uint) ([]domain.Homework, error)
	GetHomework(context.Context, string) (*domain.Homework, error)
	ListHomeworkSubmissions(context.Context, uint, uint) ([]domain.HomeworkSubmission, error)
	CreateHomeworkSubmission(context.Context, domain.HomeworkSubmission) error
	ExtendHomeworkDeadline(context.Context, string, uint, string, time.Time, string) error
	ManageHomework(context.Context, uint, uint, string, time.Time, string) error
	AdjustHomeworkGrades(context.Context, uint, uint, domain.GradeAdjustment) error
	CorrectHomework(context.Context, uint, uint, string, int, string) error
}
