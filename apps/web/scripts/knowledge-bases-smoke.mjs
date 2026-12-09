// Run from the workspace root after the web build. API fixtures verify UI
// selection, pagination and partial failure; Go tests cover storage/visibility.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdir, readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE_JSON);
const { chromium } = require("playwright-core");
const root = resolve("apps/web/out"), artifacts = resolve(".cache/knowledge-bases-smoke");
await mkdir(artifacts, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    let path = resolve(root, `.${decodeURIComponent(new URL(req.url, "http://localhost").pathname)}`);
    if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    try { await stat(`${path}.html`); path += ".html"; }
    catch { if ((await stat(path)).isDirectory()) path = join(path, "index.html"); }
    res.setHeader("Content-Type", ({ ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" })[extname(path)] ?? "application/octet-stream");
    res.end(await readFile(path));
  } catch { res.writeHead(404).end("Not found"); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
const now = new Date().toISOString();
let files = Array.from({ length: 105 }, (_, i) => ({
  fileID: `file-${i}`, fileName: `教材-${String(i + 1).padStart(3, "0")}.md`,
  mimeType: "text/markdown", fileCategory: "text", sizeBytes: 2048,
  processingReady: true, processing: false, extractStatus: "ready", embedStatus: "ready",
  chunkCount: 2, canVectorize: false, vectorizationReason: "ready", createdAt: now, updatedAt: now,
}));
const originalCount = files.length, deletes = [], errors = [], settingsPatches = [];
const settings = {
  knowledgebase: [{ key: "enabled", value: "true" }, { key: "default_knowledge_base_ids", value: "" }],
  chat: [{ key: "rag_enabled", value: "true" }, { key: "rag_retrieval_mode", value: "full_text" }],
  file: [{ key: "embedding_enabled", value: "false" }],
};
const defaultBases = Array.from({ length: 51 }, (_, i) => ({
  publicID: `teacher-kb-${i}`, name: `教师课程-${String(i + 1).padStart(2, "0")}`,
  scope: "user", enabled: true, canManage: false, fileCount: 1, readyFileCount: 1,
  createdAt: now, updatedAt: now,
}));
let failFile = "file-1", scope = "builtin";
const kb = () => ({ publicID: "signals", name: "信号与系统", description: "", scope, enabled: true, canManage: scope === "builtin" ? user.role === "superadmin" : user.role === "teacher",
  fileCount: files.length, readyFileCount: files.length, processingFileCount: 0, createdAt: now, updatedAt: now });
const user = { id: 1, publicID: "qa-admin", username: "admin", displayName: "测试管理员", role: "superadmin",
  status: "active", locale: "zh-CN", timezone: "Asia/Shanghai", initialSecurityRequired: false,
  initialUsernameRequired: false, mustResetPassword: false, onboardingCompletedAt: now, appearancePreferences: "",
  profilePreferences: "", identityProviders: [], email: "", phone: "", passwordEnabled: true };
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  const context = await browser.newContext({ locale: "zh-CN", viewport: { width: 1440, height: 950 } });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.route("**/api/v1/**", async (route) => {
    const req = route.request(), url = new URL(req.url());
    let data = {};
    if (url.pathname.endsWith("/files/read-only/content")) {
      await route.fulfill({ contentType: "text/markdown; charset=utf-8", body: "# 教师共享讲义\n\n本班学生可以阅读这份资料。" }); return;
    }
    const filePath = url.pathname.match(/\/(?:admin\/)?knowledge-bases\/signals\/files(?:\/(file-\d+))?$/);
    if (filePath) {
      if (req.method() === "DELETE") {
        assert.ok(url.pathname.includes("/knowledge-bases/signals/files/"), "must remove relation, not source file");
        deletes.push(filePath[1]);
        if (filePath[1] === failFile) {
          await route.fulfill({ status: 500, json: { errorMsg: "fixture failure", data: null } }); return;
        }
        files = files.filter((file) => file.fileID !== filePath[1]);
        data = { knowledgeBase: kb(), removedCount: 1 };
      } else {
        const page = Number(url.searchParams.get("page") || 1), size = Number(url.searchParams.get("page_size") || 100);
        data = { total: files.length, results: files.slice((page - 1) * size, page * size) };
      }
    } else if (/\/(?:admin\/)?knowledge-bases$/.test(url.pathname)) {
      if (url.searchParams.get("enabled") === "true") {
        const query = url.searchParams.get("q") ?? "";
        const matches = defaultBases.filter((base) => base.name.includes(query));
        const page = Number(url.searchParams.get("page") || 1), size = Number(url.searchParams.get("page_size") || 50);
        data = { total: matches.length, results: matches.slice((page - 1) * size, page * size) };
      } else data = { total: 1, results: [kb()] };
    }
    else if (url.pathname.endsWith("/knowledge-bases/signals")) data = { knowledgeBase: kb() };
    else if (url.pathname.endsWith("/auth/refresh")) data = { accessToken: "qa-admin", sessionID: "qa" };
    else if (url.pathname.endsWith("/me")) data = { user };
    else if (url.pathname.endsWith("/user/settings")) data = { settings: {} };
    else if (url.pathname.endsWith("/admin/settings/knowledgebase")) data = settings.knowledgebase;
    else if (url.pathname.endsWith("/admin/settings/embedding/status")) data = { modelSignature: "local-text-v1:512:64", readyCount: 1, staleCount: 0, pendingCount: 0, failedCount: 0, emptyCount: 0 };
    else if (url.pathname.endsWith("/admin/settings")) {
      if (req.method() === "PATCH") {
        for (const item of req.postDataJSON().items) {
          settingsPatches.push(item);
          settings[item.namespace] ??= [];
          const group = settings[item.namespace];
          const current = group.find((entry) => entry.key === item.key);
          if (current) current.value = item.value;
          else group.push({ key: item.key, value: item.value });
        }
      }
      data = settings;
    }
    else if (url.pathname.endsWith("/capabilities")) data = { features: { knowledgeBases: true, classrooms: true } };
    else if (url.pathname.endsWith("/branding")) data = { title: "CourseMate", shortName: "CourseMate", description: "", logoURL: "", faviconURL: "/favicon.ico" };
    else if (url.pathname.endsWith("/version")) { await route.fulfill({ json: { version: "0.4.4-beta.3", buildID: "" } }); return; }
    else data = { total: 0, results: [], models: [], groups: [], conversations: [], knowledgeBases: [], settings: {}, items: [] };
    await route.fulfill({ json: { errorMsg: "", data } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => { errors.push(error.message); console.error(error.stack); });
  await page.goto(`${base}/admin/knowledge-bases`);
  const picker = page.locator("[data-default-knowledge-picker]");
  await picker.getByRole("checkbox", { name: "教师课程-01", exact: true }).waitFor();
  await picker.getByText("teacher-kb-0", { exact: true }).waitFor();
  for (let i = 1; i <= 8; i++) await picker.getByRole("checkbox", { name: `教师课程-${String(i).padStart(2, "0")}`, exact: true }).click();
  assert.equal(await picker.getByRole("checkbox", { name: "教师课程-09", exact: true }).isDisabled(), true);
  await picker.getByRole("checkbox", { name: "教师课程-08", exact: true }).click();
  await picker.getByRole("button", { name: "加载更多", exact: true }).click();
  await picker.getByRole("checkbox", { name: "教师课程-51", exact: true }).click();
  await picker.getByRole("textbox", { name: "搜索默认知识库", exact: true }).fill("课程-01");
  await picker.getByRole("checkbox", { name: "教师课程-51", exact: true }).waitFor({ state: "hidden" });
  assert.equal(await picker.getByRole("checkbox").count(), 1);
  assert.equal(await picker.getByRole("checkbox", { name: "教师课程-01", exact: true }).isChecked(), true);
  await picker.getByRole("textbox", { name: "搜索默认知识库", exact: true }).fill("");
  await picker.getByRole("checkbox", { name: "教师课程-02", exact: true }).waitFor();
  const ragSection = page.locator("section").filter({ has: picker });
  await ragSection.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByText("RAG已更新", { exact: true }).waitFor();
  const savedDefault = settingsPatches.find((item) => item.key === "default_knowledge_base_ids");
  assert.equal(savedDefault?.value, [...Array.from({ length: 7 }, (_, i) => `teacher-kb-${i}`), "teacher-kb-50"].join(","));
  assert.equal(settings.file[0].value, "false", "local defaults can be saved without embedding configuration");
  await page.getByRole("row").filter({ hasText: "信号与系统" }).getByRole("button", { name: "更多操作" }).click();
  await page.getByRole("menuitem", { name: "复制知识库编号", exact: true }).click();
  await page.getByText("知识库编号已复制", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "signals");
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 950 });
    await page.evaluate((value) => { document.documentElement.classList.toggle("dark", value === "dark"); document.documentElement.style.colorScheme = value; }, theme);
    await picker.scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(artifacts, `default-picker-${width}-${theme}.png`), animations: "disabled" });
    await picker.screenshot({ path: join(artifacts, `default-picker-detail-${width}-${theme}.png`), animations: "disabled" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.getByRole("row").filter({ hasText: "信号与系统" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: "全选已加载文件", exact: true }).waitFor();
  assert.equal(await dialog.getByRole("checkbox", { name: /^选择文件/ }).count(), 100);
  const first = dialog.getByRole("checkbox", { name: /教材-001/ });
  const second = dialog.getByRole("checkbox", { name: /教材-002/ });
  await first.click();
  await second.click();
  await dialog.getByText("已选择 2 个", { exact: true }).waitFor();
  assert.equal(await dialog.getByRole("button", { name: "建立索引", exact: true }).isDisabled(), true, "ready files can be removed but not re-vectorized");
  await dialog.getByRole("button", { name: "移除所选", exact: true }).click();
  const confirmation = page.getByRole("alertdialog");
  await confirmation.getByText(/原文件将保留/).waitFor();
  await confirmation.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(deletes.length, 0);
  await dialog.getByRole("button", { name: "移除所选", exact: true }).click();
  await confirmation.getByRole("button", { name: "移除所选", exact: true }).click();
  await dialog.getByText("已选择 1 个", { exact: true }).waitFor();
  assert.equal(files.length, originalCount - 1);
  assert.equal(await second.isChecked(), true, "failed item must stay selected");
  failFile = "";
  await dialog.getByRole("button", { name: "移除所选", exact: true }).click();
  await confirmation.getByRole("button", { name: "移除所选", exact: true }).click();
  await dialog.getByText("已选择 0 个", { exact: true }).waitFor();
  await confirmation.waitFor({ state: "hidden" });
  await dialog.getByRole("button", { name: "加载更多", exact: true }).click();
  await dialog.getByRole("checkbox", { name: "全选", exact: true }).waitFor();
  assert.equal(await dialog.getByRole("checkbox", { name: /教材-/ }).count(), 103, "no skipped files after page offsets shifted");
  await dialog.getByRole("checkbox", { name: "全选", exact: true }).click();
  await dialog.getByText("已选择 103 个", { exact: true }).waitFor();
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 950 });
    await page.evaluate((value) => { document.documentElement.classList.toggle("dark", value === "dark"); document.documentElement.style.colorScheme = value; }, theme);
    await page.screenshot({ path: join(artifacts, `admin-files-${width}-${theme}.png`), animations: "disabled" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "horizontal overflow");
  }
  await dialog.getByRole("button", { name: "移除所选", exact: true }).click();
  await confirmation.getByRole("button", { name: "移除所选", exact: true }).click();
  await dialog.getByText("知识库中还没有文件", { exact: true }).waitFor();
  assert.equal(files.length, 0, "all loaded files removed across the 100-file boundary");
  files = [{ fileID: "read-only", fileName: "只读教材.md", mimeType: "text/markdown", fileCategory: "text", sizeBytes: 2048, processingReady: true, embedStatus: "ready", chunkCount: 2 }];
  for (const role of ["teacher", "student", "superadmin"]) {
    user.role = role;
    scope = "user";
    await page.setViewportSize({ width: 1440, height: 950 });
    await page.goto(`${base}/${role === "superadmin" ? "admin/" : ""}knowledge-bases`);
    if (role === "superadmin") {
      await page.getByRole("row").filter({ hasText: "信号与系统" }).click();
    } else {
      await page.getByText("信号与系统", { exact: true }).first().click();
    }
    await page.getByText("只读教材.md", { exact: true }).waitFor();
    assert.equal(await page.getByText("加载文件策略失败", { exact: true }).count(), 0);
    assert.equal(await page.getByRole("checkbox", { name: /^选择文件/ }).count(), role === "teacher" ? 1 : 0, `${role}: only the teacher can modify shared files`);
    assert.equal(await page.getByRole("button", { name: "添加文件", exact: true }).count(), role === "teacher" ? 1 : 0);
    if (role !== "teacher") {
      await page.getByText("教师知识库", { exact: true }).waitFor();
      assert.equal(await page.getByRole("button", { name: "移除所选", exact: true }).count(), 0);
      for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
        await page.setViewportSize({ width, height: 950 });
        await page.evaluate((value) => { document.documentElement.classList.toggle("dark", value === "dark"); document.documentElement.style.colorScheme = value; }, theme);
        await page.screenshot({ path: join(artifacts, `teacher-library-${role}-${width}-${theme}.png`), animations: "disabled" });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
    }
    await page.getByText("只读教材.md", { exact: true }).click();
    await page.getByText("本班学生可以阅读这份资料。", { exact: true }).waitFor();
  }
  assert.deepEqual(errors, []);
  console.log("PASS: named teacher default selection, search/pagination, 8-library limit, ID persistence/copy, local mode without embedding, ready-file selection, confirmation, partial failure/retry, pagination, 103-file removal, teacher ownership, student/admin read-only access, file previews and responsive light/dark layouts");
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
