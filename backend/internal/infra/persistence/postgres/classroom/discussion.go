package classroom

import (
	"context"
	"encoding/json"
	"strconv"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/classroom"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/dberror"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func (r *Repo) GroupPlans(ctx context.Context, class uint) ([]domain.GroupPlan, error) {
	var rows []models.ClassroomGroupPlan
	if err := r.db.WithContext(ctx).Where("classroom_id = ?", class).Order("name").Find(&rows).Error; err != nil {
		return nil, err
	}
	plans := make([]domain.GroupPlan, len(rows))
	for i, row := range rows {
		plans[i].Name = row.Name
		if err := json.Unmarshal([]byte(row.Groups), &plans[i].Groups); err != nil {
			return nil, err
		}
	}
	return plans, nil
}

func (r *Repo) SaveGroupPlan(ctx context.Context, class uint, plan domain.GroupPlan) error {
	groups, err := json.Marshal(plan.Groups)
	if err != nil {
		return err
	}
	return r.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "classroom_id"}, {Name: "name"}},
		DoUpdates: clause.AssignmentColumns([]string{"groups"}),
	}).Create(&models.ClassroomGroupPlan{ClassroomID: class, Name: plan.Name, Groups: string(groups)}).Error
}

func (r *Repo) CreateDiscussion(ctx context.Context, d domain.Discussion) error {
	groups, err := json.Marshal(d.Groups)
	if err != nil {
		return err
	}
	return r.db.WithContext(ctx).Create(&models.ClassroomDiscussion{
		ID: d.ID, ClassroomID: d.ClassroomID, Title: d.Title, Topic: d.Topic, Phase: d.Phase, Mode: d.Mode,
		Blind: d.Blind, Share: d.Share, Graded: d.Graded, Deadline: d.Deadline, Groups: string(groups),
		PeerGrading: d.PeerGrading, GroupGrading: d.GroupGrading, TeacherWeight: d.TeacherWeight,
	}).Error
}

func (r *Repo) Discussions(ctx context.Context, class uint, id string) ([]domain.Discussion, error) {
	query := r.db.WithContext(ctx).Where("classroom_id = ?", class)
	if id != "" {
		query = query.Where("id = ?", id)
	}
	var rows []models.ClassroomDiscussion
	if err := query.Order("created_at DESC").Find(&rows).Error; err != nil {
		return nil, err
	}
	items := make([]domain.Discussion, len(rows))
	for i, row := range rows {
		items[i] = domain.Discussion{
			ID: row.ID, ClassroomID: row.ClassroomID, Title: row.Title, Topic: row.Topic, Phase: row.Phase, Mode: row.Mode,
			Blind: row.Blind, Share: row.Share, Graded: row.Graded, Deadline: row.Deadline,
			PeerGrading: row.PeerGrading, GroupGrading: row.GroupGrading, TeacherWeight: row.TeacherWeight,
		}
		if err := json.Unmarshal([]byte(row.Groups), &items[i].Groups); err != nil {
			return nil, err
		}
	}
	return items, nil
}

func (r *Repo) DiscussionPosts(ctx context.Context, ids []string, summary bool) (map[string][]domain.DiscussionPost, error) {
	posts := make(map[string][]domain.DiscussionPost)
	if len(ids) == 0 {
		return posts, nil
	}
	query := r.db.WithContext(ctx).Where("discussion_id IN ?", ids)
	if summary {
		query = query.Select("discussion_id, kind, author, group_number").Where("kind IN ?", []string{"opinion", "conclusion"})
	}
	var rows []models.ClassroomDiscussionPost
	if err := query.Order("created_at ASC, id ASC").Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, row := range rows {
		p := domain.DiscussionPost{ID: row.ID, DiscussionID: row.DiscussionID, Kind: row.Kind, Author: row.Author, Target: row.Target, Group: row.GroupNumber, Text: row.Body, Score: row.Score, CreatedAt: row.CreatedAt}
		posts[p.DiscussionID] = append(posts[p.DiscussionID], p)
	}
	return posts, nil
}

func (r *Repo) SaveDiscussionPost(ctx context.Context, p domain.DiscussionPost) error {
	row := models.ClassroomDiscussionPost{ID: p.ID, DiscussionID: p.DiscussionID, Kind: p.Kind, Author: p.Author, Target: p.Target, GroupNumber: p.Group, Body: p.Text, Score: p.Score, CreatedAt: p.CreatedAt, Slot: p.ID}
	switch p.Kind {
	case "opinion":
		row.Slot = "opinion:" + p.Author
	case "conclusion":
		row.Slot = "conclusion:" + strconv.Itoa(p.Group)
	case "review":
		row.Slot = "review:" + p.Target
	case "peer_review":
		row.Slot = "peer:" + strconv.Itoa(p.Group) + ":" + p.Author
	case "group_review":
		row.Slot = "group:" + strconv.Itoa(p.Group)
	}
	return dberror.Translate(r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var d models.ClassroomDiscussion
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id, deadline, classroom_id").Where("id = ?", p.DiscussionID).First(&d).Error; err != nil {
			return err
		}
		if p.Author != "" {
			if !time.Now().Before(d.Deadline) {
				return repository.ErrConflict
			}
			var member models.ClassroomStudent
			if err := tx.Table("classroom_students AS m").Select("m.*").Joins("JOIN identity_users u ON u.id=m.student_id").Where("m.classroom_id = ? AND u.public_id = ?", d.ClassroomID, p.Author).Take(&member).Error; err != nil {
				return err
			}
		}
		if p.Kind == "review" || p.Kind == "group_review" || p.Kind == "peer_review" {
			return tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "discussion_id"}, {Name: "slot"}}, DoUpdates: clause.AssignmentColumns([]string{"body", "score", "created_at"})}).Create(&row).Error
		}
		return tx.Create(&row).Error
	}))
}

func (r *Repo) SetDiscussionDeadline(ctx context.Context, id, phase string, deadline time.Time) error {
	return r.db.WithContext(ctx).Model(&models.ClassroomDiscussion{}).Where("id = ?", id).Updates(map[string]any{"phase": phase, "deadline": deadline}).Error
}
