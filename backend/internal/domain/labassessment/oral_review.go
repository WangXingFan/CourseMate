package labassessment

import (
	"fmt"
	"math"
	"time"
)

type OralQuestion struct {
	Kind, FieldID, Prompt, Reference, Criteria string
}

type OralReview struct {
	Question  OralQuestion
	Outcome   string
	TeacherID uint
	At        time.Time
}

// Use the submitted snapshot, never a regenerated paper or the current question bank.
func (a Attempt) OralQuestions() []OralQuestion {
	if a.SubmittedAt == nil || a.Result == nil || a.Reset || a.Disqualified {
		return nil
	}
	p := a.Paper
	v := p.Parameters
	f := fmt.Sprintf
	var questions []OralQuestion
	add := func(kind, field, prompt, reference, criteria string) {
		questions = append(questions, OralQuestion{kind, field, prompt, reference, criteria})
	}
	switch p.TaskID {
	case "L1-1":
		scale, height, shift, width := v["a"], v["A"], v["shift"], v["delta"]
		if scale == 0 || width <= 0 {
			return nil
		}
		add("predict", "width", f("原信号支撑宽度为 3 s。把你题中的时间尺度系数从 %g 改成 %g，宽度和峰高会怎样变化？", scale, 2*scale),
			f("宽度从 %.5g s 减半至 %.5g s，峰高仍为 %g。", 3/math.Abs(scale), 1.5/math.Abs(scale), height), "区分时间缩放与幅度缩放，并给出新宽度。")
		add("explain", "pulseHeight", f("单位面积矩形脉冲宽 %g s。为什么宽度减半时不能保持原高度？", width),
			f("面积等于宽度乘高度。高度须从 %.5g 增至 %.5g。", 1/width, 2/width), "说明保持的是面积，并得出反比关系。")
		add("operate", "peakTime", f("原峰在 1 s。请在时间轴上标出 f(%g(t−(%g))) 的峰，再标出整条波形右移 1 s 后的峰。", scale, shift),
			f("令括号内的自变量等于 1。两次峰时为 %.5g s、%.5g s。", shift+1/scale, shift+1/scale+1), "正确标出初始位置，第二个点向右平移 1 s。")
	case "L1-2":
		model, h, d := int(v["model"]), v["height"], v["delay"]
		if _, ok := v["model"]; !ok && d > 0 {
			add("predict", "timeDifference", f("对 T[x]=x(2t)，将单位阶跃延后 %g s 再输入，输出何时跳变？", d),
				f("输出是 u(2t−%g)，在 %g s 跳变。", d, d/2), "把输入时移代入系统，再求跳变点。")
			add("explain", "nonlinearDifference", f("在 t=%g s，用两个单位阶跃如何否定平方系统的线性？", d),
				"先加再平方得到 4，分别平方再加得到 2，不满足可加性。", "对同一输入比较两条运算路径。")
			add("operate", "timescaleInvariant", f("对 T[x]=x(2t)，画出单位阶跃先延后 %g s 再过系统和先过系统再延后的结果。", d),
				f("两条阶跃分别在 %g s、%g s 跳变。", d/2, d), "标出不重合的区间，说明系统时变。")
			break
		}
		if _, ok := v["model"]; !ok || model < 0 || model > 2 || h <= 0 || d <= 0 {
			return nil
		}
		gain := []float64{4 * h * h, 2 * h, 2 * h}[model]
		shift := []float64{d, d, d / 2}[model]
		clue := []string{
			"原黑箱把高度 1 和 2 分别变成 1 和 4，起点与宽度不变。",
			"原黑箱的输出总比输入晚 1 s，高度和宽度不变。",
			"原黑箱把起点时刻和脉宽都减半，高度不变。",
		}[model]
		add("predict", "outputHeight", clue+f("只把输入高度从 %g 加倍至 %g，输出高度是多少？", h, 2*h),
			f("输出高度为 %g。%s", gain, []string{"先加倍再平方。", "固定延迟不改变高度。", "时间压缩不改变高度。"}[model]), "先确认黑箱规律，再计算输出。")
		add("explain", "outputShift", clue+f("输入延后 %g s。如何从两次输出的起点看出这台黑箱对时移的影响？", d),
			f("比较两次输出起点之差，得到 %g s。%s", shift, []string{"平方不移动起点。", "固定延迟在相减时抵消。", "时间压缩使位移减半。"}[model]), "区分输出的绝对起点和相对位移。")
		add("operate", "model", clue+f("画出高度 %g、在 2 s 到 4 s 之间的矩形输入及输出。", h),
			[]string{f("输出仍在 2 到 4 s，高度 %g。", h*h), f("输出在 3 到 5 s，高度 %g。", h), f("输出在 1 到 2 s，高度 %g。", h)}[model], "比较图上两端时刻和输出高度。")
	case "L1-3":
		y, u := v["y0"], v["A"]
		field := "source"
		if _, legacy := v["t"]; legacy {
			field = "total"
		}
		if _, ok := v["y0"]; !ok {
			return nil
		}
		add("predict", field, f("对 y′+y=x(t)，保持初值 %g，把阶跃幅度由 %g 改为 0。起点和终值各是多少？", y, u),
			f("响应为 %g e^(−t)，起点为 %g，终值为 0。", y, y), "说明关闭输入后仍可能存在初始储能。")
		add("explain", field, f("在 y′+y=A u(t) 中，如何从曲线起点 %g 和长期趋向 %g 分别判断初值和输入？", y, u),
			f("起点给出初值 %g。稳定后导数趋近 0，故 A 为 %g。", y, u), "将初值与持续输入分别对应到两个观测量。")
		add("operate", field, f("画出 y′+y=%g u(t)、初值 %g 的响应，再画初值增加 1 后的响应。标出两条曲线的起点和渐近线。", u, y),
			f("起点分别是 %g 和 %g，渐近线都是 y=%g，差值按 e^(−t) 衰减。", y, y+1, u), "起点相差 1，长期趋向相同，曲线不相交。")
	case "L1-4":
		freq, w, t := v["frequency"], v["widthMs"], v["timeMs"]
		centerField, noiseField := "windowCenter", "noiseWindow"
		if width, legacy := v["width"]; legacy {
			freq, w, t = 50, width*1000, v["ecgTime"]*1000
			centerField, noiseField = "delay", "average"
		}
		if freq <= 0 || w <= 0 {
			return nil
		}
		add("predict", centerField, f("输出时刻仍为 %g ms，因果平均窗由 %g ms 增至 %g ms。数据中心变到哪里？", t, w, 2*w),
			f("中心由 %g ms 提前至 %g ms，按 t−W/2 计算。", t-w/2, t-w), "分清输出时刻和窗口中心。")
		add("explain", noiseField, f("为什么用 %g ms 的平均窗可以抵消 %g Hz 的理想正弦干扰？假设窗口已填满。", 1000/freq, freq),
			"窗口恰好覆盖一个周期，任意起始相位下，正负面积相抵。", "由频率换算周期，说明积分为零的条件。")
		add("operate", centerField, f("在时间轴上画出输出时刻 %g ms、宽 %g ms 的因果平均窗，标出参与平均的数据范围与中点。", t, w),
			f("区间 [%g, %g] ms，中点 %g ms。", t-w, t, t-w/2), "窗口以输出时刻为右端点，不能使用未来数据。")
	case "L2-1":
		k, base := v["K"], v["f0"]
		if k <= 0 || base <= 0 {
			return nil
		}
		add("predict", "highest", f("方波基频 %g Hz，把最大奇次谐波从 %g 提至 %g。多几项，最高频率变为多少？", base, k, k+2),
			f("新增一项，最高频率为 %g Hz。", (k+2)*base), "只计正奇次谐波，用序号乘基频。")
		add("explain", "count", f("原题叠加到 K=%g，为什么正弦项数不是 %g？", k, k),
			f("对称方波只含奇次谐波，从 1 到 %g 共 %g 项。", k, (k+1)/2), "解释偶次谐波为零，能列举或推导项数。")
		add("operate", "amplitude", f("请为幅度 ±1、基频 %g Hz 的对称方波画前三根正频率单边幅度谱线。", base),
			f("频率 %g、%g、%g Hz，高度分别为 4/π、4/(3π)、4/(5π)。", base, 3*base, 5*base), "标对频率位置和相对高度，不画偶次谱线。")
	case "L2-2":
		w, height, center := v["T"], v["A"], v["center"]
		if w <= 0 {
			return nil
		}
		add("predict", "zero", f("矩形脉冲宽度从 %g s 减半且高度不变。第一正零点和主瓣宽度怎样变化？", w),
			f("两者均加倍。第一正零点为 %.5g Hz，主瓣宽度为 %.5g Hz。", 2/w, 4/w), "能使用 1/T 与 2/T 并区分二者。")
		add("explain", "phase", f("让中心在 %g s 的矩形脉冲再右移 %g s。为什么幅度谱不变？在 1/(4T) 处相位变化多少？其中 T=%g s。", center, w, w),
			"时移因子模为 1。相位增量为 −2πfT，在该频点为 −π/2（模 2π）。", "区分相位增量和原相位，并说明时移方向。")
		add("operate", "dc", f("画出高度 %g、宽度 %g s 的矩形脉冲幅度谱主瓣，标出中心高度和两侧第一零点。", height, w),
			f("中心高度 AT=%g，第一对零点在 ±%.5g Hz。", height*w, 1/w), "图形关于零频对称，中心高度和零点正确。")
	case "L2-3":
		keep, noise := v["keep"], v["noise"]
		if keep <= 0 || noise <= 0 {
			return nil
		}
		add("predict", "center", f("保留 %g Hz，干扰从 %g Hz 变为 %g Hz。陷波中心应如何调整？", keep, noise, noise+2),
			f("中心移至 %g Hz，零点为 ±j2π×%g，随后重新核验保留频点。", noise+2, noise+2), "零点跟随干扰，并复查通带。")
		add("explain", "order", f("要在 %g Hz 陷波，为什么一阶实系数系统不够？", noise),
			f("非实零点要成共轭对，必须同时有 ±j2π×%g，分子至少二阶。", noise), "指出共轭约束及它与阶数的关系。")
		add("operate", "keepRatio", f("请在幅频图上标出 %g Hz 保留点和 %g Hz 干扰点的合格范围，并示意陷波曲线。", keep, noise),
			f("%g Hz 处幅度比至少 0.95，%g Hz 处至多 0.05，凹口对准干扰。", keep, noise), "对应两个频率，标对上下界和凹口位置。")
	case "L2-4":
		base, fs := v["f0"], v["fs"]
		if base <= 0 || fs <= 0 {
			return nil
		}
		add("predict", "alias", f("输入仍为 %g Hz 余弦，采样率从 %g 加倍到 %g Hz。还会混叠吗？", base, fs, 2*fs),
			f("不会。新采样率大于 %g Hz，基带频率仍为 %g Hz。", 2*base, base), "比较采样率与两倍最高频率，给出基带频率。")
		add("explain", "position", f("对 %g Hz 余弦以 %g Hz 采样，为什么事后加低通不能唯一恢复原频率？", base, fs),
			f("采样后它与 %.5g Hz 余弦的样本相同。低通应放在采样之前以衰减超带分量。", Alias(base, fs)), "说明样本不可区分，并说出抗混叠滤波位置。")
		add("operate", "alias", f("在频率轴上标出 0、采样率 %g Hz 和奈奎斯特频率，再把 %g Hz 折回基带。", fs, base),
			f("奈奎斯特频率为 %g Hz，折叠点为 %g Hz。", fs/2, Alias(base, fs)), "画出基带边界，展示折叠过程。")
	case "L3-1":
		start, w, height := v["start"], v["T"], v["A"]
		if w <= 0 {
			return nil
		}
		add("predict", "d2", f("矩形从 %g s 开始，持续 %g s。若开始时刻不变，持续时间加倍，第二个时移变成多少？", start, w),
			f("d₂ 从 %g s 变为 %g s，d₁ 保持 %g s。", start+w, start+2*w, start), "用起点加持续时间计算关断时刻。")
		add("explain", "b", f("高度 %g、持续 %g s 的矩形为何在变换中出现两个指数项相减，分母却相同？", height, w),
			"矩形是一对延迟阶跃之差。两个阶跃都带 1/s，延迟分别对应开、关时刻。", "指出延迟与指数的关系，解释减号和公共分母。")
		add("operate", "d1", f("画出从 %g s 开始、持续 %g s、高度 %g 的矩形，并在图下写出阶跃表示。", start, w, height),
			f("x(t)=%g[u(t−%g)−u(t−%g)]，区间外为 0。", height, start, start+w), "图上标出起止时刻和高度，阶跃符号对应正确。")
	case "L3-2":
		rate, u, y := v["a"], v["A"], v["y0"]
		if rate <= 0 {
			return nil
		}
		add("predict", "C", f("在 y′+%g y=%g u(t) 中将左侧 y 的系数加倍，终值和零状态 t90 各怎样变化？", rate, u),
			f("均减半。终值 %.5g，t90≈%.5g s。", u/(2*rate), math.Log(10)/(2*rate)), "用 A/a 和 ln(10)/a 分别判断。")
		add("explain", "D", f("初值为 %g，系统 y′+%g y=%g u(t)。为什么瞬态系数 D 不能直接取初值？", y, rate, u),
			f("y(0)=C+D，C=A/a=%.5g，故 D=%.5g。", u/rate, y-u/rate), "把初值条件代回响应式，计入稳态项。")
		add("operate", "b0", f("为 y′+%g y=%g u(t)、初值 %g 画响应草图，标出初值、终值和变化方向。", rate, u, y),
			f("起点 %g，终值 %.5g。沿指数曲线单调趋向终值，若两者相同则保持常数。", y, u/rate), "标出两个值，根据大小画对变化方向。")
	case "L3-3":
		center, alpha := v["center"], v["alpha"]
		if center <= 0 || alpha <= 0 {
			return nil
		}
		add("predict", "poleReal", f("陷波频率 %g Hz 不变，α 从 %g 加倍至 %g s⁻¹。极点怎样移动，因果系统是否仍稳定？", center, alpha, 2*alpha),
			f("极点水平左移至实部 −%g s⁻¹，虚部不变，仍稳定。", 2*alpha), "说明实部等于 −α，所有极点仍在左半平面。")
		add("explain", "roc", f("已知极点为 −%g±j2π×%g，为什么这个因果系统的收敛域包含虚轴？", alpha, center),
			f("因果 ROC 在最右极点右侧，即 Re(s)>−%g，包含 Re(s)=0。", alpha), "给出收敛域方向和边界，并说明虚轴位置。")
		add("operate", "zeroImag", f("以 Im(s)/(2π) 为纵轴画出原题零极点，f₀=%g Hz，α=%g s⁻¹。", center, alpha),
			f("零点位于 (0, ±%g)，极点位于 (−%g, ±%g)。", center, alpha, center), "分清零点和极点，标出上下共轭对与单位。")
	case "L3-4":
		rho := v["rho"]
		if rho <= 0 || rho >= 1 {
			return nil
		}
		grid := math.Ceil(-math.Log(1-rho)*100) / 100
		higher := rho + .05
		add("predict", "grid", f("峰值要求从 %.2f 提高到 %.2f，步长仍为 0.01 s。最短脉宽会怎样变？写出取整方法。", rho, higher),
			f("最短脉宽增大。将 −ln(1−%.2f) 向上取到 0.01 s 格点，得 %.2f s。", higher, math.Ceil(-math.Log(1-higher)*100)/100), "说明峰值随脉宽增大，并使用向上取整。")
		add("explain", "previous", f("要证明 %.2f s 是满足峰值 ≥ %.2f 的最短格点，为什么还要检查 %.2f s？", grid, rho, grid-.01),
			"峰值 1−exp(−T) 严格递增。当前格点达标且相邻更短格点不达标，才能证明最短。", "同时论证可行性和最短性，避免先舍入峰值。")
		add("operate", "peak", f("画出零初值系统 y′+y=u(t)−u(t−T) 在 T=%.2f s 时的响应，标出峰值和关断后的趋势。", grid),
			f("在 %.2f s 关断，峰值约 %.5g，随后指数衰减到 0。", grid, 1-math.Exp(-grid)), "标出峰值时刻、大小和衰减方向。")
	}
	return questions
}
