# 实验教学资料维护

学生与教师从实验首页或工作台进入：

- `/learn/experiments/student-guide`：学生实验指导书。
- `/learn/experiments/scoring`：逐题评分标准。

正文与下载文件统一存放于 `apps/web/public/learning/`，文件名前缀分别为 `lab-student-guide`、`lab-scoring-standard`。页面按 Markdown 二级标题分章，保留数学公式，并提供对应 Word、PDF 下载。两份材料的正文为中文；页面控件有中英文翻译。

实验名称以实验首页为准：L1 信号与时域系统、L2 频域分析与采样、L3 拉氏变换与系统设计。改名时同步当前工作台、后端报告和成绩导出、在线材料及下载文件；历史版本实验引擎保留原名称。

导出中心的实验报告按每项任务计入成绩的较高分已提交验收生成，同分取第一份。正文包含该试卷的题目、题图、学生回答和评分结果；选择题显示完整选项文字。教师评语结合答卷表现给出综合评价，不用可继续修改的练习记录代替正式提交。

更新评分标准时，以 `backend/internal/domain/labassessment/` 的题目、检查点、评分函数及应用层的重试规则为依据。特别核对每项 25 分、每实验 100 分，v5 检查点按空计分、每组择优，旧版整组判定，以及正式试卷整卷择优和数值容差。公开文件只包含操作要求与评分规则。不要把教师参考答案或当前学生试卷答案写入静态资源。

修改 Markdown 后，在安装有 Pandoc、Python 和 `python-docx` 的环境运行 `python scripts/build-lab-documents.py`，重新生成两份 Word。脚本使用原生 Word 数学公式，便于后续编辑。再用文档渲染工具或 LibreOffice 将同一份 Word 导出为同名 PDF，逐页检查公式、表格、分页和页码后，把 PDF 放回 `apps/web/public/learning/`。不要只更新在线正文而保留旧下载文件。

验收使用 `pnpm --filter @deeix/web check`、`pnpm --filter @deeix/web test`、`pnpm --filter @deeix/web build`。`apps/web/scripts/learning-lab-report-smoke.mjs` 包含两份材料的分章阅读、数学排版、下载内容及桌面/手机浅深色检查。临时脚本、渲染页和工具保存在 `.cache/`，不随项目发布。
