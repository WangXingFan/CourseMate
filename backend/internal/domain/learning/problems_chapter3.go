package learning

var chapter3Problems = map[string]problemSet{
	"3.1.1": {
		concept: conceptCase{"一组互相正交的非零基向量必然都具有单位长度。", false, "正交只限制互异向量的内积，单位长度还需归一化。"},
		problems: []numericCase{
			{"正交基向量 φ 的模平方为 4，内积 ⟨x,φ⟩=@", "在 φ 上的展开系数", func(n float64) float64 { return n / 4 }, "内积除以基向量的模平方"},
			{"x 在两个正交归一基上的实系数为 3 和 @", "这两项的总能量", func(n float64) float64 { return 9 + n*n }, "正交项无交叉能量，平方后相加"},
			{"函数 x(t)=@t 在 [0,2] 上投影到常数 1", "投影系数", func(n float64) float64 { return n }, "积分得 2×@，除以区间长度 2"},
			{"原记录能量 20，正交投影能量 @", "残差能量", func(n float64) float64 { return 20 - n }, "投影与残差正交，总能量减已解释能量"},
		},
		decision: decisionCase{"两个基向量的内积为 0.8，能否直接把各自投影能量相加作为保留能量？", "需先正交化或计入交叉项", "可直接相加，归一化就足够", "非零内积使平方和中存在交叉项，单位长度不保证正交。"},
	},
	"3.2.1": {
		concept: conceptCase{"周期奇函数的展开可以同时含有一次和二次正弦谐波。", true, "奇对称排除余弦和直流，是否排除偶次谐波还需其他对称条件。"},
		problems: []numericCase{
			{"x(t)=3sin(t)−@sin(2t)", "第二次正弦谐波系数", func(n float64) float64 { return -n }, "奇函数保留正弦项，系数保留符号"},
			{"周期 2π 的奇方波在 (0,π) 等于 @", "基波正弦系数 b₁ 乘 π", func(n float64) float64 { return 4 * n }, "半周期积分 2∫@sin(t)dt，积分区间为 0 到 π"},
			{"周期 2π 的奇函数在 (0,π) 为 @t", "第三次正弦系数 b₃", func(n float64) float64 { return 2 * n / 3 }, "分部积分得 ∫₀^π t sin(3t)dt=π/3，再乘 2×@/π"},
			{"实奇信号基波正弦系数为 @", "复系数 C₁ 的虚部", func(n float64) float64 { return -n / 2 }, "由 C₁=b₁/(2j) 取虚部"},
			{"传感器在对称时刻读数为 @ 和 −3，理想波形为奇函数且存在固定偏置", "估计的偏置", func(n float64) float64 { return (n - 3) / 2 }, "两读数相加消掉奇分量，再除以 2"},
		},
		decision: decisionCase{"理论奇对称波形测出明显直流分量，如何处理？", "先核对传感器零偏，再检查对称样本", "直接把直流分量解释为奇次谐波", "奇函数在对称周期内积分为零，固定零偏会产生直流分量。"},
	},
	"3.2.2": {
		concept: conceptCase{"实偶周期信号的所有余弦系数都必须非负。", false, "偶性只保证正弦系数为零，例如 −cos(t) 的基波余弦系数为负。"},
		problems: []numericCase{
			{"x(t)=2+@cos(3t)，采用 a₀/2 展开常数项", "第三次余弦系数", func(n float64) float64 { return n }, "直接读取 cos(3t) 前的幅度"},
			{"周期 2π 的偶脉冲在 abs(t)<π/2 时为 @，其余为零", "平均值", func(n float64) float64 { return n / 2 }, "脉冲占周期一半，平均值等于高度的一半"},
			{"周期 2π 的偶函数在 (0,π) 为 @t", "基波余弦系数 a₁ 乘 π", func(n float64) float64 { return -4 * n }, "分部积分得 ∫₀^π t cos(t)dt=−2，利用偶性再乘 2×@"},
			{"实偶信号的 C₂ 为 −@", "对应余弦系数 a₂", func(n float64) float64 { return -2 * n }, "正负频率系数相同，合并得两倍实系数"},
			{"周期脉冲的一对对称边沿在 2 ms 和 @+4 ms", "选作偶对称原点的中心时刻（ms）", func(n float64) float64 { return (n + 6) / 2 }, "取两边沿时刻的中点"},
		},
		decision: decisionCase{"对称矩形脉冲以左边沿作时间原点后出现正弦项，先做什么？", "改以脉冲中心为原点重新展开", "认定脉冲形状已失去对称性", "偶性取决于展开原点，偏移会令谐波产生相位变化。"},
	},
	"3.2.3": {
		concept: conceptCase{"同一频率的一项正弦和一项余弦可以合并成带初相的单个余弦。", true, "正交系数决定合成幅度和相位，合并后频率不变。"},
		problems: []numericCase{
			{"周期为 @ ms", "三次谐波频率（Hz）", func(n float64) float64 { return 3000 / n }, "将周期换成秒，取倒数再乘 3"},
			{"x(t)=@+2sin(t)，常数项写作 a₀/2", "a₀", func(n float64) float64 { return 2 * n }, "常数项系数是均值的两倍"},
			{"同次谐波系数 a=3×@，b=4×@", "合成正弦波的峰值", func(n float64) float64 { return 5 * n }, "正交系数平方和开方，使用 3、4、5 的比例"},
			{"带宽上限为 @×100+50 Hz，基频 100 Hz，逐次谐波都存在", "能通过的最高谐波次数", func(n float64) float64 { return n }, "上限除以基频后向下取整"},
		},
		decision: decisionCase{"基频 200 Hz，通道只允许 900 Hz 以内频率。如何设置合成器？", "最高保留四次谐波", "最高保留五次谐波", "五次谐波为 1000 Hz，已经超出带宽。"},
	},
	"3.2.4": {
		concept: conceptCase{"实周期波形的复指数展开系数必须全是实数。", false, "实信号要求正负频率系数互为共轭，正弦波就有纯虚系数。"},
		problems: []numericCase{
			{"x(t)=@cos(t)", "正频率系数 C₁ 的实部", func(n float64) float64 { return n / 2 }, "余弦等分为两个复指数"},
			{"x(t)=−3×@sin(2t)", "负频率系数 C₋₂ 的虚部", func(n float64) float64 { return -1.5 * n }, "负频率项系数为 3×@/(2j)，虚部为负"},
			{"实信号 C₃=2+j@", "C₋₃ 的虚部", func(n float64) float64 { return -n }, "取共轭时虚部变号"},
			{"双边系数 C₁=C₋₁=−@，其他均为零", "重建值 x(0)", func(n float64) float64 { return -2 * n }, "零时刻复指数均等于 1，系数代数相加"},
		},
		decision: decisionCase{"合成实波形时 C₁=2+3j，负频率应填什么？", "2−3j", "2+3j", "共轭成对保证两项相加后虚部相消。"},
	},
	"3.2.5": {
		concept: conceptCase{"计算复级数系数时，积分起点可改变，只要仍覆盖完整一个周期。", true, "信号与对应复指数核的乘积也以该周期重复。"},
		problems: []numericCase{
			{"周期 4 s，单周期有符号面积 @", "直流系数 C₀", func(n float64) float64 { return n / 4 }, "周期积分除以周期长度"},
			{"周期 2π，∫₀²π x(t)cos(2t)dt=−@π", "三角展开的 a₂", func(n float64) float64 { return -n }, "余弦系数归一化因子为 1/π"},
			{"周期为 @ s，单周期内 ∫x(t)e^(−j2πt/@)dt=3", "C₁", func(n float64) float64 { return 3 / n }, "复系数用基波投影积分除以周期"},
			{"测量 @ 个完整周期，每周期 2 s，总面积 10", "信号均值", func(n float64) float64 { return 5 / n }, "总面积除以总时长 2×@"},
		},
		decision: decisionCase{"周期 20 ms 的波形，估算直流时应选哪个记录窗？", "100 ms，恰好五周期", "110 ms，多留半个周期", "额外半周期可能带来相位相关的均值偏差。"},
	},
	"3.3.1": {
		concept: conceptCase{"只知道单边幅度谱就可以唯一恢复原波形的时间原点。", false, "整体平移不改幅度谱，时间定位还依赖相位信息。"},
		problems: []numericCase{
			{"x(t)=−@cos(6πt)", "3 Hz 处单边峰值谱幅度", func(n float64) float64 { return n }, "负号计入相位，幅值取绝对值"},
			{"x(t)=4sin(6π×@t+1)，t 以秒计", "单边谱线频率（Hz）", func(n float64) float64 { return 3 * n }, "角频率 6π×@ 除以 2π"},
			{"某正弦的单边峰值为 @ V，负载 2 Ω", "平均功率（W）", func(n float64) float64 { return n * n / 4 }, "先将峰值平方除以 2，再除以电阻"},
			{"实信号在 5 Hz 处的双边复系数为 3×@+j4×@", "单边峰值", func(n float64) float64 { return 10 * n }, "复系数模为 5×@，非零频率成对合并"},
			{"仪器显示正弦分量有效值 @ V", "该分量的峰峰值平方（V²）", func(n float64) float64 { return 8 * n * n }, "峰峰值为有效值的 2√2 倍，平方后为 8 倍"},
		},
		decision: decisionCase{"正弦源标注 2 V 有效值，峰值谱显示约 2.83 V，如何判断？", "两个读数相符，标度不同", "谱仪增益偏高约 41%", "正弦峰值等于有效值乘 √2，须先统一幅度约定。"},
	},
	"3.3.2": {
		concept: conceptCase{"实信号的非零频率复系数成共轭对，但直流只需保留一项。", true, "零频率与其相反频率重合，不能重复计数。"},
		problems: []numericCase{
			{"实信号单边峰值谱在 8 Hz 的幅度为 @", "双边谱在 −8 Hz 的幅度", func(n float64) float64 { return n / 2 }, "非零频率一对谱线等分幅度"},
			{"信号为 @+2cos(3t)", "双边谱的直流系数", func(n float64) float64 { return n }, "直流没有独立的负频率伙伴"},
			{"实信号正频率复系数为 1+j@", "对应负频率系数的虚部", func(n float64) float64 { return -n }, "负频率系数为共轭"},
			{"正负频率系数分别为 j@ 和 −j@", "对应正弦系数 b", func(n float64) float64 { return -2 * n }, "由 C₁=−jb/2 解出 b"},
			{"实信号一对非零频率谱线幅度均为 @ V，采用复级数系数标度", "这一对在 1 Ω 上贡献的平均功率（W）", func(n float64) float64 { return 2 * n * n }, "两侧模平方分别计入功率"},
		},
		decision: decisionCase{"单边谱含直流 3 V 和 50 Hz 峰值 4 V，怎样还原双边幅度？", "直流 3 V，±50 Hz 各 2 V", "直流 1.5 V，±50 Hz 各 2 V", "只有非零正负频率对需要平分，直流应保留原值。"},
	},
	"3.4.1": {
		concept: conceptCase{"可积信号在零频率处的傅里叶变换值可以为负。", true, "零频值是有符号面积，负脉冲的面积可为负。"},
		problems: []numericCase{
			{"x(t)=@e^(−2t)u(t)", "X(0)", func(n float64) float64 { return n / 2 }, "令频率为零，积分指数衰减波形"},
			{"x(t) 在 [−1,@] 内为 −2，其余为零", "X(0)", func(n float64) float64 { return -2 * (n + 1) }, "矩形有符号面积为高度乘宽度"},
			{"x(t)=δ(t)−@δ(t−2)，采用 e^(−jωt) 核", "X(π/2) 的实部", func(n float64) float64 { return 1 + n }, "第二项的相位因子为 −1，抵消原负号"},
			{"x(t)=t 在 [0,@] 内成立，区间外为零", "X(0)", func(n float64) float64 { return n * n / 2 }, "从 0 对 t 积至 @，得到三角形面积"},
			{"长 4 s 的记录总面积 @，基线恒为 0.5", "扣除基线后的零频值", func(n float64) float64 { return n - 2 }, "原面积扣除 4×0.5 的偏置面积"},
		},
		decision: decisionCase{"波形整体延迟后完整记录的零频值变小，应先查什么？", "记录窗是否截断了波形", "纯时移必然减小零频分量", "零频值等于全轴面积，纯时移不改变面积，截断才可能丢失贡献。"},
	},
	"3.4.2": {
		concept: conceptCase{"把单位冲激向右移动后，它的傅里叶谱模会随频率衰减。", false, "移位冲激的变换为单位模的复指数，只有相位随频率变化。"},
		problems: []numericCase{
			{"宽 @ s 的单位矩形脉冲", "首个正零点频率（Hz）", func(n float64) float64 { return 1 / n }, "矩形频谱的首个零点对应频率乘宽度等于 1"},
			{"x(t)=e^(−@t)u(t)", "角频率 2 处的谱模平方", func(n float64) float64 { return 1 / (n*n + 4) }, "由 X=1/(@+jω) 取模平方"},
			{"x(t)=@δ(t−3)", "任意频率的谱模", func(n float64) float64 { return n }, "时移只改变相位，谱模等于冲激权重"},
			{"x(t)=e^(−@abs(t))", "X(0)", func(n float64) float64 { return 2 / n }, "利用偶性将单侧积分加倍"},
			{"矩形电脉冲宽 @ ms", "两侧首零点之间的主瓣宽度（Hz）", func(n float64) float64 { return 2000 / n }, "两零点分别在正负 1000/@ Hz"},
		},
		decision: decisionCase{"脉冲宽度从 2 ms 缩到 1 ms，采集带宽保持不变。应关注什么？", "主瓣变宽，原带宽可能丢失更多细节", "主瓣变窄，原带宽裕量增大", "首零点频率与脉冲宽度成反比，缩短脉冲会增加带宽需求。"},
	},
	"3.4.3": {
		concept: conceptCase{"使用角频率进行逆变换时，只需把正变换核的负号改为正号，永远无需归一化因子。", false, "若正变换采用无系数的角频率积分，逆变换前应有 1/(2π)。"},
		problems: []numericCase{
			{"采用角频率约定，X(ω) 在 [−@,@] 为 π，其余为零", "x(0)", func(n float64) float64 { return n }, "谱面积 2π×@ 除以 2π"},
			{"X(ω)=2πδ(ω)+@π[δ(ω−1)+δ(ω+1)]", "x(π)", func(n float64) float64 { return 1 - n }, "逆变换为 1+@cos(t)，代入 π"},
			{"X(ω)=@πδ(ω−2)", "x(π/4) 的虚部", func(n float64) float64 { return n / 2 }, "除以 2π 后乘 e^(jπ/2)=j"},
			{"采用 Hz 频率约定，双边频谱仅在 [−2,2] Hz 为 @", "重建值 x(0)", func(n float64) float64 { return 4 * n }, "以 Hz 积分无额外 1/(2π)，谱宽为 4"},
		},
		decision: decisionCase{"把按 Hz 给出的频谱直接用 dω/(2π) 积分且未换横坐标，幅值偏小。怎样修正？", "保留 Hz 横轴并按 df 积分", "再把幅度除以 2π", "ω=2πf，变量替换需要同步换算微分。"},
	},
	"3.5.1": {
		concept: conceptCase{"同一个纯延迟作用于不同频率时，附加的展开相位可以不同。", true, "附加相位为 −ωτ，它随角频率线性变化。"},
		problems: []numericCase{
			{"y(t)=x(t−@)，角频率 3", "附加相位（展开值，rad）", func(n float64) float64 { return -3 * n }, "延迟引入相位 −ωτ"},
			{"y(t)=x(t+2)", "ω=@ 处的附加相位（展开值，rad）", func(n float64) float64 { return 2 * n }, "提前对应正相位 2ω"},
			{"频谱比 Y/X=e^(−jω@/2)", "纯延迟（s）", func(n float64) float64 { return n / 2 }, "取负相位斜率"},
			{"x(t) 先延迟 @ s 再提前 1 s", "在 0.5 Hz 处附加展开相位除以 π", func(n float64) float64 { return 1 - n }, "角频率为 π，净延迟为 @−1"},
			{"两通道相隔 100 Hz 的两点间，后一路相对前一路的展开相位下降 @π", "后一路延迟（ms）", func(n float64) float64 { return 5 * n }, "相位降幅除以 2π×100，再换算成 ms"},
		},
		decision: decisionCase{"两个通道幅频曲线重合，波形却错开。如何估算纯延迟？", "看展开相位差随角频率的斜率", "仅取两幅频曲线的最大差", "纯延迟的模为 1，信息保存在相位随频率的线性变化中。"},
	},
	"3.5.2": {
		concept: conceptCase{"把一个非零有限带宽信号的时间轴压缩两倍，频带也会缩窄两倍。", false, "y(t)=x(2t) 对应 Y(ω)=X(ω/2)/2，频带扩大两倍。"},
		problems: []numericCase{
			{"x 的最高频率为 @ Hz，y(t)=x(3t)", "y 的最高频率（Hz）", func(n float64) float64 { return 3 * n }, "时间压缩三倍，频率扩展三倍"},
			{"X(0)=12，y(t)=x(−@t)", "Y(0)", func(n float64) float64 { return 12 / n }, "尺度因子取绝对值，反转不改变面积符号"},
			{"x 在 6 Hz 处有谱峰，y(t)=x(t/@)", "对应峰的频率（Hz）", func(n float64) float64 { return 6 / n }, "时间拉伸 @ 倍，频率除以 @"},
			{"x 的能量为 @，y(t)=3x(2t)", "y 的能量", func(n float64) float64 { return 4.5 * n }, "幅值平方放大 9 倍，时间压缩使积分减半"},
			{"原带宽 2 kHz，回放速度变为 @ 倍，采样率取新带宽的 2.5 倍", "所需采样率（kHz）", func(n float64) float64 { return 5 * n }, "先按倍速展宽，再乘 2.5"},
		},
		decision: decisionCase{"带宽 3 kHz 的数据按两倍速输出，仍用 10 kHz 采样，是否有混叠风险？", "有，新上限 6 kHz 超过奈奎斯特频率", "没有，原带宽低于 5 kHz", "必须对变速后的频带检查采样条件。"},
	},
	"3.5.3": {
		concept: conceptCase{"以复指数调制只平移一份频谱，以实余弦调制通常产生两份平移的频谱。", true, "余弦可写为两个方向相反的复指数之和，各自系数为一半。"},
		problems: []numericCase{
			{"实基带信号带宽 @ Hz，乘以 100 Hz 余弦", "正频带的下边缘（Hz）", func(n float64) float64 { return 100 - n }, "载频减基带宽度"},
			{"x(t) 有一条位于 −3 rad/s 的谱线，乘 e^(j@t)", "该谱线的新角频率（rad/s）", func(n float64) float64 { return n - 3 }, "复指数将所有谱线整体右移 @"},
			{"幅度 @ 的 5 Hz 余弦与单位幅度 20 Hz 余弦相乘", "25 Hz 余弦的幅度", func(n float64) float64 { return n / 2 }, "积化和差产生和频与差频，每项一半幅度"},
			{"双边带调制的正频带为 [20,20+2×@] Hz", "载频（Hz）", func(n float64) float64 { return 20 + n }, "取两侧频带边界的中点"},
			{"相邻双边带信道中心相距 30 kHz，各自基带宽 @ kHz", "两频带边缘的间隔（kHz）", func(n float64) float64 { return 30 - 2*n }, "中心间隔减去两侧各自占用的半宽"},
		},
		decision: decisionCase{"两路双边带调制信号各有 4 kHz 基带带宽，载频间隔 7 kHz。如何分配？", "扩大载频间隔，当前有 1 kHz 重叠", "保持不变，间隔超过单路基带宽", "两路相向侧带共占用 8 kHz，还需考虑防护间隔。"},
	},
	"3.5.4": {
		concept: conceptCase{"按无系数的角频率正变换连续做两次，对任意输入都会得到 2πx(t)。", false, "对偶关系还包含坐标反转，结果为 2πx(−t)。"},
		problems: []numericCase{
			{"采用角频率约定，x↔X，x(−2)=@", "X(t) 的傅里叶变换在 ω=2 处的值除以 π", func(n float64) float64 { return 2 * n }, "对偶关系给出 2πx(−ω)"},
			{"按角频率约定，x↔X，x(t)=t² 在 [0,15] 内成立，其余为零", "X(t) 的变换在 ω=−@ 处的值除以 2π", func(n float64) float64 { return n * n }, "反转频率后取 x(@)，该点在支撑区间内"},
			{"按角频率约定，x↔X，x(1)=3−@，x(−1)=−1", "X(−t) 的变换在 ω=1 处的值除以 2π", func(n float64) float64 { return 3 - n }, "时间反转与对偶反转抵消，得到 2πx(ω)"},
			{"x↔X，x(t)=t²e^(−abs(t))，采用角频率约定", "X(@t) 的变换在 ω=@ 处的值乘 e/(2π)", func(n float64) float64 { return 1 / n }, "展缩后对偶得 2πx(−1)/@，再乘 e/(2π)"},
			{"已知 x↔X，x 的唯一峰在 t=@，按角频率约定把 X 当时域输入再次变换", "输出峰的角频率", func(n float64) float64 { return -n }, "两次正变换使坐标反转，倍率不移动峰位"},
		},
		decision: decisionCase{"验证两次正变换是否正确，选哪个输入更能发现遗漏的反转？", "峰偏离原点的非对称脉冲", "以零为中心的偶脉冲", "连续两次正变换得到 2πx(−t)，偶信号会掩盖方向错误。"},
	},
	"3.5.5": {
		concept: conceptCase{"若两个可积信号的频谱支撑互不相交，它们的时域卷积为零。", true, "卷积频谱为逐频乘积，每个频率至少有一个因子为零。"},
		problems: []numericCase{
			{"某频率 X=−2，H=@", "时域卷积结果的频谱值", func(n float64) float64 { return -2 * n }, "频域直接相乘，无额外系数"},
			{"某频率 X=1+j@，H=2+j", "卷积频谱的实部", func(n float64) float64 { return 2 - n }, "展开复数乘法，实部由 2 和 j²×@ 相加得到"},
			{"x 的面积为 @，h 的面积为 3", "x∗h 的零频值", func(n float64) float64 { return 3 * n }, "两个零频值相乘即面积之积"},
			{"某频率 X 的模为 @，y=x∗x", "该频率 Y 的模", func(n float64) float64 { return n * n }, "自卷积的频谱是 X²，取模后为模平方"},
			{"长度为 @ 和 8 的序列通过频域乘法求线性卷积", "避免循环重叠所需的最小变换长度", func(n float64) float64 { return n + 7 }, "输出长度为两输入长度之和减一"},
		},
		decision: decisionCase{"两段各 64 点序列直接做 64 点频域乘法再逆变换，尾部叠到开头。如何解决？", "两段都补零到至少 127 点", "仅将逆变换结果乘 2", "64 点变换产生循环卷积，补零才能容纳完整的 127 点结果。"},
	},
	"3.5.6": {
		concept: conceptCase{"对时域信号乘窗等价于把原频谱逐点乘以窗的频谱。", false, "时域相乘对应频域卷积，观察窗可使谱线展宽。"},
		problems: []numericCase{
			{"按角频率约定，(X∗H)(2)=@π", "时域乘积 xh 的频谱在 2 处的值", func(n float64) float64 { return n / 2 }, "频域卷积结果要除以 2π"},
			{"x 的频谱只在 [−@,@] 非零，窗谱只在 [−2,2] 非零", "乘窗后可能达到的最高角频率", func(n float64) float64 { return n + 2 }, "卷积的支撑上界为两上界之和"},
			{"X(ω)=2πδ(ω−@)，H(ω)=ω²e^(−abs(ω))", "时域乘积的频谱在 ω=0 处的值乘 e^@", func(n float64) float64 { return n * n }, "冲激卷积取 H(−@)，归一化消掉 2π"},
			{"以 Hz 为频率变量，X、H 分别在 [−@,@]、[−15,15] 内为 1，其他处为零", "乘积信号的零频值", func(n float64) float64 { return 2 * n }, "按 df 卷积，零频重叠区的宽度为 2×@"},
			{"正弦谱线位于 50 Hz，窗谱主瓣从 −@ 到 @ Hz", "正频率谱线展宽后的主瓣上边界（Hz）", func(n float64) float64 { return 50 + n }, "窗谱平移到 50 Hz 后上端为 50+@"},
		},
		decision: decisionCase{"纯正弦截取有限时段后频谱出现旁瓣，应先核查什么？", "比较不同观察窗的频谱", "直接把所有旁瓣标注为新增振源", "时域截窗在频域对应卷积，窗谱自身可以产生旁瓣。"},
	},
	"3.5.7": {
		concept: conceptCase{"对足够光滑且两端趋零的可积信号，一阶导数可积时其零频值为零。", true, "导数的变换为 jωX(ω)，也可由两端函数值相减验证。"},
		problems: []numericCase{
			{"ω=@ 时 X 的模为 3", "一次微分后的谱模", func(n float64) float64 { return 3 * n }, "频谱乘 jω，模放大 @ 倍"},
			{"ω=2 时 X=1+j@", "导数频谱的实部", func(n float64) float64 { return -2 * n }, "展开 2j(1+j@)，实部来自虚数乘积"},
			{"ω=@ 时 X=2", "二阶导数在该频率的频谱值", func(n float64) float64 { return -2 * n * n }, "二次微分因子为 (jω)²=−ω²"},
			{"x 的导数在 ω=@ 处的谱模为 6", "原谱模", func(n float64) float64 { return 6 / n }, "非零频率下把导数谱模除以角频率"},
			{"等幅噪声位于 1 和 @ rad/s", "二次微分后高频与低频的幅度比", func(n float64) float64 { return n * n }, "两分量各乘对应角频率的平方"},
		},
		decision: decisionCase{"用位移数据求加速度时高频毛刺突然增大，如何处理？", "按有效带宽抑制高频噪声并核对相位", "直接提高所有频率的增益", "二次微分按角频率平方放大噪声，需评估有效带宽和滤波误差。"},
	},
	"3.5.8": {
		concept: conceptCase{"按 e^(−jωt) 约定，t x(t) 的变换等于 −jX′(ω)。", false, "对积分核求导会带出 −jt，移项后应为 jX′(ω)。"},
		problems: []numericCase{
			{"采用 e^(−jωt) 核，X′(1)=−j@", "t x(t) 的变换在 1 处的值", func(n float64) float64 { return n }, "时间加权对应 jX′，两个虚数单位相乘"},
			{"采用角频率约定，X(ω)=1/(@+jω)", "t x(t) 的变换在零频的值", func(n float64) float64 { return 1 / (n * n) }, "对 X 求导后乘 j 得 1/(@+jω)²，再令 ω=0"},
			{"X″(0)=−3×@", "信号的二阶矩 ∫t²x(t)dt", func(n float64) float64 { return 3 * n }, "二次频域微分引入负号，二阶矩为 −X″(0)"},
			{"信号面积 2，X′(0)=−j@，采用角频率约定", "时间重心", func(n float64) float64 { return n / 2 }, "一阶矩 jX′(0) 除以面积"},
			{"信号面积为 3，原一阶矩为 5，记录时间整体推迟 @ s", "新一阶矩", func(n float64) float64 { return 5 + 3*n }, "平移后的一阶矩增加延迟乘总面积"},
		},
		decision: decisionCase{"估计脉冲时间重心时，末端微小噪声造成明显偏差。先做什么？", "核对时间原点、基线与积分窗", "无条件延长积分窗", "一阶矩按时间加权，远端的微小偏置也会积累为显著误差。"},
	},
	"3.5.9": {
		concept: conceptCase{"两信号相加后的谱模在每个频率都等于原来两个谱模之和。", false, "复谱线性相加，反相时可能部分或全部抵消。"},
		problems: []numericCase{
			{"某频率 X=@，Y=−2", "3x−y 在该处的频谱值", func(n float64) float64 { return 3*n + 2 }, "按相同系数合成频谱，注意减负数"},
			{"某频率 X=2+j@，Y=−2+3j", "x+y 在该处的谱模", func(n float64) float64 { return n + 3 }, "实部相消，余下虚部的绝对值为 @+3"},
			{"两个同形信号分别为 @x 和 −x，X(0)=4", "相加后的零频值", func(n float64) float64 { return 4 * (n - 1) }, "先合并同类项再乘零频值"},
			{"两通道噪声谱分别为 @ 和 2，用第一路减 k 倍第二路消噪", "消除该频率噪声所需的 k", func(n float64) float64 { return n / 2 }, "令 @−2k 等于零"},
		},
		decision: decisionCase{"两个通道在同频处复谱分别为 3j 和 −3j。相加后仪器应显示什么？", "谱模为 0", "谱模为 6", "复谱必须保留相位相加，反相分量恰好抵消。"},
	},
	"3.6.1": {
		concept: conceptCase{"理想周期信号的一条非零谐波在连续傅里叶频谱上对应冲激谱线。", true, "复指数的变换为移位冲激，权重由级数系数和变换约定决定。"},
		problems: []numericCase{
			{"周期信号基波角频率为 4 rad/s", "第 @ 次正谐波冲激的位置（rad/s）", func(n float64) float64 { return 4 * n }, "谐波位置是次数乘基波角频率"},
			{"复级数系数 C₂=−@，采用角频率约定", "对应频域冲激的权重除以 π", func(n float64) float64 { return -2 * n }, "每条谱线权重为 2πC₂"},
			{"x(t)=@cos(3t)，采用角频率约定", "在 ω=−3 处的冲激权重除以 π", func(n float64) float64 { return n }, "余弦负频率系数为 @/2，乘 2π"},
			{"周期振动的相邻谐波间隔 @ Hz，未缺失谐波", "振动周期（ms）", func(n float64) float64 { return 1000 / n }, "谱线间隔等于基频，取倒数并换算"},
		},
		decision: decisionCase{"改变观察窗后谱线峰高改变，怎样更可靠地核对理想冲激权重？", "按统一标度估算隔离谱线的面积", "直接比较各自最高一个频点的高度", "理想冲激按面积定义，窗宽和分辨率会影响峰高。"},
	},
	"3.7.1": {
		concept: conceptCase{"稳定 LTI 系统可将一个非零频率的纯正弦输入变为二倍频的正弦稳态输出。", false, "稳态正弦经过线性时不变系统只改变幅度和相位，不能产生倍频。"},
		problems: []numericCase{
			{"正弦输入幅度 @，对应频率的 H=3+4j", "稳态输出幅度", func(n float64) float64 { return 5 * n }, "复增益模为 5，乘输入幅度"},
			{"X=2j，H=1+j@", "同频输出复谱的实部", func(n float64) float64 { return -2 * n }, "展开 HX 并取实部"},
			{"两个不同频率余弦的输入幅度为 2 和 @，对应增益为 2 和 1，接 1 Ω", "稳态平均功率（W）", func(n float64) float64 { return 8 + n*n/2 }, "不同频率功率相加，两个输出峰值为 4 和 @"},
			{"单频稳态测试输入峰值 @ V，输出峰值 10 V", "该频率的幅值增益", func(n float64) float64 { return 10 / n }, "输出与输入使用同一标度再取比值"},
		},
		decision: decisionCase{"扫频时每次刚换频就记录最高峰，曲线起伏很大。如何改进？", "等瞬态衰减后再取同频幅值", "把起始最高峰直接当作稳态幅值", "换频会激发自由响应，它与稳态分量叠加后会影响峰值。"},
	},
	"3.7.2": {
		concept: conceptCase{"把包裹在 ±π 的相位直接作差，可能造成虚假的群时延尖峰。", true, "相位折返会引入约 2π 的跳变，应先做相位展开。"},
		problems: []numericCase{
			{"H(jω)=@−j3", "该频率的幅值平方", func(n float64) float64 { return n*n + 9 }, "实部和虚部分别平方再相加"},
			{"展开相位 φ(ω)=1−@ω", "群时延（s）", func(n float64) float64 { return n }, "群时延为相位对角频率导数的负值"},
			{"φ(ω)=−ω²/2，ω=@", "该点相位时延（s）", func(n float64) float64 { return n / 2 }, "相位时延为 −φ/ω，区别于群时延"},
			{"两路展开相位斜率分别为 −@ 和 −1，单位 s", "第一路相对第二路的群延迟（s）", func(n float64) float64 { return n - 1 }, "各取负斜率后再相减"},
		},
		decision: decisionCase{"两路幅值一致，但一路相位斜率随频率波动。宽带脉冲能否保证同步？", "不能，各频段群延迟可能不同", "能，幅值一致就能保证峰位一致", "群延迟取决于相位斜率，宽带分量可能在不同时间到达。"},
	},
	"3.8.1": {
		concept: conceptCase{"判断某个带限波形能否无失真通过时，只需在它实际占用的频带上检验传输条件。", true, "带外输入谱为零，带外增益不会产生输出分量。"},
		problems: []numericCase{
			{"无失真传输 y(t)=@x(t−2)，输入峰值为 3", "输出峰值", func(n float64) float64 { return 3 * n }, "纯时移不改峰值，乘固定增益"},
			{"H(jω)=2e^(−jω@)，输入峰在 t=1", "输出峰时刻", func(n float64) float64 { return n + 1 }, "从线性相位读出延迟 @"},
			{"纯延迟通道在 2 rad/s 的展开相位为 −@ rad", "在 6 rad/s 的展开相位（rad）", func(n float64) float64 { return -3 * n }, "相位正比于角频率，角频率变为三倍"},
			{"输入两分量幅值为 2 和 @，第一分量输出幅值 3", "保持波形时第二分量所需的输出幅值", func(n float64) float64 { return 1.5 * n }, "两分量使用同一增益 3/2"},
		},
		decision: decisionCase{"均衡后通带增益平坦，相位仍明显弯曲，宽带波形是否一定无失真？", "还需校正带内相位使各分量具有相同延迟", "只要增益不变就可以", "非线性相位改变各频率之间的相对时间关系。"},
	},
	"3.8.2": {
		concept: conceptCase{"低通滤波器只要截止频率高于干扰频率，就一定能消除该干扰。", false, "低于截止频率的分量可能在通带内，需检查该频率处的实际衰减。"},
		problems: []numericCase{
			{"干扰峰值 @ V，阻带幅值增益 0.05", "残余干扰峰值（V）", func(n float64) float64 { return n / 20 }, "同频幅度按增益相乘"},
			{"目标分量输入幅度 20，输出幅度 @", "通带幅值损失的百分数（填百分号前数值）", func(n float64) float64 { return 100 - 5*n }, "先算输出与输入之比，再用 1 减去并乘 100"},
			{"正弦干扰输入功率 @ W，幅值增益 0.5，负载不变", "输出干扰功率（W）", func(n float64) float64 { return n / 4 }, "功率比例为幅值增益平方"},
			{"干扰幅度 @ V，要求滤后不超过 0.2 V", "允许的最大阻带幅值增益", func(n float64) float64 { return 0.2 / n }, "用残余上限除以原干扰幅度"},
		},
		decision: decisionCase{"滤波后噪声降低 90%，目标幅度也损失 30%，规范允许目标损失 5%。能否验收？", "不能，通带保真度未达标", "可以，噪声抑制足够强", "阻带和通带要分别验收，目标损失已超过允许值。"},
	},
	"3.9.1": {
		concept: conceptCase{"对任意初相的单一正弦波，以恰好两倍信号频率采样都能唯一恢复幅度。", false, "若每个采样点恰落在过零点，得到的样本全为零，幅度信息丢失。"},
		problems: []numericCase{
			{"低通信号最高频率 @ kHz", "奈奎斯特采样率（kHz）", func(n float64) float64 { return 2 * n }, "理论边界为最高频率两倍"},
			{"采样间隔 @ μs", "对应奈奎斯特频率（kHz）", func(n float64) float64 { return 500 / n }, "采样率为 1000/@ kHz，再除以 2"},
			{"带宽 @ kHz，采样率比两倍带宽高 25%", "采样率（kHz）", func(n float64) float64 { return 2.5 * n }, "先取理论边界，再乘 1.25"},
			{"单通道以 @ kHz 采样，每点 16 位，保存 5 s", "不计文件头的存储量（十进制 kB）", func(n float64) float64 { return 10 * n }, "每点 2 字节，点数为 5000×@"},
		},
		decision: decisionCase{"信号有效带宽 4 kHz，抗混叠滤波器到 5 kHz 才进入阻带。哪种采样率更合适？", "12 kHz，留出过渡带", "8 kHz，恰好等于两倍有效带宽", "8 kHz 采样的奈奎斯特频率只有 4 kHz，过渡带成分可能折回。"},
	},
	"3.9.2": {
		concept: conceptCase{"当两个不同模拟频率已经产生完全相同的样本时，仅凭这串样本不能唯一判断原频率。", true, "混叠使采样映射失去唯一性，需额外先验或重新采样。"},
		problems: []numericCase{
			{"对频率为 40−@ Hz 的余弦以 40 Hz 采样", "折回基带后的频率（Hz）", func(n float64) float64 { return n }, "取与最近采样率整数倍的距离"},
			{"输入为 80+2×@ Hz 的余弦，采样率 80 Hz", "基带观测频率（Hz）", func(n float64) float64 { return 2 * n }, "减去一次采样率，余量小于 40 Hz"},
			{"采样率 50 Hz，观测到 @ Hz，原频率在 25 至 50 Hz 之间", "原频率（Hz）", func(n float64) float64 { return 50 - n }, "此频段反折，原频率为采样率减观测频率"},
			{"采样率 32 Hz，某干扰在第二个采样率倍频点上方 @ Hz", "干扰原频率（Hz）", func(n float64) float64 { return 64 + n }, "先定位 2×32 Hz，再加折叠后的偏移"},
		},
		decision: decisionCase{"20 Hz 与 80 Hz 余弦以 100 Hz 采样后无法区分。怎样复核？", "提高到 200 Hz 并确认前端带宽后复测", "只把原来的采样时长加倍", "原采样率下两者折叠到同频，延长记录无法消除歧义。"},
	},
	"3.9.3": {
		concept: conceptCase{"延长插值核就一定可以修复采样前未滤除的混叠。", false, "插值只能利用现有样本，已经折到相同频率的分量无法靠增加核长度分离。"},
		problems: []numericCase{
			{"单位权冲激列采样周期 @ ms，无混叠", "理想重建低通的通带增益（按秒计）", func(n float64) float64 { return n / 1000 }, "采样频谱含 1/T，重建需乘 T，先换算为秒"},
			{"理想 sinc 插值，样本 x[2]=@，其余样本任意", "重建信号在 t=2T 的值", func(n float64) float64 { return n }, "整数采样点仅对应的插值核为 1"},
			{"采样率 40 kHz，原信号带宽 @ kHz", "第一幅正频率谱副本的下边界（kHz）", func(n float64) float64 { return 40 - n }, "从采样率减带宽，重建低通需在该处前完成过渡"},
			{"重建核保留中心样本及左右各 @ 点", "每次插值使用的样本数", func(n float64) float64 { return 2*n + 1 }, "左右对称取点，中心只计一次"},
		},
		decision: decisionCase{"重建波形出现纹波，想判断是否由 sinc 截断引起，应先做哪组对照？", "固定采样记录，仅增加插值核长度", "同时提高采样率并改变插值核长度", "保持原样本不变才能分离截断误差与采样误差。"},
	},
}
