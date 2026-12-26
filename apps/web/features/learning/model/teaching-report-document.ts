import { downloadBlob } from "@/shared/lib/export-download";

// The same stylesheet travels with the offline copy. System colors are its
// fallbacks when the application theme is not present.
export const reportStyles = `
.teaching-paper {
  --line: var(--border, color-mix(in srgb, currentColor 23%, transparent));
  --quiet: var(--muted-foreground, CanvasText);
  --series: var(--chart-1, LinkText);
  --numbers: var(--font-mono, monospace);
  font: var(--text-sm, 0.94rem)/1.65 var(--font-sans, system-ui, sans-serif);
  color: var(--foreground, CanvasText); background: var(--card, Canvas);
  max-width: 64rem; margin: auto; overflow-wrap: anywhere; padding: clamp(1rem, 3vw, 2.5rem);
}
.teaching-paper :is(h1,h2,h3,p,ul,dl,dd) { margin: 0; }
.teaching-paper h1, .teaching-paper h2 { font-family:var(--font-display, serif); font-weight:400; line-height:1.4; }
.teaching-paper h1 { font-size:var(--text-2xl,1.65rem); }
.teaching-paper h2 { font-size:var(--text-xl,1.3rem); margin:2rem 0 0.8rem; break-after:avoid; }
.teaching-paper h2 span { font: 1rem var(--numbers); color:var(--series); margin-right:0.8rem; }
.teaching-paper h3 { font-size:1rem; font-weight:600; }
.teaching-paper a { color:var(--primary, LinkText); text-decoration:underline; text-underline-offset:0.2em; }
.teaching-paper .scope { display:flex; flex-wrap:wrap; gap:0.3rem 1.4rem; margin:0.7rem 0 1.25rem; color:var(--quiet); }
.teaching-paper dl { display:grid; grid-template-columns:repeat(4,1fr); gap:1rem; margin-block:1.2rem; }
.teaching-paper dl > div { border-left:2px solid var(--series); padding-left:0.65rem; }
.teaching-paper dd { font:1.15rem/1.65 var(--numbers); }
.teaching-paper table { width:100%; border-collapse:collapse; text-align:right; font-variant-numeric:tabular-nums; }
.teaching-paper th,.teaching-paper td { padding:0.55rem 0.3rem; border-bottom:1px solid var(--line); }
.teaching-paper tr > :first-child { text-align:left; padding-left:0; }
.teaching-paper th { font-weight:500; color:var(--quiet); }
.teaching-paper tr, .teaching-paper summary, .teaching-paper .practice, .teaching-paper .action { break-inside:avoid; }
.teaching-paper .rule { color:var(--quiet); margin-top:0.75rem; }
.teaching-paper .action, .teaching-paper .practice { padding:0.85rem 0; border-bottom:1px solid var(--line); }
.teaching-paper .action p, .teaching-paper .practice p { margin-top:0.35rem; }
.teaching-paper .chart-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,0.9fr) minmax(0,1fr); align-items:center; gap:1rem; }
.teaching-paper .chart-key { padding:0.7rem 0; color:var(--quiet); }
.teaching-paper summary { cursor:pointer; padding:0.8rem 0; }
.teaching-paper summary.chart-row strong::before { content:"＋ "; color:var(--series); }
.teaching-paper details[open] summary.chart-row strong::before { content:"− "; }
.teaching-paper details { border-bottom:1px solid var(--line); }
.teaching-paper details:target, .teaching-paper details[open] { background:color-mix(in srgb,var(--series) 5%,transparent); }
.teaching-paper .score-bar { display:grid; grid-template-columns:1fr 4.5rem; align-items:center; text-align:right; font-family:var(--numbers); }
.teaching-paper .track { display:block; background:color-mix(in srgb,var(--series) 12%,transparent); }
.teaching-paper .track i { display:block; height:0.75rem; background:var(--series); }
.teaching-paper .bands { display:grid; grid-template-columns:repeat(5,1fr); text-align:center; font-family:var(--numbers); }
.teaching-paper .point-meta { display:block; color:var(--quiet); }
.teaching-paper .entries { padding:0 0.75rem 1rem; }
.teaching-paper .entry { padding:0.65rem 0; border-top:1px solid var(--line); break-inside:avoid; }
.teaching-paper .entry strong { font-weight:600; margin-right:1rem; }
.teaching-paper .notes { white-space:pre-wrap; min-height:3rem; }
.teaching-paper .note-field { display:grid; gap:0.4rem; margin-top:1rem; }
.teaching-paper .notes-preview { display:none; }
.teaching-paper .archive-pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem; margin:1.25rem 0; }
.teaching-paper .archive-pair section { border-left:2px solid var(--series); padding-left:0.8rem; }
.teaching-paper .archive-pair section + section { border-color:var(--chart-2,CanvasText); }
.teaching-paper .archive-pair section p { margin-top:0.25rem; }
@media screen and (max-width: 760px) {
  .teaching-paper .archive-pair { grid-template-columns:1fr; }
  .teaching-paper h1 { font-size:var(--text-xl,1.3rem); text-wrap:balance; }
  .teaching-paper dl { grid-template-columns:repeat(2,1fr); }
  .teaching-paper .chart-row { grid-template-columns:1fr; gap:0.35rem; }
  .teaching-paper .chart-key { display:none; }
  .teaching-paper .bands span::before { display:block; content:attr(data-band); color:var(--quiet); }
  .teaching-paper th,.teaching-paper td { padding-inline:0.15rem; }
}
@media print {
  body:has([data-teaching-dialog]) > :not([data-teaching-dialog]), [data-report-toolbar], .teaching-paper textarea { display:none !important; }
  body:has([data-teaching-dialog]), [data-teaching-dialog], [data-report-scroll] {
    transition:none !important; animation:none !important;
    position:static !important; transform:none !important; translate:none !important; display:block !important;
    width:auto !important; max-width:none !important; height:auto !important; max-height:none !important; overflow:visible !important;
    background:Canvas !important; border:none !important; box-shadow:none !important; margin:0 !important; padding:0 !important;
  }
  .teaching-paper { --line:color-mix(in srgb,CanvasText 25%,Canvas); --series:CanvasText; --quiet:CanvasText;
    color-scheme:light; color:CanvasText; background:Canvas; padding:0; print-color-adjust:exact; }
  .teaching-paper .notes-preview { display:block; }
  .teaching-paper summary.chart-row strong::before { content:none; }
  .teaching-paper .chart-row { grid-template-columns:1.1fr 0.8fr 1.1fr; gap:0.65rem; }
  .teaching-paper .chart-key { display:none; }
  .teaching-paper .bands span::before { display:block; content:attr(data-band); font-size:var(--text-xs,0.82rem); }
  .teaching-paper .note-field { break-inside:avoid; }
  .teaching-paper details { background:Canvas; }
  .teaching-paper .screen-only { display:none; }
  .teaching-paper a { color:CanvasText; }
}
`;

export function downloadTeachingReport(article: HTMLElement, locale: string, filename: string) {
  const copy = article.cloneNode(true);
  if (!(copy instanceof HTMLElement)) return;
  for (const field of copy.querySelectorAll("textarea, [data-report-toolbar]")) field.remove();
  for (const note of copy.querySelectorAll(".notes-preview")) note.classList.remove("notes-preview");
  const root = document.createElement("html");
  root.lang = locale;
  const head = document.createElement("head");
  const title = document.createElement("title");
  title.textContent = filename;
  const charset = document.createElement("meta");
  charset.setAttribute("charset", "utf-8");
  const viewport = document.createElement("meta");
  viewport.name = "viewport";
  viewport.content = "width=device-width, initial-scale=1";
  const style = document.createElement("style");
  style.textContent = reportStyles;
  head.append(charset, viewport, title, style);
  const body = document.createElement("body");
  body.append(copy);
  root.append(head, body);
  downloadBlob(new Blob(["<!DOCTYPE html>", root.outerHTML], { type: "text/html;charset=utf-8" }), `${filename}.html`);
}
