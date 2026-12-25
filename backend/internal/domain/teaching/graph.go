package teaching

import (
	"fmt"
	"net/url"
	"strings"

	learning "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/learning"
)

type GraphResource struct {
	Title  string
	URL    string
	Source string
}
type GraphNode struct {
	ID          string
	Kind        string
	Title       string
	Description string
	Chapter     string
	LessonID    string
	Resources   []GraphResource
}
type GraphEdge struct {
	From string
	To   string
	Kind string
}
type CourseGraph struct {
	Version int
	Nodes   []GraphNode
	Edges   []GraphEdge
}

func DefaultGraph() CourseGraph {
	graph := CourseGraph{Nodes: []GraphNode{}, Edges: []GraphEdge{}}
	for _, lesson := range learning.CourseCatalog().Lessons {
		graph.Nodes = append(graph.Nodes, GraphNode{ID: lesson.ID, Kind: "knowledge", Title: lesson.DisplayNumber() + " " + lesson.Title, Chapter: lesson.Chapter, LessonID: lesson.ID,
			Resources: []GraphResource{{Title: "课程讲义与阶段练习", URL: "/learn/knowledge?lesson=" + lesson.ID, Source: "CourseMate 课程内容包"}}})
	}
	for _, pair := range [][2]string{
		// Signals, system models and the LTI analysis methods.
		{"ss-1-1", "ss-1-2"}, {"ss-1-2", "ss-1-3"}, {"ss-1-1", "ss-1-4"},
		{"ss-1-4", "ss-1-5"}, {"ss-1-5", "ss-1-6"},
		// Initial conditions, response decomposition and convolution.
		{"ss-1-5", "ss-2-1"}, {"ss-1-3", "ss-2-2"}, {"ss-2-1", "ss-2-3"}, {"ss-2-2", "ss-2-3"},
		{"ss-1-3", "ss-2-4"}, {"ss-1-4", "ss-2-4"}, {"ss-2-3", "ss-2-4"},
		{"ss-2-4", "ss-2-5"}, {"ss-1-2", "ss-2-5"}, {"ss-2-5", "ss-2-6"},
		{"ss-2-5", "ss-2-7"}, {"ss-2-1", "ss-2-8"}, {"ss-2-3", "ss-2-9"}, {"ss-2-6", "ss-2-9"},
		// Spectra, filtering, sampling and correlation.
		{"ss-1-1", "ss-3-1"}, {"ss-3-1", "ss-3-2"}, {"ss-3-2", "ss-3-3"}, {"ss-3-2", "ss-3-4"},
		{"ss-3-4", "ss-3-5"}, {"ss-3-3", "ss-3-6"}, {"ss-3-4", "ss-3-6"}, {"ss-2-4", "ss-3-7"},
		{"ss-3-4", "ss-3-7"}, {"ss-3-7", "ss-3-8"}, {"ss-3-4", "ss-3-9"}, {"ss-3-6", "ss-3-9"},
		{"ss-3-4", "ss-3-10"}, {"ss-2-7", "ss-3-10"},
		// Chapter 4 retains the published ss-5 lesson IDs.
		{"ss-3-4", "ss-5-1"}, {"ss-5-1", "ss-5-2"}, {"ss-5-2", "ss-5-3"}, {"ss-5-3", "ss-5-4"},
		{"ss-2-2", "ss-5-4"}, {"ss-5-1", "ss-5-5"}, {"ss-5-5", "ss-5-6"}, {"ss-5-5", "ss-5-7"},
		{"ss-3-7", "ss-5-7"}, {"ss-5-5", "ss-5-8"}, {"ss-5-8", "ss-5-9"}, {"ss-5-7", "ss-5-10"},
	} {
		graph.Edges = append(graph.Edges, GraphEdge{From: pair[0], To: pair[1], Kind: "prerequisite"})
	}
	groups := []struct{ id, kind, title, description, lesson, href string }{
		{"problem-transform", "problem", "复合波形变换如何判断顺序？", "先写自变量映射，选取关键时刻核验反转、尺度和平移。", "ss-1-2", "/learn/workbench"},
		{"problem-convolution", "problem", "卷积的有效积分区间如何确定？", "由两个信号的非零支撑求交集，逐段观察重叠范围。", "ss-2-5", "/learn/convolution"},
		{"problem-spectrum", "problem", "时域变化会怎样改变频谱？", "先预测频谱，再用变换性质和浏览器仿真相互验证。", "ss-3-4", "/learn/fourier-transform"},
		{"problem-alias", "problem", "采样后低通能恢复丢失的原频率吗？", "比较同样本信号，区分混叠、重建误差和前置滤波。", "ss-3-9", "/learn/sampling"},
		{"problem-stability", "problem", "零极点、收敛域与稳定性怎样关联？", "先说明因果条件和收敛域，再判断频率响应是否存在。", "ss-5-6", "/learn/laplace"},
		{"ability-model", "ability", "信号与系统数学建模", "从物理条件建立模型，说明变量、单位与假设。", "ss-1-5", "/learn/experiments"},
		{"ability-analysis", "ability", "时域与频域独立求解", "保存首次推导，使用不同方法交叉核验。", "ss-2-5", "/learn/experiments"},
		{"ability-design", "ability", "仿真调试与工程方案选择", "控制变量，比较参数方案，以读数解释设计取舍。", "ss-3-7", "/learn/experiments"},
		{"ability-ai", "ability", "AI输出核验与规范使用", "记录本人尝试、AI建议、核验过程和引用说明。", "ss-3-9", "/learn/teaching"},
		{"ethics-beidou", "ethics", "北斗通信与信号滤波", "围绕噪声抑制和信息保真讨论工程约束，结合公开来源核对案例事实。", "ss-3-7", "/learn/experiments"},
		{"ethics-radar", "ethics", "雷达采样中的严谨验证", "以采样条件、单位和误差边界说明工程判断如何形成。", "ss-3-9", "/learn/sampling"},
		{"ethics-5g", "ethics", "通信基带与系统建模", "通过LTI模型解释适用条件和实际系统中的偏离。", "ss-1-4", "/learn/knowledge?lesson=ss-1-4"},
		{"ethics-accumulate", "ethics", "卷积与持续积累", "使用申报书中的背单词模型，讨论输入、保持和遗忘的假设。", "ss-2-5", "/learn/convolution"},
		{"ethics-evidence", "ethics", "实事求是与工程记录", "保留原始参数、读数及未达到目标的试验，解释调整理由。", "ss-2-4", "/learn/experiments"},
	}
	for _, item := range groups {
		graph.Nodes = append(graph.Nodes, GraphNode{ID: item.id, Kind: item.kind, Title: item.title, Description: item.description, LessonID: item.lesson,
			Resources: []GraphResource{{Title: "关联学习活动", URL: item.href, Source: "信号与系统申报书与课程评价方案"}}})
		graph.Edges = append(graph.Edges, GraphEdge{From: item.lesson, To: item.id, Kind: "related"})
	}
	return graph
}

// Update packaged titles on older saved maps without replacing teacher edits.
func (graph *CourseGraph) RefreshLessonTitles() {
	for i := range graph.Nodes {
		node := &graph.Nodes[i]
		if node.Kind != "knowledge" || node.ID != node.LessonID {
			continue
		}
		if lesson := learning.FindCourseLesson(node.LessonID); lesson != nil && node.Title == lesson.Number+" "+lesson.SourceTitle {
			node.Title = lesson.DisplayNumber() + " " + lesson.Title
		}
	}
}

func ValidResourceURL(value string) bool {
	parsed, err := url.Parse(value)
	if err != nil || strings.ContainsAny(value, "\\\r\n\t") {
		return false
	}
	local := strings.HasPrefix(value, "/") && !strings.HasPrefix(value, "//")
	return local || parsed.Scheme == "https" && parsed.Host != "" && parsed.User == nil
}

func ValidateGraph(graph CourseGraph) error {
	if len(graph.Nodes) == 0 || len(graph.Nodes) > 1000 || len(graph.Edges) > 5000 {
		return fmt.Errorf("graph size invalid")
	}
	nodes := map[string]bool{}
	links := map[string][]string{}
	for _, node := range graph.Nodes {
		if node.ID == "" || nodes[node.ID] || strings.TrimSpace(node.Title) == "" {
			return fmt.Errorf("node ID/title invalid")
		}
		nodes[node.ID] = true
		switch node.Kind {
		case "knowledge", "problem", "ability", "ethics":
		default:
			return fmt.Errorf("unknown node kind")
		}
		if node.LessonID != "" && learning.FindCourseLesson(node.LessonID) == nil {
			return fmt.Errorf("unknown lesson %s", node.LessonID)
		}
		for _, resource := range node.Resources {
			if resource.Title == "" || resource.Source == "" {
				return fmt.Errorf("resource title, source and URL required")
			}
			if !ValidResourceURL(resource.URL) {
				return fmt.Errorf("resource URL must be an app path or HTTPS")
			}
		}
	}
	edges := map[string]bool{}
	for _, edge := range graph.Edges {
		key := edge.From + "|" + edge.To + "|" + edge.Kind
		if !nodes[edge.From] || !nodes[edge.To] || edge.From == edge.To || edges[key] {
			return fmt.Errorf("invalid graph edge")
		}
		edges[key] = true
		switch edge.Kind {
		case "prerequisite":
			links[edge.From] = append(links[edge.From], edge.To)
		case "related":
		default:
			return fmt.Errorf("unknown relation")
		}
	}
	state := map[string]int{}
	var visit func(string) bool
	visit = func(id string) bool {
		if state[id] == 1 {
			return false
		}
		if state[id] == 2 {
			return true
		}
		state[id] = 1
		for _, next := range links[id] {
			if !visit(next) {
				return false
			}
		}
		state[id] = 2
		return true
	}
	for id := range nodes {
		if !visit(id) {
			return fmt.Errorf("prerequisite cycle")
		}
	}
	return nil
}
