# 信号与系统：历史学情与教学成效

本模块只使用《信号与系统》成绩与课程内容，没有吸收数字电路材料。

## 入口与权限

- 教师：数据分析 → 历史学情 / AI 教学成效。教师只能查询自己负责的历史班级和教学记录，管理员可查全站。
- 学生：学习中心 → 我的测量与实践；学生工作台也提供入口。历史学习通个人档案不向学生开放。
- 课程知识 → 课程图谱：知识、问题、能力、思政四类节点；教师可编辑节点、资源和关系，也可导入、导出 JSON。先修关系不能成环。

## 导入学习通成绩

导入器处理原始 XLSX 文件，不需要转换为 CSV。保留学号、姓名、来源 UID、学籍、作业和实验成绩、任务点、视频观看、进度和讨论记录。历史考核明细只展示和导出作业、实验，排除章节测试及考试；已导入旧快照也按此口径读取，无需重新导入。原始综合成绩及权重仅作来源参考，不重算。缺少学号的学生依然保留明细；仅在同一文件内姓名唯一时用于明细关联，不按姓名跨班合并账号。

历史学情提供任务均分折线、班级横向柱状图和已评分成绩分布。可按学期、班级、学生筛选，勾选多个班级叠加，也可点击“单独看”。默认选择前四个班级，可切换全部班级。作业和实验分开比较，指标可切换均分、提交占比、及格占比；任务顺序不是日历时间。班级均分按已评分份数加权，未评分不画成零分，原始综合成绩不参与这些图表。

在 `backend/` 下预览，不写入数据库：

```powershell
go run ./cmd/import-learning-history --source 'C:\Users\1\Desktop\信号与系统学习通成绩导出'
```

学期默认按作业/实验提交日期推断，可用 manifest 修正。导出时仍属当学期的班级默认不纳入已完成的历史基线；空班级跳过，“新建班级”保留为未归属参考。导入前应核对预览和实际教学安排。

manifest 用来源班级 ID（文件名倒数第二段）作为键：

```json
{
  "source-class-id": {
    "term": "2025秋",
    "status": "completed",
    "baseline": true
  }
}
```

每个条目也可用 `teacher` 指定已有教师用户名，覆盖命令行默认值。`status` 使用 `completed`、`ongoing`、`unassigned`。确认配置中的数据库后执行：

```powershell
$env:CONFIG_FILE = 'C:\absolute\path\config.yaml'
$env:COURSEMATE_IMPORT_PASSWORD = Get-Content 'C:\private\initial-password.txt' -Raw
go run ./cmd/import-learning-history --source 'C:\exports' --teacher teacher_username --manifest 'C:\private\manifest.json' --apply
Remove-Item Env:COURSEMATE_IMPORT_PASSWORD
```

新账号以学号作为用户名，使用运行时传入的统一初始密码，首次登录必须修改。已有学生账号必须同时匹配学号和姓名才关联，已有密码不会重置；姓名或角色冲突保留为待核对。按来源班级和学期替换快照，可重复执行；更换源文件、归属或修复账号身份后可重新导入。导入按班级事务提交，后续文件出错时，已完成班级仍保留，修正后重跑即可。

`--data-dir` 专用于独立本地模式的 `deeix.db`；已有系统请使用原配置文件，避免误建另一份数据库。导入器不打印学生密码；数据库诊断日志可能含身份信息，应与源文件一起私有保存。

## 本次资料口径

2026-12-02 的 23 份导出中，20 个往届教学班纳入默认基线：692 条选课记录、687 个去重身份。另有当前机器人班、未归属新建班级和一个空班级。作业 1—4 的已评分人数分别为 686、679、675、681，均分分别为 88.02、84.98、89.66、83.27。

待批阅属于已交，均分只计已评分记录；缺测不计零。历史任务表的分母是导出记录数，无法据此确定实际布置人数，提交占比仅描述导出数据。各班原权重不同，综合分不做统一口径的提升率计算。学习通时期已经使用 AI，跨届差异只能作为平台和教学变化参考，不能标为“无 AI 对照组”。原文件没有实际考试任务，系统不会补造考试数据。

## 同班测量与实践

教师按班级创建采样测量，创建时固定名单、阈值和 A/B 卷序。流程为：待发布 → 独立前测 → AI 辅助学习 → 独立后测 → 延迟测 → 结束。A→B / B→A 交错安排，延迟测用 C 卷，建议约一周后实施，报告使用实际提交间隔。试卷为 5 题、20 分，建议 8 分钟；A/B 按相同蓝图编制，尚未统计等值。

系统保留首次答卷、独立完成声明、客户端开始时间、服务器提交时间、教师评分依据和修订历史。教师可填写缺测原因。配对均分只取同一批前后测学生；延迟均分和对应后测均分使用三次都有效的子样本。已交但待评分单独计数。

独立作答依赖教学组织和学生声明；该模块不封锁其他浏览器、外部 AI 或本系统其他聊天页面。安排监考或统一独立测量条件后再解释结果。

学习证据包括本人尝试、AI 建议、采纳或质疑、独立核验、来源、外部工具和反馈。AI 核验使用 A1—A5 五项量规；工程实践使用 E1—E5 五项量规。未观察的维度留空，不以聊天次数换算能力。助教入口将当前尝试带入已有聊天功能，实际模型仍由系统已有配置提供。

三类实践模板为卷积预习、离散卷积与采样核验、通信滤波系统设计，均使用浏览器实验或 Python。教师可以指定学生，发布后固定内容、名单、截止时间和量规。学生提交自评；截止后按名单顺序分配同伴作品，教师最终评分保留修订历史。互评对象未提交时没有可评作品。

## 应用后需要持续收集

1. 同班首次前测、后测、延迟测及缺测原因，固定题目版本、卷序、评分规则和教学时间。
2. 学号与班级关联、原始参数和结果、本人尝试、AI 对话或证据位置、核验与修订过程、外部工具使用声明。
3. 自评、同伴互评、教师评分及依据；同一任务前后保持相同量规。A2 表用匿名编号替代身份列，但自由文本可能含个人信息，分享前需人工核对。
4. 学生反馈、同行听课、发现的问题、改进措施与后续结果，以及资源标题、地址和来源。
5. 同类批改任务的实际份数与人工用时。AI 备课、出题和评阅记录由教师填写；本模块没有自动计时，也不会把人工记录当作自动监测值。

学期报告可配置课程权重和达成阈值，显式锁定后不能改变规则，仍可补充资源与教学记录。默认建议权重为课堂 10%、作业订正 15%、实验验收 20%、工程解释 10%、AI 核验 5%、期末独立考核 40%，保存前按实际已公布方案调整。报告支持 XLSX 导出。

## 后续服务器同步

Docker 镜像包含功能代码和 `/app/import-learning-history` 工具，学生数据保存在数据库卷中，**拉取镜像不会自动带上本地数据**。不要把真实学生数据或初始密码提交进 Git 或烘焙进公共镜像。

推荐上传 `history-import.tar.gz` 到服务器的 Compose 部署目录。包内只有 `history/source/`、`history/manifest.json` 和说明文档；也可以直接上传迁移包中的 `source/` 和 `manifest.json`。导入时指定服务器已有教师的登录用户名，不是教师显示姓名。本地 `teacher_demo` 不会随镜像自动创建。

以下命令在服务器的 Compose 部署目录使用 Bash 执行，服务名使用本仓库默认的 `app`。如果日常启动用 `docker compose -f 自定义文件.yml`，以下命令也加同样的 `-f` 参数。先按现有数据库方案备份，然后更新镜像并启动，以完成新表迁移：

```bash
docker compose pull app
docker compose up -d app
docker compose logs --tail=50 app
```

默认镜像为 `ghcr.io/wangxingfan/coursemate:latest`。如果部署通过 `COURSEMATE_IMAGE` 固定了旧版本，先将其改为本次已发布的 `sha-完整提交号` 或 `latest`。

解压、复制文件并预览（此时不写库）：

```bash
tar -xzf history-import.tar.gz
docker compose exec -T app mkdir -p /app/data/history-source
docker compose cp ./history/source/. app:/app/data/history-source/
docker compose cp ./history/manifest.json app:/app/data/history-manifest.json
docker compose exec -T app /app/import-learning-history \
  --source /app/data/history-source --manifest /app/data/history-manifest.json
```

预览应显示 `applied: false`、`baselineEnrollments: 692`、`baselinePeople: 687`。随后执行正式导入，将 `YOUR_EXISTING_TEACHER_USERNAME` 换成服务器上已有的教师用户名。密码提示处输入本地 `initial-password.txt` 中的密码，或另设满足系统密码策略的学生初始密码。这样既适用于 SQLite，也适用于 PostgreSQL，不需要覆盖服务器原数据库：

```bash
read -rsp 'Initial student password: ' COURSEMATE_IMPORT_PASSWORD; echo
export COURSEMATE_IMPORT_PASSWORD
docker compose exec -T -e COURSEMATE_IMPORT_PASSWORD app /app/import-learning-history \
  --source /app/data/history-source --manifest /app/data/history-manifest.json \
  --teacher YOUR_EXISTING_TEACHER_USERNAME --apply
unset COURSEMATE_IMPORT_PASSWORD
```

导入完成后用对应教师账号打开“数据分析 → 历史学情”。默认基线应为 20 班、692 条选课记录、687 个去重身份；关闭基线筛选后为 22 个非空班级、895 条记录。新建账号数取决于服务器已有账号，可能与本地不同；重复导入不会重复叠加成绩，也不会重置已有账号密码。

如果 manifest 中含 `teacher`，先改成服务器教师账号或删除该字段。本次迁移包没有固定教师字段，可直接使用 `--teacher`。若要完整搬迁本地的测量、评分及账号，须迁移整个数据库及相关存储；这与只导入学习通历史成绩是两项不同操作。
