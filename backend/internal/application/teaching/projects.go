package teaching

import (
	"context"
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"time"

	learning "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
)

func validScores(scores []float64, criteria []domain.ProjectCriterion) bool {
	if len(scores) != len(criteria) {
		return false
	}
	for i, v := range scores {
		if v < 0 || v > criteria[i].Maximum {
			return false
		}
	}
	return true
}
func (s *Service) CreateProject(ctx context.Context, actor uint, input domain.TeachingProject) (*domain.TeachingProject, error) {
	if err := s.ownsClass(ctx, actor, input.ClassroomID); err != nil {
		return nil, err
	}
	if input.Title == "" || input.Term == "" || input.Instructions == "" || learning.FindCourseLesson(input.LessonID) == nil || len(input.Criteria) == 0 {
		return nil, ErrInvalid
	}
	deadline, err := time.Parse(time.RFC3339, input.Deadline)
	if err != nil || !deadline.After(time.Now()) {
		return nil, ErrInvalid
	}
	if input.Level != "foundation" && input.Level != "consolidation" && input.Level != "extension" {
		return nil, ErrInvalid
	}
	criteriaIDs := map[string]bool{}
	for _, c := range input.Criteria {
		if c.ID == "" || c.Title == "" || c.Maximum <= 0 || criteriaIDs[c.ID] {
			return nil, ErrInvalid
		}
		criteriaIDs[c.ID] = true
	}
	for _, r := range input.Resources {
		if !domain.ValidResourceURL(r.URL) {
			return nil, ErrInvalid
		}
	}
	members, err := s.repo.ClassroomMembers(ctx, input.ClassroomID)
	if err != nil {
		return nil, err
	}
	targets := map[uint]bool{}
	for _, m := range input.Members {
		targets[m.UserID] = true
	}
	input.Members = []domain.StudyMember{}
	for _, member := range members {
		if len(targets) > 0 && !targets[member.ID] {
			continue
		}
		input.Members = append(input.Members, domain.StudyMember{UserID: member.ID, Number: member.Number, Name: member.Name, AnonymousID: fmt.Sprintf("P%03d", len(input.Members)+1)})
	}
	if len(input.Members) == 0 {
		return nil, ErrInvalid
	}
	input.ID = uuid.NewString()
	input.Phase = "open"
	input.Version = 0
	input.CreatedAt = time.Now().UTC()
	payload, err := json.Marshal(input)
	if err != nil {
		return nil, err
	}
	if err := s.repo.SaveDocument(ctx, repository.TeachingDocument{ID: input.ID, Kind: "project", TeacherID: actor, ClassroomID: input.ClassroomID, Data: string(payload)}); err != nil {
		return nil, err
	}
	input.Version = 1
	return &input, nil
}
func (s *Service) Projects(ctx context.Context, actor uint) ([]domain.TeachingProject, error) {
	teacher, err := s.teacher(ctx, actor)
	if err != nil {
		return nil, err
	}
	rows, err := s.repo.Documents(ctx, "project", teacher, 0)
	if err != nil {
		return nil, err
	}
	projects := []domain.TeachingProject{}
	for _, row := range rows {
		var project domain.TeachingProject
		if err := json.Unmarshal([]byte(row.Data), &project); err != nil {
			return nil, err
		}
		project.Version = row.Version
		projects = append(projects, project)
	}
	return projects, nil
}
func (s *Service) projectData(ctx context.Context, id string) (*domain.ProjectReport, error) {
	row, err := s.repo.Document(ctx, id)
	if err != nil {
		return nil, err
	}
	if row.Kind != "project" {
		return nil, ErrForbidden
	}
	var project domain.TeachingProject
	if err := json.Unmarshal([]byte(row.Data), &project); err != nil {
		return nil, err
	}
	project.Version = row.Version
	report := &domain.ProjectReport{Project: project, Submissions: []domain.ProjectSubmission{}, Reviews: []domain.ProjectReview{}, CriterionMeans: make([]*float64, len(project.Criteria))}
	rows, err := s.repo.Evidence(ctx, id)
	if err != nil {
		return nil, err
	}
	sums := make([]float64, len(project.Criteria))
	for _, row := range rows {
		if row.Stage == "submission" {
			var answer domain.ProjectSubmission
			if err := json.Unmarshal([]byte(row.Data), &answer); err != nil {
				return nil, err
			}
			answer.Version = row.Version
			report.Submissions = append(report.Submissions, answer)
			if len(answer.Grades) > 0 {
				report.Graded++
				for i, v := range answer.Grades[len(answer.Grades)-1].Scores {
					sums[i] += v
				}
			}
		} else {
			var review domain.ProjectReview
			if err := json.Unmarshal([]byte(row.Data), &review); err != nil {
				return nil, err
			}
			report.Reviews = append(report.Reviews, review)
		}
	}
	if report.Graded > 0 {
		for i, sum := range sums {
			value := sum / float64(report.Graded)
			report.CriterionMeans[i] = &value
		}
	}
	return report, nil
}
func (s *Service) ProjectReport(ctx context.Context, actor uint, id string) (*domain.ProjectReport, error) {
	if _, err := s.ownsDocument(ctx, actor, id, "project"); err != nil {
		return nil, err
	}
	return s.projectData(ctx, id)
}
func (s *Service) StudentProjects(ctx context.Context, actor uint) ([]domain.ProjectView, error) {
	user, err := s.users.GetByID(ctx, actor)
	if err != nil {
		return nil, err
	}
	if user.Role != "student" {
		return nil, ErrForbidden
	}
	class, err := s.repo.StudentClassroom(ctx, actor)
	if IsMissing(err) {
		return []domain.ProjectView{}, nil
	}
	if err != nil {
		return nil, err
	}
	rows, err := s.repo.Documents(ctx, "project", 0, class)
	if err != nil {
		return nil, err
	}
	result := []domain.ProjectView{}
	for _, row := range rows {
		report, err := s.projectData(ctx, row.ID)
		if err != nil {
			return nil, err
		}
		memberIndex := -1
		for i, m := range report.Project.Members {
			if m.UserID == actor {
				memberIndex = i
				break
			}
		}
		if memberIndex < 0 {
			continue
		}
		view := domain.ProjectView{Project: report.Project}
		peerID := report.Project.Members[(memberIndex+1)%len(report.Project.Members)].UserID
		deadline, _ := time.Parse(time.RFC3339, report.Project.Deadline)
		for _, answer := range report.Submissions {
			if answer.UserID == actor {
				a := answer
				view.Submission = &a
			}
			if answer.UserID == peerID && peerID != actor && time.Now().After(deadline) {
				a := answer
				a.Grades = []domain.ProjectGrade{}
				a.SelfScores = nil
				view.Peer = &a
			}
		}
		for _, review := range report.Reviews {
			if review.UserID == actor {
				r := review
				view.Review = &r
			}
		}
		view.Project.Members = nil
		result = append(result, view)
	}
	return result, nil
}
func (s *Service) SubmitProject(ctx context.Context, actor uint, input domain.ProjectSubmission) error {
	views, err := s.StudentProjects(ctx, actor)
	if err != nil {
		return err
	}
	for _, view := range views {
		if view.Project.ID != input.ProjectID {
			continue
		}
		if _, err := uuid.Parse(input.ID); err != nil {
			return ErrInvalid
		}
		if view.Submission != nil {
			old := view.Submission
			input.UserID, input.SubmittedAt, input.Grades, input.Version = old.UserID, old.SubmittedAt, old.Grades, old.Version
			if reflect.DeepEqual(*old, input) {
				return nil
			}
			return repository.ErrConflict
		}
		deadline, _ := time.Parse(time.RFC3339, view.Project.Deadline)
		if time.Now().After(deadline) {
			return ErrInvalid
		}
		if strings.TrimSpace(input.Prediction) == "" || strings.TrimSpace(input.Parameters) == "" || strings.TrimSpace(input.Observations) == "" || strings.TrimSpace(input.Explanation) == "" || !validScores(input.SelfScores, view.Project.Criteria) {
			return ErrInvalid
		}
		input.UserID = actor
		input.Grades = []domain.ProjectGrade{}
		input.SubmittedAt = time.Now().UTC()
		raw, err := json.Marshal(input)
		if err != nil {
			return err
		}
		return s.repo.SaveEvidence(ctx, repository.TeachingEvidence{ID: input.ID, DocumentID: input.ProjectID, UserID: actor, Stage: "submission", Data: string(raw), SubmittedAt: input.SubmittedAt}, false)
	}
	return ErrForbidden
}
func (s *Service) ReviewProject(ctx context.Context, actor uint, input domain.ProjectReview) error {
	views, err := s.StudentProjects(ctx, actor)
	if err != nil {
		return err
	}
	for _, view := range views {
		if view.Project.ID != input.ProjectID {
			continue
		}
		if _, err := uuid.Parse(input.ID); err != nil {
			return ErrInvalid
		}
		if view.Peer == nil || view.Peer.UserID != input.TargetID || !validScores(input.Grade.Scores, view.Project.Criteria) || input.Grade.Comment == "" {
			return ErrInvalid
		}
		if view.Review != nil {
			old := view.Review
			input.UserID, input.Grade.AuthorID, input.Grade.At = old.UserID, old.Grade.AuthorID, old.Grade.At
			if reflect.DeepEqual(*old, input) {
				return nil
			}
			return repository.ErrConflict
		}
		input.UserID = actor
		input.Grade.AuthorID = actor
		input.Grade.At = time.Now().UTC()
		raw, err := json.Marshal(input)
		if err != nil {
			return err
		}
		return s.repo.SaveEvidence(ctx, repository.TeachingEvidence{ID: input.ID, DocumentID: input.ProjectID, UserID: actor, Stage: fmt.Sprintf("review:%d", input.TargetID), Data: string(raw), SubmittedAt: input.Grade.At}, false)
	}
	return ErrForbidden
}
func (s *Service) GradeProject(ctx context.Context, actor uint, id, answerID string, grade domain.ProjectGrade) error {
	report, err := s.ProjectReport(ctx, actor, id)
	if err != nil {
		return err
	}
	if !validScores(grade.Scores, report.Project.Criteria) || grade.Comment == "" {
		return ErrInvalid
	}
	for _, answer := range report.Submissions {
		if answer.ID != answerID {
			continue
		}
		grade.AuthorID = actor
		grade.At = time.Now().UTC()
		answer.Grades = append(answer.Grades, grade)
		raw, err := json.Marshal(answer)
		if err != nil {
			return err
		}
		return s.repo.SaveEvidence(ctx, repository.TeachingEvidence{Version: answer.Version, ID: answer.ID, DocumentID: id, UserID: answer.UserID, Stage: "submission", Data: string(raw), SubmittedAt: answer.SubmittedAt}, true)
	}
	return repository.ErrNotFound
}
func (s *Service) Portfolios(ctx context.Context, actor uint) ([]domain.TeachingPortfolio, error) {
	teacher, err := s.teacher(ctx, actor)
	if err != nil {
		return nil, err
	}
	rows, err := s.repo.Documents(ctx, "portfolio", teacher, 0)
	if err != nil {
		return nil, err
	}
	result := []domain.TeachingPortfolio{}
	for _, row := range rows {
		var item domain.TeachingPortfolio
		if err := json.Unmarshal([]byte(row.Data), &item); err != nil {
			return nil, err
		}
		item.Version = row.Version
		result = append(result, item)
	}
	return result, nil
}
func (s *Service) SavePortfolio(ctx context.Context, actor uint, input domain.TeachingPortfolio) (*domain.TeachingPortfolio, error) {
	if err := s.ownsClass(ctx, actor, input.ClassroomID); err != nil {
		return nil, err
	}
	if input.Term == "" || input.Threshold <= 0 || input.Threshold > 1 {
		return nil, ErrInvalid
	}
	total := 0.0
	for _, weight := range input.Weights {
		if weight < 0 {
			return nil, ErrInvalid
		}
		total += weight
	}
	if total < 99.999 || total > 100.001 {
		return nil, fmtInvalid(fmt.Errorf("weights must total 100"))
	}
	for _, entry := range input.Entries {
		if entry.Title == "" || entry.Date == "" || entry.Count < 0 || entry.Minutes < 0 {
			return nil, ErrInvalid
		}
		switch entry.Kind {
		case "student_feedback", "peer_observation", "improvement", "grading_before", "grading_after", "ai_draft", "ai_review", "resource":
		default:
			return nil, ErrInvalid
		}
		if _, err := time.Parse("2006-01-02", entry.Date); err != nil {
			return nil, ErrInvalid
		}
		if entry.LessonID != "" && learning.FindCourseLesson(entry.LessonID) == nil {
			return nil, ErrInvalid
		}
	}
	for _, resource := range input.Resources {
		if strings.TrimSpace(resource.Title) == "" || strings.TrimSpace(resource.Source) == "" || !domain.ValidResourceURL(resource.URL) {
			return nil, ErrInvalid
		}
	}
	row := repository.TeachingDocument{ID: input.ID, Kind: "portfolio", TeacherID: actor, ClassroomID: input.ClassroomID, Version: input.Version}
	if input.ID == "" {
		input.ID = uuid.NewString()
		row.ID = input.ID
		row.Version = 0
	} else {
		prior, err := s.ownsDocument(ctx, actor, input.ID, "portfolio")
		if err != nil {
			return nil, err
		}
		if prior.ClassroomID != input.ClassroomID {
			return nil, ErrInvalid
		}
		var previous domain.TeachingPortfolio
		if err := json.Unmarshal([]byte(prior.Data), &previous); err != nil {
			return nil, err
		}
		if previous.RulesLocked && (!input.RulesLocked || input.Threshold != previous.Threshold || input.Term != previous.Term || !reflect.DeepEqual(input.Weights, previous.Weights)) {
			return nil, ErrInvalid
		}
		row.TeacherID = prior.TeacherID
	}
	raw, err := json.Marshal(input)
	if err != nil {
		return nil, err
	}
	row.Data = string(raw)
	if err := s.repo.SaveDocument(ctx, row); err != nil {
		return nil, err
	}
	input.Version = row.Version + 1
	return &input, nil
}
