import type { ClassroomDTO } from "@/shared/api/classroom-types";

export function currentAcademicTerm(date = new Date()) {
  const month = date.getMonth();
  const year = date.getFullYear() - (month < 8 ? 1 : 0);
  return `${year}-${year + 1}-${month >= 1 && month < 8 ? 2 : 1}`;
}

export function academicTermOptions(items: ClassroomDTO[], date = new Date()) {
  const year = Number(currentAcademicTerm(date).slice(0, 4));
  const terms = new Set(items.map((item) => item.academicTerm).filter(Boolean));
  for (let start = year - 4; start <= year + 1; start++) {
    terms.add(`${start}-${start + 1}-1`);
    terms.add(`${start}-${start + 1}-2`);
  }
  return [...terms].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
}

export function classroomCourses(items: ClassroomDTO[], academicTerm: string | null) {
  return [...new Set(items
    .filter((item) => academicTerm === null || (item.academicTerm ?? "") === academicTerm)
    .map((item) => item.courseName ?? ""))].sort((a, b) => a.localeCompare(b));
}

export function filterClassrooms(items: ClassroomDTO[], academicTerm: string | null, courseName: string | null, query: string) {
  const keyword = query.trim().toLowerCase();
  return items.filter((item) =>
    (academicTerm === null || (item.academicTerm ?? "") === academicTerm) &&
    (courseName === null || (item.courseName ?? "") === courseName) &&
    [item.name, item.description, item.teacherName, item.academicTerm ?? "", item.courseName ?? ""]
      .some((value) => value.toLowerCase().includes(keyword)),
  );
}
