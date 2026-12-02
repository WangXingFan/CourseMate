package teaching

import (
	"context"
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
)

func (s *Service) CreateStudy(ctx context.Context, actor uint, input domain.Study) (*domain.Study, error) {
	if err := s.ownsClass(ctx, actor, input.ClassroomID); err != nil {
		return nil, err
	}
	if strings.TrimSpace(input.Title) == "" || strings.TrimSpace(input.Term) == "" || input.Threshold <= 0 || input.Threshold > 1 {
		return nil, ErrInvalid
	}
	members, err := s.repo.ClassroomMembers(ctx, input.ClassroomID)
	if err != nil {
		return nil, err
	}
	if len(members) == 0 {
		return nil, fmtInvalid(fmt.Errorf("class has no students"))
	}
	input.ID = uuid.NewString()
	input.Version = 0
	input.Phase = "draft"
	input.RubricVersion = "signals-ai-verification-2026-v1"
	input.MissingReasons = map[string]string{}
	input.Members = []domain.StudyMember{}
	input.Changes = []domain.StudyChange{}
	for i, member := range members {
		order := "AB"
		if i%2 == 1 {
			order = "BA"
		}
		input.Members = append(input.Members, domain.StudyMember{UserID: member.ID, Number: member.Number, Name: member.Name, AnonymousID: fmt.Sprintf("S%03d", i+1), Order: order})
	}
	payload, err := json.Marshal(input)
	if err != nil {
		return nil, err
	}
	if err := s.repo.SaveDocument(ctx, repository.TeachingDocument{ID: input.ID, Kind: "study", TeacherID: actor, ClassroomID: input.ClassroomID, Data: string(payload)}); err != nil {
		return nil, err
	}
	input.Version = 1
	return &input, nil
}
func (s *Service) Studies(ctx context.Context, actor uint) ([]domain.Study, error) {
	teacher, err := s.teacher(ctx, actor)
	if err != nil {
		return nil, err
	}
	rows, err := s.repo.Documents(ctx, "study", teacher, 0)
	if err != nil {
		return nil, err
	}
	result := []domain.Study{}
	for _, row := range rows {
		var item domain.Study
		if err := json.Unmarshal([]byte(row.Data), &item); err != nil {
			return nil, err
		}
		item.Version = row.Version
		result = append(result, item)
	}
	return result, nil
}
func (s *Service) Study(ctx context.Context, actor uint, id string) (*domain.Study, []domain.StudyAnswer, error) {
	row, err := s.ownsDocument(ctx, actor, id, "study")
	if err != nil {
		return nil, nil, err
	}
	var study domain.Study
	if err := json.Unmarshal([]byte(row.Data), &study); err != nil {
		return nil, nil, err
	}
	study.Version = row.Version
	evidence, err := s.repo.Evidence(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	answers := []domain.StudyAnswer{}
	for _, item := range evidence {
		var answer domain.StudyAnswer
		if err := json.Unmarshal([]byte(item.Data), &answer); err != nil {
			return nil, nil, err
		}
		answer.Version = item.Version
		answers = append(answers, answer)
	}
	return &study, answers, nil
}
func (s *Service) StudyPhase(ctx context.Context, actor uint, id, phase string, version int) (*domain.Study, error) {
	row, err := s.ownsDocument(ctx, actor, id, "study")
	if err != nil {
		return nil, err
	}
	var study domain.Study
	if err := json.Unmarshal([]byte(row.Data), &study); err != nil {
		return nil, err
	}
	next := map[string]string{"draft": "pre", "pre": "learning", "learning": "post", "post": "delayed", "delayed": "closed"}
	if next[study.Phase] != phase {
		return nil, ErrInvalid
	}
	if version != row.Version {
		return nil, repository.ErrConflict
	}
	now := time.Now().UTC()
	study.Phase = phase
	study.Changes = append(study.Changes, domain.StudyChange{Phase: phase, At: now})
	if phase == "learning" {
		study.AIEnabledAt = now.Format(time.RFC3339)
	}
	if phase == "delayed" {
		study.DelayedAt = now.Format(time.RFC3339)
	}
	payload, err := json.Marshal(study)
	if err != nil {
		return nil, err
	}
	row.Data = string(payload)
	if err := s.repo.SaveDocument(ctx, *row); err != nil {
		return nil, err
	}
	study.Version = row.Version + 1
	return &study, nil
}

func (s *Service) StudyMissingReason(ctx context.Context, actor uint, id, anonymousID, stage, reason string, version int) error {
	row, err := s.ownsDocument(ctx, actor, id, "study")
	if err != nil {
		return err
	}
	if row.Version != version {
		return repository.ErrConflict
	}
	if stage != "pre" && stage != "post" && stage != "delayed" {
		return ErrInvalid
	}
	var study domain.Study
	if err := json.Unmarshal([]byte(row.Data), &study); err != nil {
		return err
	}
	found := false
	for _, member := range study.Members {
		if member.AnonymousID == anonymousID {
			found = true
			break
		}
	}
	if !found || len(reason) > 2000 {
		return ErrInvalid
	}
	if study.MissingReasons == nil {
		study.MissingReasons = map[string]string{}
	}
	key := anonymousID + ":" + stage
	if strings.TrimSpace(reason) == "" {
		delete(study.MissingReasons, key)
	} else {
		study.MissingReasons[key] = strings.TrimSpace(reason)
	}
	raw, err := json.Marshal(study)
	if err != nil {
		return err
	}
	row.Data = string(raw)
	return s.repo.SaveDocument(ctx, *row)
}
func (s *Service) StudentStudies(ctx context.Context, actor uint) ([]domain.StudyStudentView, error) {
	user, err := s.users.GetByID(ctx, actor)
	if err != nil {
		return nil, err
	}
	if user.Role != "student" {
		return nil, ErrForbidden
	}
	class, err := s.repo.StudentClassroom(ctx, actor)
	if IsMissing(err) {
		return []domain.StudyStudentView{}, nil
	}
	if err != nil {
		return nil, err
	}
	rows, err := s.repo.Documents(ctx, "study", 0, class)
	if err != nil {
		return nil, err
	}
	views := []domain.StudyStudentView{}
	for _, row := range rows {
		var study domain.Study
		if err := json.Unmarshal([]byte(row.Data), &study); err != nil {
			return nil, err
		}
		if study.Phase == "draft" {
			continue
		}
		var member *domain.StudyMember
		for i := range study.Members {
			if study.Members[i].UserID == actor {
				member = &study.Members[i]
				break
			}
		}
		if member == nil {
			continue
		}
		form := domain.SamplingForm(domain.FormCode(*member, study.Phase))
		view := domain.StudyStudentView{Study: study, AnonymousID: member.AnonymousID}
		view.Study.Members = nil
		view.Study.MissingReasons = nil
		view.Study.Version = row.Version
		if study.Phase == "pre" || study.Phase == "post" || study.Phase == "delayed" {
			view.Form = &form
		}
		evidence, err := s.repo.Evidence(ctx, row.ID)
		if err != nil {
			return nil, err
		}
		for _, entry := range evidence {
			if entry.UserID == actor && entry.Stage == study.Phase {
				var answer domain.StudyAnswer
				if err := json.Unmarshal([]byte(entry.Data), &answer); err != nil {
					return nil, err
				}
				answer.Grades = []domain.StudyGrade{}
				view.Answer = &answer
			}
		}
		views = append(views, view)
	}
	return views, nil
}
func (s *Service) SubmitStudy(ctx context.Context, actor uint, input domain.StudyAnswer) error {
	if _, err := uuid.Parse(input.ID); err != nil {
		return ErrInvalid
	}
	views, err := s.StudentStudies(ctx, actor)
	if err != nil {
		return err
	}
	var selected *domain.StudyStudentView
	for i := range views {
		if views[i].Study.ID == input.StudyID {
			selected = &views[i]
			break
		}
	}
	if selected == nil {
		return ErrForbidden
	}
	if selected.Study.Phase != input.Stage || input.Stage == "closed" {
		return ErrInvalid
	}
	if selected.Answer != nil {
		old := selected.Answer
		input.UserID, input.FormCode, input.SubmittedAt, input.Grades = old.UserID, old.FormCode, old.SubmittedAt, old.Grades
		sameStart := old.StartedAt.Equal(input.StartedAt)
		input.StartedAt = old.StartedAt
		if sameStart && reflect.DeepEqual(*old, input) {
			return nil
		}
		return repository.ErrConflict
	}
	if input.Stage != "learning" {
		if !input.Independent || len(input.Answers) != 5 {
			return ErrInvalid
		}
		for _, answer := range input.Answers {
			if strings.TrimSpace(answer) == "" || len(answer) > 20000 {
				return ErrInvalid
			}
		}
		input.FormCode = selected.Form.Code
	} else if strings.TrimSpace(input.OriginalAttempt) == "" || strings.TrimSpace(input.Verification) == "" {
		return ErrInvalid
	}
	input.UserID = actor
	input.Grades = []domain.StudyGrade{}
	input.SubmittedAt = time.Now().UTC()
	if input.StartedAt.IsZero() || input.StartedAt.After(input.SubmittedAt) {
		return ErrInvalid
	}
	payload, err := json.Marshal(input)
	if err != nil {
		return err
	}
	return s.repo.SaveEvidence(ctx, repository.TeachingEvidence{DocumentVersion: selected.Study.Version, ID: input.ID, DocumentID: input.StudyID, UserID: actor, Stage: input.Stage, Data: string(payload), SubmittedAt: input.SubmittedAt}, false)
}
func (s *Service) GradeStudy(ctx context.Context, actor uint, id, answerID string, grade domain.StudyGrade) error {
	_, answers, err := s.Study(ctx, actor, id)
	if err != nil {
		return err
	}
	if len(grade.Rubric) != 5 || strings.TrimSpace(grade.Reason) == "" {
		return ErrInvalid
	}
	if len(grade.Scores) != 0 && len(grade.Scores) != 5 {
		return ErrInvalid
	}
	for i, value := range grade.Scores {
		if value < 0 || value > []float64{3, 4, 4, 5, 4}[i] {
			return ErrInvalid
		}
	}
	for _, value := range grade.Rubric {
		if value.Score != nil && (*value.Score < 0 || *value.Score > 4) {
			return ErrInvalid
		}
	}
	for _, answer := range answers {
		if answer.ID != answerID {
			continue
		}
		if (answer.Stage == "learning" && len(grade.Scores) != 0) || (answer.Stage != "learning" && len(grade.Scores) != 5) {
			return ErrInvalid
		}
		grade.GradedBy = actor
		grade.GradedAt = time.Now().UTC()
		answer.Grades = append(answer.Grades, grade)
		payload, err := json.Marshal(answer)
		if err != nil {
			return err
		}
		return s.repo.SaveEvidence(ctx, repository.TeachingEvidence{Version: answer.Version, ID: answer.ID, DocumentID: id, UserID: answer.UserID, Stage: answer.Stage, Data: string(payload), SubmittedAt: answer.SubmittedAt}, true)
	}
	return repository.ErrNotFound
}
