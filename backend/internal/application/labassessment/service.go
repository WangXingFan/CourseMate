package labassessment

import (
	"context"
	"crypto/rand"
	"errors"
	"math"
	"math/big"
	"reflect"
	"strings"
	"time"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	user "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
)

type userReader interface {
	GetByID(context.Context, uint) (*user.User, error)
}
type Service struct {
	bank    repository.QuestionBankRepository
	repo    repository.LabAssessmentRepository
	classes repository.ClassroomRepository
	users   userReader
	now     func() time.Time
}

func (s *Service) SetQuestionBank(bank repository.QuestionBankRepository) { s.bank = bank }

func (s *Service) Checkpoints(ctx context.Context, assignment domain.Assignment) (map[string][]domain.Checkpoint, error) {
	edits, err := repository.QuestionEdits(ctx, s.bank, "lab_checkpoint")
	if err != nil {
		return nil, err
	}
	points := map[string][]domain.Checkpoint{}
	for _, id := range domain.TaskIDs(assignment.CourseID) {
		points[id] = domain.EditedCheckpoints(id, assignment.Version, edits)
	}
	return points, nil
}

func NewService(repo repository.LabAssessmentRepository, classes repository.ClassroomRepository, users userReader) *Service {
	return &Service{repo: repo, classes: classes, users: users, now: time.Now}
}
func (s *Service) role(ctx context.Context, id uint, role string) error {
	u, err := s.users.GetByID(ctx, id)
	if err != nil {
		return err
	}
	if id == 0 || u == nil || u.Role != role {
		return domain.ErrForbidden
	}
	return nil
}
func (s *Service) owned(ctx context.Context, actor uint, id string) (*class.Classroom, error) {
	if err := s.role(ctx, actor, user.RoleTeacher); err != nil {
		return nil, err
	}
	c, err := s.classes.GetOwnedClassroom(ctx, id, actor)
	if errors.Is(err, repository.ErrNotFound) {
		err = domain.ErrNotFound
	}
	return c, err
}
func (s *Service) studentClass(ctx context.Context, actor uint) (*class.Classroom, error) {
	if err := s.role(ctx, actor, user.RoleStudent); err != nil {
		return nil, err
	}
	c, err := s.classes.GetStudentClassroom(ctx, actor)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, domain.ErrForbidden
	}
	return c, err
}
func (s *Service) student(ctx context.Context, actor uint, id string) (domain.Assignment, *class.Classroom, error) {
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return a, nil, err
	}
	c, err := s.studentClass(ctx, actor)
	if err != nil {
		return a, nil, err
	}
	if c == nil || c.PublicID != a.ClassroomID {
		return a, nil, domain.ErrForbidden
	}
	return a, c, nil
}
func (s *Service) teacher(ctx context.Context, actor uint, id string) (domain.Assignment, error) {
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return a, err
	}
	_, err = s.owned(ctx, actor, a.ClassroomID)
	return a, err
}
func (s *Service) List(ctx context.Context, actor uint, classID string) ([]domain.Assignment, error) {
	if _, err := s.owned(ctx, actor, classID); err != nil {
		return nil, err
	}
	return s.repo.List(ctx, classID)
}

type StudentAssignment struct {
	Assignment    domain.Assignment
	PendingTaskID string
	InProgress    bool
}

func (s *Service) StudentList(ctx context.Context, actor uint) ([]StudentAssignment, error) {
	c, err := s.studentClass(ctx, actor)
	if err != nil {
		return nil, err
	}
	items, err := s.repo.List(ctx, c.PublicID)
	if err != nil {
		return nil, err
	}
	result := make([]StudentAssignment, 0, len(items))
	for _, a := range items {
		state, err := s.repo.ReadState(ctx, a.ID, actor)
		if err != nil {
			return nil, err
		}
		if !a.AppliesTo(c.JoinedAt) && len(state.Tasks) == 0 {
			continue
		}
		task, started := pendingTask(a, state)
		result = append(result, StudentAssignment{Assignment: a, PendingTaskID: task, InProgress: started})
	}
	return result, nil
}

func pendingTask(a domain.Assignment, state domain.State) (string, bool) {
	if state.FocusExceeded() {
		return "", false
	}
	pending, inProgress := "", false
	for _, taskID := range domain.TaskIDs(a.CourseID) {
		task := state.Tasks[taskID]
		if task != nil && (len(task.Attempts) > 0 || len(task.Checkpoints) > 0) {
			inProgress = true
		}
		attempts := []domain.Attempt{}
		if task != nil {
			attempts = task.CurrentAttempts()
		}
		if task == nil || len(attempts) == 0 || attempts[len(attempts)-1].SubmittedAt == nil || !task.Checkpoints["O1"].Passed || !task.Checkpoints["O2"].Passed {
			if pending == "" {
				pending = taskID
			}
		}
	}
	return pending, inProgress
}
func (s *Service) Publish(ctx context.Context, actor uint, classID, course string, start time.Time, deadline *time.Time) (domain.Assignment, error) {
	a := domain.Assignment{}
	if _, err := s.owned(ctx, actor, classID); err != nil {
		return a, err
	}
	now := s.now().UTC()
	if start.IsZero() {
		start = now
	}
	if len(domain.TaskIDs(course)) == 0 || deadline != nil && (!deadline.After(start) || !deadline.After(now)) {
		return a, domain.ErrInvalid
	}
	a = domain.Assignment{ID: uuid.NewString(), ClassroomID: classID, CourseID: course, Version: domain.Version, TeacherID: actor, Open: true, StartsAt: start, Deadline: deadline, CreatedAt: now}
	return a, s.repo.Create(ctx, a)
}
func (s *Service) SetOpen(ctx context.Context, actor uint, id string, open bool) error {
	if _, err := s.teacher(ctx, actor, id); err != nil {
		return err
	}
	return s.repo.SetOpen(ctx, id, open)
}
func validTask(a domain.Assignment, task string) bool {
	for _, id := range domain.TaskIDs(a.CourseID) {
		if task == id {
			return true
		}
	}
	return false
}
func classOpen(c *class.Classroom, course string) bool {
	switch course {
	case "L1":
		return c.Lab1Open
	case "L2":
		return c.Lab2Open
	case "L3":
		return c.Lab3Open
	}
	return false
}
func (s *Service) Read(ctx context.Context, actor uint, id string) (domain.Assignment, domain.State, error) {
	a, _, err := s.student(ctx, actor, id)
	if err != nil {
		return a, domain.State{}, err
	}
	// Report previews also read this state. Only an explicit Explain forfeits retries.
	state, err := s.repo.ReadState(ctx, id, actor)
	return a, state, err
}
func (s *Service) mutate(ctx context.Context, actor uint, id, task string, fn func(*domain.TaskState, string) error) (domain.State, error) {
	a, c, err := s.student(ctx, actor, id)
	if err != nil {
		return domain.State{}, err
	}
	if !validTask(a, task) {
		return domain.State{}, domain.ErrInvalid
	}
	if !classOpen(c, a.CourseID) {
		return domain.State{}, domain.ErrClosed
	}
	return s.repo.Mutate(ctx, id, actor, func(current domain.Assignment, state *domain.State) error {
		if !current.Active(s.now()) {
			return domain.ErrClosed
		}
		if state.FocusExceeded() {
			return domain.ErrLimit
		}
		return fn(state.Task(task), current.Version)
	})
}
func (s *Service) Start(ctx context.Context, actor uint, id, task string) (domain.State, error) {
	edits, err := repository.QuestionEdits(ctx, s.bank, "lab_calculation", "lab_concept")
	if err != nil {
		return domain.State{}, err
	}
	return s.mutate(ctx, actor, id, task, func(t *domain.TaskState, _ string) error {
		if t.Explained {
			return domain.ErrLimit
		}
		attempts := t.CurrentAttempts()
		for _, a := range attempts {
			if a.SubmittedAt == nil {
				return nil
			}
		}
		if len(attempts) >= 2 {
			return domain.ErrLimit
		}
		seed, err := rand.Int(rand.Reader, big.NewInt(64))
		if err != nil {
			return err
		}
		v := int(seed.Int64())
		var paper domain.Paper
		for i := 0; i < 64; i++ {
			paper, err = domain.PaperFor(task, (v+i)%64)
			if err != nil {
				return err
			}
			if len(attempts) == 0 {
				break
			}
			previous := attempts[0].Paper
			if previous.Variant%2 != paper.Variant%2 && !reflect.DeepEqual(previous.Parameters, paper.Parameters) {
				break
			}
			if i == 63 {
				return domain.ErrConflict
			}
		}
		paper.ApplyEdits(edits, 0)
		t.Attempts = append(t.Attempts, domain.Attempt{ID: uuid.NewString(), Cycle: t.AttemptCycle, Paper: paper, StartedAt: s.now().UTC()})
		return nil
	})
}

func (s *Service) AnswerQuestion(ctx context.Context, actor uint, id, task, attemptID string, index int, answer string, interaction *domain.QuestionInteraction) (domain.State, error) {
	return s.mutate(ctx, actor, id, task, func(t *domain.TaskState, _ string) error {
		attempt := findAttempt(t, attemptID)
		if attempt == nil {
			return domain.ErrNotFound
		}
		if attempt.Cycle != t.AttemptCycle || attempt.SubmittedAt != nil {
			return domain.ErrConflict
		}
		if t.Explained {
			return domain.ErrLimit
		}
		if attempt.DraftAnswers == nil {
			attempt.DraftAnswers = map[string]string{}
		}
		if index < 0 || index >= len(attempt.Paper.Fields) {
			return domain.ErrInvalid
		}
		progress := len(attempt.DraftAnswers)
		if index > progress {
			return domain.ErrConflict
		}
		field := attempt.Paper.Fields[index]
		answer, err := attempt.Paper.StoredFrequencyAnswer(field, answer)
		if err != nil {
			return err
		}
		answers := make(map[string]string, len(attempt.DraftAnswers)+1)
		for key, value := range attempt.DraftAnswers {
			answers[key] = value
		}
		answers[field.ID] = answer
		if _, err := domain.Grade(attempt.Paper, answers); err != nil {
			return err
		}
		now := s.now().UTC()
		if index == progress {
			if attempt.QuestionActivity == nil {
				attempt.QuestionActivity = make(map[string]domain.QuestionActivity)
			}
			attempt.QuestionActivity[field.ID] = domain.QuestionActivity{FirstSavedAt: now, Interaction: interaction}
		} else if activity, ok := attempt.QuestionActivity[field.ID]; ok && attempt.DraftAnswers[field.ID] != answer {
			activity.LastEditedAt = &now
			attempt.QuestionActivity[field.ID] = activity
		}
		attempt.DraftAnswers[field.ID] = answer
		return nil
	})
}

func (s *Service) Question(ctx context.Context, actor uint, id, task, attemptID string, index int) (domain.Attempt, error) {
	a, c, err := s.student(ctx, actor, id)
	if err != nil {
		return domain.Attempt{}, err
	}
	if !validTask(a, task) {
		return domain.Attempt{}, domain.ErrInvalid
	}
	if !classOpen(c, a.CourseID) || !a.Active(s.now()) {
		return domain.Attempt{}, domain.ErrClosed
	}
	state, err := s.repo.ReadState(ctx, id, actor)
	if err != nil {
		return domain.Attempt{}, err
	}
	if state.FocusExceeded() {
		return domain.Attempt{}, domain.ErrLimit
	}
	t := state.Task(task)
	attempt := findAttempt(t, attemptID)
	if attempt == nil {
		return domain.Attempt{}, domain.ErrNotFound
	}
	if t.Explained || attempt.Cycle != t.AttemptCycle || attempt.SubmittedAt != nil {
		return domain.Attempt{}, domain.ErrConflict
	}
	if index < 0 || index >= len(attempt.Paper.Fields) || index > len(attempt.DraftAnswers) {
		return domain.Attempt{}, domain.ErrConflict
	}
	return *attempt, nil
}

func (s *Service) RecordFocus(ctx context.Context, actor uint, id, task, attemptID, eventID, phase string) (domain.State, error) {
	if _, err := uuid.Parse(eventID); err != nil {
		return domain.State{}, domain.ErrInvalid
	}
	if phase != "leave" && phase != "return" {
		return domain.State{}, domain.ErrInvalid
	}
	a, c, err := s.student(ctx, actor, id)
	if err != nil {
		return domain.State{}, err
	}
	if !validTask(a, task) {
		return domain.State{}, domain.ErrInvalid
	}
	return s.repo.Mutate(ctx, id, actor, func(current domain.Assignment, state *domain.State) error {
		attempt := findAttempt(state.Task(task), attemptID)
		if attempt == nil {
			return domain.ErrNotFound
		}
		now := s.now().UTC()
		if phase == "leave" {
			for _, event := range attempt.FocusEvents {
				if event.ID == eventID {
					return nil
				}
			}
			if attempt.SubmittedAt != nil {
				return domain.ErrConflict
			}
			if attempt.Cycle != state.Task(task).AttemptCycle {
				return domain.ErrConflict
			}
			if !current.Active(now) || !classOpen(c, current.CourseID) {
				return domain.ErrClosed
			}
			if state.FocusExceeded() {
				return domain.ErrLimit
			}
			state.RecordLeave(attempt, domain.FocusEvent{ID: eventID, LeftAt: now})
			return nil
		}
		for index := range attempt.FocusEvents {
			event := &attempt.FocusEvents[index]
			if event.ID != eventID {
				continue
			}
			if event.ReturnedAt == nil {
				event.ReturnedAt = &now
			}
			return nil
		}
		return domain.ErrNotFound
	})
}

func findAttempt(task *domain.TaskState, id string) *domain.Attempt {
	for index := range task.Attempts {
		if task.Attempts[index].ID == id {
			return &task.Attempts[index]
		}
	}
	return nil
}

func (s *Service) Submit(ctx context.Context, actor uint, id, task, attempt, requestID string, answers map[string]string, confirmBlank bool) (domain.State, error) {
	if _, err := uuid.Parse(requestID); err != nil {
		return domain.State{}, domain.ErrInvalid
	}
	// An exact retry remains idempotent even after the deadline or a closure.
	a, c, err := s.student(ctx, actor, id)
	if err != nil {
		return domain.State{}, err
	}
	if !validTask(a, task) {
		return domain.State{}, domain.ErrInvalid
	}
	return s.repo.Mutate(ctx, id, actor, func(current domain.Assignment, state *domain.State) error {
		t := state.Task(task)
		for i := range t.Attempts {
			at := &t.Attempts[i]
			if at.ID != attempt {
				continue
			}
			combined := make(map[string]string, len(at.DraftAnswers))
			for key, value := range at.DraftAnswers {
				combined[key] = value
			}
			if at.SubmittedAt != nil {
				if at.RequestID == requestID && (len(answers) == 0 || reflect.DeepEqual(at.Answers, answers)) {
					return nil
				}
				return domain.ErrConflict
			}
			if at.Cycle != t.AttemptCycle {
				return domain.ErrConflict
			}
			// Membership is already checked before opening the state transaction.
			// Querying the outer repositories here can exhaust a one-connection pool.
			if !current.Active(s.now()) || !classOpen(c, current.CourseID) {
				return domain.ErrClosed
			}
			if state.FocusExceeded() || t.Explained {
				return domain.ErrLimit
			}
			if len(at.DraftAnswers) < len(at.Paper.Fields) {
				return domain.ErrConflict
			}
			if len(answers) > 0 && !reflect.DeepEqual(answers, combined) {
				return domain.ErrConflict
			}
			for _, f := range at.Paper.Fields {
				if strings.TrimSpace(combined[f.ID]) == "" && !confirmBlank {
					return domain.ErrInvalid
				}
			}
			result, err := domain.Grade(at.Paper, combined)
			if err != nil {
				return err
			}
			now := s.now().UTC()
			for index := range at.FocusEvents {
				if at.FocusEvents[index].ReturnedAt == nil {
					at.FocusEvents[index].ReturnedAt = &now
				}
			}
			at.SubmittedAt = &now
			at.RequestID = requestID
			at.Answers = combined
			at.Result = &result
			return nil
		}
		return domain.ErrNotFound
	})
}
func (s *Service) Checkpoint(ctx context.Context, actor uint, id, task, key string, answers map[string]string) (domain.State, error) {
	if key != "O1" && key != "O2" {
		return domain.State{}, domain.ErrInvalid
	}
	edits, err := repository.QuestionEdits(ctx, s.bank, "lab_checkpoint")
	if err != nil {
		return domain.State{}, err
	}
	return s.mutate(ctx, actor, id, task, func(t *domain.TaskState, version string) error {
		index := 0
		if key == "O2" {
			index = 1
		}
		point := domain.EditedCheckpoints(task, version, edits)[index]
		result, err := domain.Grade(point.Paper, answers)
		if err != nil {
			return err
		}
		passed := true
		for _, f := range result.Fields {
			passed = passed && f.Correct
		}
		if !t.Checkpoints[key].Passed {
			t.Checkpoints[key] = domain.CheckpointResult{Passed: passed, At: s.now().UTC(), Paper: &point.Paper, Answers: answers, Result: result}
		}
		return nil
	})
}
func (s *Service) Explain(ctx context.Context, actor uint, id, task string) (domain.State, error) {
	a, _, err := s.student(ctx, actor, id)
	if err != nil {
		return domain.State{}, err
	}
	if !validTask(a, task) {
		return domain.State{}, domain.ErrInvalid
	}
	return s.repo.Mutate(ctx, id, actor, func(current domain.Assignment, state *domain.State) error {
		t := state.Task(task)
		attempts := t.CurrentAttempts()
		if len(attempts) == 0 || attempts[0].SubmittedAt == nil {
			return domain.ErrInvalid
		}
		// After closure the student can still review the first graded paper,
		// explicitly giving up an unfinished retry if the teacher reopens it.
		if attempts[len(attempts)-1].SubmittedAt == nil && !current.Final(s.now()) {
			return domain.ErrInvalid
		}
		t.Explained = true
		return nil
	})
}

type Report struct {
	Assignment domain.Assignment
	Students   []class.Student
	States     []domain.State
}

func (s *Service) Report(ctx context.Context, actor uint, id string) (Report, error) {
	a, err := s.teacher(ctx, actor, id)
	r := Report{Assignment: a}
	if err != nil {
		return r, err
	}
	c, err := s.classes.GetClassroom(ctx, a.ClassroomID)
	if err != nil {
		return r, err
	}
	r.Students, err = s.classes.ListClassroomStudents(ctx, c.ID)
	if err != nil {
		return r, err
	}
	r.States, err = s.repo.States(ctx, id)
	if err != nil {
		return r, err
	}
	participated := map[uint]bool{}
	for _, state := range r.States {
		participated[state.UserID] = len(state.Tasks) > 0
	}
	eligible := r.Students[:0]
	for _, student := range r.Students {
		if a.AppliesTo(student.JoinedAt) || participated[student.ID] {
			eligible = append(eligible, student)
		}
	}
	r.Students = eligible
	return r, err
}
func (s *Service) Preview(ctx context.Context, actor uint, id, task string) (domain.Paper, error) {
	a, err := s.teacher(ctx, actor, id)
	if err != nil {
		return domain.Paper{}, err
	}
	if !validTask(a, task) {
		return domain.Paper{}, domain.ErrInvalid
	}
	paper, err := domain.PaperFor(task, 0)
	if err != nil {
		return domain.Paper{}, err
	}
	edits, err := repository.QuestionEdits(ctx, s.bank, "lab_calculation", "lab_concept")
	if err != nil {
		return domain.Paper{}, err
	}
	paper.ApplyEdits(edits, 0)
	return paper, nil
}
func (s *Service) GradePreview(ctx context.Context, actor uint, id, task string, answers map[string]string) (domain.Result, error) {
	paper, err := s.Preview(ctx, actor, id, task)
	if err != nil {
		return domain.Result{}, err
	}
	return domain.Grade(paper, answers)
}
func (s *Service) Correct(ctx context.Context, actor uint, id, studentID, task string, score float64, reason string) error {
	r, err := s.Report(ctx, actor, id)
	if err != nil {
		return err
	}
	reason = strings.TrimSpace(reason)
	if !validTask(r.Assignment, task) || math.IsNaN(score) || math.IsInf(score, 0) || score < 0 || score > 25 || reason == "" || len(reason) > 2000 {
		return domain.ErrInvalid
	}
	var target uint
	for _, u := range r.Students {
		if u.PublicID == studentID {
			target = u.ID
		}
	}
	if target == 0 {
		return domain.ErrNotFound
	}
	_, err = s.repo.Mutate(ctx, id, target, func(_ domain.Assignment, state *domain.State) error {
		t := state.Task(task)
		correction := domain.Correction{Score: score, Reason: reason, TeacherID: actor, At: s.now().UTC()}
		t.Correction = &correction
		t.Corrections = append(t.Corrections, correction)
		return nil
	})
	return err
}

func (s *Service) ResetAttempts(ctx context.Context, actor uint, id, studentID, task string) error {
	r, err := s.Report(ctx, actor, id)
	if err != nil {
		return err
	}
	if !validTask(r.Assignment, task) {
		return domain.ErrInvalid
	}
	var target uint
	for _, student := range r.Students {
		if student.PublicID == studentID {
			target = student.ID
			break
		}
	}
	if target == 0 {
		return domain.ErrNotFound
	}
	_, err = s.repo.Mutate(ctx, id, target, func(_ domain.Assignment, state *domain.State) error {
		resetTaskAttempts(state.Task(task), actor, s.now().UTC())
		return nil
	})
	return err
}

func (s *Service) ResetAllAttempts(ctx context.Context, actor uint, id, studentID string) error {
	r, err := s.Report(ctx, actor, id)
	if err != nil {
		return err
	}
	target := uint(0)
	for _, student := range r.Students {
		if student.PublicID == studentID {
			target = student.ID
			break
		}
	}
	if target == 0 {
		return domain.ErrNotFound
	}
	_, err = s.repo.Mutate(ctx, id, target, func(a domain.Assignment, state *domain.State) error {
		now := s.now().UTC()
		state.FocusLeaves = 0
		for _, task := range domain.TaskIDs(a.CourseID) {
			resetTaskAttempts(state.Task(task), actor, now)
		}
		return nil
	})
	return err
}

func resetTaskAttempts(task *domain.TaskState, actor uint, now time.Time) {
	task.AttemptCycle++
	task.Explained = false
	for index := range task.Attempts {
		attempt := &task.Attempts[index]
		if attempt.Cycle != task.AttemptCycle-1 || attempt.SubmittedAt != nil {
			continue
		}
		attempt.SubmittedAt = &now
		attempt.Reset = true
		for eventIndex := range attempt.FocusEvents {
			if attempt.FocusEvents[eventIndex].ReturnedAt == nil {
				attempt.FocusEvents[eventIndex].ReturnedAt = &now
			}
		}
	}
	task.AttemptResets = append(task.AttemptResets, domain.AttemptReset{Cycle: task.AttemptCycle, TeacherID: actor, At: now})
}

func (s *Service) AdjustClassGrades(ctx context.Context, actor uint, id string, change class.GradeAdjustment) error {
	r, err := s.Report(ctx, actor, id)
	if err != nil {
		return err
	}
	change.Reason = strings.TrimSpace(change.Reason)
	if !change.Valid(100) {
		return domain.ErrInvalid
	}
	users := make([]uint, 0, len(r.Students))
	for _, student := range r.Students {
		users = append(users, student.ID)
	}
	if len(users) == 0 {
		return nil
	}
	now := s.now().UTC()
	return s.repo.MutateMany(ctx, id, users, func(_ domain.Assignment, state *domain.State) error {
		state.TotalAdjustments = append(state.TotalAdjustments, domain.ScoreAdjustment{Delta: change.Delta, Factor: change.Factor, Reason: change.Reason, TeacherID: actor, At: now})
		return nil
	})
}
