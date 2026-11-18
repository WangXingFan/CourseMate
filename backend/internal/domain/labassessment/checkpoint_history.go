package labassessment

type historicalCheckpoint struct {
	title, prompt string
	fields        []Field
}

var previousL1Checkpoints = map[string][2]historicalCheckpoint{
	"L1-2": {
		{"系统性质检验", "系统 x+1，线性检验：x₁=x₂=u(t)，α=β=1。记录最大绝对差，非零差即反例。", []Field{
			{ID: "alpha", Label: "系数 α"}, {ID: "beta", Label: "系数 β"}, {ID: "difference", Label: "最大绝对差"},
		}},
		{"系统性质检验", "系统 x(2t)，时不变检验：x=u(t)，d=1 s。记录最大绝对差。", []Field{
			{ID: "delay", Label: "延迟 d", Unit: "s"}, {ID: "difference", Label: "最大绝对差"},
		}},
	},
	"L1-3": {
		{"响应分解", "关闭输入，初值 y₀=2，读取 t=1 s 零输入响应。", []Field{
			{ID: "initial", Label: "初值"}, {ID: "t", Label: "读数时刻", Unit: "s"}, {ID: "zi", Label: "零输入响应"},
		}},
		{"响应分解", "开启单位阶跃，A=1、y₀=2，在 t=1 s 核对两个分量及全响应。", []Field{
			{ID: "A", Label: "输入幅度"}, {ID: "initial", Label: "初值"}, {ID: "zi", Label: "零输入响应"}, {ID: "zs", Label: "零状态响应"}, {ID: "total", Label: "全响应"},
		}},
	},
	"L1-4": {
		{"卷积与心电滑动平均", "单位矩形与自身卷积，设 t=0.5 s，记录积分重叠区间与面积。", []Field{
			{ID: "begin", Label: "重叠起点 τ", Unit: "s"}, {ID: "end", Label: "重叠终点 τ", Unit: "s"}, {ID: "area", Label: "乘积面积"},
		}},
		{"卷积与心电滑动平均", "心电滑动平均：W=0.02 s、t=0.41 s 与 W=0.08 s、t=0.44 s 两组。", []Field{
			{ID: "width1", Label: "第一组 W", Unit: "s"}, {ID: "y1", Label: "第一组平均输出"}, {ID: "width2", Label: "第二组 W", Unit: "s"}, {ID: "y2", Label: "第二组平均输出"},
		}},
	},
}

func (saved CheckpointResult) GradedPaper(current Paper, index int) Paper {
	if saved.Paper != nil {
		return *saved.Paper
	}
	previous, exists := previousL1Checkpoints[current.TaskID]
	if !exists {
		return current
	}
	old := previous[index]
	if len(saved.Result.Fields) != len(old.fields) {
		return current
	}
	fields := make([]Field, len(old.fields))
	for position, field := range old.fields {
		result := saved.Result.Fields[position]
		if result.ID != field.ID {
			return current
		}
		field.Kind = "number"
		field.Points = result.Maximum
		fields[position] = field
	}
	return Paper{TaskID: current.TaskID, Title: old.title, Prompt: old.prompt, Fields: fields}
}
