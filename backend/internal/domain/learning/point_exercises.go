package learning

import (
	"fmt"
	"strconv"
	"strings"
)

// Numerical practice for skills that had no public question family. The three
// cases are independent of the classroom preview and retest snapshots.
type pointExercise struct {
	prompt, english, solution string
	values, answers           [3]int
}

var pointExercises = map[string]pointExercise{
	"1.1.1": {"对连续信号每秒均匀取样 %d 次，半开区间 [0,2) 内有多少个样本？", "Sample a continuous signal %d times per second. How many samples lie in [0,2)?", "N = 2fₛ", [3]int{3, 5, 8}, [3]int{6, 10, 16}},
	"1.1.4": {"反因果信号 x(t)=(t+1)u(−t)。求 x(%d)。", "For the anti-causal signal x(t)=(t+1)u(−t), find x(%d).", "t<0 → x(t)=t+1, t>0 → x(t)=0", [3]int{-3, 4, -8}, [3]int{-2, 0, -7}},
	"1.2.1": {"x(t) 在 t=2 处有唯一峰值。x(t−%d) 的峰值时刻是多少？", "The only peak of x(t) is at t=2. When does x(t−%d) peak?", "t − a = 2 → t = 2 + a", [3]int{1, 3, 5}, [3]int{3, 5, 7}},
	"1.2.5": {"x(1)=%d，y(1)=3。求 t=1 时 x(t)y(t)−y(t) 的值。", "Given x(1)=%d and y(1)=3, evaluate x(t)y(t)−y(t) at t=1.", "3[x(1)−1]", [3]int{2, 4, 6}, [3]int{3, 9, 15}},
	"1.3.3": {"门函数 u(t−1)−u(t−%d) 的宽度是多少？", "Find the width of the gate u(t−1)−u(t−%d).", "Δt = b − 1", [3]int{4, 7, 9}, [3]int{3, 6, 8}},
	"1.3.4": {"令 r(t)=tu(t)。求 r(%d−2)。", "Let r(t)=tu(t). Find r(%d−2).", "r(t) = max(t,0)", [3]int{1, 5, 8}, [3]int{0, 3, 6}},
	"1.4.1": {"某时刻全响应为 %d，零输入响应为 2。若只清除初始状态，线性系统此时的响应是多少？", "At one instant the total response is %d and the zero-input response is 2. What remains if the linear system starts from rest with the same input?", "y_zs = y − y_zi", [3]int{1, 6, 9}, [3]int{-1, 4, 7}},
	"1.4.6": {"滑动平均使用包括当前点在内的最近 %d 个连续样本。最早点比当前点早多少个采样间隔？", "A moving average uses the latest %d consecutive samples including the current one. How many sample periods separate the oldest and newest samples?", "N → x[n−(N−1)], …, x[n] → N−1", [3]int{3, 5, 7}, [3]int{2, 4, 6}},
	"1.4.7": {"可逆系统 y(t)=2x(t)+1，测得 y(0)=%d。求 x(0)。", "For the invertible system y(t)=2x(t)+1, y(0)=%d. Find x(0).", "x(0) = [y(0)−1]/2", [3]int{3, 7, 11}, [3]int{1, 3, 5}},
	"1.5.2": {"框图中输入分两路，一路增益为 %d，另一路增益为 2 后接加法器负端。输入为 3，输出为多少？", "The positive branch has gain %d and the negative branch gain 2. What is the summer output for input 3?", "y = (K−2)·3", [3]int{1, 4, 7}, [3]int{-3, 6, 15}},
	"1.6.1": {"已知 LTI 系统在某频率处 H(jω)=%d，X(jω)=2。用频域法求零状态输出 Y(jω)。", "At one frequency an LTI system has H(jω)=%d and X(jω)=2. Find the zero-state spectrum Y(jω).", "Y(jω) = H(jω)X(jω)", [3]int{2, 5, 8}, [3]int{4, 10, 16}},
	"2.5.1": {"卷积 y(t)=∫x(τ)h(t−τ)dτ。求 y(%d) 时，τ=3 对应的 h 的自变量是多少？", "Given y(t)=∫x(τ)h(t−τ)dτ, what is the argument of h at τ=3 when computing y(%d)?", "t−τ = t−3", [3]int{1, 5, 10}, [3]int{-2, 2, 7}},
	"2.5.3": {"用加权冲激近似输入。某时间片信号值为 %d，宽度为 0.5 秒。对应冲激的权重是多少？", "In a weighted impulse approximation, a slice has height %d and duration 0.5 s. What is its impulse weight?", "x(τ)Δτ = x(τ)·0.5", [3]int{2, 6, 8}, [3]int{1, 3, 4}},
	"2.6.4": {"已知 (f*h)(1)=%d，(g*h)(1)=2。求 [h*(f+g)](1)。", "Given (f*h)(1)=%d and (g*h)(1)=2, evaluate [h*(f+g)](1).", "h*(f+g) = f*h + g*h", [3]int{1, 3, 8}, [3]int{3, 5, 10}},
	"3.1.1": {"正交基向量 v 满足 ⟨x,v⟩=%d，⟨v,v⟩=2。求 x 在 v 上的展开系数。", "For an orthogonal basis vector v, ⟨x,v⟩=%d and ⟨v,v⟩=2. Find its coefficient in x.", "c = ⟨x,v⟩/⟨v,v⟩", [3]int{2, 8, 14}, [3]int{1, 4, 7}},
	"3.4.3": {"已知 ∫X(jω)dω=%dπ（全频轴）。按角频率逆变换求 x(0)。", "The integral of X(jω) over all angular frequencies equals %dπ. Find x(0) using the inverse Fourier transform.", "x(0) = ∫X(jω)dω/(2π)", [3]int{4, 6, 10}, [3]int{2, 3, 5}},
	"3.5.4": {"采用角频率正变换。已知 x(t) ↔ X(ω)，x 在 t=−1 处连续且满足傅里叶反演条件，x(−1)=%d。若 X(t) 的变换在 ω=1 处为 kπ，求 k。", "Using angular frequency, x(t) ↔ X(ω). Assume x is continuous and Fourier inversion holds at t=−1, where x(−1)=%d. The transform of X(t) at ω=1 is kπ. Find k.", "X(t) ↔ 2πx(−ω)", [3]int{1, 3, 5}, [3]int{2, 6, 10}},
	"3.5.5": {"某频率处 X(jω)=%d、H(jω)=3。求时域卷积 x*h 在该频率的变换值。", "At one frequency X(jω)=%d and H(jω)=3. Find the Fourier transform of x*h there.", "F{x*h} = XH", [3]int{2, 3, 5}, [3]int{6, 9, 15}},
	"3.5.6": {"已知频谱卷积 (X*H)(0)=%dπ。按角频率约定求 x(t)h(t) 的零频变换值。", "Given (X*H)(0)=%dπ, find the angular-frequency Fourier transform of x(t)h(t) at zero.", "F{xh}(0) = (X*H)(0)/(2π)", [3]int{6, 8, 14}, [3]int{3, 4, 7}},
	"3.5.8": {"若 X 对 ω 的导数在 ω=1 处为 %dj，求 tx(t) 的傅里叶变换在该点的值。", "At ω=1, dX/dω=%dj. Evaluate the Fourier transform of tx(t) there.", "j·dX/dω, j² = −1", [3]int{1, 2, 5}, [3]int{-1, -2, -5}},
	"3.5.9": {"X(0)=%d，Y(0)=3。求 2x(t)−y(t) 的傅里叶变换在零频处的值。", "X(0)=%d and Y(0)=3. Evaluate the transform of 2x(t)−y(t) at zero frequency.", "2X(0)−Y(0)", [3]int{1, 4, 6}, [3]int{-1, 5, 9}},
	"3.8.1": {"无失真传输系统在信号频带内满足 H(jω)=3exp(−j%dω)。输入峰值在 t=2，输出峰值在何时？", "A distortionless system has H(jω)=3exp(−j%dω) over the signal band. The input peaks at t=2. When does the output peak?", "y(t) = 3x(t−τ), t_peak = 2 + τ", [3]int{1, 3, 6}, [3]int{3, 5, 8}},
	"3.9.3": {"用间隔为 1/%d 秒、每个冲激权重为 2 的冲激串取样，无混叠。理想重建低通的通带增益为 1/k，求 k。", "Sampling uses an impulse train with period 1/%d s and impulse weight 2 and no aliasing. The ideal reconstruction filter has passband gain 1/k. Find k.", "Xₛ = (2/Tₛ)ΣX(ω−nωₛ), H = Tₛ/2, k = 2/Tₛ", [3]int{4, 6, 10}, [3]int{8, 12, 20}},
	"4.1.3": {"双边信号的两个分量分别要求 Re(s)>−%d 与 Re(s)<2。收敛带宽度是多少？", "Two components of a two-sided signal require Re(s)>−%d and Re(s)<2. What is the strip width?", "Δσ = 2 − (−a)", [3]int{1, 3, 5}, [3]int{3, 5, 7}},
	"4.1.5": {"双边拉氏变换 X(s)=2/(s+%d)，收敛域包含虚轴。若傅里叶变换零频值为 1/k，求 k。", "A bilateral transform X(s)=2/(s+%d) converges on the imaginary axis. The Fourier value at zero is 1/k. Find k.", "X(j0) = 2/a = 1/k → k = a/2", [3]int{4, 8, 14}, [3]int{2, 4, 7}},
	"4.2.1": {"因果 x(t) 的像函数 X(s)=1/(s+2)。x(%dt) 的像函数写成 1/(s+b)，求 b。", "A causal x(t) has X(s)=1/(s+2). Write the transform of x(%dt) as 1/(s+b). Find b.", "X(s/a)/a = 1/(s+2a)", [3]int{2, 3, 5}, [3]int{4, 6, 10}},
	"4.2.7": {"两个因果信号的像函数在 s=1 处分别为 %d 和 4，该点在共同收敛域内。求卷积的像函数在该点的值。", "Two causal signals have transforms %d and 4 at s=1 in their common ROC. Find the transform of their convolution there.", "L{x*h} = X(s)H(s)", [3]int{2, 3, 7}, [3]int{8, 12, 28}},
	"4.3.2": {"因果 X(s)=(s+%d)/(s+2)²。逆变换中 t exp(−2t)u(t) 的系数是多少？", "For causal X(s)=(s+%d)/(s+2)², find the coefficient of t exp(−2t)u(t).", "(s+a)/(s+2)² = 1/(s+2) + (a−2)/(s+2)²", [3]int{1, 5, 9}, [3]int{-1, 3, 7}},
	"4.3.3": {"对 X(s)=(%ds+1)/(3s+2) 长除，常数商是多少？", "Find the constant quotient in the long division of X(s)=(%ds+1)/(3s+2).", "(as+1)/(3s+2) = a/3 + (1−2a/3)/(3s+2)", [3]int{6, 12, 18}, [3]int{2, 4, 6}},
	"4.5.1": {"零状态下 Y(1)=%d，X(1)=2。求系统函数 H(1)。", "Under zero initial conditions, Y(1)=%d and X(1)=2. Find H(1).", "H(1) = Y(1)/X(1)", [3]int{4, 6, 12}, [3]int{2, 3, 6}},
}

func exerciseKey(number string, i int) string { return "kp-" + number + "-" + strconv.Itoa(i+1) }

func appendPointExercises(bank *PracticeBank, locale string) {
	number := strings.TrimPrefix(bank.Concept.ID, "point:")
	exercise, ok := pointExercises[number]
	if !ok {
		return
	}
	prompt, label := exercise.prompt, "答案"
	if locale == "en-US" {
		prompt, label = exercise.english, "Answer"
	}
	for i, v := range exercise.values {
		key := exerciseKey(number, i)
		bank.Questions = append(bank.Questions, PracticeQuestion{CanonicalID: key, CourseQuestion: CourseQuestion{
			ID: practiceQuestionID(bank.Concept.ID, key), Stage: "practice", Prompt: fmt.Sprintf(prompt, v),
			Explanation: exercise.solution, Fields: []CourseField{{ID: "value", Label: label, Expected: float64(exercise.answers[i])}},
		}})
	}
}
