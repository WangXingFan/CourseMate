package teaching

import (
	"context"
	"encoding/json"
	"errors"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/repository"
)

func (s *Service) Graph(ctx context.Context) (*domain.CourseGraph, error) {
	row, err := s.repo.Document(ctx, "signals-graph")
	if errors.Is(err, repository.ErrNotFound) {
		graph := domain.DefaultGraph()
		return &graph, nil
	}
	if err != nil {
		return nil, err
	}
	var graph domain.CourseGraph
	if err := json.Unmarshal([]byte(row.Data), &graph); err != nil {
		return nil, err
	}
	graph.RefreshLessonTitles()
	graph.Version = row.Version
	return &graph, nil
}
func (s *Service) SaveGraph(ctx context.Context, actor uint, graph domain.CourseGraph) (*domain.CourseGraph, error) {
	if _, err := s.teacher(ctx, actor); err != nil {
		return nil, err
	}
	if err := domain.ValidateGraph(graph); err != nil {
		return nil, fmtInvalid(err)
	}
	payload, err := json.Marshal(graph)
	if err != nil {
		return nil, err
	}
	err = s.repo.SaveDocument(ctx, repository.TeachingDocument{ID: "signals-graph", Kind: "graph", TeacherID: actor, Version: graph.Version, Data: string(payload)})
	if err != nil {
		return nil, err
	}
	graph.Version++
	return &graph, nil
}
func fmtInvalid(err error) error { return errors.Join(ErrInvalid, err) }
