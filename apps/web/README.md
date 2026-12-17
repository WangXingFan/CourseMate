# CourseMate Frontend

`@deeix/web` 是 CourseMate 的浏览器端工作区，基于 Next.js App Router 实现对话、文件、知识库、用户设置和管理员后台。前端负责界面、客户端状态和展示层流程；认证授权、模型路由、文件处理、持久化和审计等业务规则由 Go 后端负责。

前端采用 Next.js 静态导出模式（`output: "export"`）。开发时使用 Next.js 开发服务器，构建后生成 `apps/web/out`，生产环境可由 Go 服务托管，也可以交给 Nginx、CDN 或其他静态文件服务。

相关文档：[项目主 README](../../README.md) · [后端 README](../../backend/README.md) · [API 文档索引](../../backend/docs/README.md) · [多端架构](../../docs/ARCHITECTURE.md) · [Biome 规则与例外](./BIOME.md)

## 技术栈

- Next.js 16.3.8、React 19.2.8、TypeScript 7
- Tailwind CSS 4、Shadcn/UI、Radix UI、Base UI
- Biome 2（lint）
- Streamdown、KaTeX、Mermaid、Recharts、Motion
- `@deeix/api-contract`：从 Go Swagger 契约生成的 TypeScript 类型

`styles/vendor/shadcn-tailwind.css` 保留 shadcn 4.19.1 的原始样式及 MIT 许可证。
应用构建只使用这份样式；组件生成 CLI 不作为工作区依赖安装，避免引入其 MCP、
HTTP 服务与文件匹配依赖。`@shadcn/react` 运行时组件继续独立使用。

## 默认入口与学习任务

登录后默认进入 `/dashboard`。学生看到「我的学习」，汇总课堂签到、课堂活动、作业、正式实验验收和到期复习；教师转到班级页，其他角色转到聊天页。任务独立加载，部分接口失败会保留其他已加载任务，并支持手动刷新、回到窗口时刷新和可见页面每分钟刷新。

作业草稿同步到当前账号，并保留浏览器备份；多设备同时修改会提示选择保留的版本。课堂活动作答草稿仍使用浏览器存储。浏览器备份按服务器、用户公开 ID 和任务隔离，不保存访问令牌。教师可以在题库维护选择题、数值题和试卷，并在班级发布。课堂活动支持复制到多个班级，统一或逐班设置标题、作答时间和巩固任务接收学生；生成独立草稿后分别确认发布。实验报告支持学生搜索、实验和人工反馈筛选及连续批阅。教师在 `/exports` 预览并保存综合成绩定稿，历史下载使用保存时的原始 Excel。规则见 [班级导出中心](../../docs/classroom-exports.md)。

教师可在「班级 → 学生名单」点击学生行的「重置密码」，为本班学生设置新密码。重置会吊销该学生的全部登录会话，下次登录必须修改密码；认证记录保存操作教师和班级信息。跨班学生及教师、管理员等其他角色账号不能通过此入口重置。

教师可在「实验 → 提交情况与成绩 → 任务试做」填写正式验收样题，提交后查看评分与解析。试做不限次数，不限制切换标签或应用，不生成学生答题记录或班级成绩；关闭验收后仍可试做。

教师和管理员导入名单后的初始密码表统一下载为 `.xlsx`，学号、姓名和密码均以文本单元格保存，保留前导零、连字符和大小写。旧 CSV 对以 `-` 开头的密码错误添加过导出防护单引号；该单引号不是实际密码。重复导入只跳过已有账号，不会刷新其密码；已经修改或重置的账号需使用当前密码。

浏览器回归脚本：`apps/web/scripts/learning-dashboard-smoke.mjs`；与其他学习 smoke 一样，从仓库根目录运行，使用 `PLAYWRIGHT_PACKAGE_JSON` 指向已安装的 Playwright，截图保存在 `.cache/dashboard-smoke`。

## 目录结构

```text
apps/web/
├── app/                       # App Router 路由入口、页面和布局（只做挂载）
│   ├── globals.css            # 全局样式与设计 token
│   ├── (app)/                 # 主应用根布局（Web 与桌面内容标签页）
│   │   ├── (auth)/            # 登录和 OAuth 回调
│   │   ├── (project)/         # 需登录的工作区、设置和管理员后台
│   └── (shell)/               # 桌面端壳 UI 根布局
│       └── desktop/tabs/      # 桌面端标签栏
├── components/                # 无业务语义的基础和视觉组件
│   ├── ui/                    # 通用 UI primitives（shadcn）
│   ├── animate-ui/            # 第三方动画组件与图标
│   └── reactbits/             # 第三方视觉效果组件
├── entities/                  # 被多个 feature 复用的业务实体，每个实体只经 index.ts 对外
│   ├── conversation/          # 会话：标签、搜索、默认模型、侧栏列表
│   ├── file/                  # 文件：预览、展示、处理状态与轮询、删除选项、文件库事件
│   ├── identity-provider/     # 身份源图标
│   ├── model/                 # 模型：身份与图标、选择器、选项展示与参数策略
│   └── user-settings/         # 用户设置存储与对话内容宽度
├── features/                  # 按业务域组织页面组件、hooks 和模型
│   ├── admin/                 # 管理后台
│   ├── auth/                  # 登录和会话流程
│   ├── chat/                  # 对话工作区
│   ├── desktop/               # 桌面端启动、服务器设置、更新提示、标签栏
│   ├── knowledge-bases/       # 知识库
│   ├── question-bank/         # 教师与管理员共用的分类题库
│   ├── recent/                # 最近会话
│   ├── settings/              # 用户设置
│   └── shell/                 # 应用外壳：导航、Provider、工作区布局
├── shared/                    # 跨业务复用、无业务实体语义的基础能力
│   ├── api/                   # HTTP client、鉴权 client、按资源拆分的请求函数与传输类型
│   ├── auth/                  # 会话与访问令牌管理
│   ├── capabilities/          # 服务器能力声明（useFeature、FeatureGate、useSectionGuard）
│   ├── components/            # 跨业务组件
│   ├── config/                # 品牌与运行时配置
│   ├── generated/             # 资源同步生成文件（禁止手改）
│   ├── hooks/                 # 通用 hooks
│   ├── lib/                   # 通用工具
│   ├── model/                 # 全局纯模型
│   ├── platform/              # 桌面端（Tauri）原生能力绑定
│   └── pwa/                   # PWA 资源与迁移
├── i18n/                      # 国际化配置、en-US / zh-CN 文案、错误 key 解析
├── lib/                       # 根级通用工具（cn() 等）
├── styles/                    # 分主题样式
├── types/                     # 第三方模块的 .d.ts 声明
├── public/                    # 静态资源
├── scripts/                   # 资源同步脚本与架构检查脚本（check-architecture.mjs）
├── biome.jsonc                # Biome lint 配置（说明见 BIOME.md）
├── next.config.ts             # 静态导出与 Next 配置
└── package.json               # @deeix/web workspace 脚本
```

分层要点如下（可机械检查的部分由 `scripts/check-architecture.mjs` 强制）：

- `app/` 只做路由挂载、布局和边界处理；`page.tsx` 是 Server Component 薄壳，不写 `"use client"`。
- 业务代码放在 `features/<domain>`；被多个 feature 复用且带业务实体语义的内容放在 `entities/`；无业务语义的复用能力放在 `shared/`。
- 每个 feature 都有 `index.ts` 公共入口；一个 feature 只能通过另一个 feature 的 `index.ts`（`@/features/<x>`）引用它，不能深入其内部路径；副作用导入（`import "..."`）和相对路径（`../<other-feature>/...`）同样受检。
- `app/` 路由一律经 `@/features/<x>` 挂载入口组件，不深入 feature 内部路径（`pnpm check:arch` 强制）。`package.json` 声明了 `sideEffects`，未使用的 re-export 会被 tree-shake，每个路由只打包自己挂载的入口。
- entity 内部结构与 feature 相同（`components/`、`context/`、`events/`、`hooks/`、`lib/`、`model/`、`types/`，按需创建），hook 命名为 `use-<entity>-<purpose>.ts`。每个 entity 都有 `index.ts`，且只有这一个公共入口：entity 之外（`app/`、`features/`、其他 entity）一律经 `@/entities/<x>` 引用，不设 `components` / `lib` 等子路径入口；entity 内部文件按路径互相引用，不经自身 `index.ts`。entity 之间可以相互依赖，但不得成环。
- 懒加载的 entity 组件由 entity 自己导出已包装好的版本（如 `LazyFilePreviewDialog`）；不要写 `dynamic(() => import("@/entities/<x>"))`，那会把整个 entity 打进懒加载 chunk。
- `shared/` 不引用 `entities/` 或 `features/`；通用组件需要业务能力时由调用方通过 props 注入（如 `AboutSettingsContent` 的 `brandIcon`）。
- `package.json` 声明 `"sideEffects": ["*.css", "./instrumentation-client.ts"]`：只有样式表和列出的入口文件有导入副作用，打包器因此能裁剪 `index.ts` 中未被使用的再导出，单一入口不会让路由打包整个 entity / feature。新增有顶层副作用的模块时必须列入该字段；脚本导入不得写成无绑定的 `import "..."`。
- 文件名使用 kebab-case，除 `*.test.ts(x)`、`*.spec.ts(x)`、`*.config.ts` 外不带额外点号段。
- `components/ui` 不引用 `features/` 或 `entities/`。

### Feature 文件组织

业务域内部按职责拆分，子目录按需创建：

- `components/`：页面外壳、section、表格、弹窗、图表和编辑器等业务组件。`components/` 根目录只放 feature 的顶层入口（如 `app-files.tsx`、`admin-shell.tsx`）；其余组件放在 `components/sections/`，被多个 section 复用的放在 `components/shared/`（按职责命名，不加 feature 前缀，如 `sortable-list.tsx`）。多页面 feature（`admin`、`settings`）按 `components/sections/<section>/` 组织：入口为 `<domain>-<section>.tsx`（如 `admin-users.tsx`、`settings-account.tsx`），其余文件以 `<section>-` 为前缀（如 `users-import-dialog.tsx`）。
- `context/`：业务域内部共享的上下文状态。
- `hooks/`：加载、筛选、提交、乐观更新、轮询和批量操作等状态编排；组件不直接调用 API 函数。文件名为 `use-<domain>-<purpose>.ts`，导出的 hook 以 `use<Domain>` 开头；`<domain>` 取 feature 目录名的单数（`files` → `file`、`knowledge-bases` → `knowledge-base`、`library` 为不可数的区域名、保持原样，`settings` 作为产品术语保留复数），`entities/<entity>` 取实体名。管理侧 hook 还需带上 section：`use-admin-<section>-<purpose>.ts`，导出 `useAdmin<Section>...`。映射表见 `scripts/check-architecture.mjs` 的 `FEATURE_DOMAINS`。
- `model/`：纯业务模型、常量、映射和排序规则，不放 React 副作用和展示文案。
- `types/`：业务域内部的 UI 状态和表单类型，不重复定义后端传输契约。
- `utils/`：业务域内部的格式化和展示工具。
- `events/`：仅本 feature 内部使用的事件。

请求函数默认放在 `shared/api/`，按资源拆成 `<resource>.ts` + `<resource>-types.ts`；只有管理侧专属端点放在 `features/admin/api/`。

拆分以表达业务边界为目标：简单页面可以保留为单文件，复杂页面再按可见 section 和清晰功能边界拆分。

## 路由

Next.js 的 route group（`(app)`、`(auth)`、`(project)`、`(shell)`）只用于组织代码，不会出现在 URL 中。当前页面入口如下：

| 路径 | 用途 |
| --- | --- |
| `/` | 重定向到 `/chat` |
| `/login` | 用户登录 |
| `/auth/callback` | OAuth/OIDC 回调 |
| `/chat` | 对话工作区 |
| `/recent` | 最近会话 |
| `/knowledge-bases` | 知识库管理 |
| `/classrooms` | 教师班级管理、学生名单与课堂小测 |
| `/question-bank` | 教师、管理员查看分类题库，搜索题干、答案和解析 |
| `/admin/question-bank` | 管理后台题库入口，与教师端使用同一题库 |
| `/roll-call` | 教师随机点名：选择班级、本轮不重复抽取、查看点名记录 |
| `/activities` | 学生端课堂活动与已发布小测 |
| `/learn/knowledge` | 侧边栏“课程知识”：按章节阅读讲义；教师可预览课程题目 |
| `/learn/preview` | 课前预习：按四章正文小节查看郭宝龙授课视频，外链跳转到 B 站对应分集 |
| `/learn` | 学习实验室：信号与系统互动概念页 |
| `/learn/convolution` | 卷积的可视化实验 |
| `/learn/sampling` | 采样与混叠实验 |
| `/learn/fourier-series` | 傅里叶级数实验 |
| `/learn/first-order` | 一阶系统与时间常数实验 |
| `/learn/fourier-transform` | 矩形脉冲与 sinc 频谱实验 |
| `/learn/laplace` | 极点、ROC 与稳定性实验 |
| `/learn/second-order` | 二阶系统阻尼与超调实验 |
| `/learn/modulation` | AM 调制与边带实验 |
| `/learn/experiments` | 三次完整实验目录，共 12 项任务 |
| `/learn/python` | 学习工具中的 Python 编程资源；支持浏览器内运行、绘制波形和下载脚本 / Notebook |
| `/learn/experiments/workspace` | 原生 React 实验工作台（无 iframe）；支持 #course/L1、#task/L2-4，兼容原有记录与导出 |
| `/learn/experiments/guide` | 教师开课指南与参考结果，后端限制教师/管理员访问 |
| `/learn/experiments/{signal-basics,time-domain,frequency-domain,s-domain}` | 兼容旧链接，挂载对应的完整实验 |
| `/learn/quiz` | 按四章选择的 90 秒快问快答；按章展示学生最佳成绩，得分降序、同分用时升序 |
| `/learn/progress` | 账号学习记录、按知识点筛选的错题本与不限时重练 |
| `/learn/mastery` | 知识掌握情况、薄弱项与对应专题刷题入口 |
| `/learn/practice` | 专题题库；支持按薄弱项筛选、全部 / 未练 / 错题练习，以及每轮 10 / 20 / 全部题目 |
| `/learn/workbench` | 自定义信号、时间变换、组合运算与数值卷积 |
| `/settings/general` | 通用偏好 |
| `/settings/chat` | 对话偏好 |
| `/settings/account` | 账户与身份源 |
| `/settings/about` | 产品信息 |
| `/admin` | 管理后台首页 |
| `/admin/knowledge-bases` | 平台知识库 |
| `/admin/models` | 模型、路由和能力 |
| `/admin/upstreams` | 上游渠道 |
| `/admin/users` | 用户与账户 |
| `/desktop/tabs` | 桌面端壳 UI：标签栏 |

新增管理后台页面时，必须同时在 `features/admin/model/admin-sections.ts` 的 `ADMIN_SECTIONS` 中登记，且路由段、`ADMIN_SECTIONS` 的 `id` 与 `features/admin/components/sections/<section>/` 目录同名，否则 `pnpm check:arch` 会失败。

班级的“导入学生名单”支持直接上传教务系统导出的 `.xlsx` 点名册：自动查找“学号、姓名”表头，跳过标题、合并表头续行、空行和页脚，忽略序号、原班级、修读方式、考勤与总评等列。学号作为登录用户名，姓名作为显示名，新建账号加入当前选择的班级。新建学生账号（含单独创建与批量导入）的默认密码统一为 `student`，首次登录须修改。仍兼容 UTF-8 CSV；每次最多 200 人、文件不超过 1 MiB，已有账号及密码不会被覆盖。

教师可从侧边栏进入“随机点名”（`/roll-call`），选择自己的班级后抽取学生回答问题。同一轮按学生 ID 去重、随机且不重复抽取，全部点到后可重新开始。页面展示姓名、学号、待点人数和本轮点名记录；记录仅保留于当前页面，切换班级、刷新名单或重新开始时清空。学生账号不显示该入口，也不能通过直达 URL 加载点名名单。

教师在知识库页创建的知识库对其任教班级的学生自动可见，学生可以查看文件并在对话中检索；退出班级后失去访问权限。管理员的“教学知识库”列表同时展示平台内置库和教师库，教师库保持只读，由创建教师维护。已有教师库直接按现有班级关系生效，无需迁移或重新上传。

## API 契约

侧边栏的“课前预习”和学习实验室都可进入 `/learn/preview`。目录与课程知识的 52 个小节共用稳定 ID。预习页内嵌播放器，保留同节讲义和学生课堂活动入口。教师和管理员可在播放器下按班级查看当前名册的观看时长、完成率和未完成人员。

在仓库根目录执行 `node scripts/prepare-course-videos.mjs`，从 `.cache/course-video` 准备视频、封面、WebVTT 字幕和后端时长表。可传入已解压的课程包目录作为第一个参数。已有服务器媒体包时，直接把其中的 `course-videos` 放入 `apps/web/public/` 即可。媒体文件由部署方单独分发，详见[预习视频部署](../../deploy/course-videos.md)。

播放器每 10 秒及暂停、跳转、离开时向 `/api/v1/learning/lessons/{id}/video-progress` 同步已播放区间与位置。服务器按账号和小节合并重叠区间，达到 90% 记为完成。统计的是播放过的视频内容长度，倍速不改变判定，重复观看不重复累计。播放记录用于教学参考，无法证明学生始终在屏幕前。课堂活动答题成绩独立统计。

学习闭环 P0 已新增四实验助教、信号工作台、误区诊断与间隔复习。使用说明、API、数据兼容、验证和回滚见 [P0 交付记录](../../docs/LEARNING-P0-DELIVERY.zh-CN.md)。UI 与数值回归在 GitHub Actions 的 Web 任务执行。

学习记录目前覆盖快问快答和错题重练；每次作答单独保存，后端校验答案并按账号和作答 UUID 去重。最近作答展示 40 条，累计统计保留全部记录。答错后再答对的题目保留错题历史，并显示最近作答状态。未完成保存的请求暂存于当前标签页的 sessionStorage，按服务器与账号隔离，重新进入页面后补传。

专题题库覆盖知识掌握页的 52 个课程知识点和 28 个练习专题，每个题库至少 10 道不同题目。题目来自已有公开练习及变式，另在 `backend/internal/domain/learning/content/practice-supplements.json` 补充 33 道双语计算题；章节总结和附录按对应知识内容复用题目。进入题库使用 `/learn/practice?concept=lesson:ss-2-8` 或 `?concept=topic:time-constant`。GET `/api/v1/learning/practice-bank` 只返回题目与个人最近答题状态，POST `/api/v1/learning/practice-attempts` 在服务端判题并返回答案、解析。

专项记录复用课程练习存储，以独立版本 `topic-practice-v1` 隔离，直接反馈到所选知识点的掌握情况；不计入限时挑战排名或正式课堂成绩，也不向学生开放教师题库。相同原题通过不同练习入口作答时，在同一专题中只计作一道掌握证据。提交失败可在当前页面重试；保存成功的题目状态支持刷新后继续筛选未练题和错题。浏览器回归：`apps/web/scripts/learning-practice-smoke.mjs`，使用临时 SQLite 后端验证实际判题、保存、重试与掌握更新；环境参数与其他 smoke 脚本相同。

题目 ID、正确选项、知识点和关联实验由后端 `domain/learning` 提供；中英文题干和解析位于 `learning-labs.json`。改变题意或正确选项时必须使用新的题目 ID，避免旧学习记录被重新解释。

课前预习测直接复用课程知识中的预习题。教师在班级的“课堂活动”中选择 1–10 个小节，系统读取每节的预习题生成草稿；点击“发布”后，本班学生才能在 `/activities` 作答。学生的 `/learn/knowledge` 页面只展示讲义，旧的课程直接提交接口也会拒绝学生请求；教师和管理员保留课程题目的教学预览。课堂小测的题目、选项和答案在创建时保存快照，成绩与提交统计沿用班级课堂活动记录。

后端 HTTP DTO、JSON/校验标签和 Swagger annotation 是传输契约的唯一事实源。契约生成链路为：

```text
backend HTTP DTO / Swagger annotations
  -> backend/docs/{docs.go,swagger.json,swagger.yaml}
  -> packages/api-contract/src/types.generated.ts
  -> frontend shared/api and feature API adapters
```

生成文件由工具维护，禁止手工修改：

- `backend/docs/docs.go`
- `backend/docs/swagger.json`
- `backend/docs/swagger.yaml`
- `packages/api-contract/src/types.generated.ts`

变更路由、DTO、JSON 标签、校验标签、响应文档或 Swagger annotation 后，从仓库根目录执行：

```bash
pnpm api:generate
pnpm api:check
```

前端传输类型必须从 `@deeix/api-contract` 导入。表单草稿、未提交状态、视图模型和格式化结果属于前端模型，可以定义在对应 feature 中；不要复制生成字段，也不要用 `Required<>` 修补后端 requiredness。标准响应沿用生成契约中的 `errorMsg + data` envelope，错误解析统一读取 `errorMsg`。

对话消息的 `processTrace` 由后端产生，前端按职责展示为处理链路、思考链路和工具链路。模型能力 JSON 中的 `defaultOptions` 和 `optionControls` 负责默认参数与设置控件；用户输入最终仍由后端参数策略治理。

## 静态导出与配置

`next.config.ts` 的关键行为：

- `output: "export"`：构建结果写入 `apps/web/out`。
- `images.unoptimized: true`：保持静态导出，不依赖 Next.js 图片优化服务。
- `NEXT_PUBLIC_API_BASE_URL`：浏览器请求 API 的地址，会在构建时进入静态资源。

本地开发在 `apps/web/.env.local` 设置：

```env
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8080
```

分离部署时，必须在构建前设置正式 API 地址：

```bash
NEXT_PUBLIC_API_BASE_URL=https://api.example.com pnpm --filter @deeix/web build
```

`NEXT_PUBLIC_*` 变量会进入浏览器包，不放任何敏感信息。产品品牌和其他浏览器运行时配置由后端公开接口提供，因此修改品牌通常只需要更新后端配置并重启服务。

构建后的 `apps/web/out` 可以交给静态服务器或 Go 后端托管。静态服务器需要把无扩展名页面映射到对应的 `index.html`；使用 Go 服务时由 `server.frontend_dist_dir` 指向该目录。由于这是静态导出应用，不使用 `next start` 作为生产启动方式。

## 本地开发

以下命令从仓库根目录执行：

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local
pnpm dev:web
```

如果需要同时启动 Go API：

```bash
cp deploy/config.example.yaml config.yaml
pnpm dev
```

如果本机没有 PostgreSQL 和 Redis，可以启动完整本地依赖：

```bash
cd deploy && docker compose -f docker-compose.full.yml up -d
```

只启动前端时访问 `http://localhost:3000`。后端默认监听 `http://localhost:8080`。API 地址按“运行时覆盖（桌面端）→ `NEXT_PUBLIC_API_BASE_URL` → 页面 origin”的顺序解析；未设置构建变量且页面运行在本机回环地址的非 8080 端口时，自动指向同主机的 8080 端口。

从 `apps/web/` 目录工作时，等价命令是：

```bash
pnpm dev
pnpm check        # lint + typecheck + check:arch
pnpm lint
pnpm typecheck
pnpm check:arch
pnpm build
```

`pnpm install` 会同步资源；`predev` 和 `prebuild` 会检查版本并同步资源。需要手动同步时，可以使用：

```bash
pnpm --filter @deeix/web sync:assets
pnpm --filter @deeix/web sync:icons
pnpm --filter @deeix/web sync:pwa-assets
pnpm --filter @deeix/web sync:screenshot-worker
```

## 开发约束

- 路由文件保持薄，业务逻辑放在 `features/*` 或 `entities/*` 中。
- API 访问统一通过 `shared/api`（管理侧专属端点为 `features/admin/api`）完成；需要鉴权的请求一律走 `authedRequest` / `authedFetch`。
- 组件不直接调用请求函数：请求、加载/提交状态和 toast 放在 hook 中（`pnpm check:arch` 强制）。
- `unknown` 数据（API 响应、存储、事件、JSON）用 `shared/lib/type-guards.ts` 的守卫或 `instanceof` 收窄，字符串联合用 `as const` 数组 + `isOneOf`；不用 `as` 断言，库类型缺口确需断言时写 `// Type assertion: <原因>`（`pnpm check:arch` 强制，`components/animate-ui`、`components/reactbits` 豁免）。
- 功能显隐读取服务器能力声明（`useFeature` / `FeatureGate`）或管理员开关（`useFeaturePolicy`），不按 `isDesktopApp()` 判断；Tauri API 只在 `shared/platform/` 调用。
- 保持静态导出能力，不引入依赖常驻 Next.js Server、Server Action 或服务端 API Route 的实现。
- 除 API 定位等构建期常量外，不新增必须重新构建才能修改的品牌环境变量。
- 不在 React render 阶段读取 `window`、`document`、`getComputedStyle` 或本地存储；使用现有 store、effect 或明确的客户端边界，保持静态导出和 hydration 一致。
- Refresh token 在 Web 端只由后端写入 HttpOnly Cookie，桌面端存于系统 keychain；access token 只保存在前端内存中。
- 用户可见文案（含 `aria-label`）走 i18n；代码注释使用英文。
- 不在前端硬编码上游模型私有规则；模型参数以模型能力 JSON、用户配置和后端策略为准。
- 文件、知识库检索和消息轨迹只消费后端结构化状态，不在前端复制业务状态机。
- AI 生成 HTML 只能使用项目允许的安全标签、内联样式属性和 `shared/lib/html-visual-theme.ts` 白名单变量；主题变量变更时同步后端 prompt 并运行相关检查。
- 图标优先使用 `lucide-react`，新增复杂 UI 时复用现有 Dialog、Sheet、Table、Form、Tabs 和 Switch 组件风格。

## 提交前验证

从仓库根目录执行：

```bash
pnpm --filter @deeix/web check
pnpm api:check
```

涉及路由、依赖、静态导出或 Next.js 配置时，再执行：

```bash
pnpm --filter @deeix/web build
```

根目录的 `pnpm check`、`pnpm test`、`pnpm build` 和 `pnpm verify` 会通过 Turborepo 运行对应工作区任务。Biome 规则与例外见 [BIOME.md](./BIOME.md)。
