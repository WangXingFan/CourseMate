// Run after the web build. Go tests cover the real question access and grading rules.
import assert from "node:assert/strict";
import { mkdir, readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";

const { chromium } = createRequire(process.env.PLAYWRIGHT_PACKAGE_JSON)("playwright-core");
const root = resolve("apps/web/out");
const artifacts = resolve(".cache/lab-assessment-sequence-smoke");
await mkdir(artifacts, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    let path = resolve(root, `.${decodeURIComponent(new URL(req.url, "http://localhost").pathname)}`);
    if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    try { await stat(`${path}.html`); path += ".html"; }
    catch { if ((await stat(path)).isDirectory()) path = join(path, "index.html"); }
    res.setHeader("Content-Type", ({ ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" })[extname(path)] ?? "application/octet-stream");
    res.end(await readFile(path));
  } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
const now = new Date().toISOString();
const assignment = { id: "assessment", classroomId: "class", courseId: "L1", active: true, open: true, startsAt: now, deadline: null, version: "v1" };
const fields = [
  { id: "peakTime", label: "变换后峰值时刻", kind: "number", unit: "s", points: 7, options: [] },
  { id: "height", label: "变换后峰高", kind: "number", unit: "", points: 7, options: [] },
  { id: "C1", label: "选择变换规律", kind: "choice", unit: "", points: 6, options: [{ id: "a", label: "先缩放再平移" }, { id: "b", label: "幅度与时间无关" }] },
];
const paper = { taskId: "L1-1", title: "信号变换", prompt: "原信号支撑为 [0,3] s，峰值位于 (1 s,1)。", formula: "y(t)=2f(2t)", reference: [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 3, y: 0 }], fields };
const checkpoints = ["O1", "O2"].map((id, index) => ({ id, paper: { ...paper, fields: [fields[index]] }, answers: {}, passed: index === 0 }));
let started = false;
let focusLeaves = 0;
const focusPhases = [];
let submitted = false;
let explained = false;
let failSave = false;
let failSubmit = true;
const saved = new Map();
const requestedQuestions = [];
const submitRequests = [];
const errors = [];
const state = () => ({
  assignment, focusLeaves, focusLimit: 3, focusExceeded: focusLeaves > 3,
  total: submitted ? 20 : 0,
  tasks: [{ id: "L1-1", title: paper.title, status: submitted ? "graded" : "awaiting", explained, remaining: explained || focusLeaves > 3 ? 0 : 1, operations: 0, independent: submitted ? 14 : 0, concepts: submitted ? 6 : 0, total: submitted ? 20 : 0, checkpoints, corrections: [], attempts: started ? [{
    id: "attempt-1", cycle: 0, startedAt: now, submittedAt: submitted || focusLeaves > 3 ? now : null, disqualified: focusLeaves > 3,
    paper: submitted ? paper : { ...paper, prompt: "", formula: "", reference: [], fields: [] },
    questionIndex: saved.size, questionTotal: fields.length,
    answers: Object.fromEntries([...saved].map(([index, answer]) => [fields[index].id, answer])),
    result: submitted ? { score: 20, independent: 14, concepts: 6, fields: [] } : null,
  }] : [] }],
});
const user = { id: 2, publicID: "student", username: "2026001", displayName: "验收测试学生", role: "student", status: "active", locale: "zh-CN", timezone: "Asia/Shanghai", initialSecurityRequired: false, initialUsernameRequired: false, mustResetPassword: false, onboardingCompletedAt: now, appearancePreferences: "", profilePreferences: "", identityProviders: [], email: "", phone: "", passwordEnabled: true };
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  const context = await browser.newContext({ locale: "zh-CN", timezoneId: "Asia/Shanghai", viewport: { width: 1440, height: 960 }, reducedMotion: "reduce" });
  await context.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    let data = {};
    if (path.endsWith("/auth/refresh")) data = { accessToken: "qa-student", expiresIn: 3600, user };
    else if (path.endsWith("/me")) data = { user };
    else if (path.endsWith("/user/settings")) data = { settings: {} };
    else if (path.endsWith("/capabilities")) data = { features: { classrooms: true, knowledgeBases: true } };
    else if (path.endsWith("/branding")) data = { title: "CourseMate", shortName: "CourseMate" };
    else if (path.endsWith("/learning/virtual-lab/access")) data = { courses: { L1: true, L2: true, L3: true } };
    else if (path.endsWith("/learning/lab-assessments")) data = { items: [assignment] };
    else if (path.endsWith("/learning/lab-assessments/assessment")) data = state();
    else if (path.endsWith("/tasks/L1-1/explanations")) { explained = true; data = state(); }
    else if (path.endsWith("/tasks/L1-1/attempts")) { started = true; data = state(); }
    else if (path.endsWith("/tasks/L1-1/checkpoints/O2")) {
      checkpoints[1].passed = req.postDataJSON().answers.height === "2";
      data = state();
    }
    else if (/\/questions\/\d+$/.test(path)) {
      const index = Number(path.split("/").at(-1));
      assert.ok(index <= saved.size, "browser fetched a locked question");
      requestedQuestions.push(index);
      data = { index, total: fields.length, paper: { ...paper, fields: [fields[index]] }, answered: saved.has(index), answer: saved.get(index) ?? "" };
    } else if (path.endsWith("/questions")) {
      const body = req.postDataJSON();
      if (failSave) {
        failSave = false;
        await route.fulfill({ status: 400, json: { data: null, errorCode: "lab.invalid", errorMsg: "Invalid answer" } });
        return;
      }
      assert.ok(body.index <= saved.size);
      if (saved.has(body.index)) assert.equal(body.interaction, undefined);
      else {
        assert.deepEqual(Object.keys(body.interaction).sort(), ["inputCount", "inputSpanMs", "saveDelayMs", "untrusted", "webDriver"]);
        if (body.index === 0) assert.ok(body.interaction.inputCount > 0);
        if (body.index === 1) assert.equal(body.interaction.inputCount, 0, "restored draft counted as typing");
      }
      saved.set(body.index, body.answer);
      data = state();
    } else if (path.endsWith("/submit")) {
      const body = req.postDataJSON();
      assert.deepEqual(body.answers, {});
      assert.equal(saved.size, fields.length);
      submitRequests.push(body);
      submitted = true;
      if (failSubmit) {
        failSubmit = false;
        await route.fulfill({ status: 500, json: { data: null, errorMsg: "Submission response failed" } });
        return;
      }
      data = state();
    } else if (path.endsWith("/focus")) {
      const { phase } = req.postDataJSON();
      focusPhases.push(phase);
      if (phase === "leave") focusLeaves++;
      data = state();
    }
    else if (path.endsWith("/student/teaching-messages")) data = { items: [], unreadCount: 0 };
    await route.fulfill({ json: { errorMsg: "", data } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && /MISSING_MESSAGE|FORMATTING_ERROR|IntlError/.test(message.text())) errors.push(message.text()); });
  await page.goto(base);
  await page.evaluate(() => sessionStorage.setItem("lab:2:assessment:attempt-1", JSON.stringify({ peakTime: "0.75", height: "2" })));
  await page.goto(`${base}/learn/experiments/assessment#L1-1`);
  // Some classroom HTTP origins expose getRandomValues but not randomUUID.
  await page.evaluate(() => { Object.defineProperty(crypto, "randomUUID", { value: undefined }); });
  await page.getByRole("button", { name: "开始验收", exact: true }).click();
  const sequence = page.locator("[data-lab-assessment-sequence]");
  const input = sequence.getByRole("textbox");
  await input.waitFor();
  assert.equal(await input.count(), 1);
  assert.equal(await input.inputValue(), "0.75", "legacy draft was lost");
  assert.equal(await sequence.getByText("变换后峰高", { exact: true }).count(), 0);
  assert.equal(await sequence.getByText("选择变换规律", { exact: true }).count(), 0);
  assert.deepEqual([...new Set(requestedQuestions)], [0]);

  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 960 });
    await page.evaluate((value) => document.documentElement.classList.toggle("dark", value === "dark"), theme);
    await sequence.scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "horizontal overflow");
    await page.screenshot({ path: join(artifacts, `sequence-${width}-${theme}.png`), animations: "disabled" });
  }

  await input.fill("1");
  await sequence.getByRole("button", { name: "保存并继续下一题", exact: true }).click();
  await sequence.getByRole("textbox", { name: "变换后峰高", exact: true }).waitFor();
  assert.equal(await input.inputValue(), "2");
  assert.equal(await sequence.getByText("变换后峰值时刻", { exact: true }).count(), 0);
  await input.fill("3.5");
  await page.reload();
  await sequence.getByRole("textbox", { name: "变换后峰高", exact: true }).waitFor();
  assert.equal(await input.inputValue(), "3.5", "refresh discarded the current draft");
  assert.equal(saved.size, 1);

  failSave = true;
  await sequence.getByRole("button", { name: "保存并继续下一题", exact: true }).click();
  await page.locator('p[role="alert"]').waitFor();
  assert.equal(saved.size, 1, "failed save advanced progress");
  assert.equal(await input.inputValue(), "3.5");
  await sequence.getByRole("button", { name: "保存并继续下一题", exact: true }).click();
  await sequence.getByRole("combobox", { name: "选择变换规律", exact: true }).waitFor();
  await sequence.getByRole("button", { name: "保存并准备交卷", exact: true }).click();
  await sequence.getByRole("button", { name: "提交评分", exact: true }).waitFor();
  await sequence.getByRole("button", { name: "提交评分", exact: true }).click();
  await page.getByRole("alertdialog").waitFor();
  assert.equal(submitRequests.length, 0, "blank submission bypassed confirmation");
  await page.getByRole("button", { name: "返回", exact: true }).click();
  await sequence.getByRole("button", { name: "第 3 题 已答", exact: true }).click();
  await sequence.getByRole("combobox").selectOption("a");
  await sequence.getByRole("button", { name: "保存并准备交卷", exact: true }).click();
  await sequence.getByRole("button", { name: "提交评分", exact: true }).waitFor();

  await page.reload();
  await sequence.getByRole("button", { name: "提交评分", exact: true }).waitFor();
  assert.equal(await sequence.getByRole("textbox").count(), 0);
  await sequence.getByRole("button", { name: "第 1 题 已答", exact: true }).click();
  await input.waitFor();
  await input.fill("1.5");
  await sequence.getByRole("button", { name: "保存并继续下一题", exact: true }).click();
  await sequence.getByRole("textbox", { name: "变换后峰高", exact: true }).waitFor();
  assert.equal(saved.size, 3, "reviewing discarded later answers");
  assert.equal(await input.inputValue(), "3.5");
  await sequence.getByRole("button", { name: "第 3 题 已答", exact: true }).click();
  await sequence.getByRole("combobox").waitFor();
  await sequence.getByRole("button", { name: "保存并准备交卷", exact: true }).click();
  await sequence.getByRole("button", { name: "提交评分", exact: true }).click();
  await page.locator('p[role="alert"]').waitFor();
  const taskLink = page.getByRole("navigation", { name: "任务", exact: true }).locator('a[href="#L1-1"]');
  assert.doesNotMatch(await taskLink.innerText(), /已交卷|已完成/);
  await sequence.getByRole("button", { name: "提交评分", exact: true }).click();
  await page.getByRole("button", { name: "再验一次 · 换一组参数", exact: true }).waitFor();
  assert.match(await taskLink.innerText(), /已交卷 · 待补 O2/);
  const checkpoint = page.locator("details").filter({ hasText: "O2 · 未通过" });
  await checkpoint.locator("summary").click();
  await checkpoint.getByRole("textbox").fill("2");
  await checkpoint.getByRole("button", { name: "核对并记录" }).click();
  await taskLink.getByText("已完成", { exact: true }).waitFor();
  assert.equal(submitRequests.length, 2);
  assert.equal(submitRequests[0].requestId, submitRequests[1].requestId, "submission retry changed its request ID");
  assert.deepEqual([...saved], [[0, "1.5"], [1, "3.5"], [2, "a"]]);
  assignment.open = false;
  assignment.active = false;
  await page.reload();
  await page.getByText("当前不可提交", { exact: true }).waitFor();
  assert.match(await taskLink.innerText(), /已完成/);
  await page.getByRole("button", { name: "查看解析", exact: true }).click();
  await page.getByRole("alertdialog").waitFor();
  assert.equal(explained, false, "reading closed grades must not forfeit a retry");
  await page.getByRole("button", { name: "结束重试并查看解析", exact: true }).click();
  await page.getByText("解析已开放；本任务不能再新建验收。", { exact: true }).waitFor();
  assert.equal(explained, true);
  // Resume an active paper with two exits already counted across the assessment.
  assignment.open = assignment.active = true;
  submitted = explained = false;
  saved.clear();
  focusLeaves = 2;
  focusPhases.length = 0;
  await page.reload();
  await input.waitFor();
  for (const count of [3, 4]) {
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    const notice = page.getByRole("alertdialog");
    await notice.getByText(new RegExp(`累计离开页面 ${count} 次`)).waitFor();
    const returned = page.waitForResponse((response) => response.url().endsWith("/focus") && response.request().postDataJSON().phase === "return");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await returned;
    await notice.getByRole("button", { name: "返回", exact: true }).click();
    if (count === 3) await input.waitFor();
  }
  assert.deepEqual(focusPhases, ["leave", "return", "leave", "return"]);
  await page.reload();
  await page.getByText(/本实验总分记 0 分/).waitFor();
  assert.equal(await sequence.count(), 0);
  assert.ok(await page.getByRole("button", { name: /再验一次/ }).isDisabled());
  await page.screenshot({ path: join(artifacts, "exit-limit.png"), animations: "disabled" });
  assert.deepEqual(errors, []);
  console.log("Assessment sequence passed: locked content, one expanded question, legacy/current drafts, refresh, failure/retry, review edits, final submit, shared exit limit across reloads, 1440/390 light/dark.");
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
