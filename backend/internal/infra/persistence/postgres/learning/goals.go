package learning

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	class "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
)

// Load one roster and one batch per source. Never return a key or a model
// answer. An activity which has not released its results is not evidence.
func (r *Repo) GoalEvidence(ctx context.Context, users []uint, classID uint, now time.Time) ([]domain.GoalEvidence, error) {
	if classID == 0 || len(users) == 0 {
		return nil, nil
	}
	db := r.db.WithContext(ctx)
	var members []models.ClassroomStudent
	if err := db.Table(models.ClassroomRosterSQL+" AS roster").Where("classroom_id = ? AND student_id IN ?", classID, users).Find(&members).Error; err != nil {
		return nil, err
	}
	var rows []domain.GoalEvidence
	add := func(user uint, a domain.QuestionMapping, id, stage, label string, got, max float64, missing bool, at time.Time) {
		if a.PointID == "" {
			return
		}
		rows = append(rows, domain.GoalEvidence{UserID: user, QuestionID: id, PointID: a.PointID, Goal: a.Goal, Stage: stage, Label: label, Earned: got, Possible: max, Missing: missing, At: at})
	}
	var quizzes []models.ClassroomQuiz
	if err := db.Where("classroom_id=? AND status=?", classID, class.QuizStatusClosed).Find(&quizzes).Error; err != nil {
		return nil, err
	}
	var submissions []models.ClassroomQuizSubmission
	if err := db.Where("student_id IN ? AND quiz_id IN (?)", users, db.Model(&models.ClassroomQuiz{}).Select("id").Where("classroom_id=? AND status=?", classID, class.QuizStatusClosed)).Find(&submissions).Error; err != nil {
		return nil, err
	}
	answers := map[[2]uint]class.QuizSubmission{}
	for _, s := range submissions {
		sub := class.QuizSubmission{SubmittedAt: s.CreatedAt}
		if err := json.Unmarshal([]byte(s.Answers), &sub.Answers); err != nil {
			return nil, fmt.Errorf("quiz %d answers: %w", s.QuizID, err)
		}
		if err := json.Unmarshal([]byte(s.FieldAnswers), &sub.FieldAnswers); err != nil {
			return nil, fmt.Errorf("quiz %d fields: %w", s.QuizID, err)
		}
		answers[[2]uint{s.QuizID, s.StudentID}] = sub
	}
	for _, q := range quizzes {
		quiz := class.Quiz{Purpose: q.Purpose}
		if q.Phase == "" {
			q.Phase = class.QuizPhasePreClass
		}
		if err := json.Unmarshal([]byte(q.Questions), &quiz.Questions); err != nil {
			return nil, fmt.Errorf("quiz %d: %w", q.ID, err)
		}
		if q.TargetStudentIDs != "" {
			if err := json.Unmarshal([]byte(q.TargetStudentIDs), &quiz.TargetStudentIDs); err != nil {
				return nil, err
			}
		}
		end := q.ClosedAt
		if q.Deadline != nil && (end == nil || q.Deadline.Before(*end)) {
			end = q.Deadline
		}
		for _, m := range members {
			if !quiz.AssignedTo(m.StudentID) {
				continue
			}
			sub, submitted := answers[[2]uint{q.ID, m.StudentID}]
			at := sub.SubmittedAt
			if !submitted {
				if end == nil || !end.After(m.CreatedAt) || end.After(now) {
					continue
				}
				at = *end
			}
			for i, item := range quiz.Questions {
				score, total := 0, max(1, len(item.Fields))
				if submitted {
					var valid bool
					score, total, valid = class.QuizAnswerScore(sub, i, item)
					if !valid {
						return nil, fmt.Errorf("quiz %d field %s: invalid submission", q.ID, item.ID)
					}
				}
				add(m.StudentID, domain.QuestionAlignment(item.ID), item.ID, q.Phase, q.Title+" · "+item.Prompt, float64(score), float64(total), !submitted, at)
			}
		}
	}
	var hws []models.ClassroomHomework
	if err := db.Where("classroom_id=? AND withdrawn=? AND feedback_at <= ?", classID, false, now).Find(&hws).Error; err != nil {
		return nil, err
	}
	var saved []models.ClassroomHomeworkSubmission
	if err := db.Where("student_id IN ? AND homework_id IN (?)", users, db.Model(&models.ClassroomHomework{}).Select("id").Where("classroom_id=? AND withdrawn=? AND feedback_at <= ?", classID, false, now)).Find(&saved).Error; err != nil {
		return nil, err
	}
	hwResults := map[[2]uint]class.HomeworkSubmission{}
	for _, s := range saved {
		sub := class.HomeworkSubmission{SubmittedAt: s.CreatedAt}
		if err := json.Unmarshal([]byte(s.Results), &sub.Results); err != nil {
			return nil, fmt.Errorf("homework %d: %w", s.HomeworkID, err)
		}
		hwResults[[2]uint{s.HomeworkID, s.StudentID}] = sub
	}
	for _, h := range hws {
		hw := class.Homework{Deadline: h.Deadline}
		if err := json.Unmarshal([]byte(h.Questions), &hw.Questions); err != nil {
			return nil, err
		}
		if h.DeadlineChanges != "" {
			if err := json.Unmarshal([]byte(h.DeadlineChanges), &hw.DeadlineChanges); err != nil {
				return nil, err
			}
		}
		for _, m := range members {
			sub, ok := hwResults[[2]uint{h.ID, m.StudentID}]
			end := hw.StudentDeadline(m.StudentID)
			if !ok && (!end.After(m.CreatedAt) || end.After(now)) {
				continue
			}
			for i, q := range hw.Questions {
				got, total, at := 0, q.Points, end
				if ok {
					if i >= len(sub.Results) || sub.Results[i].QuestionID != q.ID {
						return nil, fmt.Errorf("homework %d question %s: mismatched result", h.ID, q.ID)
					}
					got, total, at = sub.Results[i].Score, sub.Results[i].Total, sub.SubmittedAt
				}
				add(m.StudentID, q.Mapping(), q.ID, "homework", h.Title+" · "+q.Prompt, float64(got), float64(total), !ok, at)
			}
		}
	}
	var labs []models.LabAssessment
	if err := db.Where("classroom_id IN (?)", db.Model(&models.Classroom{}).Select("public_id").Where("id=?", classID)).Find(&labs).Error; err != nil {
		return nil, err
	}
	for _, assignment := range labs {
		a := lab.Assignment{Open: assignment.Open, StartsAt: assignment.StartsAt, ClosedAt: assignment.ClosedAt, Deadline: assignment.Deadline}
		if !a.Final(now) || a.StartsAt.After(now) {
			continue
		}
		end := a.Deadline
		if a.ClosedAt != nil && (end == nil || a.ClosedAt.Before(*end)) {
			end = a.ClosedAt
		}
		var states []models.LabAssessmentState
		if err := db.Where("assignment_id=? AND user_id IN ?", assignment.ID, users).Find(&states).Error; err != nil {
			return nil, err
		}
		byUser := map[uint]lab.State{}
		for _, s := range states {
			var state lab.State
			if err := json.Unmarshal([]byte(s.Payload), &state); err != nil {
				return nil, fmt.Errorf("lab %s student %d: %w", assignment.ID, s.UserID, err)
			}
			byUser[s.UserID] = state
		}
		for _, task := range lab.TaskIDs(assignment.CourseID) {
			sample, err := lab.PaperFor(task, 0)
			if err != nil {
				return nil, err
			}
			checkpoints := lab.CheckpointsFor(task, assignment.Version)
			for _, m := range members {
				state := byUser[m.StudentID]
				if !a.AppliesTo(m.CreatedAt) || state.FocusExceeded() {
					continue
				}
				t := state.Tasks[task]
				if t == nil {
					t = &lab.TaskState{}
				}
				var best *lab.Attempt
				for i := range t.Attempts {
					attempt := &t.Attempts[i]
					if attempt.Reset || attempt.Disqualified || attempt.Result == nil || attempt.SubmittedAt == nil || attempt.Cycle != t.AttemptCycle {
						continue
					}
					if best == nil || attempt.Result.Score > best.Result.Score {
						best = attempt
					}
				}
				emit := func(p lab.Paper, result *lab.Result, prefix string, at *time.Time, countFields bool) {
					if at == nil || at.IsZero() {
						return
					}
					for _, f := range p.Fields {
						align := domain.LabAlignment(task, f.ID)
						if align.PointID == "" {
							continue
						}
						earned := 0.0
						if result != nil && countFields {
							for _, fr := range result.Fields {
								if fr.ID == f.ID {
									earned = fr.Points
									break
								}
							}
						}
						label := f.Label
						if prefix != "exam" {
							label = prefix + " · " + label
						} else if result == nil {
							// The sample exam is only a denominator, not the student's variant.
							label = f.ID
						}
						rows = append(rows, domain.GoalEvidence{UserID: m.StudentID, PointID: align.PointID, QuestionID: task + "-" + prefix + "-" + f.ID, Goal: align.Goal, Stage: "lab", Label: task + " " + lab.Titles[task] + " · " + label, Earned: earned, Possible: f.Points, Missing: result == nil, At: *at})
					}
				}
				if best != nil {
					emit(best.Paper, best.Result, "exam", best.SubmittedAt, true)
				} else {
					emit(sample, nil, "exam", end, false)
				}
				for i, cp := range checkpoints {
					key := fmt.Sprintf("O%d", i+1)
					entry, ok := t.Checkpoints[key]
					if !ok {
						emit(cp.Paper, nil, key, end, false)
					} else {
						emit(entry.GradedPaper(cp.Paper, i), &entry.Result, key, &entry.At, entry.CountsFields())
					}
				}
			}
		}
	}
	return rows, nil
}
