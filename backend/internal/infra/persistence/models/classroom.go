package models

import "time"

type Classroom struct {
	ControlPlaneModel
	PublicID      string `gorm:"size:32;not null;uniqueIndex"`
	TeacherID     uint   `gorm:"not null;index"`
	Name          string `gorm:"size:80;not null"`
	Description   string `gorm:"size:255;not null;default:''"`
	ExportProfile string `gorm:"type:text;not null;default:'{}'"`
	ArchivedAt    *time.Time
	Lab1Open      bool `gorm:"not null;default:false"`
	Lab2Open      bool `gorm:"not null;default:false"`
	Lab3Open      bool `gorm:"not null;default:false"`
}

func (Classroom) TableName() string { return "classrooms" }

// A student may belong to at most one active classroom.
type ClassroomStudent struct {
	StudentID   uint `gorm:"primaryKey;autoIncrement:false"`
	ClassroomID uint `gorm:"not null;index"`
	CreatedAt   time.Time
}

func (ClassroomStudent) TableName() string { return "classroom_students" }

// Archived rosters keep the original join time for grading and restoration.
type ArchivedClassroomStudent struct {
	ClassroomID uint `gorm:"primaryKey;autoIncrement:false"`
	StudentID   uint `gorm:"primaryKey;autoIncrement:false;index"`
	CreatedAt   time.Time
}

func (ArchivedClassroomStudent) TableName() string { return "classroom_archived_students" }

// ClassroomRosterSQL is for teacher reports only. Student access uses classroom_students.
const ClassroomRosterSQL = `(SELECT classroom_id, student_id, created_at FROM classroom_students
	UNION ALL SELECT classroom_id, student_id, created_at FROM classroom_archived_students)`

type ClassroomSurvey struct {
	ClassroomID uint   `gorm:"primaryKey;autoIncrement:false"`
	SurveyID    string `gorm:"primaryKey;size:64"`
	Open        bool   `gorm:"not null"`
}

func (ClassroomSurvey) TableName() string { return "classroom_surveys" }

type ClassroomSurveySubmission struct {
	ClassroomID uint      `gorm:"primaryKey;autoIncrement:false"`
	SurveyID    string    `gorm:"primaryKey;size:64"`
	StudentID   uint      `gorm:"primaryKey;autoIncrement:false"`
	Answers     string    `gorm:"type:text;not null"`
	SubmittedAt time.Time `gorm:"not null"`
}

func (ClassroomSurveySubmission) TableName() string { return "classroom_survey_submissions" }

// ClassroomQuiz stores the question set as JSON so a quiz is immutable once
// published. Answers remain server-side; student responses store option indices.
type ClassroomQuiz struct {
	GoalBaseline     string `gorm:"type:text"`
	StartsAt         *time.Time
	Deadline         *time.Time
	Purpose          string `gorm:"size:24;not null;default:''"`
	TargetStudentIDs string `gorm:"type:text;not null;default:'[]'"`
	ControlPlaneModel
	PublicID     string  `gorm:"size:32;not null;uniqueIndex"`
	ClassroomID  uint    `gorm:"not null;index"`
	TeacherID    uint    `gorm:"not null;index"`
	Title        string  `gorm:"size:120;not null"`
	SourceQuizID *string `gorm:"size:32;uniqueIndex"`
	Phase        string  `gorm:"size:16;not null;index"`
	Status       string  `gorm:"size:16;not null;index"`
	Questions    string  `gorm:"type:text;not null"`
	OpenedAt     *time.Time
	ClosedAt     *time.Time
}

func (ClassroomQuiz) TableName() string { return "classroom_quizzes" }

type ClassroomQuizSubmission struct {
	ID           uint   `gorm:"primaryKey;autoIncrement"`
	QuizID       uint   `gorm:"not null;uniqueIndex:idx_classroom_quiz_submission"`
	StudentID    uint   `gorm:"not null;uniqueIndex:idx_classroom_quiz_submission"`
	Answers      string `gorm:"type:text;not null"`
	FieldAnswers string `gorm:"type:text;not null;default:'{}'"`
	Score        int    `gorm:"not null;default:0"`
	CreatedAt    time.Time
	UpdatedAt    time.Time
}

func (ClassroomQuizSubmission) TableName() string { return "classroom_quiz_submissions" }
