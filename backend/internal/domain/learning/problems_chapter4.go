package learning

var chapter4Problems = map[string]problemSet{
	"4.1.1": {
		concept: conceptCase{"因果有理系统最右实际极点在正实轴上时，它的收敛域不包含虚轴。", true, "因果收敛域在最右极点右侧，实部为零的直线落在域外。"},
		problems: []numericCase{
			{"x(t)=e^(−@t)u(t)", "收敛域的实部下界", func(n float64) float64 { return -n }, "积分需要 Re(s)+@>0"},
			{"因果有理变换有两个未消去的极点 −1 和 @", "收敛域左边界的实部", func(n float64) float64 { return n }, "因果收敛域位于最右极点右侧"},
			{"信号 e^((@−3)t)u(t) 再延迟 2 s", "延迟后收敛域的实部下界", func(n float64) float64 { return n - 3 }, "有限延迟不改变正无穷方向的增长率"},
			{"右边信号的收敛域为 Re(s)>−@", "直线 Re(s)=2 到边界的水平距离", func(n float64) float64 { return n + 2 }, "两条竖线的实部相减"},
			{"因果响应 h(t)=e^(−2×@t)cos(3t)u(t)", "使加权响应 e^(at)h(t) 仍绝对可积的 a 的上确界", func(n float64) float64 { return 2 * n }, "净指数率 a−2×@ 必须小于零，等号处不收敛"},
		},
		decision: decisionCase{"因果系统有未消去极点 −4 和 0.2，能直接在虚轴读取通常的傅里叶频响吗？", "不能，收敛域未覆盖虚轴", "能，只要极点不恰好落在虚轴", "因果收敛域为 Re(s)>0.2，虚轴上的代数代入没有对应的绝对收敛积分。"},
	},
	"4.1.2": {
		concept: conceptCase{"只要某信号是左边信号，其收敛域就一定不包含虚轴。", false, "例如 e^t u(−t) 的收敛域为 Re(s)<1，它包含虚轴。"},
		problems: []numericCase{
			{"x(t)=e^(@t)u(−t)", "双边变换收敛域实部的上界", func(n float64) float64 { return n }, "负无穷方向要求 @−Re(s)>0"},
			{"左边信号有两个实际极点 −@ 和 1", "收敛域右边界的实部", func(n float64) float64 { return -n }, "取最左极点的实部"},
			{"x(t)=e^((@+1)t)u(2−t)", "收敛域实部上界", func(n float64) float64 { return n + 1 }, "有限截止点不影响向负无穷的衰减条件"},
			{"x(t)=e^(@t)u(−t)", "双边拉普拉斯变换 X(0)", func(n float64) float64 { return 1 / n }, "从负无穷到零积分 e^(@t)"},
			{"左边信号收敛域 Re(s)<@，用 e^(−t) 加权", "新收敛域实部上界", func(n float64) float64 { return n - 1 }, "加权后要求 Re(s+1)<@"},
		},
		decision: decisionCase{"同一代数式 1/(s−2) 表示左边信号时，如何注明收敛域？", "Re(s)<2，包含虚轴", "Re(s)>2，不包含虚轴", "左边支撑要求向负无穷衰减，需选择极点左侧。"},
	},
	"4.1.3": {
		concept: conceptCase{"双边变换的两个分量分别存在，就一定能找到它们共同收敛的实部。", false, "右边项和左边项的收敛半平面可能不相交。"},
		problems: []numericCase{
			{"x(t)=e^(−@t)u(t)+e^(2t)u(−t)", "公共收敛带宽度", func(n float64) float64 { return n + 2 }, "两项分别要求实部大于 −@、小于 2，取差"},
			{"右边分量实部下界为 1，左边分量实部上界为 @+2", "公共收敛带中线的实部", func(n float64) float64 { return (n + 3) / 2 }, "取两个边界的算术平均"},
			{"双边信号收敛域为 −@<Re(s)<15", "公共带内实部为整数的竖线条数", func(n float64) float64 { return n + 14 }, "仅计 −@+1 到 14，端点不计"},
			{"两右边项实部下界分别为 −20 和 −@，左边项实部上界为 3", "公共收敛带的左边界实部", func(n float64) float64 { return -n }, "取右边项要求中较大的下界"},
			{"测量序列的连续模型为 e^(−2t)u(t)+e^(@t)u(−t)", "双边变换在 s=0 的值", func(n float64) float64 { return 0.5 + 1/n }, "虚轴落在公共带内，左右积分分别为 1/2 和 1/@"},
		},
		decision: decisionCase{"右边分量要求 Re(s)>3，左边分量要求 Re(s)<1，能直接相加两个像函数吗？", "无公共收敛域，不能作为该信号的双边变换", "可以，把 1 到 3 之间作为收敛带", "必须同时满足两个不等式，这里交集为空。"},
	},
	"4.1.4": {
		concept: conceptCase{"两个信号仅在 t<0 不同且原点没有冲激，它们的单边拉普拉斯变换可以相同。", true, "单边积分不包含负时间区间内的普通函数值。"},
		problems: []numericCase{
			{"因果 x(t)=@u(t)", "单边变换 X(2)", func(n float64) float64 { return n / 2 }, "常数阶跃的变换是 @/s"},
			{"信号在 [−@,0) 为 2，在 [0,1] 为 1，其他为零", "s=0 处双边变换减单边变换", func(n float64) float64 { return 2 * n }, "差值只来自负时间部分的面积"},
			{"x(t)=e^(−@t)u(t)", "单边变换 X(1)", func(n float64) float64 { return 1 / (n + 1) }, "从 0 到无穷积分 e^(−(@+1)t)"},
			{"断源后 y′+3y=0，切换前 y(0−)=@，无冲激", "单边变换 Y(2)", func(n float64) float64 { return n / 5 }, "初态进入 (s+3)Y=@"},
		},
		decision: decisionCase{"开关接通前电容已充电，使用单边变换时如何处理？", "将接通前电压计入导数变换的初值项", "舍弃负时间记录就可把电压设为零", "单边方法以初态反映过去的储能，截取时间轴不会清空物理状态。"},
	},
	"4.1.5": {
		concept: conceptCase{"若双边拉普拉斯变换的绝对收敛域包含虚轴，令 s=jω 可得到该信号的傅里叶变换。", true, "在虚轴上指数核与傅里叶变换核一致，域条件保证积分存在。"},
		problems: []numericCase{
			{"X(s)=1/(s+@)，收敛域 Re(s)>−@", "傅里叶谱的直流值", func(n float64) float64 { return 1 / n }, "虚轴在域内，可直接令 s=0"},
			{"X(s)=2/(s+1)，虚轴在收敛域内", "角频率 @ 处的谱模平方", func(n float64) float64 { return 4 / (1 + n*n) }, "代 s=j@ 后取模平方"},
			{"x(t)=e^(@t)u(−t)", "傅里叶谱在 ω=1 的虚部", func(n float64) float64 { return 1 / (n*n + 1) }, "左边变换为 1/(@−s)，代入 j 并有理化分母"},
			{"稳定系统 H(s)=@/(s+2)", "角频率 2 处频响的实部", func(n float64) float64 { return n / 4 }, "代入 j2，分子分母同乘 2−2j"},
		},
		decision: decisionCase{"记录为因果增长波形 e^t u(t)，直接把 1/(s−1) 中的 s 换成 jω 可否得到通常傅里叶谱？", "不可以，Re(s)>1 未覆盖虚轴", "可以，分母在虚轴上非零", "判断依据是实际信号的收敛域，仅检查代数式分母不够。"},
	},
	"4.2.1": {
		concept: conceptCase{"对正数 a，x(at) 的拉普拉斯变换直接等于 X(s/a)。", false, "变量代换同时改变微分，正确结果还要除以 a。"},
		problems: []numericCase{
			{"x(t) 的双边变换 X(0)=12，令 y(t)=x(@t)", "Y(0)", func(n float64) float64 { return 12 / n }, "压缩时间后面积除以 @"},
			{"x(t)=e^(−2t)u(t)，令 y(t)=x(@t)", "Y 的极点", func(n float64) float64 { return -2 * n }, "指数率变为 −2×@"},
			{"y(t)=x(t/@)，X(2×@)=3", "Y(2)", func(n float64) float64 { return 3 * n }, "时间展宽后 Y(s)=@X(@s)"},
			{"x(t) 的收敛域为 −1<Re(s)<3，令 y(t)=x(−@t)", "Y 收敛域的实部下界", func(n float64) float64 { return -3 * n }, "将 −s/@ 代入原不等式，负尺度要反转方向"},
			{"原传感器时间常数 20 ms，时间轴按 y(t)=x(@t) 回放", "回放后的时间常数（ms）", func(n float64) float64 { return 20 / n }, "同一衰减比例所需时间缩为原来的 1/@"},
		},
		decision: decisionCase{"指数信号加速三倍回放，拟合极点仍为 −2，原极点也是 −2。应怎样核查？", "检查时间轴换算，理论极点应为 −6", "只将幅度除以 3，极点无需变动", "x(3t) 将指数率扩大三倍，变换中的尺度因子不能代替极点变换。"},
	},
	"4.2.2": {
		concept: conceptCase{"将整个因果波形向右平移两秒，像函数乘 e^(−2s)，原有有限极点的位置保持不变。", true, "指数因子在有限平面上没有零点或极点。"},
		problems: []numericCase{
			{"X(s)=e^(−@s)/(s+2)，取因果反变换", "开始出现响应的时刻", func(n float64) float64 { return n }, "指数因子给出纯延迟"},
			{"像函数为 (e^(−s)−e^(−@s))/s，取因果信号", "矩形门持续时间", func(n float64) float64 { return n - 1 }, "第二阶跃的时刻减第一阶跃的时刻"},
			{"x(t) 为因果斜坡 t u(t)，延迟 @ 后得到 y(t)", "y(15)", func(n float64) float64 { return 15 - n }, "延迟后斜坡从 @ 重新计时"},
			{"因果信号 X(s)=1/s²，令 y(t)=x(t−2)", "Y(@) 乘 e^(2×@)", func(n float64) float64 { return 1 / (n * n) }, "延迟因子与给定指数相消，剩下 X(@)"},
			{"控制脉冲在 3 s 接通，持续 @ s", "关断项 e^(−as)/s 中的 a", func(n float64) float64 { return n + 3 }, "关断时刻是起点加持续时间"},
		},
		decision: decisionCase{"设备定时器从 4 s 开启，需保持 6 s。关断项应如何写？", "−e^(−10s)/s", "−e^(−6s)/s", "延迟因子编码绝对关断时刻，应为 4+6 秒。"},
	},
	"4.2.3": {
		concept: conceptCase{"时域乘 e^(−3t) 会让原有的每个极点向右移动 3。", false, "Y(s)=X(s+3)，对应极点向左移 3。"},
		problems: []numericCase{
			{"X(s) 有单极点 −2，y(t)=e^(−@t)x(t)", "对应的新极点", func(n float64) float64 { return -2 - n }, "Y(s)=X(s+@)，原极点向左移 @"},
			{"x 的收敛域为 −3<Re(s)<1，y(t)=e^(@t)x(t)", "新收敛域的实部上界", func(n float64) float64 { return 1 + n }, "收敛带随实指数加权向右移 @"},
			{"X(s)=1/(s+1)，x 因果，y(t)=e^(−@t)x(t)", "Y(2)", func(n float64) float64 { return 1 / (n + 3) }, "代入 X(2+@) 得 1/(@+3)"},
			{"x 的极点为 −1+2j，乘以 e^(j@t)", "对应极点的虚部", func(n float64) float64 { return n + 2 }, "纯虚移位只改变振荡角频率"},
			{"加上 e^(−@t) 指数窗后测得实极点 −15", "去窗还原的实极点", func(n float64) float64 { return n - 15 }, "指数窗使极点左移 @，还原时要向右移"},
		},
		decision: decisionCase{"测振记录加 e^(−3t) 窗后拟合衰减率为 5。如何报告原衰减率？", "报告 2，并注明已扣除窗的影响", "报告 5，指数窗只改幅度", "实指数窗额外贡献 3 的衰减率，要先消除窗引入的偏移。"},
	},
	"4.2.4": {
		concept: conceptCase{"二阶导数的单边变换只需要知道函数初值，无需知道一阶导数初值。", false, "变换式 s²X−sx(0−)−x′(0−) 包含两个初值。"},
		problems: []numericCase{
			{"X(2)=5，x(0−)=@", "x′ 的单边变换在 s=2 的值", func(n float64) float64 { return 10 - n }, "按 sX−x(0−) 计算"},
			{"X(3)=@，x(0−)=2，x′(0−)=1", "x″ 的单边变换在 s=3 的值", func(n float64) float64 { return 9*n - 7 }, "计算 s²X−sx(0−)−x′(0−)"},
			{"x′ 的单边变换在 s=2 为 @，X(2)=7", "接通前初值 x(0−)", func(n float64) float64 { return 14 - n }, "用 sX 减去导数变换"},
			{"x(t)=@u(t)，单边变换从 0− 起算", "导数变换在 s=3 的值", func(n float64) float64 { return n }, "导数为权重 @ 的冲激，接通前初值为零"},
			{"电容 C=2 F，电压单边变换 V(2)=@，v(0−)=3 V，电流按被动符号约定", "电流像函数 I(2)", func(n float64) float64 { return 4*n - 6 }, "用 I=C(sV−v(0−))，保留初始电压"},
		},
		decision: decisionCase{"用 I(s)=CsV(s) 模拟带预充的电容时出现异常冲量，怎样修正？", "加入 −Cv(0−) 初值项", "把电容值调小直到冲量消失", "微分的单边变换含初值，漏项会把初始电压误当成接通时的跳变。"},
	},
	"4.2.5": {
		concept: conceptCase{"积分器输出初值为 2 且之后输入恒零时，输出的单边变换为 2/s。", true, "积分器保持初值，常数 2 的单边变换即 2/s。"},
		problems: []numericCase{
			{"零初态积分器输入像函数 X(4)=@", "输出 Y(4)", func(n float64) float64 { return n / 4 }, "时间积分在 s 域对应除以 s"},
			{"y(t)=3+∫₀ᵗx(τ)dτ，X(2)=@", "Y(2)", func(n float64) float64 { return (3 + n) / 2 }, "初始常数和输入积分分别贡献 3/s、X/s"},
			{"零初态积分器输出 Y(3)=@", "输入 X(3)", func(n float64) float64 { return 3 * n }, "由 Y=X/s 反求 X"},
			{"两个零初态积分器串联，输入为单位阶跃", "t=@ 时的输出", func(n float64) float64 { return n * n / 2 }, "两次积分把阶跃变为 t²/2"},
			{"加速度偏置为 @ mm/s²，初速度估计正确", "5 s 后的速度估计误差（mm/s）", func(n float64) float64 { return 5 * n }, "恒定偏置的积分随时间线性累积"},
		},
		decision: decisionCase{"匀速滑台的加速度计有常值偏置，直接积分后速度持续漂移。怎样改进？", "静态标定偏置并记录初速度", "仅提高积分采样率", "常值偏置的积分随时间增长，提高采样率不能消除系统误差。"},
	},
	"4.2.6": {
		concept: conceptCase{"在允许积分号下求导时，乘 t² 对应像函数对 s 求二阶导数。", true, "两次求导分别引入 −t，负号抵消。"},
		problems: []numericCase{
			{"X(s)=1/(s+@)，x 因果", "t x(t) 的变换在 s=1 的值", func(n float64) float64 { return 1 / ((1 + n) * (1 + n)) }, "对 X 求导并取负号，得到 1/(s+@)²"},
			{"X(s)=@/s，x 因果", "t²x(t) 的变换在 s=2 的值", func(n float64) float64 { return n / 4 }, "二次微分符号为正，代入 2×@/s³"},
			{"X(s)=3/s²，x 因果", "x(t)/t 的变换在 s=@ 的值", func(n float64) float64 { return 3 / n }, "从 @ 到正无穷积分 3/σ²"},
			{"L{t x(t)} 在 s=2 处为 @", "X′(2)", func(n float64) float64 { return -n }, "时间乘 t 对应像函数求导再取负"},
			{"冲击力的像函数满足 F(0)=5、F′(0)=−@，矩存在", "力脉冲的时间重心", func(n float64) float64 { return n / 5 }, "时间一阶矩为 −F′(0)，再除以冲量"},
		},
		decision: decisionCase{"工程师把单位阶跃除以 t 后直接计算普通单边变换，问题在哪里？", "零点附近的 1/t 不可积", "只需把 s 取成更大的正数", "指数因子在零点附近趋于 1，无法消去 1/t 的发散。"},
	},
	"4.2.7": {
		concept: conceptCase{"两个因果信号卷积后的像函数等于它们像函数的和。", false, "对卷积积分作变量代换后分离为两个积分的乘积。"},
		problems: []numericCase{
			{"某公共收敛点 X=−3，H=@", "x∗h 的变换值", func(n float64) float64 { return -3 * n }, "公共域内先变换再相乘"},
			{"两个因果响应的变换分别为 1/s 和 1/(s+@)", "卷积的变换在 s=2 的值", func(n float64) float64 { return 1 / (2 * (2 + n)) }, "先得乘积 1/[s(s+@)] 再代入"},
			{"y=x∗h，Y(1)=12，X(1)=@", "H(1)", func(n float64) float64 { return 12 / n }, "在输入像函数非零处用输出除以输入"},
			{"因果 h 的 H(2)=@", "h∗h 的变换在 s=2 的值", func(n float64) float64 { return n * n }, "自卷积对应像函数平方"},
			{"两级零状态滤波器在 s=1 的像函数为 2、@，输入像函数在该处为 3", "末级输出 Y(1)", func(n float64) float64 { return 6 * n }, "两次卷积对应三个像函数连乘"},
		},
		decision: decisionCase{"两级有初始储能的电路接入输入 X，能否直接把 XH₁H₂ 视为全响应？", "还要计入各级初态的贡献", "可以，卷积定理已经包含所有初态", "系统函数乘积描述零状态通路，初态响应需单独传播并叠加。"},
	},
	"4.2.8": {
		concept: conceptCase{"只要 sY(s) 在原点有有限极限，就能断定 y(t) 具有终值。", false, "例如持续振荡的正弦波也满足原点极限有限，还需检查其他极点。"},
		problems: []numericCase{
			{"因果 Y(s)=@/(s+2)", "y(0+)", func(n float64) float64 { return n }, "取 sY 在正无穷处的极限"},
			{"因果 Y(s)=6/[s(s+@)]", "y 的终值", func(n float64) float64 { return 6 / n }, "sY 的极点为 −@，满足条件，令 s 趋于零"},
			{"因果 Y(s)=(2s+@)/[s(s+1)]", "终值减初值", func(n float64) float64 { return n - 2 }, "sY 仅有稳定极点，低频极限为 @，高频极限为 2"},
			{"因果 Y(s)=1/s+1/(2s−@)", "阻止使用终值定理的极点实部", func(n float64) float64 { return n / 2 }, "sY 仍有正实极点 @/2，该项随时间增长"},
			{"单位阶跃作用于稳定系统 H(s)=@/(s+4)", "稳态输出", func(n float64) float64 { return n / 4 }, "输出为 H/s，消去 s 后计算 H(0)"},
		},
		decision: decisionCase{"Y(s)=1/(s²+4) 代入终值公式得到 0，可以作为稳态值吗？", "不可以，存在持续振荡", "可以，sY 在原点的极限为零", "sY 在 ±2j 处有极点，时域正弦持续振荡，没有通常终值。"},
	},
	"4.3.1": {
		concept: conceptCase{"有理函数在简单极点 p 处的留数可以用 (s−p)X(s) 在 p 处的极限求出。", true, "消去简单极点因子后，其他正则项在取极限时不贡献留数。"},
		problems: []numericCase{
			{"X(s)=@/[(s+1)(s+3)]", "在 −1 处的留数", func(n float64) float64 { return n / 2 }, "消去 s+1 后代入 −1"},
			{"X(s)=1/[(s+1)(s+@)]", "在 −@ 处的留数", func(n float64) float64 { return 1 / (1 - n) }, "消去 s+@ 后代入 −@，保留负号"},
			{"因果 X(s)=2/(s+1)+@/(s+2)", "x(ln2)", func(n float64) float64 { return 1 + n/4 }, "分别还原指数，再代入 ln2"},
			{"X(s)=(3s+@)/[s(s+1)]", "展开式中 1/(s+1) 的系数", func(n float64) float64 { return 3 - n }, "在 −1 处求留数，分子 @−3 要除以 −1"},
			{"响应模型 A/(s+1)+2/(s+4)，已知初值 @ 且无冲激", "模态系数 A", func(n float64) float64 { return n - 2 }, "两指数在零时刻均为 1，故 A+2=@"},
		},
		decision: decisionCase{"有人把 1/[(s+1)(s+2)] 拆成两项留数均为 1，如何核对？", "通分后分子应为 1，第二个留数应为 −1", "两极点都在左半平面，留数必为正", "留数符号由其他因子决定，两个正留数通分会得到 2s+3。"},
	},
	"4.3.2": {
		concept: conceptCase{"二重极点展开后只需保留分母为平方的那一项。", false, "一般还需一阶分式，两项分别对应时间乘指数与普通指数。"},
		problems: []numericCase{
			{"X(s)=(s+@)/(s+1)²", "二阶分式 1/(s+1)² 的系数", func(n float64) float64 { return n - 1 }, "乘回平方因子并代入 −1"},
			{"X(s)=(@s+3)/(s+2)²", "一阶分式 1/(s+2) 的系数", func(n float64) float64 { return n }, "乘回平方因子后求一次导数"},
			{"因果 X(s)=@/(s+1)²", "x(2) 乘 e²", func(n float64) float64 { return 2 * n }, "二重根还原为 @t e^(−t)，代入 t=2"},
			{"x(t)=(3+@t)e^(−2t)u(t)", "X(0)", func(n float64) float64 { return 1.5 + n/4 }, "两项变换分别为 3/(s+2) 和 @/(s+2)²"},
			{"临界阻尼模型 y(t)=(2+Bt)e^(−t)，测得右导数 y′(0+)=@", "系数 B", func(n float64) float64 { return n + 2 }, "求导代入零时刻得 B−2=@"},
		},
		decision: decisionCase{"临界阻尼响应从零起步，先升后降。只拟合 Ae^(−2t) 足够吗？", "还需保留 Bt e^(−2t) 项", "只需调整 A 就能从零起步再升高", "单一指数若初值为零则恒为零，重根的时间乘指数项可描述先升后降。"},
	},
	"4.3.3": {
		concept: conceptCase{"分子分母同阶且首项系数非零时，先做多项式除法会得到非零常数商。", true, "常数商为两首项系数之比，它可对应时域直接通路。"},
		problems: []numericCase{
			{"X(s)=(@s+2)/(s+1)", "多项式除法的常数商", func(n float64) float64 { return n }, "分子分母同阶，取最高次系数之比"},
			{"X(s)=(3s+@)/(s+2)", "分离直通项后的余式", func(n float64) float64 { return n - 6 }, "从分子扣除 3(s+2)"},
			{"X(s)=(s²+@s+1)/(s+1)", "多项式商中的常数项", func(n float64) float64 { return n - 1 }, "先减 s(s+1)，再从一次项得到商的常数"},
			{"传感器 H(s)=(2s+@)/(s+3)，取因果实现", "去掉直接通路后动态部分的直流增益", func(n float64) float64 { return (n - 6) / 3 }, "余项为 (@−6)/(s+3)，代入 s=0"},
		},
		decision: decisionCase{"模型高频极限为 2，反变换时能否只保留衰减指数？", "还应保留权重 2 的冲激", "可以，常数商只影响直流", "常数商在时域对应直通项，会影响快速输入的响应。"},
	},
	"4.3.4": {
		concept: conceptCase{"实系数有理函数的非实极点成共轭对，因果反变换可以把这一对合并为实振荡项。", true, "共轭指数项相加后虚部抵消，实部形成带包络的正弦或余弦。"},
		problems: []numericCase{
			{"分母为 (s+@)²+9", "共轭极点的实部", func(n float64) float64 { return -n }, "令 s+@=±3j"},
			{"分母为 s²+4s+4+@²", "阻尼振荡角频率", func(n float64) float64 { return n }, "配方得 (s+2)²+@²"},
			{"因果 X(s)=@/[(s+1)²+4]", "时域 e^(−t)sin(2t) 项的系数", func(n float64) float64 { return n / 2 }, "标准正弦变换分子为 2，故系数需除以 2"},
			{"衰减正弦相邻两次过零相距 @ ms", "振荡频率（Hz）", func(n float64) float64 { return 500 / n }, "相邻过零间隔是半个周期，换算成秒后取倒数"},
		},
		decision: decisionCase{"振动过零间隔几乎不变，包络却衰减得更快。极点发生了什么变化？", "实部更负，虚部绝对值近似不变", "虚部绝对值增大，实部不变", "实部控制衰减，虚部绝对值决定振荡频率。"},
	},
	"4.4.1": {
		concept: conceptCase{"用单边拉普拉斯法求非零初态响应时，把方程中每个导数直接换成乘 s 就足够了。", false, "每次微分都需保留相应初值，否则会丢掉自由响应。"},
		problems: []numericCase{
			{"y′+2y=0，y(0−)=@", "单边变换 Y(1)", func(n float64) float64 { return n / 3 }, "整理得 (s+2)Y=@"},
			{"y′+3y=@u(t)，初态为 2", "Y(2)", func(n float64) float64 { return (2 + n/2) / 5 }, "由 (s+3)Y=2+@/s 代入 s=2"},
			{"y″+y=0，初始位移 1，初速度 @", "Y(1)", func(n float64) float64 { return (1 + n) / 2 }, "二阶导数保留两个初值，得 (s²+1)Y=s+@"},
			{"一阶模型 y′+@y=12u(t)，初态为 1", "稳态输出", func(n float64) float64 { return 12 / n }, "Y=(1+12/s)/(s+@)，稳定极点保证终值为 12/@"},
		},
		decision: decisionCase{"断源模型 y′+2y=0，实测初值为 3，计算却得到零响应。优先检查什么？", "导数变换中是否漏掉 −3", "是否应把 2 改为负数", "无源方程的非零解由初态决定，漏掉初值会误得零解。"},
	},
	"4.5.1": {
		concept: conceptCase{"对带有非零初态的线性系统，任意一次测量的全响应变换除以输入变换都等于系统函数。", false, "全响应还包含零输入项，应使用零状态输出并避开输入变换的零点。"},
		problems: []numericCase{
			{"零初态下 X(2)=@，Y(2)=15", "系统函数 H(2)", func(n float64) float64 { return 15 / n }, "在 X 非零处计算 Y/X"},
			{"零初态方程 y′+2y=@x", "H(2)", func(n float64) float64 { return n / 4 }, "整理为 (s+2)Y=@X，再代 s=2"},
			{"H(s)=@/(s+1)，输入为单位阶跃，初态为零", "Y(2)", func(n float64) float64 { return n / 6 }, "阶跃变换为 1/s，与 H 相乘"},
			{"一次测量在 s=1 处的全响应为 @，零输入项为 2，输入为 3", "H(1)", func(n float64) float64 { return (n - 2) / 3 }, "扣除初态项后再除以输入"},
		},
		decision: decisionCase{"同一电路两次得到不同的 Y/X，第二次电容未放电。如何重新辨识？", "先清零初态或扣除相应的自由响应", "对两个比值直接取平均", "系统函数以零状态响应定义，初态项会污染输入输出比。"},
	},
	"4.5.2": {
		concept: conceptCase{"同一代数式中分子、分母的公共一次因子完全约去后，该根可以不再是输入输出传递函数的极点。", true, "约分后若分母在该处非零，传递函数没有这一极点，但内部模态仍需核查。"},
		problems: []numericCase{
			{"H(s)=(s−@)/(s+1)", "有限零点", func(n float64) float64 { return n }, "令分子为零并检查分母不为零"},
			{"H(s)=1/[(s+@)(s+20)]", "最右极点的实部", func(n float64) float64 { return -n }, "两极点中 −@ 比 −20 更靠右"},
			{"H(s)=(s²+4×@²)/(s+1)", "上半平面零点的虚部", func(n float64) float64 { return 2 * n }, "解 s²=−4×@² 后选择正虚部"},
			{"标称模型 H(s)=(s+@+1)(s+1)/[(s+@+1)(s+15)]", "被约去的极点位置", func(n float64) float64 { return -n - 1 }, "提取并识别公共因子 s+@+1"},
		},
		decision: decisionCase{"模型把右半平面零极点精确约掉，能否据此保证内部状态稳定？", "不能，还需核查隐藏模态和参数误差", "可以，约分后没有不稳定极点就足够", "输入输出约分可能隐藏发散状态，实际参数偏差也可能破坏抵消。"},
	},
	"4.6.1": {
		concept: conceptCase{"连续时间因果真有理系统只剩一对虚轴简单极点时，一定满足有界输入有界输出稳定性。", false, "不衰减的振荡项不绝对可积，同频有界激励可能引起共振增长。"},
		problems: []numericCase{
			{"因果系统极点为 −@ 和 −15", "最右极点到虚轴的距离", func(n float64) float64 { return n }, "比较实部后取最慢模态的衰减率"},
			{"因果系统 h(t)=2e^(−@t)u(t)", "冲激响应绝对积分", func(n float64) float64 { return 2 / n }, "从零积分指数，有限绝对积分保证有界输入有界输出稳定"},
			{"因果有理系统分母为 (s+1)²+@²，无约分", "共轭极点到原点的距离平方", func(n float64) float64 { return 1 + n*n }, "两极点为 −1±j@，实部为负，模平方为 1+@²"},
			{"闭环特征多项式为 s²+(15−@)s+4", "使系统达到临界稳定所需的一次项系数减小量", func(n float64) float64 { return 15 - n }, "二阶首项和常数为正，一次项降至零时极点到达虚轴"},
		},
		decision: decisionCase{"两个因果模型最右极点分别为 −0.01 和 −2，其余极点都更靠左。对相同实部右移误差哪一个更敏感？", "最右极点为 −0.01 的模型", "最右极点为 −2 的模型", "前者距虚轴只有 0.01，较小的参数扰动就可能改变稳定性。"},
	},
	"4.7.1": {
		concept: conceptCase{"对收敛域包含虚轴的系统，H(0) 可用于判断稳态直流分量的增益。", true, "直流的角频率为零，对应 s=j0。"},
		problems: []numericCase{
			{"稳定系统 H(s)=@/(s+4)", "直流增益", func(n float64) float64 { return n / 4 }, "在虚轴原点代入 s=0"},
			{"H(s)=1/(s+@)，取稳定实现", "角频率 3 处的幅频特性平方", func(n float64) float64 { return 1 / (n*n + 9) }, "代入 j3 后取模平方"},
			{"一阶低通 H(s)=2/(1+s/@)", "半功率点角频率（rad/s）", func(n float64) float64 { return n }, "幅值平方降至直流的一半时 ω/@=1"},
			{"一阶低通截止角频率为 4π×@ rad/s", "截止频率（Hz）", func(n float64) float64 { return 2 * n }, "角频率除以 2π 才是每秒周期数"},
		},
		decision: decisionCase{"低通直流增益为 4，实测幅值约 2.83。是否接近半功率点？", "是，幅值约为直流增益的 1/√2", "否，必须降至 0.707 才是", "半功率点按相对直流增益计算，参考值是 4。"},
	},
	"4.8.1": {
		concept: conceptCase{"化简负反馈框图时，环路外的前置增益也一定要乘进反馈分母。", false, "只有沿闭合回路经过的模块才计入环路增益，环外增益单独串联。"},
		problems: []numericCase{
			{"前向增益为 @，反馈增益为 2，负反馈", "闭环增益", func(n float64) float64 { return n / (1 + 2*n) }, "由 y=@(x−2y) 解出增益"},
			{"两条并联前向支路增益为 1 和 @，相加后接单位负反馈", "闭环增益", func(n float64) float64 { return (1 + n) / (2 + n) }, "先合并为 1+@，再除以 1 加环路增益"},
			{"前向增益 1，正反馈系数 1/@", "闭环增益", func(n float64) float64 { return n / (n - 1) }, "正反馈分母为 1−1/@"},
			{"前置增益 3，后接前向增益 @ 的单位负反馈环", "总增益", func(n float64) float64 { return 3 * n / (1 + n) }, "只化简内环，再乘环外增益 3"},
		},
		decision: decisionCase{"设计采用单位负反馈，前向增益为 2，实测静态输出却为输入的 −2 倍。应先查什么？", "检查反馈求和点是否接成正号", "认为 −2 是正常负反馈结果", "负反馈应得 2/3，误接成正号时静态方程才给出 2/(1−2)=−2。"},
	},
}
