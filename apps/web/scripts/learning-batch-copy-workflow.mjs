import assert from "node:assert/strict";

export async function runBatchCopyWorkflow({ teacher, student, session, base, apiBase, screenshots }) {
  async function api(actor, path, method = "GET", body) {
    const response = await fetch(`${apiBase}/api/v1${path}`, { method, headers: { "X-Test-User-ID": String(actor), "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    assert.ok(response.ok, `${method} ${path}: ${await response.clone().text()}`);
    return (await response.json()).data;
  }
  const source = (await api(1, "/classrooms/class/quizzes", "POST", { title: "复用源活动", phase: "pre_class", lessonIds: ["ss-1-1"] })).quiz;
  await teacher.goto(`${base}/classrooms?classroom=class&tab=activities`);
  await teacher.locator(`[data-classroom-quiz="${source.id}"]`).getByRole("button", { name: "复制到多个班级", exact: true }).click();
  let dialog = teacher.getByRole("dialog");
  const start = new Date(Date.now() + 60 * 60_000), end = new Date(Date.now() + 2 * 60 * 60_000);
  const localTime = (value) => new Date(value.getTime() + 8 * 60 * 60_000).toISOString().slice(0, 16);
  await dialog.getByLabel("活动标题", { exact: true }).fill("平行班复用活动");
  await dialog.getByLabel("开始作答（可选）", { exact: true }).fill(localTime(start));
  await dialog.getByLabel("截止作答（可选）", { exact: true }).fill(localTime(end));
  await dialog.getByRole("checkbox", { name: "信号与系统 · 一班", exact: true }).check();
  await dialog.getByRole("checkbox", { name: "信号与系统 · 二班", exact: true }).check();
  await dialog.locator("[data-copy-target]").nth(1).getByLabel("活动标题", { exact: true }).fill("二班专用活动");
  await screenshots(teacher, "batch-copy-form");
  let loseResponse = true;
  await teacher.route("**/quizzes/*/copies", async (route) => {
    if (!loseResponse) { await route.fallback(); return; }
    loseResponse = false;
    const response = await fetch(apiBase + new URL(route.request().url()).pathname, { method: "POST", headers: { "X-Test-User-ID": "1", "Content-Type": "application/json" }, body: route.request().postData() });
    assert.equal(response.status, 200);
    await route.fulfill({ status: 503, json: { errorMsg: "响应中断，请重试", data: null } });
  });
  await dialog.getByRole("button", { name: "生成草稿", exact: true }).click();
  await dialog.getByRole("alert").waitFor();
  await dialog.getByRole("button", { name: "生成草稿", exact: true }).click();
  await dialog.getByText("已生成 2 份草稿，尚未发布。", { exact: true }).waitFor();
  await screenshots(teacher, "batch-copy-result");
  const firstList = await api(1, "/classrooms/class/quizzes"), secondList = await api(1, "/classrooms/second/quizzes");
  assert.equal(firstList.quizzes.length, 2);
  assert.equal(secondList.quizzes.length, 1);
  const copied = firstList.quizzes.find((q) => q.id !== source.id);
  assert.equal(copied.title, "平行班复用活动"); assert.equal(copied.status, "draft");
  assert.equal(secondList.quizzes[0].title, "二班专用活动");
  assert.equal((await api(2, "/student/quizzes")).quizzes.length, 0);
  // Verify the result link selects the requested classroom even from the same page.
  await dialog.getByRole("link", { name: "前往班级查看草稿", exact: true }).nth(1).click();
  await teacher.locator(`[data-classroom-quiz="${secondList.quizzes[0].id}"]`).getByText("二班专用活动", { exact: true }).waitFor();
  await teacher.goto(`${base}/classrooms?classroom=class&tab=activities`);
  const row = teacher.locator(`[data-classroom-quiz="${copied.id}"]`);
  await row.getByRole("button", { name: "调整草稿", exact: true }).click();
  dialog = teacher.getByRole("dialog");
  await dialog.getByLabel("活动标题", { exact: true }).fill("一班最终活动");
  await dialog.getByRole("button", { name: "保存草稿", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  await row.getByText("一班最终活动", { exact: true }).waitFor();
  await row.getByRole("button", { name: "发布", exact: true }).click();
  await row.getByText("已发布", { exact: true }).waitFor();
  await student.goto(`${base}/activities#quiz-${copied.id}`);
  let card = student.locator(`[id="quiz-${copied.id}"]`);
  await card.getByRole("heading", { name: "一班最终活动", exact: true }).waitFor();
  assert.equal(await card.getByRole("radio").count(), 0);
  await screenshots(student, "batch-scheduled-student");
  assert.ok((await fetch(`${apiBase}/test/start-quiz/${copied.id}`, { method: "POST" })).ok);
  await student.reload();
  card = student.locator(`[id="quiz-${copied.id}"]`);
  await card.getByRole("button").first().waitFor();
  const visible = (await api(2, "/student/quizzes")).quizzes.find((q) => q.id === copied.id);
  assert.equal(visible.status, "open"); assert.ok(visible.questions.length > 0);
  assert.equal((await api(1, "/classrooms/second/quizzes")).quizzes[0].status, "draft");
  const english = await session(1, "en-US");
  await english.goto(`${base}/classrooms?classroom=class&tab=activities`);
  await english.locator(`[data-classroom-quiz="${source.id}"]`).getByRole("button", { name: "Copy to classrooms", exact: true }).click();
  await english.getByRole("dialog").getByText("Common settings", { exact: true }).waitFor();
  console.log("PASS: two-class copy, lost-response retry, independent drafts, draft edit, timed publication and bilingual UI");
}
