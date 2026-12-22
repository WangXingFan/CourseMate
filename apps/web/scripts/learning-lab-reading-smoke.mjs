// Run after the web build with PLAYWRIGHT_PACKAGE_JSON and optionally VIRTUAL_LAB_BASE_URL.
// Mock API data exercises reading and submission without changing real student attempts.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdir, readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

const { chromium } = createRequire(process.env.PLAYWRIGHT_PACKAGE_JSON)("playwright-core");
const root = resolve("apps/web/out"), artifacts = resolve(".cache/l3-reading-smoke");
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
const external = process.env.VIRTUAL_LAB_BASE_URL?.replace(/\/$/, "");
if (!external) await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = external || `http://127.0.0.1:${server.address().port}`;
const now = new Date().toISOString();
const assignment = { id: "readings", classroomId: "class", courseId: "L3", active: true, open: true, startsAt: now, deadline: null };
const field = (id, label, unit = "") => ({ id, label, unit, kind: "number", options: [] });
const fixtures = [
  { id: "L3-2", title: "一阶系统响应", prompt: "y′+0.5y=1.5u(t)，y(0⁻)=0.25。", fields: [field("y1", "y(1)"), field("t90", "零状态 t90", "s")] },
  { id: "L3-3", title: "心电陷波零极点", prompt: "中心 f₀=45 Hz，α=5 s⁻¹。正虚部对应频率按 Hz 填写，与工作台一致。", fields: [field("zeroImag", "零点正虚部对应频率", "Hz"), field("poleImag", "极点正虚部对应频率", "Hz")] },
  { id: "L3-4", title: "最短达标脉宽", prompt: "y′+y=u(t)−u(t−T)，零初值。峰值要求至少 0.70，步长 0.01 s。", fields: [field("lower", "临界脉宽（近似读数）", "s"), field("grid", "最短可选脉宽", "s"), field("peak", "该最短方案的峰值"), { id: "previous", label: "前一格是否达标？", unit: "", kind: "choice", options: [{ id: "no", label: "不达标" }, { id: "yes", label: "达标" }] }] },
];
const saved = new Map(fixtures.map((item) => [item.id, new Map()]));
const state = () => ({ assignment, tasks: fixtures.map((item) => ({
  id: item.id, title: item.title, status: "awaiting", explained: false, remaining: 1, checkpoints: [], corrections: [],
  attempts: [{ id: item.id, startedAt: now, submittedAt: null, answers: Object.fromEntries([...saved.get(item.id)].map(([i, answer]) => [item.fields[i].id, answer])), questionIndex: saved.get(item.id).size, questionTotal: item.fields.length, paper: { taskId: item.id, title: item.title, prompt: "", formula: "", reference: [], fields: [] } }],
})) });
const points = (value) => Array.from({ length: 501 }, (_, i) => ({ x: i / 100, y: value(i / 100) }));
const user = { id: 2, publicID: "student", username: "readings", displayName: "读数测试学生", role: "student", status: "active", locale: "zh-CN", timezone: "Asia/Shanghai", initialSecurityRequired: false, initialUsernameRequired: false, mustResetPassword: false, onboardingCompletedAt: now, identityProviders: [], passwordEnabled: true };
const errors = [];
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  const context = await browser.newContext({ locale: "zh-CN", timezoneId: "Asia/Shanghai", viewport: { width: 1440, height: 960 }, reducedMotion: "reduce" });
  await context.route("**/api/v1/**", async (route) => {
    const req = route.request(), path = new URL(req.url()).pathname;
    let data = {};
    if (path.endsWith("/auth/refresh")) data = { accessToken: "reading-test", user };
    else if (path.endsWith("/me")) data = { user };
    else if (path.endsWith("/branding")) data = { title: "CourseMate", shortName: "CourseMate" };
    else if (path.endsWith("/user/settings")) data = { settings: {} };
    else if (path.endsWith("/capabilities")) data = { features: { classrooms: true, knowledgeBases: true } };
    else if (path.endsWith("/learning/virtual-lab/access")) data = { courses: { L1: true, L2: true, L3: true } };
    else if (path.endsWith("/learning/lab-assessments")) data = { items: [assignment] };
    else if (path.endsWith("/readings") || path.endsWith("/focus")) data = state();
    else if (/\/questions\/\d+$/.test(path)) {
      const taskID = path.split("/").at(-5), index = Number(path.split("/").at(-1));
      const task = fixtures.find((item) => item.id === taskID), answers = saved.get(taskID);
      assert.ok(index <= answers.size, "unopened questions stay locked");
      const item = task.fields[index];
      const reference = taskID === "L3-2" ? points((t) => item.id === "t90" ? 100 * (1 - Math.exp(-0.5 * t)) : 3 - 2.75 * Math.exp(-0.5 * t))
        : taskID === "L3-4" ? points((t) => 1 - Math.exp(-t)) : [];
      data = { index, total: task.fields.length, answered: answers.has(index), answer: answers.get(index) ?? "", paper: { taskId: taskID, title: task.title, prompt: task.prompt, formula: "", fields: [item], reference, ...(taskID === "L3-4" ? { referenceTarget: 0.7 } : {}) } };
    } else if (path.endsWith("/questions")) {
      const taskID = path.split("/").at(-4), body = req.postDataJSON();
      saved.get(taskID).set(body.index, body.answer); data = state();
    }
    await route.fulfill({ json: { data, errorMsg: "" } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(error.message));
  const sequence = page.locator("[data-lab-assessment-sequence]");
  const answer = () => sequence.getByRole("textbox");
  const save = async () => { await sequence.locator('button[type="submit"]').click(); };
  const slide = async (plot, value) => {
    const slider = plot.getByRole("slider");
    await slider.focus();
    await slider.press("Home");
    for (let i = 0; i < Math.round(value * 100); i++) await slider.press("ArrowRight");
  };
  const visual = async (plot, name) => {
    for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 960 });
      await page.evaluate((value) => document.documentElement.classList.toggle("dark", value === "dark"), theme);
      await plot.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(artifacts, `${name}-${width}-${theme}.png`), animations: "disabled" });
      assert.ok(await plot.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), name);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
  };
  await page.goto(`${base}/learn/experiments/assessment#L3-2`);
  const y1 = page.locator('[data-first-order-assessment="y1"]');
  await y1.waitFor();
  assert.equal(await y1.getByRole("slider").inputValue(), "0");
  assert.equal(await y1.getByRole("button", { name: /定位/ }).count(), 0);
  await slide(y1, 1);
  assert.match(await y1.locator("[data-lab-cursor-readout]").innerText(), /1\.332/);
  assert.equal(await answer().inputValue(), "", "sliding must not fill the student's answer");
  await visual(y1, "y1");
  await answer().fill("1.3320"); await save();
  const t90 = page.locator('[data-first-order-assessment="t90"]');
  await t90.waitFor();
  assert.equal(await t90.getByRole("slider").inputValue(), "0", "each question starts with an unpositioned cursor");
  await slide(t90, 4.6);
  await t90.getByRole("button", { name: "+0.01 s", exact: true }).click();
  assert.match(await t90.locator("[data-lab-cursor-readout]").innerText(), /4\.61 s/);
  assert.match(await t90.locator("[data-lab-cursor-readout]").innerText(), /90\.024/);
  assert.equal(await answer().inputValue(), "");
  await visual(t90, "t90");
  await answer().fill("4.61"); await save();
  assert.deepEqual([...saved.get("L3-2").values()], ["1.3320", "4.61"]);

  await page.goto(`${base}/learn/experiments/assessment#L3-3`);
  for (const label of ["零点正虚部对应频率", "极点正虚部对应频率"]) {
    await sequence.getByRole("textbox", { name: label, exact: true }).waitFor();
    assert.doesNotMatch(await sequence.innerText(), /rad\/s/);
    assert.match(await sequence.innerText(), /Hz/);
    await answer().fill("45"); await save();
  }
  assert.deepEqual([...saved.get("L3-3").values()], ["45", "45"]);

  await page.goto(`${base}/learn/experiments/assessment#L3-4`);
  for (const [id, value, result] of [["lower", 1.2, "1.20"], ["grid", 1.21, "1.21"], ["peak", 1.21, "0.7018"], ["previous", 1.2, "no"]]) {
    const plot = page.locator(`[data-pulse-assessment="${id}"]`);
    await plot.waitFor();
    assert.equal(await plot.getByRole("slider").inputValue(), "0");
    await slide(plot, value);
    assert.match(await plot.locator("[data-pulse-threshold-status]").innerText(), id === "lower" || id === "previous" ? /低于/ : /达到/);
    if (id === "grid") {
      await plot.getByRole("button", { name: "−0.01 s", exact: true }).click();
      assert.match(await plot.locator("[data-pulse-threshold-status]").innerText(), /低于/);
      await plot.getByRole("button", { name: "+0.01 s", exact: true }).click();
      assert.match(await plot.locator("[data-pulse-threshold-status]").innerText(), /达到/);
    }
    if (id !== "previous") {
      assert.equal(await answer().inputValue(), "");
      await answer().fill(result);
    } else await sequence.getByRole("combobox").selectOption(result);
    await visual(plot, id);
    await save();
  }
  assert.deepEqual([...saved.get("L3-4").values()], ["1.20", "1.21", "0.7018", "no"]);
  assert.deepEqual(errors, []);
  console.log("PASS: manual sliders and 0.01 s controls, y(1), normalized zero-state t90, Hz fields, critical/feasible pulse widths, raw manual answers, 1440/390 light/dark.");
} finally {
  await browser?.close();
  if (!external) await new Promise((done) => server.close(done));
}
