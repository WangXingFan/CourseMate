package classroom

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	domainuser "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
)

func (s *Service) HomeworkBank(ctx context.Context, actor uint, classroomID string) ([]domain.HomeworkPaper, error) {
	if _, err := s.owned(ctx, actor, classroomID); err != nil {
		return nil, err
	}
	return s.homeworkPapers(ctx, actor)
}

func (s *Service) homeworkPapers(ctx context.Context, actor uint) ([]domain.HomeworkPaper, error) {
	edits, err := repository.QuestionEdits(ctx, s.bank, "homework")
	if err != nil {
		return nil, err
	}
	papers := domain.HomeworkBank()
	for _, paper := range papers {
		for i := range paper.Questions {
			q := &paper.Questions[i]
			edit, ok := edits[q.ID]
			if !ok {
				continue
			}
			q.Prompt, q.Explanation = edit.Prompt, edit.Explanation
			for j, part := range edit.Parts {
				if q.Kind == "blank" {
					q.Accepted[j] = part.Answers
				} else {
					q.Options = part.Options
					q.Accepted[j] = []string{strconv.Itoa(part.Choice())}
				}
			}
		}
	}
	personal, err := s.repo.TeacherPapers(ctx, actor)
	return append(papers, personal...), err
}

func (s *Service) PublishHomework(ctx context.Context, actor uint, classroomID, bankID string, startsAt, deadline time.Time) (*domain.Homework, error) {
	classroom, err := s.owned(ctx, actor, classroomID)
	if err != nil {
		return nil, err
	}
	if startsAt.IsZero() || !deadline.After(startsAt) || !deadline.After(time.Now()) {
		return nil, ErrHomeworkInvalid
	}
	papers, err := s.homeworkPapers(ctx, actor)
	if err != nil {
		return nil, err
	}
	for _, paper := range papers {
		if paper.ID == bankID {
			return s.repo.CreateHomework(ctx, domain.Homework{PublicID: strings.ReplaceAll(uuid.NewString(), "-", ""), ClassroomID: classroom.ID, TeacherID: actor, BankID: paper.ID, Title: paper.Title, Questions: paper.Questions, StartsAt: startsAt.UTC(), Deadline: deadline.UTC()})
		}
	}
	return nil, ErrHomeworkInvalid
}

func (s *Service) Homeworks(ctx context.Context, actor uint, classroomID string) ([]domain.Homework, error) {
	classroom, err := s.owned(ctx, actor, classroomID)
	if err != nil {
		return nil, err
	}
	return s.repo.ListHomeworks(ctx, classroom.ID)
}

func (s *Service) homeworkStudent(ctx context.Context, actor uint) (*domain.Classroom, error) {
	user, err := s.actor(ctx, actor)
	if err != nil {
		return nil, err
	}
	if user.Role != domainuser.RoleStudent {
		return nil, ErrForbidden
	}
	classroom, err := s.repo.GetStudentClassroom(ctx, actor)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrNotInClassroom
	}
	return classroom, err
}

type StudentHomework struct {
	Draft      *domain.HomeworkDraft
	Homework   domain.Homework
	Submission *domain.HomeworkSubmission
	Makeup     bool
}

func (s *Service) StudentHomeworks(ctx context.Context, actor uint) (*domain.Classroom, []StudentHomework, error) {
	classroom, err := s.homeworkStudent(ctx, actor)
	if err != nil {
		return nil, nil, err
	}
	items, err := s.repo.ListHomeworks(ctx, classroom.ID)
	if err != nil {
		return nil, nil, err
	}
	ids := make([]uint, 0, len(items))
	for _, item := range items {
		if !item.Withdrawn {
			ids = append(ids, item.ID)
		}
	}
	views := make([]StudentHomework, 0, len(items))
	if len(ids) == 0 {
		return classroom, views, nil
	}
	submissions, drafts, err := s.repo.StudentHomeworkRecords(ctx, ids, actor)
	if err != nil {
		return nil, nil, err
	}
	now := time.Now()
	for _, item := range items {
		sub := submissions[item.ID]
		if item.Withdrawn || sub == nil && !item.AppliesTo(classroom.JoinedAt) {
			continue
		}
		if item.FeedbackAt == nil {
			item.Questions = studentHomeworkQuestions(item)
		}
		view := StudentHomework{Homework: item, Submission: sub}
		view.Homework.Deadline = item.StudentDeadline(actor)
		view.Makeup = view.Homework.Deadline.After(item.Deadline)
		if sub == nil && !now.Before(item.StartsAt) {
			view.Draft = drafts[item.ID]
		}
		views = append(views, view)
	}
	return classroom, views, nil
}

// Redact answer keys before crossing the application boundary. The HTTP view
// additionally hides scheduled questions using the response's single timestamp.
func studentHomeworkQuestions(item domain.Homework) []domain.HomeworkQuestion {
	questions := make([]domain.HomeworkQuestion, len(item.Questions))
	for i, q := range item.Questions {
		questions[i] = q
		// Keep the blank count without keeping any answer text.
		questions[i].Accepted = make([][]string, len(q.Accepted))
		questions[i].Explanation = ""
	}
	return questions
}

func (s *Service) studentHomework(ctx context.Context, actor uint, id string) (*domain.Homework, error) {
	classroom, err := s.homeworkStudent(ctx, actor)
	if err != nil {
		return nil, err
	}
	item, err := s.repo.GetHomework(ctx, id)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrHomeworkNotFound
	}
	if err != nil {
		return nil, err
	}
	if item.ClassroomID != classroom.ID {
		return nil, ErrHomeworkNotFound
	}
	return item, nil
}

func (s *Service) SubmitHomework(ctx context.Context, actor uint, id string, answers [][]string, confirmBlank ...bool) (*domain.HomeworkSubmission, error) {
	item, err := s.studentHomework(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	if now.Before(item.StartsAt) || !now.Before(item.StudentDeadline(actor)) {
		return nil, ErrHomeworkWindow
	}
	for _, row := range answers {
		for _, answer := range row {
			if strings.TrimSpace(answer) == "" && (len(confirmBlank) == 0 || !confirmBlank[0]) {
				return nil, ErrHomeworkAnswers
			}
		}
	}
	results, score, valid := domain.GradeHomework(item.Questions, answers)
	if !valid {
		return nil, ErrHomeworkAnswers
	}
	sub := domain.HomeworkSubmission{HomeworkID: item.ID, StudentID: actor, Answers: answers, Results: results, Score: score}
	err = s.repo.CreateHomeworkSubmission(ctx, sub)
	switch {
	case errors.Is(err, repository.ErrConflict), errors.Is(err, repository.ErrDuplicate):
		return nil, ErrHomeworkSubmitted
	case errors.Is(err, repository.ErrInvalidInput):
		return nil, ErrHomeworkWindow
	case errors.Is(err, repository.ErrNotFound):
		return nil, ErrHomeworkNotFound
	case err != nil:
		return nil, err
	}
	subs, err := s.repo.ListHomeworkSubmissions(ctx, item.ID, actor)
	if err != nil {
		return nil, err
	}
	return &subs[0], nil
}

func (s *Service) ManageHomework(ctx context.Context, actor uint, id, action string, deadline time.Time, reason string) error {
	item, err := s.ownedHomework(ctx, actor, id)
	if err != nil {
		return err
	}
	reason = strings.TrimSpace(reason)
	if reason == "" || len([]rune(reason)) > 500 {
		return ErrHomeworkInvalid
	}
	err = s.repo.ManageHomework(ctx, item.ID, actor, action, deadline.UTC(), reason)
	if errors.Is(err, repository.ErrInvalidInput) {
		return ErrHomeworkInvalid
	}
	return err
}

func (s *Service) CorrectHomework(ctx context.Context, actor uint, id, studentID string, score int, reason string) error {
	item, err := s.ownedHomework(ctx, actor, id)
	if err != nil {
		return err
	}
	reason = strings.TrimSpace(reason)
	if score < 0 || score > item.Total() || reason == "" || len([]rune(reason)) > 500 {
		return ErrHomeworkInvalid
	}
	err = s.repo.CorrectHomework(ctx, item.ID, actor, studentID, score, reason)
	if errors.Is(err, repository.ErrNotFound) {
		return ErrHomeworkNotFound
	}
	return err
}

func (s *Service) AdjustHomeworkGrades(ctx context.Context, actor uint, id string, change domain.GradeAdjustment) error {
	item, err := s.ownedHomework(ctx, actor, id)
	if err != nil {
		return err
	}
	change.Reason = strings.TrimSpace(change.Reason)
	if !change.Valid(float64(item.Total())) || item.Withdrawn {
		return ErrHomeworkInvalid
	}
	return s.repo.AdjustHomeworkGrades(ctx, item.ID, actor, change)
}

func (s *Service) ownedHomework(ctx context.Context, actor uint, id string) (*domain.Homework, error) {
	if err := s.teacher(ctx, actor); err != nil {
		return nil, err
	}
	item, err := s.repo.GetHomework(ctx, id)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrHomeworkNotFound
	}
	if err != nil {
		return nil, err
	}
	if item.TeacherID != actor {
		return nil, ErrHomeworkNotFound
	}
	return item, nil
}

type HomeworkReport struct {
	Homework    domain.Homework
	Students    []domain.Student
	Submissions []domain.HomeworkSubmission
}

func (s *Service) HomeworkReport(ctx context.Context, actor uint, id string) (*HomeworkReport, error) {
	if err := s.teacher(ctx, actor); err != nil {
		return nil, err
	}
	item, err := s.repo.GetHomework(ctx, id)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrHomeworkNotFound
	}
	if err != nil {
		return nil, err
	}
	if item.TeacherID != actor {
		return nil, ErrHomeworkNotFound
	}
	students, err := s.repo.ListClassroomStudents(ctx, item.ClassroomID)
	if err != nil {
		return nil, err
	}
	subs, err := s.repo.ListHomeworkSubmissions(ctx, item.ID, 0)
	if err != nil {
		return nil, err
	}
	item.SubmissionCount = int64(len(subs))
	submitted := map[uint]bool{}
	for _, sub := range subs {
		submitted[sub.StudentID] = true
	}
	eligible := students[:0]
	for _, student := range students {
		if item.AppliesTo(student.JoinedAt) || submitted[student.ID] {
			eligible = append(eligible, student)
		}
	}
	item.ExpectedCount = int64(len(eligible))
	return &HomeworkReport{Homework: *item, Students: eligible, Submissions: subs}, nil
}
