package teaching

import (
	"fmt"
	"math"
	"sort"
	"time"
)

type StudyMember struct {
	UserID      uint
	Number      string
	Name        string
	AnonymousID string
	Order       string
}
type Study struct {
	ID             string
	Version        int
	Title          string
	Term           string
	ClassroomID    uint
	Phase          string
	Threshold      float64
	AIEnabledAt    string
	DelayedAt      string
	RubricVersion  string
	Members        []StudyMember
	Changes        []StudyChange
	MissingReasons map[string]string
}
type StudyChange struct {
	Phase string
	At    time.Time
}
type StudyQuestion struct {
	ID      string
	Title   string
	Prompt  string
	Maximum float64
}
type StudyForm struct {
	Code      string
	Context   string
	Questions []StudyQuestion
}
type StudyGrade struct {
	Scores   []float64
	Rubric   []RubricRating
	Reason   string
	GradedBy uint
	GradedAt time.Time
}
type RubricRating struct {
	Score *float64
}
type StudyAnswer struct {
	Version         int
	ID              string
	StudyID         string
	UserID          uint
	Stage           string
	FormCode        string
	Answers         []string
	StartedAt       time.Time
	SubmittedAt     time.Time
	Independent     bool
	OriginalAttempt string
	AIAdvice        string
	Verification    string
	Source          string
	ExternalAI      string
	Feedback        string
	Grades          []StudyGrade
}
type StudyStudentView struct {
	Study       Study
	AnonymousID string
	Form        *StudyForm
	Answer      *StudyAnswer
}
type StudyPair struct {
	AnonymousID string
	Order       string
	Pre         *float64
	Post        *float64
	Delayed     *float64
	Difference  *float64
	DelayedDays *float64
}
type StudyMetric struct {
	Name       string
	Paired     int
	PreMean    *float64
	PostMean   *float64
	Difference *float64
}
type StudyReport struct {
	Study             Study
	Registered        int
	PreCount          int
	PostCount         int
	DelayedCount      int
	PreSubmitted      int
	PostSubmitted     int
	DelayedSubmitted  int
	LearningSubmitted int
	Paired            int
	Triple            int
	Improved          int
	Same              int
	Declined          int
	PreMean           *float64
	PostMean          *float64
	Difference        *float64
	TriplePostMean    *float64
	DelayedMean       *float64
	Attained          int
	Pairs             []StudyPair
	Metrics           []StudyMetric
}

func SamplingForm(code string) StudyForm {
	f, fs, fc, high := 12.0, 20.0, 3.0, 100.0
	if code == "B" {
		f, fs, fc, high = 15, 24, 5, 120
	}
	if code == "C" {
		f, fs, fc, high = 18, 28, 4.5, 140
	}
	return StudyForm{Code: code, Context: fmt.Sprintf("单位幅度信号 x(t)=cos(2π×%g t)，采样率 fs=%g Hz。前置二阶 Butterworth 低通截止频率 fc=%g Hz，|H(f)|=1/√(1+(f/fc)⁴)。计划用时8分钟，满分20分。仅使用普通计算器，独立作答。", f, fs, fc), Questions: []StudyQuestion{
		{"q1", "采样条件", fmt.Sprintf("写出奈奎斯特速率阈值2f₀、奈奎斯特频率fs/2，判断fs=%g Hz是否满足fs>2f₀。", fs), 3},
		{"q2", "同样本与折叠", "求[0,fs/2]内的混叠频率，说明不同连续频率产生同一组余弦样本的关系。", 4},
		{"q3", "前置滤波幅度", "代入公式计算滤波后的混叠幅度，保留至少4位小数。说明计算频率，以及为什么不能用折叠频率替代输入频率计算前置滤波衰减。", 4},
		{"q4", "核验AI说法", fmt.Sprintf("待辨析说法（为测验编写）：“采样率改为%g Hz后，重建最大误差0.00004证明仍有混叠；采样后加低通可以把已混叠信号的原频率唯一找回。”指出两个错误，提出可执行的核验方法。", high), 5},
		{"q5", "新条件判断", fmt.Sprintf("采样率降为%g Hz，写出离散样本序列，说明它为什么与直流信号产生同样本，以及能否唯一确定原频率。", f), 4},
	}}
}
func FormCode(member StudyMember, stage string) string {
	if stage == "delayed" {
		return "C"
	}
	if (stage == "pre" && member.Order == "AB") || (stage == "post" && member.Order == "BA") {
		return "A"
	}
	return "B"
}
func TotalScore(answer *StudyAnswer) *float64 {
	if answer == nil || len(answer.Grades) == 0 {
		return nil
	}
	score := 0.0
	for _, v := range answer.Grades[len(answer.Grades)-1].Scores {
		score += v
	}
	return &score
}
func mean(total float64, count int) *float64 {
	if count == 0 {
		return nil
	}
	v := math.Round(total/float64(count)*100) / 100
	return &v
}

func BuildStudyReport(study Study, answers []StudyAnswer) StudyReport {
	report := StudyReport{Study: study, Registered: len(study.Members), Pairs: []StudyPair{}, Metrics: []StudyMetric{}}
	byUser := map[uint]map[string]*StudyAnswer{}
	for i := range answers {
		a := &answers[i]
		if byUser[a.UserID] == nil {
			byUser[a.UserID] = map[string]*StudyAnswer{}
		}
		byUser[a.UserID][a.Stage] = a
	}
	preSum, postSum, tripleSum, delaySum := 0.0, 0.0, 0.0, 0.0
	rubricSums := make([][3]float64, 5)
	for _, member := range study.Members {
		stages := byUser[member.UserID]
		if stages["pre"] != nil {
			report.PreSubmitted++
		}
		if stages["post"] != nil {
			report.PostSubmitted++
		}
		if stages["delayed"] != nil {
			report.DelayedSubmitted++
		}
		if stages["learning"] != nil {
			report.LearningSubmitted++
		}
		pre, post, delayed := TotalScore(stages["pre"]), TotalScore(stages["post"]), TotalScore(stages["delayed"])
		pair := StudyPair{AnonymousID: member.AnonymousID, Order: member.Order, Pre: pre, Post: post, Delayed: delayed}
		if pre != nil {
			report.PreCount++
		}
		if post != nil {
			report.PostCount++
			if *post/20 >= study.Threshold {
				report.Attained++
			}
		}
		if delayed != nil {
			report.DelayedCount++
		}
		if pre != nil && post != nil {
			report.Paired++
			preSum += *pre
			postSum += *post
			delta := *post - *pre
			pair.Difference = &delta
			if delta > 0 {
				report.Improved++
			} else if delta < 0 {
				report.Declined++
			} else {
				report.Same++
			}
			if delayed != nil {
				report.Triple++
				tripleSum += *post
				delaySum += *delayed
				days := stages["delayed"].SubmittedAt.Sub(stages["post"].SubmittedAt).Hours() / 24
				pair.DelayedDays = &days
			}
			before, after := stages["pre"].Grades, stages["post"].Grades
			for i := range rubricSums {
				b, a := before[len(before)-1].Rubric, after[len(after)-1].Rubric
				if len(b) > i && len(a) > i && b[i].Score != nil && a[i].Score != nil {
					rubricSums[i][0] += *b[i].Score
					rubricSums[i][1] += *a[i].Score
					rubricSums[i][2]++
				}
			}
		}
		report.Pairs = append(report.Pairs, pair)
	}
	report.PreMean = mean(preSum, report.Paired)
	report.PostMean = mean(postSum, report.Paired)
	report.Difference = mean(postSum-preSum, report.Paired)
	report.TriplePostMean = mean(tripleSum, report.Triple)
	report.DelayedMean = mean(delaySum, report.Triple)
	for i, name := range []string{"A1 问题与初始尝试", "A2 来源与条件核对", "A3 独立验证", "A4 采纳与修订理由", "A5 规范与追溯"} {
		row := rubricSums[i]
		n := int(row[2])
		report.Metrics = append(report.Metrics, StudyMetric{Name: name, Paired: n, PreMean: mean(row[0], n), PostMean: mean(row[1], n), Difference: mean(row[1]-row[0], n)})
	}
	sort.Slice(report.Pairs, func(i, j int) bool { return report.Pairs[i].AnonymousID < report.Pairs[j].AnonymousID })
	return report
}
