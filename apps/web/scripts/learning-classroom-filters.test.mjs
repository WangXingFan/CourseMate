import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

const source = readFileSync(new URL("../features/classrooms/model/classroom-filters.ts", import.meta.url), "utf8");
const { currentAcademicTerm, academicTermOptions, classroomCourses, filterClassrooms } = await import(
  `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`
);

const classrooms = [
  { id: "a", name: "一班", description: "", teacherName: "陈老师", academicTerm: "2026-2027-1", courseName: "信号与系统" },
  { id: "b", name: "二班", description: "", teacherName: "陈老师", academicTerm: "2026-2027-1", courseName: "信号与系统" },
  { id: "c", name: "三班", description: "", teacherName: "李老师", academicTerm: "2026-2027-2", courseName: "电路" },
  { id: "legacy", name: "旧班级", description: "", teacherName: "李老师" },
];

test("semester limits course choices and combines with course and search filters", () => {
  assert.deepEqual(classroomCourses(classrooms, "2026-2027-1"), ["信号与系统"]);
  assert.deepEqual(classroomCourses(classrooms, "2026-2027-2"), ["电路"]);
  assert.deepEqual(filterClassrooms(classrooms, "2026-2027-1", "信号与系统", " 二班 ").map((item) => item.id), ["b"]);
  assert.deepEqual(filterClassrooms(classrooms, "2026-2027-2", "信号与系统", ""), []);
  assert.deepEqual(filterClassrooms(classrooms, null, null, "电路").map((item) => item.id), ["c"]);
  assert.equal(filterClassrooms(classrooms, null, null, "").length, 4);
});

test("legacy classrooms remain selectable under unset semester and course", () => {
  assert.deepEqual(classroomCourses(classrooms, ""), [""]);
  assert.deepEqual(filterClassrooms(classrooms, "", "", "").map((item) => item.id), ["legacy"]);
});

test("semester defaults span the academic year and retain older saved terms", () => {
  assert.equal(currentAcademicTerm(new Date(2026, 0, 15)), "2025-2026-1");
  assert.equal(currentAcademicTerm(new Date(2026, 1, 15)), "2025-2026-2");
  assert.equal(currentAcademicTerm(new Date(2026, 8, 1)), "2026-2027-1");
  const terms = academicTermOptions([{ academicTerm: "2015-2016-1" }], new Date(2026, 10, 19));
  assert.ok(terms.includes("2015-2016-1"));
  assert.ok(terms.includes("2026-2027-1"));
  assert.ok(terms.includes("2027-2028-2"));
  assert.equal(new Set(terms).size, terms.length);
});
