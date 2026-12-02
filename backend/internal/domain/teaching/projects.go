package teaching

import "time"

type TeachingClassroom struct {
	ID      uint
	Name    string
	Members []StudyMember
}

type ProjectCriterion struct {
	ID          string
	Title       string
	Description string
	Maximum     float64
}
type TeachingProject struct {
	ID           string
	Version      int
	ClassroomID  uint
	Term         string
	Title        string
	LessonID     string
	Level        string
	Instructions string
	Resources    []GraphResource
	Criteria     []ProjectCriterion
	Members      []StudyMember
	Deadline     string
	Phase        string
	CreatedAt    time.Time
}
type ProjectGrade struct {
	Scores   []float64
	Comment  string
	AuthorID uint
	At       time.Time
}
type ProjectSubmission struct {
	Version      int
	ID           string
	ProjectID    string
	UserID       uint
	Prediction   string
	Parameters   string
	Observations string
	Explanation  string
	Revision     string
	AIAdvice     string
	Verification string
	EvidenceURL  string
	SelfScores   []float64
	SubmittedAt  time.Time
	Grades       []ProjectGrade
}
type ProjectReview struct {
	ID        string
	ProjectID string
	TargetID  uint
	UserID    uint
	Grade     ProjectGrade
}
type ProjectView struct {
	Project    TeachingProject
	Submission *ProjectSubmission
	Peer       *ProjectSubmission
	Review     *ProjectReview
}
type ProjectReport struct {
	Project        TeachingProject
	Submissions    []ProjectSubmission
	Reviews        []ProjectReview
	CriterionMeans []*float64
	Graded         int
}

func ProjectTemplates() []TeachingProject {
	criteria := []ProjectCriterion{
		{"E1", "目标与模型", "4：目标、变量、假设和边界正确；3：核心正确少量遗漏；2：部分正确；1：目标错配；0：无材料。", 4},
		{"E2", "计算与单位", "4：公式、数值、单位和边界正确；3：轻微非关键错误；2：关键步骤不全；1：主要计算错误；0：未计算。", 4},
		{"E3", "对照与数据", "4：控制变量明确、数据完整可追溯；3：少量缺失；2：可比性不足；1：只有图形印象；0：无数据。", 4},
		{"E4", "解释与取舍", "4：结论对应数据并说明代价与局限；3：主要解释成立；2：部分理由缺证据；1：解释与结果不符；0：无解释。", 4},
		{"E5", "新条件迁移", "4：独立调整新条件并说明原因；3：主要正确但说明不全；2：依赖提示；1：机械复用；0：无迁移证据。", 4},
	}
	return []TeachingProject{
		{Title: "信号变换与卷积预习", LessonID: "ss-2-5", Level: "foundation", Instructions: "先在纸面预测矩形信号反转和平移后的支撑区间。进入信号工作台构造两个矩形信号，逐段记录卷积积分的重叠区间。比较预测与曲线，用一个具体时刻核验面积。", Resources: []GraphResource{{Title: "卷积讲义", URL: "/learn/knowledge?lesson=ss-2-5", Source: "课程讲义"}, {Title: "信号工作台", URL: "/learn/workbench", Source: "CourseMate 浏览器实验"}}, Criteria: criteria},
		{Title: "离散卷积与采样核验", LessonID: "ss-3-9", Level: "consolidation", Instructions: "在Python工作区定义x=[1,2,1]、h=[1,-1]。先手算离散卷积，再用np.convolve核对，并解释输出长度。进入采样实验，改变采样率比较混叠与数值重建误差。保留原始结果和修改理由。", Resources: []GraphResource{{Title: "Python工作区", URL: "/learn/python", Source: "CourseMate"}, {Title: "采样实验", URL: "/learn/sampling", Source: "CourseMate 浏览器实验"}}, Criteria: criteria},
		{Title: "简易通信滤波系统设计", LessonID: "ss-3-7", Level: "extension", Instructions: "在浏览器Python中生成1秒采样率1000 Hz的信号，包含20 Hz目标分量和180 Hz干扰。比较5点与21点滑动平均FIR方案，记录20 Hz幅度保持、180 Hz抑制和群延迟。选择一套方案，说明指标取舍并对不同噪声幅度复验。将AI建议与实际频谱、数值读数对照。", Resources: []GraphResource{{Title: "频域响应讲义", URL: "/learn/knowledge?lesson=ss-3-7", Source: "课程讲义"}, {Title: "浏览器Python", URL: "/learn/python", Source: "CourseMate"}, {Title: "滤波项目脚本", URL: "/learning/python/communication_filter.py", Source: "本课程新编实践模板"}}, Criteria: criteria},
	}
}

type QualityEntry struct {
	ID       string
	Kind     string
	LessonID string
	Title    string
	Evidence string
	Action   string
	Followup string
	Date     string
	Count    int
	Minutes  float64
}
type TeachingPortfolio struct {
	ID          string
	Version     int
	ClassroomID uint
	Term        string
	Threshold   float64
	RulesLocked bool
	Weights     map[string]float64
	Entries     []QualityEntry
	Resources   []GraphResource
}
