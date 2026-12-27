// Run after the web build. API fixtures exercise report UI; Go tests cover persistence and permissions.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdir, readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { createVirtualLabEngine } from "../public/vendor/signal-lab/core.mjs";

const { chromium } = createRequire(process.env.PLAYWRIGHT_PACKAGE_JSON)("playwright-core");
const root = resolve("apps/web/out"), artifacts = resolve(".cache/lab-report-smoke");
await mkdir(artifacts, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    let path = resolve(root, `.${decodeURIComponent(new URL(req.url, "http://localhost").pathname)}`);
    if (!path.startsWith(root + sep) && path !== root) { res.writeHead(403).end(); return; }
    try { await stat(`${path}.html`); path += ".html"; }
    catch { if ((await stat(path)).isDirectory()) path = join(path, "index.html"); }
    res.setHeader("Content-Type", ({ ".html": "text/html", ".txt": "text/x-component", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" })[extname(path)] ?? "application/octet-stream");
    res.end(await readFile(path));
  } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`, now = new Date().toISOString();
let role = "student", setting = "", fail = false, calls = 0, joined = true;
const reports = [], errors = [], engine = createVirtualLabEngine();
const exportZip = Buffer.from("PK-report-browser-fixture");
let progressID, completedPDFs = 2, exportReady = false, polls = 0, downloads = 0, exportStarts = 0;
const gatewayPage = "<!DOCTYPE html><html><title>504: Gateway time-out</title></html>";
const identity = (snapshot) => {
  const document = JSON.parse(snapshot.document);
  delete document.createdAt; delete document.updatedAt;
  return JSON.stringify({ ...snapshot, document });
};
engine.records.data.student = { name: "报告测试学生", number: "2026001", classroom: "测试班级" };
engine.records.data.tasks["L1-1"].analysis = "由观测数据可见：压缩后支撑区间缩小。";
engine.records.trial("L1-1", engine.scene("L1-1", engine.defaults("L1-1")), null);
let document = JSON.stringify(engine.records.data);
const classroom = { id: "class-a", name: "测试班级", teacherName: "测试教师", experiments: { L1: true, L2: true, L3: true }, studentCount: 1, createdAt: now };
const teacherAssignment = { id: "teacher-lab", courseId: "L1", classroomId: "class-a", open: false, active: false, startsAt: now, deadline: null, version: "v1" };
const teacherPaper = { taskId: "L1-1", title: "信号变换验收", prompt: "输入信号的周期读数。", formula: "", reference: [], fields: [{ id: "period", label: "周期读数", unit: "s", kind: "number", points: 20, options: [] }] };
const teacherResult = (answer = "") => ({ score: answer === "2" ? 20 : 0, independent: answer === "2" ? 20 : 0, concepts: 0, fields: [{ id: "period", submitted: answer, correct: answer === "2", points: answer === "2" ? 20 : 0, maximum: 20, expected: "2", explanation: "周期为 2 s。" }] });
const teacherTrials = [], focusRequests = [];
const user = () => ({ id: role === "student" ? 1 : 10, publicID: role, username: "2026001", displayName: "报告测试学生", role, status: "active", locale: "zh-CN", timezone: "Asia/Shanghai", initialSecurityRequired: false, initialUsernameRequired: false, mustResetPassword: false, onboardingCompletedAt: now, appearancePreferences: "", profilePreferences: "", identityProviders: [], email: "", phone: "", passwordEnabled: true });
let browser, page;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  const context = await browser.newContext({ locale: "zh-CN", timezoneId: "Asia/Shanghai", viewport: { width: 1440, height: 960 } });
  await context.route("**/api/v1/**", async (route) => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    if (path.endsWith("/focus")) focusRequests.push(path);
    let data = { total: 0, results: [], models: [], groups: [], conversations: [], knowledgeBases: [], settings: {} };
    if (path.endsWith("/auth/refresh")) data = { accessToken: `qa-${role}`, expiresIn: 3600, user: user() };
    else if (path.endsWith("/me")) data = { user: user() };
    else if (path.endsWith("/user/settings")) data = { settings: {} };
    else if (path.endsWith("/capabilities")) data = { features: { classrooms: true, knowledgeBases: true } };
    else if (path.endsWith("/branding")) data = { title: "CourseMate", shortName: "CourseMate" };
    else if (path.endsWith("/classrooms")) data = { classrooms: [classroom] };
    else if (path.endsWith("/classrooms/class-a/students")) data = { students: [{ id: "student", username: "2026001", displayName: "报告测试学生", joinedAt: now }] };
    else if (path.endsWith("/export-profile")) data = { academicTerm: "", courseCode: "", courseName: "信号与系统", teacherName: "测试教师", college: "", teachingLocation: "A301" };
    else if (path.endsWith("/homeworks")) data = { items: [], serverTime: now };
    else if (path.endsWith("/performance/records") || path.endsWith("/grade-records")) data = { records: [] };
    else if (path.endsWith("/classrooms/class-a/exports")) {
      exportStarts++;
      assert.equal(req.postDataJSON().kind, "reports");
      assert.equal(req.postDataJSON().courseID, "L2");
      assert.equal(req.postDataJSON().filenameTemplate, "{学号}_{姓名}_{实验}");
      assert.equal(req.postDataJSON().async, true);
      if (progressID) {
        assert.notEqual(req.postDataJSON().progressId, progressID);
        await route.fulfill({ status: 504, contentType: "text/html", body: gatewayPage });
        return;
      }
      progressID = req.postDataJSON().progressId;
      assert.ok(progressID);
      await route.fulfill({ status: 202 });
      return;
    }
    else if (path.endsWith(`/classrooms/class-a/exports/${progressID}/progress`)) {
      if (++polls === 2) {
        await route.fulfill({ status: 504, contentType: "text/html", body: gatewayPage });
        return;
      }
      data = { completed: completedPDFs, total: 5, status: exportReady ? "ready" : "running" };
    }
    else if (path.endsWith(`/classrooms/class-a/exports/${progressID}/download`)) {
      assert.ok(exportReady);
      downloads++;
      await route.fulfill({ contentType: "application/zip", body: exportZip });
      return;
    }
    else if (path.endsWith("/student/quizzes")) {
      if (!joined) { await route.fulfill({ status: 403, json: { errorCode: "classroom.not_joined", errorMsg: "not joined", data: null } }); return; }
      data = { classroom, quizzes: [] };
    }
    else if (path.endsWith("/learning/lab-assessments")) data = { items: joined ? [{ id: "graded-lab", courseId: "L1", classroomId: "class-a", active: false, open: false, startsAt: now, version: "v1" }] : [] };
    else if (path.endsWith("/learning/lab-assessments/graded-lab")) data = { assignment: { id: "graded-lab", courseId: "L1" }, total: 88.5, tasks: [1, 2, 3, 4].map(i => ({ id: `L1-${i}`, attempts: [{ submittedAt: now, result: { score: 20 } }], checkpoints: [], corrections: [] })) };
    else if (path.endsWith("/lab-assessments/teacher-lab/report")) data = { assignment: teacherAssignment, students: [] };
    else if (path.endsWith("/lab-assessments/teacher-lab/preview")) {
      assert.equal(url.searchParams.get("task"), "L1-1");
      if (req.method() === "POST") {
        teacherTrials.push(req.postDataJSON());
        data = teacherResult(req.postDataJSON().answers.period);
      } else data = { paper: teacherPaper, result: teacherResult() };
    }
    else if (path.endsWith("/lab-assessments")) data = { items: [teacherAssignment] };
    else if (path.endsWith("/learning/virtual-lab/access")) data = { courses: joined ? classroom.experiments : { L1: false, L2: false, L3: false } };
    else if (path.endsWith("/learning/virtual-lab")) {
      if (req.method() === "PUT") document = req.postDataJSON().document;
      data = { accountId: 1, document, revision: 1, updatedAt: now };
    } else if (path.endsWith("/learning/lab-reports") && req.method() === "POST") {
      calls++;
      const snapshot = req.postDataJSON();
      assert.ok(snapshot.content.includes("由观测数据可见"));
      assert.ok(JSON.parse(snapshot.charts)[0].figures[0].plots.length);
      let report = reports.find((item) => identity(item.snapshot) === identity(snapshot));
      if (!report) {
        report = { id: `report-${reports.length + 1}`, courseId: "L1", classroomId: "class-a", studentName: "报告测试学生", studentNumber: "2026001", project: snapshot.options.project, status: "pending", failure: "", comment: "", aiComment: "", teacherEdited: false, revision: 1, createdAt: now, updatedAt: now, snapshot };
        reports.push(report);
      }
      if (report.status !== "ready") {
        report.failure = !setting ? "not_configured" : fail ? "generation_failed" : "";
        report.status = report.failure ? "failed" : "ready";
        report.comment = report.aiComment = report.failure ? "" : "观测记录清晰，建议结合支撑区间说明尺度变化，并补充误差来源。";
      }
      data = report;
    } else if (path.endsWith("/lab-reports")) data = { items: reports.map(({ snapshot, ...item }) => item) };
    else if (path.includes("/lab-reports/")) {
      const report = reports.find((item) => path.includes(item.id));
      assert.ok(report);
      if (req.method() === "PATCH") {
        assert.equal(req.postDataJSON().revision, report.revision);
        report.comment = req.postDataJSON().comment; report.teacherEdited = true; report.revision++;
      }
      data = report;
    } else if (path.endsWith("/admin/settings/chat")) data = [{ namespace: "chat", key: "lab_report_review_model", value: setting }];
    else if (path.endsWith("/admin/settings") && req.method() === "PATCH") { setting = req.postDataJSON().items[0].value; data = {}; }
    else if (path.endsWith("/admin/llm/settings")) data = [];
    else if (path.endsWith("/admin/llm/models")) data = { total: 0, page: 1, pageSize: 100, results: url.searchParams.get("only_active") === "true" ? [{ id: 1, platformModelName: "review-model", status: "active" }] : [] };
    await route.fulfill({ json: { errorMsg: "", data } });
  });
  page = await context.newPage(); page.setDefaultTimeout(15000);
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => { if (msg.type() === "error" && /MISSING_MESSAGE|FORMATTING_ERROR|IntlError/.test(msg.text())) errors.push(msg.text()); });
  async function screenshots(name) {
    for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((value) => { document.documentElement.classList.toggle("dark", value === "dark"); }, theme);
      await page.getByRole("dialog").evaluate(async (element) => {
        element.scrollTop = 0;
        await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {})));
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: page overflow`);
      assert.ok(await page.getByRole("dialog").evaluate((element) => element.scrollWidth <= element.clientWidth + 1), `${name}: dialog overflow`);
      await page.screenshot({ path: join(artifacts, `${name}-${width}-${theme}.png`) });
    }
    await page.setViewportSize({ width: 1440, height: 960 });
  }
  async function preview() {
    const url = `${base}/learn/experiments/workspace#records/L1`;
    if (page.url() === url) await page.reload();
    else await page.goto(url);
    await page.locator('[data-action="print"]').click();
    await page.locator("#report-major").fill("机器人工程");
    await page.locator("#report-location").fill("A301");
    await page.getByRole("button", { name: "生成报告 / 打印 PDF", exact: true }).click();
    await page.getByRole("heading", { name: "实验报告预览", exact: true }).waitFor();
  }
  await preview();
  await page.getByText("管理员尚未配置实验报告评阅模型，可先导出无评语报告。", { exact: true }).waitFor();
  assert.equal(await page.locator("[data-report-preview] [data-report-grade]").textContent(), "88.50 / 100");
  assert.equal(await page.getByRole("button", { name: "无评语打印 / 保存 PDF", exact: true }).isEnabled(), true);
  setting = "review-model"; fail = true;
  await page.getByRole("button", { name: "重新生成评语", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "报告评阅失败" }).waitFor();
  fail = false;
  await page.getByRole("button", { name: "重新生成评语", exact: true }).click();
  await page.getByRole("button", { name: "打印 / 保存 PDF", exact: true }).waitFor();
  assert.equal(reports.length, 1); assert.equal(calls, 3);
  await screenshots("student-preview");
  await page.evaluate(() => { window.print = () => {}; });
  await page.getByRole("button", { name: "打印 / 保存 PDF", exact: true }).click();
  await page.locator("#print-report").waitFor({ state: "attached" });
  assert.equal(await page.locator("#print-report [data-report-grade]").textContent(), "88.50 / 100");
  assert.match(await page.locator("#print-report").textContent(), /教师评语[\s\S]*观测记录清晰/);
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  role = "teacher";
  await page.goto(`${base}/learn/experiments`);
  await page.getByRole("button", { name: "提交情况与成绩", exact: true }).click();
  await page.getByRole("button", { name: "任务 1 试做", exact: true }).click();
  const teacherPreview = page.locator("[data-teacher-assessment-preview]");
  await teacherPreview.getByRole("heading", { name: "试做验收 · 信号变换验收", exact: true }).waitFor();
  await teacherPreview.getByRole("button", { name: "提交评分", exact: true }).click();
  await page.getByRole("alertdialog").getByText(/试做不限次数，不计入班级成绩/).waitFor();
  await page.getByRole("button", { name: "返回", exact: true }).click();
  for (const answer of ["0", "2", "0"]) {
    await teacherPreview.getByLabel("周期读数", { exact: true }).fill(answer);
    await teacherPreview.getByRole("button", { name: "提交评分", exact: true }).click();
    await teacherPreview.locator("[data-teacher-preview-result]").getByText(`本次试做：${answer === "2" ? 20 : 0}/20 分`, { exact: true }).waitFor();
  }
  assert.equal(teacherTrials.length, 3);
  await page.evaluate(() => { for (let i = 0; i < 4; i++) { window.dispatchEvent(new Event("blur")); window.dispatchEvent(new Event("focus")); } });
  await teacherPreview.getByLabel("周期读数", { exact: true }).fill("2");
  await teacherPreview.getByRole("button", { name: "提交评分", exact: true }).click();
  await teacherPreview.locator("[data-teacher-preview-result]").getByText("本次试做：20/20 分", { exact: true }).waitFor();
  assert.equal(teacherTrials.length, 4);
  assert.deepEqual(focusRequests, []);
  assert.equal(await page.getByRole("alertdialog").count(), 0);
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate((value) => document.documentElement.classList.toggle("dark", value === "dark"), theme);
    await teacherPreview.scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: join(artifacts, `teacher-assessment-${width}-${theme}.png`), animations: "disabled" });
  }
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByRole("button", { name: "查看与评阅", exact: true }).click();
  await page.locator("#teacher-report-comment").fill("教师确认：请在结论中注明实验参数。");
  await page.getByRole("button", { name: "保存评语", exact: true }).click();
  await page.getByRole("status").filter({ hasText: "已保存教师评语" }).waitFor();
  await screenshots("teacher-comment");
  role = "student"; await preview();
  await page.getByRole("button", { name: "打印 / 保存 PDF", exact: true }).waitFor();
  assert.equal(reports.length, 1, "unchanged report must reuse the teacher-edited snapshot");
  assert.match(await page.locator("[data-report-preview]").textContent(), /教师评语[\s\S]*教师确认/);
  joined = false; await preview();
  await page.getByRole("button", { name: "打印 / 保存 PDF", exact: true }).waitFor();
  assert.equal(reports.length, 2, "students without a classroom can still create personal reports");
  assert.equal(await page.locator("[data-report-preview] [data-report-grade]").textContent(), "—");
  role = "teacher";
  await page.goto(`${base}/exports`);
  await page.getByRole("tab", { name: "学生报告", exact: true }).click();
  const exportSection = page.locator('section[aria-labelledby="export-reports"]');
  const exportButton = exportSection.getByRole("button", { name: "打包下载 PDF", exact: true });
  await exportSection.getByRole("combobox").selectOption("L2");
  await exportSection.getByRole("textbox").fill("{学号}_{姓名}_{实验}");
  await exportButton.click();
  await page.getByText(/正在后台导出，可切换页面/).waitFor();
  assert.ok(await exportSection.getByRole("button", { name: "正在生成" }).isDisabled());
  const bar = page.getByRole("progressbar", { name: "正在生成学生实验报告" });
  await page.getByRole("status").filter({ hasText: "已生成 2 / 5 份" }).waitFor();
  await page.getByRole("status").filter({ hasText: "40%" }).waitFor();
  assert.equal(await bar.getAttribute("aria-valuenow"), "2");
  assert.equal(await bar.getAttribute("aria-valuemax"), "5");
  await page.getByText(/已用时 00:0[1-9]/).waitFor();
  await page.getByRole("tab", { name: "综合成绩", exact: true }).click();
  await bar.waitFor();
  await page.getByRole("tab", { name: "学生报告", exact: true }).click();
  assert.equal(await exportSection.getByRole("combobox").inputValue(), "L2");
  assert.equal(await exportSection.getByRole("textbox").inputValue(), "{学号}_{姓名}_{实验}");
  await page.locator('a[href="/learn"]').first().click();
  await page.waitForURL(`${base}/learn`);
  completedPDFs = 3;
  await page.getByRole("status").filter({ hasText: "已生成 3 / 5 份" }).waitFor();
  assert.equal(await bar.getAttribute("aria-valuenow"), "3", "polling stopped after leaving the export center");
  await page.locator('a[href="/exports"]').first().click();
  await page.waitForURL(`${base}/exports`);
  assert.equal(await exportSection.getByRole("combobox").inputValue(), "L2");
  assert.equal(await exportSection.getByRole("textbox").inputValue(), "{学号}_{姓名}_{实验}");
  assert.ok(await exportSection.getByRole("button", { name: "正在生成" }).isDisabled());
  assert.equal(exportStarts, 1, "returning to the export center started another task");
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate((value) => document.documentElement.classList.toggle("dark", value === "dark"), theme);
    await exportSection.scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: join(artifacts, `export-pending-${width}-${theme}.png`), animations: "disabled" });
  }
  completedPDFs = 5;
  await page.getByRole("progressbar", { name: "正在打包实验报告 PDF" }).waitFor();
  assert.equal(downloads, 0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('a[href="/learn"]').first().click();
  await page.waitForURL(`${base}/learn`);
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate((value) => document.documentElement.classList.toggle("dark", value === "dark"), theme);
    await page.getByRole("progressbar", { name: "正在打包实验报告 PDF" }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: join(artifacts, `export-background-${width}-${theme}.png`), animations: "disabled" });
  }
  const downloading = Promise.all([
    page.waitForEvent("download"),
    page.getByText("学生实验报告已打包，已开始下载。").waitFor(),
  ]);
  exportReady = true;
  const [download] = await downloading;
  assert.equal(downloads, 1);
  assert.ok(download.suggestedFilename().endsWith(".zip"));
  assert.ok(download.suggestedFilename().includes("实验二"));
  assert.deepEqual(await readFile(await download.path()), exportZip);
  assert.equal(new URL(page.url()).pathname, "/learn", "completion navigated away from the current page");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('a[href="/exports"]').first().click();
  await page.waitForURL(`${base}/exports`);
  await page.getByRole("tab", { name: "学生报告", exact: true }).click();
  await exportSection.getByRole("combobox").selectOption("L2");
  await exportSection.getByRole("textbox").fill("{学号}_{姓名}_{实验}");
  await exportButton.click();
  await page.getByText("学生实验报告导出失败").waitFor();
  await page.getByText("网关等待服务器响应超时，请稍后重试。").waitFor();
  assert.equal(await page.getByText(/<!DOCTYPE html>/i).count(), 0);
  assert.ok(await exportButton.isEnabled());
  assert.equal(await page.getByRole("progressbar").count(), 0);
  reports.push({ ...reports[0], id: "export-report", project: "导出中心实验报告", teacherEdited: false, revision: 1, snapshot: { source: "export", courseId: "L1", locale: "zh-CN", document: "", content: "广东东软学院\n学生实验报告\n实验课程名称：信号与系统\n导出中心冻结的实验记录与正式验收结果", charts: "[]", images: [], options: { project: "导出中心实验报告", classroom: classroom.name } } });
  await page.goto(`${base}/learn/experiments`);
  await page.getByRole("button", { name: "查看与评阅", exact: true }).last().click();
  await page.getByText("广东东软学院", { exact: false }).waitFor();
  assert.match(await page.getByRole("article").textContent(), /冻结的实验记录与正式验收结果/);
  await page.locator("#teacher-report-comment").fill("导出评语确认：补充误差分析。");
  await page.getByRole("button", { name: "保存评语", exact: true }).click();
  await page.getByRole("status").filter({ hasText: "已保存教师评语" }).waitFor();
  assert.equal(reports.at(-1).comment, "导出评语确认：补充误差分析。");
  await screenshots("teacher-export-comment");
  role = "superadmin"; setting = "";
  await page.goto(`${base}/admin/models`);
  await page.getByRole("button", { name: "实验报告评阅模型", exact: true }).click();
  await page.locator("#report-review-model").selectOption("review-model");
  await page.getByRole("button", { name: "保存评阅模型", exact: true }).click();
  await page.getByText("评阅模型已保存", { exact: true }).waitFor();
  assert.equal(setting, "review-model");
  await screenshots("admin-model");
  role = "student";
  await page.goto(`${base}/learn/experiments`);
  await page.getByRole("link", { name: "学生实验指导书", exact: true }).click();
  for (const [kind, title, basename] of [["student", "学生实验指导书", "lab-student-guide"], ["scoring", "实验评分标准", "lab-scoring-standard"]]) {
    if (kind === "scoring") await page.getByRole("link", { name: title, exact: true }).click();
    await page.locator(`[data-lab-material="${kind}"]`).waitFor();
    const chapter = page.getByLabel("选择章节", { exact: true });
    for (const value of ["1", "2", "3"]) {
      await chapter.selectOption(value);
      await page.getByRole("heading", { name: new RegExp(`L${value}-4`) }).waitFor();
      assert.equal(await page.locator(".katex-error").count(), 0);
    }
    await chapter.selectOption("1");
    for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((value) => document.documentElement.classList.toggle("dark", value === "dark"), theme);
      await page.getByRole("heading", { name: title, exact: true }).scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${kind}: material page overflow`);
      await page.screenshot({ path: join(artifacts, `material-${kind}-${width}-${theme}.png`), animations: "disabled" });
    }
    for (const [label, ext] of [["下载 PDF", "pdf"], ["下载 Word", "docx"]]) {
      const pending = page.waitForEvent("download");
      await page.getByRole("link", { name: label, exact: true }).click();
      const file = await pending;
      assert.deepEqual(await readFile(await file.path()), await readFile(resolve(`apps/web/public/learning/${basename}.${ext}`)));
    }
  }
  assert.deepEqual(errors, []);
  console.log("Report UI passed: teacher assessment trials without attempt or focus limits, failure/retry, full snapshot, teacher edit/reexport, background export across page navigation with preserved selections and automatic download, model setting, lab materials and downloads, 1440/390 light/dark.");
} catch (error) {
  if (page) { await page.screenshot({ path: join(artifacts, "failure.png") }).catch(() => {}); console.error(errors, (await page.locator("body").innerText()).slice(-5000)); }
  throw error;
} finally { if (browser) await browser.close(); server.close(); }
