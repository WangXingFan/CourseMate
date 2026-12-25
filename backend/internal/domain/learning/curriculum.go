package learning

import (
	"net/url"
	"strings"
)

// Lesson IDs locate the original notes, videos and question snapshots. Point
// IDs identify the assessed skills independently of those resource IDs.
type KnowledgePoint struct {
	Number, Kind, Title, Summary, PracticeKeys string
}

func (p KnowledgePoint) ID() string { return "point:" + p.Number }

type section struct {
	Title  string
	Points []KnowledgePoint
}

// PracticeKeys lists public question families. Variants inherit their parent's
// point. The ext- prefix in the question bank is a series name, not a level.
var curriculum = map[string]section{
	"1.1": {"信号的分类与基本量", []KnowledgePoint{
		{"1.1.1", "core", "连续时间与离散时间信号", "按时间变量的取值范围区分。连续时间信号定义在连续区间上，离散时间信号只在离散时刻取值。", ""},
		{"1.1.2", "core", "周期与非周期信号、周期计算", "寻找满足 x(t+T)=x(t) 的最小正周期。离散序列的周期必须是正整数。", "harmonic-period angular-to-hertz ext-commensurate-period ext-discrete-period ext-period-ms-frequency"},
		{"1.1.3", "core", "能量与功率信号、能量和功率计算", "先对幅值平方积分或求和。非零有限能量信号的平均功率为零，周期信号可在一个周期内计算平均功率。", "energy-signal finite-energy-power cosine-average-power rectangle-energy exponential-energy ext-dc-sine-power ext-two-tone-power ext-duty-power ext-pulse-amplitude ext-triangle-energy ext-ramp-energy ext-bilateral-exp-energy ext-geometric-energy ext-finite-sequence-energy"},
		{"1.1.4", "core", "因果与反因果信号", "因果信号在 t<0 时为零，反因果信号在 t>0 时为零。双边信号也属于非因果信号。", ""},
		{"1.x.1", "extension", "随机信号分析", "同一随机过程可以有不同的样本函数。用均值、方差和自相关描述其统计特征。", ""},
	}},
	"1.2": {"基本运算与波形变换", []KnowledgePoint{
		{"1.2.1", "core", "时移", "x(t−a) 将原波形向右移动 a，幅度和宽度保持不变。", ""},
		{"1.2.2", "core", "反转", "x(−t) 关于纵轴翻转，区间 [a,b] 变为 [−b,−a]。", "ext-reversed-support"},
		{"1.2.3", "core", "尺度变换与复合波形变换", "将原波形的特征时刻代入 at+b 求解新位置。宽度缩放为原来的 1/|a|。", "time-width-scale support-delay-scale energy-time-scale ext-scaled-signal-energy"},
		{"1.2.4", "core", "信号求导", "平滑段取斜率，跳变处产生冲激，冲激权重等于右极限减左极限。", "ext-differentiator-amplitude"},
		{"1.2.5", "basic", "信号的加、减、乘", "对同一时刻的信号值做运算，乘以有限宽度的门函数可以截取波形。", ""},
		{"1.2.6", "basic", "奇偶分解", "偶分量为 [x(t)+x(−t)]/2，奇分量为 [x(t)−x(−t)]/2。", "ext-even-component ext-odd-component"},
		{"1.x.2", "extension", "复杂离散信号运算", "离散序列抽取时只保留指定下标的样本，插值前需先明确新下标如何对应原序列。", "ext-difference-equation-order"},
	}},
	"1.3": {"阶跃函数与冲激函数", []KnowledgePoint{
		{"1.3.1", "core", "阶跃函数的性质、信号表示与积分", "u(t−a) 表示从 a 开始接通。积分得到从 a 起斜率为 1 的斜升函数。", "ext-step-window-area"},
		{"1.3.2", "core", "冲激函数的定义、性质与取样", "单位冲激面积为 1。将连续函数与 δ(t−a) 相乘再对全轴积分，结果为该函数在 a 处的值。", "impulse-scale-weight impulse-sifting ext-affine-impulse-area ext-affine-impulse-sift"},
		{"1.3.3", "basic", "门函数", "u(t−a)−u(t−b) 在 a 与 b 之间取 1，宽度为 b−a，其中 b>a。", ""},
		{"1.3.4", "basic", "斜升函数", "单位斜升函数 r(t)=tu(t)，其一阶导数为 u(t)。", ""},
		{"1.x.3", "extension", "广义函数、冲激偶与高阶冲激", "冲激的一阶导数称为冲激偶，对光滑函数取样时得到导数的相反数。每多求一次导数就多一个负号。", ""},
	}},
	"1.4": {"系统的定义、分类与性质", []KnowledgePoint{
		{"1.4.1", "core", "零输入与零状态的区别", "零输入时保留初始状态并去掉外部激励，零状态时清除初始状态并保留外部激励。", ""},
		{"1.4.2", "core", "线性与非线性", "检验系统是否同时满足齐次性与可加性。", "linear-superposition square-homogeneity"},
		{"1.4.3", "core", "时不变与时变", "比较先时移再通过系统与先通过系统再时移的结果。", "time-varying-multiplier"},
		{"1.4.4", "core", "因果与非因果系统", "判断当前输出是否依赖未来输入。因果 LTI 系统的冲激响应在负时间为零。", "delay-causality advance-causality"},
		{"1.4.5", "core", "稳定与不稳定系统", "有界输入有界输出稳定性要求每个有界输入都产生有界输出。", "bounded-gain"},
		{"1.4.6", "basic", "记忆性", "无记忆系统当前的输出仅取决于当前的输入。延时单元具有记忆。", ""},
		{"1.4.7", "basic", "可逆性", "不同输入应有不同输出。若两个不同输入产生相同输出，便无法唯一恢复输入。", ""},
	}},
	"1.5": {"系统的描述", []KnowledgePoint{
		{"1.5.1", "core", "微分方程描述", "根据物理规律列式，消去中间变量，得到输入、输出及其各阶导数的关系。", "rc-time-units"},
		{"1.5.2", "core", "系统框图描述", "沿信号方向识别加法器、增益和积分器，写出各节点关系再消去中间量。", ""},
		{"1.x.4", "extension", "力学与电路相似系统", "比较质量、阻尼、弹性元件与电感、电阻、电容构成的微分方程，寻找同阶项之间的对应关系。", ""},
	}},
	"1.6": {"LTI 系统分析方法", []KnowledgePoint{
		{"1.6.1", "basic", "时域、频域与复频域分析方法", "零状态响应可用时域卷积求解。频域分析考察各频率分量，单边拉普拉斯变换还可处理初始状态。", ""},
		{"1.x.5", "extension", "MATLAB、Python 仿真与工程应用", "用已知解析解核对仿真结果，改变时间步长并比较误差，检查单位和初始条件。", ""},
	}},
	"2.1": {"微分方程的经典解", []KnowledgePoint{
		{"2.1.1", "basic", "经典解法", "先列特征方程，再求齐次解和特解，最后用初始值确定待定常数。", "second-order-mode-decay ext-complex-root-frequency ext-complex-root-envelope ext-critical-pole"},
		{"2.1.2", "basic", "齐次解与特解", "齐次解的模态由特征根决定，特解形式由激励及其与特征根的关系决定。", "decay-exponent constant-forced-response"},
		{"2.x.1", "extension", "复杂高阶系统响应", "特征方程中有多重根时，相应的指数模态需要依次乘以 t 的不同次幂。", ""},
	}},
	"2.2": {"初始状态与初始值（0⁻/0⁺）", []KnowledgePoint{
		{"2.2.1", "core", "零输入响应的初始值", "令外部输入为零，按系统原有储能确定零输入响应的初始值。", "zero-input-initial"},
		{"2.2.2", "core", "零状态响应的初始值", "0⁻ 时初始状态为零。若激励含冲激，应跨越零点积分求出 0⁺ 的跳变。", "impulse-state-jump second-order-jump ext-second-order-impulse-jump ext-first-order-initial-slope"},
	}},
	"2.3": {"零输入、零状态与全响应", []KnowledgePoint{
		{"2.3.1", "basic", "零输入响应求解", "令输入为零，利用原始状态求出各自然模态的系数。", "ext-natural-response-sample"},
		{"2.3.2", "basic", "零状态响应求解", "初始静止时，LTI 系统的零状态响应等于输入和冲激响应的卷积。", "ext-pulse-response-after-end"},
		{"2.3.3", "basic", "全响应分解", "线性系统的全响应等于零输入响应与零状态响应之和。", "total-response ext-total-response-sample"},
	}},
	"2.4": {"冲激响应与阶跃响应", []KnowledgePoint{
		{"2.4.1", "core", "冲激响应的概念", "h(t) 是系统在零状态下对单位冲激 δ(t) 的响应。", "ext-two-impulse-response"},
		{"2.4.2", "core", "阶跃响应的概念", "g(t) 是系统在零状态下对单位阶跃 u(t) 的响应。", "step-response ext-first-order-step-sample ext-repeated-pole-step-final ext-second-order-step-gain"},
		{"2.4.3", "core", "冲激响应与阶跃响应的关系", "LTI 系统满足 h(t)=g′(t)，g(t) 是 h 从负无穷到 t 的积分。", "impulse-step-final step-impulse-coefficient"},
		{"2.4.4", "basic", "冲激响应求解", "令输入为单位冲激，求跳变条件与后续响应。存在直接通路时要保留冲激项。", "ext-direct-impulse-coefficient"},
		{"2.4.5", "basic", "一阶系统的时间常数", "一阶稳定系统的自然响应按 exp(−t/τ) 衰减。经过一个时间常数后剩余约 36.8%。", "time-constant supp-rc-product supp-decay-time supp-step-three-tau supp-tau-capacitance"},
	}},
	"2.5": {"卷积积分", []KnowledgePoint{
		{"2.5.1", "core", "卷积积分的定义与公式", "对 x(τ)h(t−τ) 关于 τ 在整个实轴积分，t 是求输出时刻的参数。", ""},
		{"2.5.2", "core", "图解法与矩形信号卷积", "反转、平移、相乘再积分。根据两波形重叠区间变化确定积分上下限并分段。", "rectangle-convolution-peak rectangle-convolution-width ext-rectangle-convolution-sample"},
		{"2.5.3", "basic", "时域分解与卷积的物理意义", "把输入分解为连续的加权移位冲激，再叠加每个冲激引起的响应。", ""},
		{"2.5.4", "basic", "因果信号卷积", "两个因果信号卷积时，t≥0 的有效积分范围可缩到 [0,t]，t<0 时结果为零。", "equal-exponential-convolution ext-unequal-exponential-convolution ext-ramp-step-convolution"},
		{"2.x.2", "extension", "数值卷积与离散卷积", "用离散卷积近似连续积分时要乘采样间隔。直接计算离散序列卷积时无需这一因子。", "continuous-convolution-step ext-discrete-convolution-middle"},
	}},
	"2.6": {"卷积的性质", []KnowledgePoint{
		{"2.6.1", "core", "与奇异函数的卷积", "与单位冲激卷积保持原信号，与单位阶跃卷积得到累积积分。", "impulse-convolution-gain"},
		{"2.6.2", "core", "卷积的微分与积分性质", "卷积的导数等于对任意一个因子求导后再卷积。满足可积条件时，卷积的总面积等于两因子面积的乘积。", "ext-convolution-total-area"},
		{"2.6.3", "core", "卷积的时移特性", "两个因子分别延迟 a 和 b，卷积结果延迟 a+b。", "convolution-shift ext-shifted-convolution-end"},
		{"2.6.4", "basic", "交换律、结合律与分配律", "适当调整卷积次序，或将信号分解为便于计算的多个分量。", ""},
		{"2.6.5", "basic", "系统级联与并联", "级联系统的总冲激响应为各级冲激响应的卷积，并联相加时为各支路冲激响应之和。", "cascade-impulse-gain parallel-impulse-gain"},
		{"2.x.3", "extension", "复杂奇异函数卷积", "冲激导数参与卷积时，可先用移位性质再求导，尤其要保留跳变引起的新冲激。", ""},
	}},
	"2.7": {"相关函数", []KnowledgePoint{{"2.x.4", "extension", "自相关与互相关", "相关衡量两个信号在不同时移下的相似程度。能量信号的零延时自相关等于总能量。", "autocorrelation-zero autocorrelation-overlap ext-rectangle-autocorrelation ext-crosscorrelation-peak"}}},
	"2.8": {"微分算子法", []KnowledgePoint{{"2.x.5", "extension", "微分算子法", "用 p 表示微分，把常系数微分方程写成算子多项式，非零初始条件仍需单独处理。", "supp-operator-linear supp-operator-compose supp-operator-quadratic supp-operator-annihilate supp-operator-second supp-operator-third supp-operator-gain supp-operator-difference supp-operator-polynomial supp-operator-expand"}}},
	"3.1": {"正交分解", []KnowledgePoint{
		{"3.1.1", "basic", "正交分解思想", "通过内积求信号在一组正交基上的投影，各基之间的内积为零。", ""},
	}},
	"3.2": {"周期信号的傅里叶级数", []KnowledgePoint{
		{"3.2.1", "core", "奇函数的傅里叶级数", "实奇函数的直流项与余弦项为零，仅保留正弦项。", "ext-sine-series-imaginary"},
		{"3.2.2", "core", "偶函数的傅里叶级数", "实偶函数的正弦项为零，可保留直流项和余弦项。", "ext-cosine-series-real"},
		{"3.2.3", "basic", "三角形式", "用直流项及基波和各次谐波的正弦、余弦分量表示周期信号。", "square-wave"},
		{"3.2.4", "basic", "复指数形式", "用整数倍基波频率的复指数表示信号，实信号的正负频率系数共轭对称。", "fourier-cosine-coefficient"},
		{"3.2.5", "basic", "傅里叶级数系数计算", "在一个周期内将信号与对应复指数基的共轭相乘，积分后除以周期。零次系数是平均值。", "pulse-train-average"},
		{"3.x.1", "extension", "狄利克雷条件与吉布斯现象", "在满足狄利克雷条件的跳变点，级数收敛到左右极限的平均值。截断引起的过冲随项数增加而变窄。", ""},
	}},
	"3.3": {"周期信号的频谱", []KnowledgePoint{
		{"3.3.1", "core", "单边频谱", "实周期信号可用非负频率下的幅度和相位表示。相邻谐波频率相差一个基频。", "fourier-fundamental-frequency"},
		{"3.3.2", "core", "双边频谱与单、双边谱转换", "对实信号，非零频率的一对共轭谱线合成单边谱的一条谱线，幅度相加，直流项不加倍。", "real-spectrum-conjugate"},
	}},
	"3.4": {"非周期信号与傅里叶变换", []KnowledgePoint{
		{"3.4.1", "core", "傅里叶变换定义式", "正变换对 x(t)exp(−jωt) 在全时间轴上积分，零频值等于可积信号的总面积。", "fourier-exponential-dc ext-bilateral-exponential-dc"},
		{"3.4.2", "core", "基本信号的傅里叶变换", "单位冲激的频谱为 1，矩形脉冲的频谱为抽样函数形状，单边衰减指数的频谱为有理式。", "pulse-spectrum rectangle-first-zero ext-exponential-spectrum-magnitude ext-rectangle-spectrum-sample"},
		{"3.4.3", "basic", "傅里叶逆变换", "使用角频率时，对 X(jω)exp(jωt) 在全频轴积分，再除以 2π。", ""},
	}},
	"3.5": {"傅里叶变换的性质", []KnowledgePoint{
		{"3.5.1", "core", "傅里叶变换的时移性质", "时域延迟 a，频谱乘以 exp(−jωa)，幅度谱不变。", "fourier-delay-phase ext-delay-phase-degrees ext-delay-difference-notch"},
		{"3.5.2", "core", "傅里叶变换的展缩性质", "x(at) 的频谱为 X(jω/a)/|a|，时域压缩对应频域展宽。", "fourier-scale-dc ext-scaled-transform-area"},
		{"3.5.3", "core", "傅里叶变换的频移性质", "时域乘以 exp(jω₀t) 使原频谱向正向平移 ω₀。乘以余弦会产生两份移位谱。", "modulation-upper-edge"},
		{"3.5.4", "core", "傅里叶变换的对称性", "若 x(t) 与 X(ω) 构成变换对，则 X(t) 的变换为 2πx(−ω)。", ""},
		{"3.5.5", "core", "时域卷积定理", "两信号在时域卷积，等价于它们的傅里叶变换在频域逐点相乘。", ""},
		{"3.5.6", "core", "频域卷积定理", "两信号在时域相乘，等价于它们的频谱卷积后除以 2π（角频率约定）。", ""},
		{"3.5.7", "core", "时域微分性质", "时域求一次导数，频域乘以 jω。", "ext-derivative-spectrum"},
		{"3.5.8", "core", "频域微分性质", "时域乘以 t，对应频谱对 ω 求导后乘以 j。", ""},
		{"3.5.9", "basic", "傅里叶变换的线性", "各信号先做变换再以相同系数线性组合，等价于先组合后变换。", ""},
		{"3.x.2", "extension", "相关定理与调制解调", "自相关的变换与谱密度相联系。相干解调通过再次混频和低通滤波恢复基带。", "am-bandwidth ext-am-sideband-amplitude ext-mixer-difference-frequency"},
	}},
	"3.6": {"周期信号的傅里叶变换", []KnowledgePoint{
		{"3.6.1", "basic", "周期信号的傅里叶变换", "每个复指数谐波对应频域中的一根冲激，权重为复傅里叶系数的 2π 倍。", "periodic-transform-weight supp-periodic-dc-weight supp-periodic-cosine-weight supp-periodic-harmonic-location supp-periodic-coefficient-weight supp-periodic-inverse-weight supp-periodic-impulse-train supp-periodic-line-count"},
	}},
	"3.7": {"LTI 系统的频域分析", []KnowledgePoint{
		{"3.7.1", "basic", "LTI 系统的频域分析方法", "零状态输出频谱为输入频谱与系统频率响应之积。稳定 LTI 系统保持正弦稳态输入的频率。", "sinusoidal-output-amplitude"},
		{"3.7.2", "basic", "幅频特性与相频特性", "频率响应的模决定各频率分量的增益，辐角决定相移。", "linear-phase-delay"},
	}},
	"3.8": {"无失真传输与滤波", []KnowledgePoint{
		{"3.8.1", "basic", "无失真传输条件", "在输入所占频带内，频率响应应为常数增益与纯延时因子的乘积。", ""},
		{"3.8.2", "basic", "滤波原理", "根据频率响应区分通带和阻带，逐个频率分量判断其通过或衰减的程度。", "ext-ideal-lowpass-output-power ext-lowpass-sinusoid-amplitude ext-highpass-sinusoid-amplitude"},
	}},
	"3.9": {"取样定理与信号重建", []KnowledgePoint{
		{"3.9.1", "basic", "取样定理", "对最高频率为 fₘ 的基带带限信号，均匀取样频率取大于 2fₘ 可避免频谱重叠。", "nyquist sampling-period"},
		{"3.9.2", "basic", "频谱混叠", "均匀取样使频谱以取样频率为间隔重复。相邻副本重叠时，原频率可能无法唯一确定。", "aliasing ext-multiple-zone-alias"},
		{"3.9.3", "basic", "信号重建", "无混叠时用适当增益的理想低通滤波器提取原始基带谱，等效于抽样函数插值。", ""},
		{"3.x.3", "extension", "离散频谱与仿真参数", "记录时长决定原始离散傅里叶变换的频点间隔。补零只能加密频率网格。", "dft-frequency-grid ext-normalized-cycles ext-finite-record-samples ext-dft-coherent-cosine"},
	}},
	"3.10": {"能量谱、功率谱与帕斯瓦尔定理", []KnowledgePoint{
		{"3.x.4", "extension", "能量谱、功率谱与帕斯瓦尔定理", "能量信号可以对幅度谱平方积分再除以 2π 求总能量。周期信号的平均功率可由复级数系数的模平方求和。", "parseval-energy ext-series-parseval-power supp-spectral-rectangle supp-spectral-inverse supp-spectral-gain supp-spectral-scaling supp-spectral-cosine supp-spectral-dc supp-spectral-coefficients"},
	}},
	"4.1": {"拉普拉斯变换的定义与收敛域", []KnowledgePoint{
		{"4.1.1", "core", "因果信号与右边信号的收敛域", "右边信号的有理双边变换，收敛域在最右极点的右侧。", "laplace-right-roc"},
		{"4.1.2", "core", "反因果信号与左边信号的收敛域", "左边信号的有理双边变换，收敛域在最左极点的左侧。", "laplace-left-roc"},
		{"4.1.3", "core", "双边信号的收敛域", "分别求左边与右边分量的收敛域再取交集，可能为开带状区域，也可能为空。", ""},
		{"4.1.4", "basic", "单边与双边拉普拉斯变换", "双边变换考察整个时间轴，单边变换从 0⁻ 开始，适于处理初始条件。", "ext-laplace-exponential-value ext-laplace-polynomial-value"},
		{"4.1.5", "basic", "拉普拉斯变换与傅里叶变换的联系", "双边拉普拉斯变换的收敛域包含虚轴时，令 s=jω 可得到傅里叶变换。", ""},
	}},
	"4.2": {"拉普拉斯变换的性质", []KnowledgePoint{
		{"4.2.1", "core", "拉普拉斯变换的尺度变换", "a>0 时，x(at) 的像函数为 X(s/a)/a，收敛域也随之缩放。", ""},
		{"4.2.2", "core", "拉普拉斯变换的时移性质", "因果信号延迟 a>0 后，像函数乘以 exp(−as)。", "ext-delayed-step-transform"},
		{"4.2.3", "core", "复频移性质", "乘以 exp(at) 后，像函数变为 X(s−a)，收敛域随之平移。", "ext-shifted-roc-boundary"},
		{"4.2.4", "core", "拉普拉斯变换的时域微分性质", "单边变换下，一阶导数的像函数为 sX(s)−x(0⁻)，高阶导数逐次扣除初值。", "unilateral-derivative-value ext-unilateral-second-derivative"},
		{"4.2.5", "core", "拉普拉斯变换的时域积分性质", "零初始积分器的输出像函数为输入像函数除以 s。", "ext-integrated-transform"},
		{"4.2.6", "core", "s 域微分与积分", "时域乘 t 对应 −X′(s)。在积分收敛等条件下，时域除以 t 对应从 s 到正无穷对像函数积分。", "ext-time-weighted-transform"},
		{"4.2.7", "core", "拉普拉斯时域卷积定理", "两个因果信号卷积所得的像函数等于它们像函数的乘积。", ""},
		{"4.2.8", "core", "初值定理与终值定理", "满足条件时分别取 sX(s) 在 s 趋于正无穷和零时的极限。用终值定理前检查 sX(s) 的所有极点是否在左半平面。", "laplace-initial-value laplace-final-value ext-rational-initial-value ext-two-pole-final-value"},
	}},
	"4.3": {"拉普拉斯逆变换", []KnowledgePoint{
		{"4.3.1", "core", "单实根的部分分式展开与逆变换", "单极点 p 的系数由 (s−p)X(s) 在 p 处的极限给出。因果信号对应指数项。", "partial-fraction-residue ext-numerator-residue"},
		{"4.3.2", "core", "二重实根的部分分式展开与逆变换", "二重极点需要同时保留一阶和二阶分式项。因果情况下 1/(s−p)² 对应 t exp(pt)u(t)。", ""},
		{"4.3.3", "basic", "假分式处理", "分子次数不低于分母时，先长除得到多项式和真分式。常数商对应冲激。", ""},
		{"4.3.4", "basic", "共轭复极点的逆变换", "配方后利用正弦和余弦变换对，实部决定指数包络，虚部决定振荡角频率。", "ext-inverse-damped-sine"},
		{"4.x.1", "extension", "三重及以上实极点与复变积分逆变换", "因果的 n 重极点项 1/(s−p)ⁿ 对应 tⁿ⁻¹ exp(pt)u(t)/(n−1)!，也可以用留数法求解。", "laplace-repeated-pole"},
	}},
	"4.4": {"微分方程的拉普拉斯变换解法", []KnowledgePoint{
		{"4.4.1", "basic", "微分方程的拉氏求解", "使用单边微分性质代入初始值，求出输出像函数后再做逆变换。", "inductor-initial-term ext-capacitor-initial-current-term ext-inductor-s-impedance supp-model-coefficient"},
	}},
	"4.5": {"系统函数与零极点", []KnowledgePoint{
		{"4.5.1", "basic", "系统函数", "零初始状态下，系统函数 H(s)=Y(s)/X(s)，也等于冲激响应的拉普拉斯变换。", ""},
		{"4.5.2", "basic", "零点与极点", "有理系统函数约分后，分子的根为零点，分母的根为极点。", "transfer-zero-location transfer-rightmost-pole rc-pole-location"},
	}},
	"4.6": {"系统稳定性", []KnowledgePoint{
		{"4.6.1", "basic", "系统稳定性判据", "稳定系统的频率轴位于收敛域内。因果、适当有理且已约分的系统函数，所有极点都应在开左半平面。", "right-half-plane imaginary-axis absolute-impulse-integral ext-routh-stable-bound ext-routh-first-column"},
	}},
	"4.7": {"频率响应", []KnowledgePoint{
		{"4.7.1", "basic", "由系统函数求频率响应", "当收敛域包含虚轴时，令 s=jω，求幅度、相位和截止频率。", "amplitude-decibels lowpass-cutoff-radians"},
	}},
	"4.8": {"s 域系统框图", []KnowledgePoint{
		{"4.8.1", "basic", "系统框图化简", "串联增益相乘，并联增益相加，单环负反馈闭环增益为 G/(1+GH)。", "ext-negative-feedback-gain ext-cascade-dc-gain"},
		{"4.x.2", "extension", "信号流图与梅森公式", "先找前向通路和各反馈回路，再按回路是否接触计算特征行列式和各通路余因子。", "mason-single-loop mason-two-loops ext-mason-touching-loops"},
	}},
	"4.9":  {"复杂系统模拟结构", []KnowledgePoint{{"4.x.3", "extension", "复杂系统模拟结构与内部模态", "不同实现可具有相同输入输出关系。零极点对消可能掩盖不稳定的内部模态。", "direct-two-integrators hidden-unstable-mode ext-scalar-state-dc-gain"}}},
	"4.10": {"零极点配置设计", []KnowledgePoint{{"4.x.4", "extension", "零极点配置与滤波器设计", "用零点抑制指定频率，用极点位置调节峰值与带宽，再检查稳定性和增益。", ""}}},
}

// Neighbours in a sequence use the same idea in different sections.
var knowledgeLinks = func() map[string][]string {
	links := map[string][]string{}
	for _, seq := range [][]string{
		{"1.1.2", "3.2.3", "3.3.1", "3.6.1"},
		{"1.1.4", "1.4.4", "2.5.4", "4.1.1"},
		{"1.2.1", "2.6.3", "3.5.1", "4.2.2"},
		{"1.2.3", "3.5.2", "4.2.1"},
		{"1.2.4", "2.6.2", "3.5.7", "4.2.4"},
		{"1.2.6", "3.2.1", "3.2.2"},
		{"1.3.1", "2.4.2", "2.4.3", "4.2.5"},
		{"1.3.2", "2.4.1", "2.6.1"},
		{"1.3.2", "3.9.1", "3.9.2", "3.9.3"},
		{"1.4.1", "2.2.1", "2.3.1", "2.3.3"},
		{"1.4.1", "2.2.2", "2.3.2", "2.3.3"},
		{"1.4.5", "4.6.1", "4.5.2"},
		{"1.5.1", "2.1.1", "4.4.1", "4.5.1"},
		{"1.5.2", "2.6.5", "4.8.1"},
		{"2.2.2", "4.2.4", "4.2.8"},
		{"2.5.1", "3.5.5", "4.2.7"},
		{"3.4.1", "4.1.5", "4.7.1"},
		{"3.7.1", "4.5.1", "4.7.1"},
	} {
		for i := 1; i < len(seq); i++ {
			a, b := "point:"+seq[i-1], "point:"+seq[i]
			links[a] = append(links[a], b)
			links[b] = append(links[b], a)
		}
	}
	return links
}()

func (p KnowledgePoint) RelatedIDs() []string { return knowledgeLinks[p.ID()] }

func (l CourseLesson) KnowledgePoints() []KnowledgePoint { return curriculum[l.Number].Points }

func (l CourseLesson) HasAssessedPoints() bool {
	for _, p := range l.KnowledgePoints() {
		if p.Kind != "extension" {
			return true
		}
	}
	return false
}

// DisplayNumber keeps reference material and enrichment out of the section numbering.
func (l CourseLesson) DisplayNumber() string {
	points := l.KnowledgePoints()
	if len(points) == 0 {
		return "辅助资料"
	}
	if !l.HasAssessedPoints() {
		return "拓展"
	}
	return l.Number
}

func (l CourseLesson) QuizLabel(questionID string) (string, string) {
	if p, ok := pointsByID[questionPoints[questionID]]; ok {
		if p.Kind == "extension" {
			return "拓展", p.Title
		}
		return p.Number, p.Title
	}
	return l.DisplayNumber(), l.Title
}

func pointConcept(lesson CourseLesson, p KnowledgePoint) MasteryConcept {
	title := p.Title
	if p.Kind != "extension" {
		title = p.Number + " · " + title
	}
	href := ""
	if labs := p.LabTasks(); len(labs) > 0 {
		href = "/learn/experiments/workspace#task/" + labs[0]
	}
	return MasteryConcept{ID: p.ID(), Kind: p.Kind, Title: title, ExperimentHref: href, Chapter: lesson.Chapter, LessonID: lesson.ID,
		ReviewHref:   "/learn/knowledge?lesson=" + lesson.ID + "&point=" + url.QueryEscape(p.ID()),
		PracticeHref: "/learn/practice?concept=" + url.QueryEscape(p.ID())}
}

type coursePoint struct {
	KnowledgePoint
	lessonID string
}

var pointsByID = func() map[string]coursePoint {
	items := map[string]coursePoint{}
	for _, l := range course.Lessons {
		for _, p := range l.KnowledgePoints() {
			items[p.ID()] = coursePoint{p, l.ID}
		}
	}
	return items
}()

func MasteryCatalog() []MasteryConcept {
	var items []MasteryConcept
	for _, lesson := range course.Lessons {
		for _, p := range lesson.KnowledgePoints() {
			if p.Kind != "extension" {
				items = append(items, pointConcept(lesson, p))
			}
		}
	}
	return items
}

// Each column is one assessed skill for preview, in-class and after-class.
// Retests follow their paired question. Unlisted sections contain only unassessed material.
var stagePoints = map[string][3]string{
	"1.1": {"1.1.3", "1.1.3", "1.1.3"},
	"1.2": {"1.2.3", "1.2.3", "1.2.3"},
	"1.3": {"1.3.2", "1.3.2", "1.x.3"},
	"1.4": {"1.4.2", "1.4.5", "1.4.2"},
	"1.5": {"1.5.1", "1.5.1", "1.x.4"},
	"1.6": {"1.6.1", "2.3.3", "1.4.1"},
	"2.1": {"2.1.2", "2.1.1", "2.x.1"},
	"2.2": {"2.2.1", "2.2.2", "2.2.2"},
	"2.3": {"1.4.1", "2.3.1", "2.3.2"},
	"2.4": {"2.4.3", "2.4.3", "2.4.4"},
	"2.5": {"2.5.2", "2.5.2", "2.5.4"},
	"2.6": {"2.6.5", "2.6.3", "2.5.2"},
	"3.1": {"3.1.1", "3.1.1", "3.x.1"},
	"3.2": {"3.2.3", "3.2.4", "3.2.5"},
	"3.3": {"3.3.1", "3.3.1", "3.3.2"},
	"3.4": {"3.4.1", "3.4.2", "3.4.2"},
	"3.5": {"3.5.2", "3.5.2", "3.5.3"},
	"3.6": {"3.6.1", "3.6.1", "3.6.1"},
	"3.7": {"3.7.1", "3.7.2", "3.7.1"},
	"3.8": {"3.8.1", "3.8.1", "3.8.2"},
	"3.9": {"3.9.1", "3.9.1", "3.9.2"},
	"4.1": {"4.1.4", "4.1.1", "4.1.2"},
	"4.2": {"4.2.4", "4.2.8", "4.2.8"},
	"4.3": {"4.3.3", "4.3.1", "4.x.1"},
	"4.4": {"4.4.1", "4.4.1", "4.4.1"},
	"4.5": {"4.5.1", "4.5.2", "4.x.3"},
	"4.6": {"4.6.1", "4.6.1", "4.6.1"},
	"4.7": {"4.7.1", "4.7.1", "4.7.1"},
	"4.8": {"4.x.2", "4.x.2", "4.x.2"},
	"2.7": {"2.x.4", "2.x.4", "2.x.4"}, "2.8": {"2.x.5", "2.x.5", "2.x.5"}, "2.9": {"2.3.2", "2.3.3", "2.x.2"},
	"3.10": {"3.x.4", "3.x.4", "3.x.4"}, "4.9": {"4.x.3", "4.x.3", "4.x.3"}, "4.10": {"4.x.4", "4.x.4", "4.x.4"},
	"A.1": {"3.4.2", "3.4.2", "3.6.1"}, "A.2": {"4.1.4", "4.x.1", "4.1.4"}, "A.3": {"4.2.4", "4.2.4", "4.2.1"}, "A.4": {"2.6.3", "2.6.1", "2.6.2"}, "A.5": {"4.6.1", "1.4.5", "4.6.1"}, "A.6": {"3.9.1", "3.x.3", "3.9.1"}, "A.7": {"4.1.5", "2.6.5", "1.4.1"},
	"B.1": {"1.1.3", "1.1.2", "1.1.2"}, "B.2": {"1.2.3", "1.2.3", "1.2.3"}, "B.3": {"1.4.1", "2.3.1", "2.2.2"}, "B.4": {"2.5.2", "2.5.2", "2.x.2"}, "B.5": {"3.5.4", "1.1.3", "3.4.1"}, "B.6": {"4.3.1", "4.3.1", "4.1.4"}, "B.7": {"4.6.1", "4.6.1", "4.6.1"}, "B.8": {"3.9.1", "3.x.3", "3.x.3"}, "B.9": {"4.x.3", "4.x.3", "4.x.3"}, "B.10": {"1.1.3", "1.1.2", "1.x.5"},
}

var questionPoints = func() map[string]string {
	points := map[string]string{}
	for _, lesson := range course.Lessons {
		for _, point := range lesson.KnowledgePoints() {
			for _, key := range strings.Fields(point.PracticeKeys) {
				if strings.HasPrefix(key, "ext-") {
					points[key+"-1"], points[key+"-2"] = point.ID(), point.ID()
				} else {
					points[key] = point.ID()
				}
			}
		}
		stages := stagePoints[lesson.Number]
		for suffix, n := range map[string]string{
			"preview": stages[0], "followup": stages[0], "in_class": stages[1], "in-class-followup": stages[1], "after_class": stages[2],
		} {
			if n != "" {
				points[lesson.ID+"-"+suffix+"-v1"] = "point:" + n
			}
		}
	}
	for _, q := range questionBank.Questions {
		for _, v := range q.Variants {
			points[v.ID] = points[q.ID]
		}
	}
	for number, exercise := range pointExercises {
		for i := range exercise.values {
			points[exerciseKey(number, i)] = "point:" + number
		}
	}
	indexAssignments(points)
	return points
}()
