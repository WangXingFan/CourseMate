package labassessment

import "math"

// Each checkpoint freezes the required parameter settings and re-computes
// measured values on the server. No client score, passed flag or imported
// completion marker is accepted as credit.
func Checkpoints(task string) []Checkpoint {
	return CheckpointsFor(task, Version)
}

// New fields are appended in version order so existing edits still line up.
// Unversioned and v1 assignments use the original fields, even when missing.
func CheckpointsFor(task, version string) []Checkpoint {
	points := originalCheckpoints(task)
	const v4 = "lab-grade-2026-12-v4"
	if version != Version && version != v4 && version != "lab-grade-2026-12-v3" && version != "lab-grade-2026-12-v2" {
		return points
	}
	add := func(index int, f Field) {
		cp := &points[index]
		cp.Paper.Fields = append(cp.Paper.Fields, f)
		for i := range cp.Paper.Fields {
			cp.Paper.Fields[i].Points = cp.Maximum / float64(len(cp.Paper.Fields))
		}
	}
	switch task {
	case "L1-4":
		field := number("plateauMs", "观察 80 ms 因果平均窗。若将心电输入换成宽 50 ms 的单位高度矩形脉冲，输出峰值平台持续多久？", "ms", 0, 30,
			"滑动窗口完全覆盖脉冲时重叠长度最大。若脉冲从 0 开始，平台从 50 ms 持续至 80 ms，宽度为 30 ms。")
		field.Tolerance = .1
		add(1, field)
	case "L2-1":
		field := number("negativeThird", "实方波第三次谐波的单边峰值为 4/(3π)。换成双边谱后，该谐波在负频率处的复系数模是多少？保留三位小数。", "", 0, 2/(3*math.Pi),
			"实方波的第三次谐波分到 ±30 Hz 两条共轭谱线，两侧系数模均为单边峰值的一半，即 2/(3π)≈0.212。")
		field.Tolerance = .001
		add(0, field)
	case "L3-2":
		field := number("impulseArea", "从零初值阶跃曲线读出 y(1 s) 和 y(t90)。求同一系统的单位冲激响应 h(t) 从 1 s 到 t90 的积分。", "", 0, 1/math.E-.1,
			"由 h(t)=y′(t)，积分等于两端阶跃响应之差，0.9−(1−e⁻¹)≈0.268。")
		field.Tolerance = .01
		add(0, field)
	}
	if version != "lab-grade-2026-12-v2" {
		addObjectiveChecks(task, add)
	}
	if version == Version || version == v4 {
		addOperationChecks(task, add)
	}
	return points
}

// Each added answer measures a single objective under the existing settings.
func addObjectiveChecks(task string, add func(int, Field)) {
	selectOne := func(index int, id, label, correct string, other []string, seed int, explanation string) {
		f := choice(id, label, 0, correct, other, seed)
		f.Explanation = explanation
		add(index, f)
	}
	switch task {
	case "L1-3":
		f := number("initialFree", "读出调整后曲线的起点。若关闭输入、保留该初态，零输入响应在 t=0⁺ 的值是多少？", "", 0, .5,
			"调整后的初值为 0.5。去掉有界阶跃输入不改变储能，零输入响应为 0.5e⁻ᵗ，起点仍为 0.5。")
		f.Tolerance = .01
		add(0, f)
	case "L1-4":
		add(0, number("historyDelta", "沿用 20 ms 平均窗。甲输入恒为 0，乙在窗的前 10 ms 为 2、后 10 ms 为 0。当前输入相同，乙的输出比甲大多少？", "", 0, 1,
			"乙的平均值为 (2×10+0×10)/20=1，甲为 0。两者当前值相同、输出却不同，说明系统有记忆。"))
		selectOne(1, "latestInput", "将 80 ms 窗的输出时刻设为 400 ms。最晚需要哪个时刻的数据，能否实时计算？",
			"400 ms，可以", []string{"360 ms，可以", "440 ms，不可以"}, 121,
			"因果窗覆盖 [320,400] ms，最晚用到当前时刻 400 ms，无需未来输入。360 ms 是窗口中心。")
	case "L2-1":
		selectOne(1, "sineSigns", "两次合成都含正弦基波 (4/π)sin(2πf₀t)。采用 exp(j2πkf₀t) 合成时，C₁、C₋₁ 的虚部依次是什么符号？",
			"负、正", []string{"正、负", "正、正", "均为零"}, 122,
			"由 sin θ=[exp(jθ)−exp(−jθ)]/(2j)，C₁=−2j/π，C₋₁=2j/π。实信号的正负频率系数互为共轭。")
	case "L2-3":
		f := number("output10", "沿用截止频率 2 Hz 的一阶低通。输入为峰值 2 的 10 Hz 正弦，稳态输出中 10 Hz 分量的峰值是多少？保留三位小数。", "", 0, 2/math.Sqrt(26),
			"LTI 系统保持正弦频率。输入峰值乘以 R(10)，得到 2/√26≈0.392。只填幅度比 0.196 会漏掉输入幅度。")
		f.Tolerance = .001
		add(0, f)
	case "L2-4":
		selectOne(0, "uniqueInput", "若输入余弦的频带不受限，能否仅凭这组 15 Hz 采样值唯一确定原频率？",
			"不能，不同频率可有相同样本", []string{"能，样本完全相同就代表原波形相同", "能，增加采样时长即可区分"}, 123,
			"10 Hz 和 5 Hz 余弦在每个 n/15 秒处相等，延长记录也无法区分。采样映射在此输入集合上不可逆。")
		selectOne(1, "betweenSamples", "从 t=0 开始以 4 kHz 采样。0.125 ms 与 0.25 ms 两个时刻，哪些有直接采集的样本？",
			"只有 0.25 ms", []string{"只有 0.125 ms", "两个都有", "两个都没有"}, 124,
			"采样间隔为 0.25 ms。0.125 ms 在相邻样本正中，连续曲线在该处的值需要模型或插值。")
	case "L3-1":
		selectOne(1, "gateValues", "把延迟矩形写成两个阶跃之差。t=2 s 和 3.5 s 时，信号值依次是多少？",
			"3、0", []string{"0、3", "3、3", "1、0"}, 125,
			"信号为 3[u(t−1)−u(t−3)]。2 s 时仅第一项接通，3.5 s 时两项相抵。")
	case "L3-2":
		selectOne(1, "limitPair", "对 y′+y=u(t)，取 y₀=2。用初值和终值定理核对曲线，sY(s) 的极点、y(0⁺)、y(∞) 依次为哪组？",
			"−1，2，1", []string{"−1，1，2", "0，2，1", "−1，0，1"}, 126,
			"sY(s)=(2s+1)/(s+1)，唯一极点 −1 在左半平面。s 趋于无穷和 0 时分别得 2 和 1。")
	case "L3-3":
		selectOne(0, "axisInROC", "上述三组因果系统中，哪些 α 的收敛域包含虚轴，可令 s=jω 求通常意义的频率响应？",
			"仅 5 和 60", []string{"仅 −10", "三组都可以", "三组都不可以"}, 127,
			"因果系统的收敛域为 Re(s)>−α。只有 α 为正时才包含整条虚轴，不能只检查极点是否恰好落在虚轴上。")
		selectOne(1, "modePair", "观察 α=10 s⁻¹ 时的共轭极点。其因果振荡项的包络因子和周期分别是什么？",
			"exp(−10t)，20 ms", []string{"exp(10t)，20 ms", "exp(−10t)，约 126 ms", "exp(−50t)，100 ms"}, 128,
			"极点为 −10±j2π50。实部决定包络 exp(−10t)，虚部对应 50 Hz，周期为 1/50 s 即 20 ms。")
	}
}

func originalCheckpoints(task string) []Checkpoint {
	result := []Checkpoint{}
	point := func(prompt, explanation string, fields ...Field) {
		maximum := 2.
		if len(result) == 1 {
			maximum = 3
		}
		for i := range fields {
			fields[i].Points = maximum / float64(len(fields))
			if fields[i].Kind == "number" && fields[i].Tolerance == 0 {
				fields[i].Tolerance = .03
			}
		}
		result = append(result, Checkpoint{Maximum: maximum, Paper: Paper{TaskID: task, Title: Titles[task], Prompt: prompt, Explanation: explanation, Fields: fields, Parameters: map[string]float64{}, Reference: []Point{}}})
	}
	n := func(id, label, unit string, value float64) Field {
		return number(id, label, unit, 0, value, "按指定参数重新计算或读取波形。")
	}
	switch task {
	case "L1-1":
		point("在操作工作台设置 y(t)=2f(2(t−1))，记录参数与峰值时刻。", "原信号峰值自变量为 1。令 2(t−1)=1 得 t=1.5 s；外部幅度因子为 2，时间尺度为 2，时移为 1 s。", n("A", "幅度 A", "", 2), n("a", "尺度 a", "", 2), n("shift", "平移 t₀", "s", 1), n("peak", "峰值时刻", "s", 1.5))
		point("等面积窄脉冲，分别设宽度 0.2 与 0.1 s。点击脉冲顶部读取高度。", "面积为 1 时，高度=1/宽度。两组高度分别为 1/0.2=5、1/0.1=10，宽度减半时高度加倍。", n("width1", "第一组宽度", "s", .2), n("height1", "第一组高度", "", 5), n("width2", "第二组宽度", "s", .1), n("height2", "第二组高度", "", 10))
	case "L1-2":
		return blackBoxCheckpoints()
	case "L1-3":
		return responseCheckpoints()
	case "L1-4":
		return ecgCheckpoints()
	case "L2-1":
		point("方波基频 10 Hz，K=3。记录实际项数和最高频率。", "方波只叠加奇次谐波。K=3 时有 k=1、3 共两项，最高频率为 Kf₀=3×10=30 Hz。", integer("count", "实际项数", 0, 2), n("highest", "最高频率", "Hz", 30))
		point("分别设置 K=7 和 K=15，读取最大值；超过目标峰高 1 代表有过冲。", "分别计算 (4/π)Σ sin(2πkt)/k，其中 k 为不大于 K 的正奇数，并在一个周期内求最大值。两者均超过 1；增加谐波压窄过冲区域，但吉布斯过冲不会完全消失。", n("maximum7", "K=7 最大值", "", HarmonicMaximum(7)), n("maximum15", "K=15 最大值", "", HarmonicMaximum(15)), choice("overshoot", "两组是否仍有过冲？", 0, "是", []string{"否"}, 19))
	case "L2-2":
		point("矩形脉冲 A=1、中心0，宽度分别 T=0.5 s 和 1 s，读取第一正零点。", "矩形谱为 AT·sinc(fT)，第一正零点满足 fT=1。因此宽度 0.5 s、1 s 分别对应 2 Hz、1 Hz。", n("zero1", "T=0.5 的第一正零点", "Hz", 2), n("zero2", "T=1 的第一正零点", "Hz", 1))
		f := n("phase", "f=0.25 Hz 处相位", "rad", -math.Pi/2)
		f.Kind = "phase"
		f.Tolerance = .03
		point("A=1、T=1 s、中心 t₀=1 s，核对相位和零频幅度。", "X(f)=AT·sinc(fT)e^(−j2πft₀)。f=0.25 Hz 时 sinc 为正，相位为 −2π×0.25×1=−π/2；零频幅度为 AT=1。", f, n("dc", "X(0)", "", 1))
	case "L2-3":
		point("一阶低通分别设置 fc=2、40 Hz，以 10、50 Hz 探针读幅度比。", "一阶低通幅度比为 1/√(1+(f/fc)²)。fc=2 时 R(10)≈0.196、R(50)≈0.040，保留指标失败；fc=40 时约为 0.970、0.625，抑制指标失败，因此两方案都不能同时达标。", n("r2low", "fc=2 时 R(10)", "", 1/math.Sqrt(26)), n("r2high", "fc=2 时 R(50)", "", 1/math.Sqrt(626)), n("r40low", "fc=40 时 R(10)", "", 1/math.Sqrt(1.0625)), n("r40high", "fc=40 时 R(50)", "", 1/math.Sqrt(2.5625)), choice("feasible", "这两个截止频率是否有一个同时满足双指标？", 0, "都不满足", []string{"2 Hz 满足", "40 Hz 满足"}, 7))
		point("选择二阶陷波，中心50 Hz、α=10 s⁻¹；填最低阶并核对双幅度比。", "实系数系统要在 ±j2π50 处放置共轭零点，最低需要二阶。将 f₀=50、α=10 代入 H(j2πf) 并取模，R(10)≈0.9989≥0.95，R(50)=0≤0.05。", integer("order", "最低阶数", 0, 2), n("center", "中心频率", "Hz", 50), n("alpha", "α", "s⁻¹", 10), n("low", "R(10)", "", Notch(50, 10, 10)), n("high", "R(50)", "", 0))
	case "L2-4":
		point("10 Hz 余弦以15 Hz采样，找到低于7.5 Hz的同样本余弦。", "采样时 cos(2π·10n/15)=cos(2πn−2π·5n/15)=cos(2π·5n/15)。故 5 Hz 产生完全相同的样本，理论最大差为 0。", n("candidate", "候选频率", "Hz", 5), n("difference", "全部样本最大差", "", 0))
		point("3 kHz 余弦，以4 kHz采样；再开启二阶Butterworth抗混叠低通，fc=200 Hz。", "3 kHz 按 4 kHz 采样折叠到 |3000−4000|=1000 Hz。二阶 Butterworth 的幅度比为 1/√(1+(3000/200)⁴)=1/√(1+15⁴)，前置滤波降低混叠幅度但不改变其频率。", n("alias", "未滤波时混叠频率", "Hz", 1000), integer("order", "滤波器阶数", 0, 2), n("cutoff", "截止频率", "Hz", 200), n("amplitude", "滤波后混叠幅度", "", 1/math.Sqrt(1+math.Pow(15, 4))))
	case "L3-1":
		point("指数输入 e^(−t)u(t)，模板 X(s)=c exp(−d₁s)/(s+b)。", "e^(−t)u(t) 的拉普拉斯变换为 1/(s+1)。与 c·e^(−d₁s)/(s+b) 比较得到 c=1、b=1、d₁=0。", n("c", "c", "", 1), n("b", "b", "", 1), n("d1", "d₁", "s", 0))
		point("延迟矩形：A=3，起始1 s，持续2 s。模板 X(s)=c[exp(−d₁s)−exp(−d₂s)]/(s+b)。", "信号为 3[u(t−1)−u(t−3)]，变换为 3(e^(−s)−e^(−3s))/s。因此 c=3、b=0、d₁=1、d₂=3。", n("c", "c", "", 3), n("b", "b", "", 0), n("d1", "d₁", "s", 1), n("d2", "d₂", "s", 3))
	case "L3-2":
		point("y′+y=u(t)，零初值。填写 y=C+D exp(−t)，并用游标找到零状态 t90。", "零初值单位阶跃响应为 1−e^(−t)，故 C=1、D=−1、b₀=0。令 1−e^(−t90)=0.9 得 t90=ln10。", n("b0", "初始项 b₀", "", 0), n("C", "C", "", 1), n("D", "D", "", -1), n("t90", "t90", "s", math.Log(10)))
		point("保持单位阶跃，分别设 y₀=0.5 和2，更新初始项、D并读取 t=1 s 全响应。", "对同一单位阶跃，y(t)=1+(y₀−1)e^(−t)，初始项 b₀=y₀。依次代入 y₀=0.5、2，可得 D=−0.5、1，以及 y(1)=1−0.5/e、1+1/e。", n("b01", "y₀=0.5 时 b₀", "", .5), n("D1", "y₀=0.5 时 D", "", -.5), n("y1", "y₀=0.5 时 y(1)", "", 1-.5/math.E), n("b02", "y₀=2 时 b₀", "", 2), n("D2", "y₀=2 时 D", "", 1), n("y2", "y₀=2 时 y(1)", "", 1+1/math.E))
	case "L3-3":
		point("中心50 Hz，分别观察 α=5、60、−10 的零极点和稳定性。", "零点为 ±j2π50，工作台以 Hz 标注虚部，故读作 ±50。极点实部为 −α，三组分别为 −5、−60、10；α=−10 时极点位于右半平面，因果系统不稳定。", n("zero", "零点正虚部（工作台按Hz）", "Hz", 50), n("real5", "α=5 极点实部", "s⁻¹", -5), n("real60", "α=60 极点实部", "s⁻¹", -60), n("realNegative", "α=−10 极点实部", "s⁻¹", 10), choice("stableNegative", "α=−10 的因果系统是否稳定？", 0, "不稳定", []string{"稳定"}, 4))
		point("使用同一组中心50 Hz、α=10 s⁻¹，在心电输出与频响页对照双指标。", "α=10 时极点实部为 −10，因果系统稳定。零点位于 ±j2π50，故 R(50)=0；把 10 Hz 代入同一传递函数得 R(10)≈0.9989，满足保留指标。", n("center", "中心", "Hz", 50), n("alpha", "α", "s⁻¹", 10), n("low", "R(10)", "", Notch(50, 10, 10)), n("high", "R(50)", "", 0), choice("stable", "是否稳定？", 0, "稳定", []string{"不稳定"}, 3))
	case "L3-4":
		point("设脉宽 T=0.5、2 s，读取峰值并与阈值0.8比较。", "输入接通时 y=1−e^(−t)，在 t=T 取得峰值 1−e^(−T)，随后衰减。T=0.5 时约 0.3935，T=2 时约 0.8647，因此仅后者达到 0.8。", n("peak1", "T=0.5 峰值", "", 1-math.Exp(-.5)), n("peak2", "T=2 峰值", "", 1-math.Exp(-2)), choice("pass", "哪组达到0.8？", 0, "仅 T=2 s", []string{"仅 T=0.5 s", "两组都达到"}, 8))
		a, b := n("failed", "相邻失败脉宽", "s", 1.6), n("passed", "最短成功脉宽", "s", 1.61)
		a.Tolerance = 1e-9
		b.Tolerance = 1e-9
		point("阈值0.8、步长0.01 s。提交相邻失败/成功方案，核对未经舍入的峰值。", "1−e^(−T)≥0.8 等价于 T≥ln5≈1.609438。按 0.01 s 向上取格点得 1.61 s，其峰值约 0.800112；前一格点 1.60 s 的峰值约 0.798103，仍不达标。", a, b, n("peak", "成功方案峰值", "", 1-math.Exp(-1.61)))
	}
	// Parameter coordinates and frequencies are prescribed settings, not noisy
	// measurements. They must not be accepted with a loose amplitude tolerance.
	for i := range result {
		for j := range result[i].Paper.Fields {
			f := &result[i].Paper.Fields[j]
			if f.Unit == "s" || f.Unit == "Hz" {
				if f.ID != "t90" && f.ID != "peak" {
					f.Tolerance = 1e-6
				}
			}
			if f.ID == "t90" || task == "L1-1" && f.ID == "peak" || task == "L1-4" && (f.ID == "begin" || f.ID == "end") {
				f.Tolerance = .05
			}
			if task == "L2-2" && (f.ID == "zero1" || f.ID == "zero2") {
				f.Tolerance = .03
			}
			if (task == "L2-3" || task == "L3-3") && (f.ID == "low" || f.ID == "high" || f.ID == "r2low" || f.ID == "r2high" || f.ID == "r40low" || f.ID == "r40high") {
				f.Tolerance = .01
			}
			if task == "L2-4" && f.ID == "amplitude" {
				f.Tolerance = .002
			}
		}
	}
	return result
}
