export type CsvRow = (string | number)[];

export function goalCSV(rows: CsvRow[]) {
  const content = rows.map((row) => row.map((cell) => {
    if (typeof cell === "number") return String(Number(cell.toFixed(4)));
    const safe = /^\s*[=+@-]/.test(cell) ? `'${cell}` : cell;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
  return `\uFEFF${content}`;
}
