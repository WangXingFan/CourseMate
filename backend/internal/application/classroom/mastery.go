package classroom

import (
	"context"
	"encoding/json"
	"errors"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
)

var ErrGoalWeightsConflict = errors.New("classroom goal weights changed")

type masteryReader interface {
	GoalWeights(context.Context, uint) (domain.GoalWeights, error)
	MasteryProfiles(context.Context, []uint, uint, domain.MasteryPeriod) (map[uint]domain.MasteryProfile, error)
}

func (s *Service) SetMasteryReader(reader masteryReader) { s.mastery = reader }

func (s *Service) SetGoalDocuments(repo repository.TeachingRepository) { s.goalDocuments = repo }
func (s *Service) SetGoalWeights(ctx context.Context, actor uint, id string, w domain.GoalWeights) error {
	class, err := s.owned(ctx, actor, id)
	if err != nil {
		return err
	}
	if !w.Valid() || s.goalDocuments == nil {
		return ErrInvalid
	}
	data, err := json.Marshal(map[string]int{
		"knowledge": w.Knowledge, "skill": w.Skill, "quality": w.Quality, "version": w.Version,
	})
	if err != nil {
		return err
	}
	err = s.goalDocuments.SaveDocument(ctx, repository.TeachingDocument{ID: domain.WeightKey(class.ID), TeacherID: actor, ClassroomID: class.ID, Kind: "goal-weights", Version: w.Version, Data: string(data)})
	if errors.Is(err, repository.ErrConflict) {
		return ErrGoalWeightsConflict
	}
	return err
}

type MasteryStudent struct {
	userID             uint
	Attainment         domain.Attainment
	GoalEvidence       []domain.GoalEvidence
	ID, Name, Username string
	Counts             domain.MasteryCounts
	Statuses           []string
	WeakConceptIDs     []string
}
type MasteryConceptSummary struct {
	Concept                            domain.MasteryConcept
	Assessed, Weak, Developing, Secure int
}
type MasteryReport struct {
	classID        uint
	Weights        domain.GoalWeights
	CanEditWeights bool
	Attainment     domain.Attainment
	ClassroomID    string
	ClassroomName  string
	Students       []MasteryStudent
	Concepts       []MasteryConceptSummary
}

func (s *Service) MasteryReport(ctx context.Context, actor uint, id string, period domain.MasteryPeriod) (*MasteryReport, error) {
	classroom, err := s.readable(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	students, err := s.repo.ListClassroomStudents(ctx, classroom.ID)
	if err != nil {
		return nil, err
	}
	if s.mastery == nil {
		return nil, errors.New("mastery reader not configured")
	}
	ids := make([]uint, 0, len(students))
	for _, student := range students {
		ids = append(ids, student.ID)
	}
	period.EndAt = classroom.ReportEnd(period.EndAt)
	profiles, err := s.mastery.MasteryProfiles(ctx, ids, classroom.ID, period)
	if err != nil {
		return nil, err
	}
	report := &MasteryReport{classID: classroom.ID, ClassroomID: id, ClassroomName: classroom.Name, Students: []MasteryStudent{}, Concepts: []MasteryConceptSummary{}}
	report.CanEditWeights = classroom.TeacherID == actor
	if len(students) > 0 {
		report.Weights = profiles[students[0].ID].Weights
	} else {
		for _, concept := range domain.MasteryCatalog() {
			report.Concepts = append(report.Concepts, MasteryConceptSummary{Concept: concept})
		}
		report.Weights, err = s.mastery.GoalWeights(ctx, classroom.ID)
		if err != nil {
			return nil, err
		}
	}
	var rows []domain.GoalEvidence
	for _, student := range students {
		profile := profiles[student.ID]
		rows = append(rows, profile.GoalEvidence...)
		if len(report.Concepts) == 0 {
			for _, concept := range profile.Concepts {
				concept.Evidence = nil
				concept.Status = ""
				concept.Questions, concept.Correct, concept.LastAt = 0, 0, nil
				if concept.Kind == "practice" {
					concept.PracticeHref = "/learn/quiz?topic=" + concept.Topic
				}
				report.Concepts = append(report.Concepts, MasteryConceptSummary{Concept: concept})
			}
		}
		row := MasteryStudent{userID: student.ID, Attainment: profile.Attainment, GoalEvidence: profile.GoalEvidence, ID: student.PublicID, Name: student.DisplayName, Username: student.Username, Counts: profile.Counts, WeakConceptIDs: []string{}}
		for i, concept := range profile.Concepts {
			row.Statuses = append(row.Statuses, concept.Status)
			item := &report.Concepts[i]
			if concept.Status != "unassessed" {
				item.Assessed++
			}
			switch concept.Status {
			case "weak":
				item.Weak++
				row.WeakConceptIDs = append(row.WeakConceptIDs, concept.ID)
			case "developing":
				item.Developing++
			case "secure":
				item.Secure++
			}
		}
		report.Students = append(report.Students, row)
	}
	report.Attainment = domain.SummarizeGoals(rows, report.Weights, len(report.Concepts))
	return report, nil
}

func (s *Service) StudentMastery(ctx context.Context, actor uint, classroomID, studentID string, period domain.MasteryPeriod) (domain.MasteryProfile, error) {
	classroom, err := s.readable(ctx, actor, classroomID)
	if err != nil {
		return domain.MasteryProfile{}, err
	}
	students, err := s.repo.ListClassroomStudents(ctx, classroom.ID)
	if err != nil {
		return domain.MasteryProfile{}, err
	}
	for _, student := range students {
		if student.PublicID != studentID {
			continue
		}
		if s.mastery == nil {
			return domain.MasteryProfile{}, errors.New("mastery reader not configured")
		}
		period.EndAt = classroom.ReportEnd(period.EndAt)
		profiles, err := s.mastery.MasteryProfiles(ctx, []uint{student.ID}, classroom.ID, period)
		return profiles[student.ID], err
	}
	return domain.MasteryProfile{}, ErrStudentNotFound
}
