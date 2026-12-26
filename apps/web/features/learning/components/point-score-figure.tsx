import type { PointComparison, PointScoreStudent } from "@deeix/api-contract";
import { useTranslations } from "next-intl";
import type { Ref } from "react";
import { goals } from "../model/goal-scores";
import { type ChartKind, labelWidth, lossCloud, type ScoreMetric, scatterSamples, weeklySeries } from "../model/point-charts";

const ink = "var(--foreground)";
const muted = "var(--muted-foreground)";
const paper = "var(--card)";
const rule = "var(--border)";
const mono = "var(--font-mono)";
const color = (index: number) => `var(--chart-${index % 5 + 1})`;
const percent = (value?: number | null) => value == null ? "—" : `${value}%`;

type FigureProps = {
  kind: ChartKind;
  points: PointComparison[];
  students: PointScoreStudent[];
  metric: ScoreMetric;
  caption: string;
  period: string;
  compact: boolean;
  ref?: Ref<SVGSVGElement>;
};
type Plot = Pick<FigureProps, "points" | "students" | "metric" | "compact"> & {
  width: number;
  t: ReturnType<typeof useTranslations<"learning.charts">>;
  axes: string[];
};

function fit(label: string, width: number, size = 16) {
  return labelWidth(label) * size > width ? { textLength: width, lengthAdjust: "spacingAndGlyphs" } : {};
}

export function ScoreFigure({ ref, kind, caption, period, ...props }: FigureProps) {
  const t = useTranslations("learning.charts");
  const g = useTranslations("learning.goals");
  const { compact, metric, points } = props;
  const width = compact ? 360 : 900;
  const pad = compact ? 14 : 32;
  const inner = width - pad * 2;
  const title = kind === "bar" ? t(metric) : t(`titles.${kind}`);
  const single = kind === "pie" || kind === "scatter";
  const top = (compact ? 108 : 96) + (single ? 34 : 0);
  const plot = { bar, pie, radar, line, scatter, heat, cloud }[kind]({ ...props, t, width: inner, axes: goals.map((key) => g(key)) });
  const height = Math.ceil(top + plot.height + pad);
  return <svg ref={ref} role="img" aria-label={`${title} · ${caption} · ${period}`} width="100%" viewBox={`0 0 ${width} ${height}`}
    fontFamily="var(--font-sans)" fontSize={16} fill={ink}>
    <title>{title} · {caption} · {period}</title>
    <rect width={width} height={height} fill={paper} />
    <g transform={`translate(${pad},0)`}>
      <text x={0} y={compact ? 30 : 42} fontSize={compact ? 20 : 24} fontWeight={600} {...fit(title, compact ? inner : inner - 250, 24)}>{title}</text>
      <text x={0} y={compact ? 55 : 70} fill={muted} {...fit(caption, inner)}>{caption}</text>
      <text x={compact ? 0 : inner} y={compact ? 78 : 42} fontSize={15} fill={muted} textAnchor={compact ? "start" : "end"}>{period}</text>
      <path d={`M0 ${top - (single ? 48 : 14)}h${inner}`} stroke={rule} />
      {single && <text y={top - 20} fontWeight={600} {...fit(points[0].title, inner)}>{points[0].title}</text>}
      <g transform={`translate(0,${top})`}>{plot.content}</g>
    </g>
  </svg>;
}

function bar({ points, width, metric, compact, t }: Plot) {
  const left = compact ? 0 : 355;
  const right = width - (compact ? 84 : 164);
  const step = compact ? 62 : 45;
  const height = step * points.length + 36;
  return { height, content: <>
    {!compact && <text x={width} y={18} textAnchor="end" fill={muted} fontSize={14}>{t("gradedLabel")}</text>}
    {[0, 25, 50, 75, 100].map((v) => {
      const x = left + (right - left) * v / 100;
      return <g key={v}>
        <text x={x} y={18} fontSize={14} fill={muted} textAnchor={compact && !v ? "start" : "middle"} fontFamily={mono}>{v}%</text>
        {!compact && <line x1={x} x2={x} y1={28} y2={height} stroke={v ? rule : ink} strokeOpacity={v ? 1 : 0.45} strokeDasharray={v ? "2 4" : undefined} />}
      </g>;
    })}
    {points.map((p, i) => {
      const value = p[metric];
      return <g key={p.number} transform={`translate(0,${(compact ? 45 : 57) + i * step})`}>
        <text {...fit(p.title, compact ? width - 55 : left - 16)}>{p.title}</text>
        <text x={width} textAnchor="end" fontFamily={mono} fontSize={15} fill={muted}>{compact ? `n=${p.graded}` : p.graded}</text>
        <g transform={`translate(${left},${compact ? 24 : 0})`}>
          <rect y={-14} width={right - left} height={18} rx={3} fill={color(0)} fillOpacity={0.07} />
          {value != null && <rect y={-14} width={(right - left) * value / 100} height={18} rx={3} fill={color(0)} />}
          <text x={right - left + 12} fontFamily={mono} fontWeight={600}>{percent(value)}</text>
        </g>
      </g>;
    })}
  </> };
}

function pie({ points: [p], width, compact, students, t }: Plot) {
  const cx = compact ? width / 2 : 180;
  const cy = compact ? 110 : 174;
  const radius = compact ? 78 : 117;
  const left = compact ? 0 : 390;
  const labels = ["≥ 90%", "80% – <90%", "70% – <80%", "60% – <70%", "< 60%"];
  const legendY = compact ? 255 : 62;
  const step = compact ? 36 : 44;
  return { height: legendY + step * 5 + 24, content: <>
    <g transform={`translate(${cx},${cy})`}>
      {p.bands.map((count, i) => {
        const share = count / p.graded;
        const start = p.bands.slice(0, i).reduce((sum, v) => sum + v, 0) / p.graded;
        return count > 0 && <circle key={labels[i]} r={radius} fill="none" stroke={color(i)} strokeWidth={compact ? 32 : 48}
          pathLength={1} strokeDasharray={`${share} 1`} strokeDashoffset={-start} transform="rotate(-90)" />;
      })}
      <text y={3} textAnchor="middle" fontSize={32} fontFamily={mono}>{p.graded}</text>
      <text y={28} textAnchor="middle" fontSize={14} fill={muted}>{t("gradedLabel")}</text>
    </g>
    {p.bands.map((count, i) => <g key={labels[i]} transform={`translate(0,${legendY + i * step})`}>
      <rect x={left} y={-13} width={14} height={14} rx={3} fill={color(i)} />
      <text x={left + 26}>{labels[i]}</text>
      <text x={width - 112} textAnchor="end">{t("people", { count })}</text>
      <text x={width} textAnchor="end" fontFamily={mono}>{percent(Number((count * 100 / p.graded).toFixed(2)))}</text>
    </g>)}
    <path d={`M${left} ${legendY + step * 5 - 20}H${width}`} stroke={rule} />
    <text x={left} y={legendY + step * 5 + 8} fill={muted}>{t("noRecord", { count: students.length - p.graded })}</text>
  </> };
}

function radar({ points, compact, width, axes, t }: Plot) {
  const cx = width / 2;
  const cy = compact ? 159 : 192;
  const r = compact ? 120 : 152;
  const dot = (i: number, v: number) => {
    const a = i * Math.PI * 2 / 3;
    return { x: cx + r * v / 100 * Math.sin(a), y: cy - r * v / 100 * Math.cos(a) };
  };
  const triangle = (v: number) => axes.map((_, i) => Object.values(dot(i, v)).join(",")).join(" ");
  const legend = cy + r / 2 + 80;
  const step = compact ? 64 : 36;
  return { height: legend + points.length * step + 14, content: <>
    {[25, 50, 75, 100].map((v) => <g key={v}>
      <polygon points={triangle(v)} fill="none" stroke={muted} strokeOpacity={0.5} strokeDasharray="2 4" />
      <text x={cx + 7} y={dot(0, v).y + 4} fill={muted} fontSize={14} fontFamily={mono}>{v}%</text>
    </g>)}
    {axes.map((label, i) => {
      const { x, y } = dot(i, 100);
      return <g key={label}>
        <line x1={cx} y1={cy} x2={x} y2={y} stroke={ink} strokeOpacity={0.45} />
        <text x={x} y={y + (i ? 25 : -19)} textAnchor="middle" fontWeight={600}>{label}</text>
      </g>;
    })}
    {points.map((p, i) => {
      const vertices = goals.flatMap((key, j) => p[key] == null ? [] : [dot(j, p[key])]);
      const path = vertices.map(({ x, y }) => `${x},${y}`).join(" ");
      return <g key={p.number}>
        <polyline points={vertices.length === 3 ? `${path} ${vertices[0].x},${vertices[0].y}` : path}
          fill={vertices.length === 3 ? color(i) : "none"} fillOpacity={0.08} stroke={color(i)} strokeWidth={2.25} />
        {vertices.map(({ x, y }, j) => <circle key={j} cx={x} cy={y} r={4.5} fill={color(i)} />)}
      </g>;
    })}
    {axes.map((label, i) => <text key={label} x={compact ? width * (i + 0.5) / 3 : width - 120 * (2 - i)} y={legend - 26} textAnchor={compact ? "middle" : "end"} fill={muted}>{label}</text>)}
    {points.map((p, i) => <g key={p.number} transform={`translate(0,${legend + step * i})`}>
      <path d={`M0 -14H${width}`} stroke={rule} />
      <rect y={1} width={12} height={12} rx={2} fill={color(i)} />
      <text x={20} y={13} {...fit(p.title, compact ? width - 78 : width - 430)}>{p.title}</text>
      <text x={compact ? width : width - 352} y={13} fill={muted} textAnchor="end" fontFamily={mono} fontSize={14}>n={p.graded}</text>
      {goals.map((key, j) => <text key={key} x={compact ? width * (j + 0.5) / 3 : width - 120 * (2 - j)}
        y={compact ? 38 : 13} textAnchor={compact ? "middle" : "end"} fontFamily={mono} fontSize={15}>
        {p[key] == null ? t("unrated") : percent(p[key])}
      </text>)}
    </g>)}
  </> };
}

const plotLeft = 56;
const plotTop = 48;
const plotBottom = 278;
const plotY = (v: number) => plotBottom - v * (plotBottom - plotTop) / 100;

function rateGrid(width: number) {
  return [0, 25, 50, 75, 100].map((v) => <g key={v}>
    <line x1={plotLeft} x2={width - 18} y1={plotY(v)} y2={plotY(v)} stroke={v ? rule : ink} strokeDasharray={v ? "2 4" : undefined} strokeOpacity={v ? 1 : 0.45} />
    <text x={plotLeft - 10} y={plotY(v) + 5} textAnchor="end" fontSize={14} fill={muted} fontFamily={mono}>{v}%</text>
  </g>);
}

function line({ points, compact, width, t }: Plot) {
  const { weeks, series } = weeklySeries(points);
  const last = weeks.at(-1)?.offset ?? 0;
  const x = (offset: number) => plotLeft + (last ? offset / last : 0.5) * (width - plotLeft - 18);
  const every = Math.max(1, Math.ceil(last / (compact ? 2 : 8)));
  const tableTop = 350 + points.length * 30;
  const dateWidth = compact ? 100 : 150;
  const column = (i: number) => dateWidth + (width - dateWidth) * (i + 1) / points.length;
  return { height: tableTop + 32 * weeks.length + 10, content: <>
    <text y={19} fontSize={15} fill={muted}>{t("mondays")}</text>
    {rateGrid(width)}
    {weeks.map(({ date, offset }) => offset === last || (!(offset % every) && last - offset >= every) ?
      <text key={date} x={x(offset)} y={306} textAnchor={offset === last && last > 0 ? "end" : "middle"} fontFamily={mono} fontSize={14} fill={muted}>{date.slice(5)}</text> : null)}
    {series.map(({ point, samples }, i) => <g key={point.number}>
      <path d={samples.map((s) => `${s.start ? "M" : "L"}${x(s.offset)} ${plotY(s.value)}`).join(" ")} stroke={color(i)} strokeWidth={2.25} fill="none" />
      {samples.map((s) => <circle key={s.date} cx={x(s.offset)} cy={plotY(s.value)} r={4} fill={color(i)}>
        <title>{point.title} · {s.date} · {percent(s.value)}</title>
      </circle>)}
      <g transform={`translate(0,${333 + i * 30})`}>
        <rect y={-12} width={12} height={12} rx={2} fill={color(i)} />
        <text x={20} {...fit(point.title, width - 85)}>{point.title}</text>
        <text x={width} textAnchor="end" fontFamily={mono} fill={muted} fontSize={14}>n={point.graded}</text>
      </g>
    </g>)}
    {points.map((p, i) => <text key={p.number} x={column(i)} y={tableTop} fontFamily={mono} fontSize={14} textAnchor="end" fill={color(i)}>{p.number}</text>)}
    {weeks.map(({ date }, index) => <g key={date} transform={`translate(0,${tableTop + 32 * (index + 1)})`} fontFamily={mono} fontSize={compact ? 14 : 16}>
      <path d={`M0 -21H${width}`} stroke={rule} />
      <text fill={muted}>{date}</text>
      {points.map((p, i) => <text key={p.number} x={column(i)} textAnchor="end">{percent(p.weekly[date])}</text>)}
    </g>)}
  </> };
}

function scatter({ students, points: [p], width, compact, t }: Plot) {
  const samples = scatterSamples(students, p.number);
  const max = Math.max(1, ...samples.map((s) => s.submitted));
  const step = Math.ceil(max / (compact ? 5 : 10));
  const end = Math.ceil(max / step) * step;
  const x = (v: number) => plotLeft + (width - plotLeft - 18) * v / end;
  return { height: 380, content: <>
    <text y={18} fontSize={15} fill={muted}>{t("rate")}</text>
    <text x={width} y={18} fontSize={15} textAnchor="end">{t("graded", { count: p.graded })}</text>
    {rateGrid(width)}
    {Array.from({ length: end / step + 1 }, (_, i) => i * step).map((v) => <g key={v}>
      <line x1={x(v)} x2={x(v)} y1={plotTop} y2={plotBottom} stroke={v ? rule : ink} strokeDasharray={v ? "2 4" : undefined} strokeOpacity={v ? 1 : 0.45} />
      <text x={x(v)} y={308} textAnchor="middle" fontFamily={mono} fontSize={14}>{v}</text>
    </g>)}
    {samples.map((s) => <g key={`${s.submitted}-${s.rate}`} transform={`translate(${x(s.submitted)},${plotY(s.rate)})`}>
      <title>{s.students.join(" · ")} · {s.submitted} · {percent(s.rate)}</title>
      <circle r={s.students.length > 1 ? 14 : 6} fill={color(0)} stroke={paper} strokeWidth={1.5} />
      {s.students.length > 1 && <text textAnchor="middle" y={5} fontFamily={mono} fontSize={14} fill={paper}>{s.students.length}</text>}
    </g>)}
    <text x={width / 2} y={338} textAnchor="middle">{t("submitted")}</text>
    <text y={371} fill={muted} fontSize={15} {...fit(t("overlap"), width)}>{t("overlap")}</text>
  </> };
}

function heatColor(value: number) {
  const a = value < 60 ? 2 : 3;
  const weight = value < 60 ? value / 60 : (value - 60) / 40;
  const shade = `color-mix(in oklab, ${color(a)} ${(1 - weight) * 100}%, ${color(a === 2 ? 3 : 1)})`;
  return `color-mix(in oklab, ${shade} 52%, ${paper})`;
}

function heat({ points, students, width, compact, t }: Plot) {
  const left = compact ? 92 : 216;
  const cell = (width - left) / points.length;
  const row = compact ? 50 : 38;
  const keyTop = 110 + row * students.length;
  return { height: keyTop + points.length * 29, content: <>
    {[0, 60, 100].map((v, i) => <g key={v} transform={`translate(${i * 70},0)`}>
      <rect width={16} height={16} y={4} rx={2} fill={heatColor(v)} />
      <text x={21} y={18} fontFamily={mono} fontSize={14}>{v}%</text>
    </g>)}
    <text x={width} y={18} textAnchor="end" fontSize={14} fill={muted}>— {t("unrated")}</text>
    <text y={57} fill={muted}>{t("students")}</text>
    {points.map((p, i) => <text x={left + (i + 0.5) * cell} y={57} key={p.number} textAnchor="middle" fontSize={14} fontFamily={mono}>{p.number}</text>)}
    {students.map((s, index) => <g key={s.username} transform={`translate(0,${70 + index * row})`}>
      <text y={compact ? 18 : 24} {...fit(s.name, compact ? left - 4 : 90)}>{s.name}</text>
      <text y={compact ? 39 : 24} x={compact ? 0 : 97} fontFamily={mono} fill={muted} fontSize={14} {...fit(s.username, compact ? left - 4 : 114, 14)}>{s.username}</text>
      {points.map((p, i) => {
        const rate = s.scores[p.number]?.rate;
        const label = rate == null ? "—" : String(rate);
        return <g key={p.number}>
          <rect x={left + cell * i + 1} y={1} width={cell - 2} height={row - 2} rx={3} fill={rate == null ? paper : heatColor(rate)} />
          <text x={left + cell * (i + 0.5)} y={row / 2 + 5} fontFamily={mono} fontSize={compact ? 14 : 16} textAnchor="middle" {...fit(label, cell - 5, compact ? 14 : 16)}>{label}</text>
        </g>;
      })}
    </g>)}
    {points.map((p, i) => <text key={p.number} y={keyTop + 29 * i} {...fit(p.title, width)}>{p.title}</text>)}
  </> };
}

function cloud({ points, width, compact, t }: Plot) {
  const rows = lossCloud(points, width);
  let y = 12;
  const content = rows.map((row, i) => {
    const cy = y + row.height / 2;
    let x = (width - row.width) / 2;
    y += row.height;
    return <g key={row.words[0].point.number}>
      {row.words.map(({ label, point, width: span, size }, j) => {
        const cx = x + span / 2;
        x += span;
        return <text key={point.number} x={cx} y={cy + size * 0.34} fill={color((i + j) % 3)} fontSize={size}
          textAnchor="middle" fontWeight={600} {...fit(label, span - 20, size)}>{label}<title>{point.title} ×{point.lost}</title></text>;
      })}
    </g>;
  });
  const note = t("lossNote");
  return { height: y + (compact ? 76 : 50), content: <>
    {content}
    <path d={`M0 ${y + 12}H${width}`} stroke={rule} />
    <text y={y + 42} fontSize={15} {...fit(note, width, 15)}>{note}</text>
    {compact && <text y={y + 67} fontSize={15}>{t("review")}</text>}
    {!compact && <text x={width} y={y + 42} fontSize={15} textAnchor="end">{t("review")}</text>}
  </> };
}
