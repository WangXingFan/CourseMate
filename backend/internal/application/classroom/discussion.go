package classroom

import (
	"context"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/user"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"github.com/google/uuid"
)

func (s *Service) GroupPlans(ctx context.Context, actor uint, id string) ([]domain.GroupPlan, error) {
	class, err := s.owned(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	return s.repo.GroupPlans(ctx, class.ID)
}

func (s *Service) SaveGroupPlan(ctx context.Context, actor uint, id string, plan domain.GroupPlan) error {
	class, err := s.active(ctx, actor, id)
	if err != nil {
		return err
	}
	roster, err := s.repo.ListClassroomStudents(ctx, class.ID)
	if err != nil {
		return err
	}
	plan.Name = strings.TrimSpace(plan.Name)
	if _, ok := domain.DiscussionGroups(plan.Groups, roster, true); !ok || plan.Name == "" || utf8.RuneCountInString(plan.Name) > 64 {
		return ErrDiscussionInvalid
	}
	return s.repo.SaveGroupPlan(ctx, class.ID, plan)
}

func (s *Service) PublishDiscussion(ctx context.Context, actor uint, id string, d domain.Discussion, groups [][]string) (string, error) {
	class, err := s.active(ctx, actor, id)
	if err != nil {
		return "", err
	}
	roster, err := s.repo.ListClassroomStudents(ctx, class.ID)
	if err != nil {
		return "", err
	}
	if d.Mode == "individual" {
		ids := make([]string, len(roster))
		for i, student := range roster {
			ids[i] = student.PublicID
		}
		groups = [][]string{ids}
	}
	var ok bool
	d.Groups, ok = domain.DiscussionGroups(groups, roster, false)
	d.Title = strings.TrimSpace(d.Title)
	d.Topic = strings.TrimSpace(d.Topic)
	if !d.GroupGrading {
		d.TeacherWeight = 0
	} else if !d.PeerGrading {
		d.TeacherWeight = 100
	}
	if !ok || !d.Valid(time.Now()) {
		return "", ErrDiscussionInvalid
	}
	d.ID = strings.ReplaceAll(uuid.NewString(), "-", "")
	d.ClassroomID = class.ID
	return d.ID, s.repo.CreateDiscussion(ctx, d)
}

type DiscussionSummary struct {
	Discussion domain.Discussion
	Complete   bool
}

func (s *Service) discussionClass(ctx context.Context, actor uint, id string) (*domain.Classroom, string, error) {
	u, err := s.actor(ctx, actor)
	if err != nil {
		return nil, "", err
	}
	if u.Role == user.RoleTeacher && id != "" {
		class, err := s.repo.GetOwnedClassroom(ctx, id, actor)
		return class, "", mapError(err)
	}
	if u.Role != user.RoleStudent || u.PublicID == "" {
		return nil, "", ErrForbidden
	}
	class, err := s.repo.GetStudentClassroom(ctx, actor)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, "", ErrNotInClassroom
	}
	if err != nil {
		return nil, "", err
	}
	if id != "" && class.PublicID != id {
		return nil, "", ErrNotFound
	}
	return class, u.PublicID, nil
}

func (s *Service) ListDiscussions(ctx context.Context, actor uint, classID string) (string, []DiscussionSummary, error) {
	class, student, err := s.discussionClass(ctx, actor, classID)
	if err != nil {
		return "", nil, err
	}
	items, err := s.repo.Discussions(ctx, class.ID, "")
	if err != nil {
		return "", nil, err
	}
	var ids []string
	if student != "" {
		for _, d := range items {
			if d.GroupOf(student) > 0 {
				ids = append(ids, d.ID)
			}
		}
	}
	posts, err := s.repo.DiscussionPosts(ctx, ids, true)
	if err != nil {
		return "", nil, err
	}
	summaries := make([]DiscussionSummary, 0, len(items))
	for _, d := range items {
		group := d.GroupOf(student)
		if student != "" && group == 0 {
			continue
		}
		complete := student != "" && d.Complete(d.Progress(student, group, posts[d.ID]))
		d.Groups = nil
		summaries = append(summaries, DiscussionSummary{Discussion: d, Complete: complete})
	}
	return class.PublicID, summaries, nil
}

type DiscussionRoom struct {
	Discussion domain.Discussion
	Student    string
	Group      int
	Posts      []domain.DiscussionPost
	Grades     map[int]*domain.DiscussionGrade
}

func (s *Service) findDiscussion(ctx context.Context, classID uint, id string) (domain.Discussion, error) {
	rows, err := s.repo.Discussions(ctx, classID, id)
	if err != nil {
		return domain.Discussion{}, err
	}
	if len(rows) != 1 || rows[0].ID != id {
		return domain.Discussion{}, ErrNotFound
	}
	return rows[0], nil
}

func (s *Service) DiscussionRoom(ctx context.Context, actor uint, classID, id string) (*DiscussionRoom, error) {
	class, student, err := s.discussionClass(ctx, actor, classID)
	if err != nil {
		return nil, err
	}
	d, err := s.findDiscussion(ctx, class.ID, id)
	if err != nil {
		return nil, err
	}
	group := d.GroupOf(student)
	if student != "" && group == 0 {
		return nil, ErrNotFound
	}
	posts, err := s.repo.DiscussionPosts(ctx, []string{id}, false)
	if err != nil {
		return nil, err
	}
	room := &DiscussionRoom{Discussion: d, Student: student, Group: group, Posts: posts[id], Grades: make(map[int]*domain.DiscussionGrade)}
	for i := range d.Groups {
		if student == "" || group == i+1 {
			room.Grades[i+1] = d.Grade(i+1, room.Posts)
		}
	}
	if student != "" {
		room.Discussion, room.Posts = d.StudentView(student, group, room.Posts)
	}
	return room, nil
}

func (s *Service) PostDiscussion(ctx context.Context, actor uint, classID, id string, p domain.DiscussionPost) error {
	class, student, err := s.discussionClass(ctx, actor, classID)
	if err != nil {
		return err
	}
	d, err := s.findDiscussion(ctx, class.ID, id)
	if err != nil {
		return err
	}
	p.Author = student
	p.DiscussionID = d.ID
	p.Text = strings.TrimSpace(p.Text)
	p.CreatedAt = time.Now().UTC()
	var progress domain.DiscussionProgress
	group := d.GroupOf(student)
	if student != "" {
		if group == 0 || (p.Kind != "peer_review" && group != p.Group) {
			return ErrForbidden
		}
		if !p.CreatedAt.Before(d.Deadline) {
			return ErrDiscussionConflict
		}
	}
	if student != "" || p.Kind == "group_review" {
		posts, err := s.repo.DiscussionPosts(ctx, []string{id}, true)
		if err != nil {
			return err
		}
		progress = d.Progress(student, group, posts[id])
		if p.Kind == "peer_review" || p.Kind == "group_review" {
			progress.TargetConclusion = d.Progress("", p.Group, posts[id]).Conclusion
		}
		if p.Kind == "opinion" && progress.Opinion || p.Kind == "conclusion" && progress.Conclusion {
			return ErrDiscussionConflict
		}
	}
	if !d.Accepts(p, student == "", progress) {
		return ErrDiscussionInvalid
	}
	p.ID = strings.ReplaceAll(uuid.NewString(), "-", "")
	err = s.repo.SaveDiscussionPost(ctx, p)
	if errors.Is(err, repository.ErrDuplicate) || errors.Is(err, repository.ErrConflict) {
		return ErrDiscussionConflict
	}
	return mapError(err)
}

func (s *Service) UpdateDiscussion(ctx context.Context, actor uint, classID, id string, deadline *time.Time) error {
	class, err := s.active(ctx, actor, classID)
	if err != nil {
		return err
	}
	d, err := s.findDiscussion(ctx, class.ID, id)
	if err != nil {
		return err
	}
	now := time.Now().UTC()
	if deadline == nil {
		if !now.Before(d.Deadline) {
			return ErrDiscussionConflict
		}
		return s.repo.SetDiscussionDeadline(ctx, d.ID, d.Phase, now)
	}
	if !deadline.After(now) {
		return ErrDiscussionInvalid
	}
	return s.repo.SetDiscussionDeadline(ctx, d.ID, "after_class", deadline.UTC())
}
