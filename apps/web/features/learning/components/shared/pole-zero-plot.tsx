"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { useIsMobile } from "@/shared/hooks/use-mobile";

export type ComplexPoint = {
  re: number;
  im: number;
  label?: string;
};

export type RocRegion = {
  kind: "right" | "left";
  boundary: number;
  label?: string;
};

// Narrower viewBox on mobile keeps labels legible (DESIGN.md §3.3).
const WIDTH = 640;
const MOBILE_WIDTH = 420;
const HEIGHT = 380;
const PADDING = { left: 52, right: 18, top: 22, bottom: 40 };

export function PoleZeroPlot({
  poles,
  zeros = [],
  roc,
  xDomain = [-6, 6],
  yDomain = [-5, 5],
  frequencyAxis = false,
  height = HEIGHT,
  className,
  onPoleMove,
}: {
  poles: readonly ComplexPoint[];
  zeros?: readonly ComplexPoint[];
  roc: RocRegion;
  xDomain?: readonly [number, number];
  yDomain?: readonly [number, number];
  frequencyAxis?: boolean;
  height?: number;
  className?: string;
  onPoleMove?: (point: ComplexPoint) => void;
}) {
  const mobile = useIsMobile();
  const width = mobile ? MOBILE_WIDTH : WIDTH;
  const [xMin, xMax] = xDomain;
  const [yMin, yMax] = yDomain;
  const innerWidth = width - PADDING.left - PADDING.right;
  const innerHeight = height - PADDING.top - PADDING.bottom;
  const xScale = React.useCallback(
    (value: number) => PADDING.left + ((value - xMin) / (xMax - xMin)) * innerWidth,
    [innerWidth, xMax, xMin],
  );
  const yScale = React.useCallback(
    (value: number) => PADDING.top + (1 - (value - yMin) / (yMax - yMin)) * innerHeight,
    [innerHeight, yMax, yMin],
  );

  const xTicks = buildTicks(xMin, xMax, mobile ? 6 : 10);
  const yUnit = frequencyAxis ? 2 * Math.PI : 1;
  const yTicks = buildTicks(yMin / yUnit, yMax / yUnit, frequencyAxis ? 13 : 10);
  const rocLeft = roc.kind === "right" ? xScale(roc.boundary) : PADDING.left;
  const rocRight = roc.kind === "right" ? width - PADDING.right : xScale(roc.boundary);
  const movePole = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!onPoleMove) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * width / rect.width;
    const y = (event.clientY - rect.top) * height / rect.height;
    onPoleMove({ re: Math.max(xMin, Math.min(xMax, xMin + (x - PADDING.left) * (xMax - xMin) / innerWidth)), im: Math.max(yMin, Math.min(yMax, yMax - (y - PADDING.top) * (yMax - yMin) / innerHeight)) });
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="s-plane pole-zero plot"
      className={cn("h-auto w-full overflow-visible", className)}
      style={onPoleMove ? { touchAction: "none", cursor: "crosshair" } : undefined}
      onPointerDown={onPoleMove ? (event) => { event.currentTarget.setPointerCapture(event.pointerId); movePole(event); } : undefined}
      onPointerMove={onPoleMove ? (event) => { if (event.buttons === 1) movePole(event); } : undefined}
      onPointerUp={onPoleMove ? (event) => { event.currentTarget.releasePointerCapture(event.pointerId); } : undefined}
    >
      <rect
        x={rocLeft}
        y={PADDING.top}
        width={Math.max(0, rocRight - rocLeft)}
        height={innerHeight}
        fill="var(--chart-1)"
        fillOpacity={0.08}
      />
      <line
        x1={xScale(roc.boundary)}
        x2={xScale(roc.boundary)}
        y1={PADDING.top}
        y2={height - PADDING.bottom}
        stroke="var(--chart-1)"
        strokeDasharray="5 4"
        strokeWidth={1.4}
      />
      {roc.label ? (
        <text
          x={roc.kind === "right" ? width - PADDING.right - 6 : PADDING.left + 6}
          y={PADDING.top + 16}
          textAnchor={roc.kind === "right" ? "end" : "start"}
          fontSize={14}
          fill="var(--chart-1)"
        >
          {roc.label}
        </text>
      ) : null}

      {yTicks.map((tick) => (
        <line
          key={`gy-${tick}`}
          x1={PADDING.left}
          x2={width - PADDING.right}
          y1={yScale(tick * yUnit)}
          y2={yScale(tick * yUnit)}
          stroke="var(--border)"
          strokeOpacity={0.45}
          strokeWidth={1}
        />
      ))}
      {xTicks.map((tick) => (
        <line
          key={`gx-${tick}`}
          x1={xScale(tick)}
          x2={xScale(tick)}
          y1={PADDING.top}
          y2={height - PADDING.bottom}
          stroke="var(--border)"
          strokeOpacity={0.45}
          strokeWidth={1}
        />
      ))}

      <line
        x1={PADDING.left}
        x2={width - PADDING.right}
        y1={yScale(0)}
        y2={yScale(0)}
        stroke="var(--border)"
        strokeWidth={1.3}
      />
      <line
        x1={xScale(0)}
        x2={xScale(0)}
        y1={PADDING.top}
        y2={height - PADDING.bottom}
        stroke="var(--border)"
        strokeWidth={1.3}
      />

      {zeros.map((zero) => (
        <g key={`zero-${zero.re}-${zero.im}`}>
          <circle
            cx={xScale(zero.re)}
            cy={yScale(zero.im)}
            r={5}
            fill="var(--background)"
            stroke="var(--chart-2)"
            strokeWidth={1.8}
          />
          {zero.label ? (
            <text x={xScale(zero.re) + 8} y={yScale(zero.im) - 7} fontSize={14} fill="var(--chart-2)">
              {zero.label}
            </text>
          ) : null}
        </g>
      ))}

      {poles.map((pole) => (
        <g key={`pole-${pole.re}-${pole.im}`}>
          <line
            x1={xScale(pole.re) - 5}
            y1={yScale(pole.im) - 5}
            x2={xScale(pole.re) + 5}
            y2={yScale(pole.im) + 5}
            stroke="var(--chart-4)"
            strokeWidth={2}
          />
          <line
            x1={xScale(pole.re) - 5}
            y1={yScale(pole.im) + 5}
            x2={xScale(pole.re) + 5}
            y2={yScale(pole.im) - 5}
            stroke="var(--chart-4)"
            strokeWidth={2}
          />
          {pole.label ? (
            <text x={xScale(pole.re) + 8} y={yScale(pole.im) - 7} fontSize={14} fill="var(--chart-4)">
              {pole.label}
            </text>
          ) : null}
        </g>
      ))}

      {xTicks.map((tick) => (
        <text
          key={`tx-${tick}`}
          x={xScale(tick)}
          y={height - PADDING.bottom + 20}
          textAnchor="middle"
          fontSize={14}
          fontFamily="var(--font-mono)"
          fill="var(--muted-foreground)"
        >
          {formatTick(tick)}
        </text>
      ))}
      {yTicks.map((tick) => (
        <text
          key={`ty-${tick}`}
          x={PADDING.left - 9}
          y={yScale(tick * yUnit) + 5}
          textAnchor="end"
          fontSize={14}
          fontFamily="var(--font-mono)"
          fill="var(--muted-foreground)"
        >
          {formatTick(tick)}
        </text>
      ))}
      <text x={width - PADDING.right} y={height - 4} textAnchor="end" fontSize={14} fontStyle="italic" fontFamily="var(--font-display)" fill="var(--muted-foreground)">
        Re(s)
      </text>
      <text x={PADDING.left} y={15} fontSize={14} fontStyle="italic" fontFamily="var(--font-display)" fill="var(--muted-foreground)">
        {frequencyAxis ? "Im(s) / 2π (Hz)" : "Im(s)"}
      </text>
    </svg>
  );
}

function buildTicks(min: number, max: number, maxUnitSpan: number): number[] {
  const ticks: number[] = [];
  const end = Math.floor(max);
  const target = Math.max(1, (max - min) / maxUnitSpan);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = ([1, 2, 5, 10].find((value) => value * magnitude >= target) ?? 10) * magnitude;
  const start = Math.ceil(min / step) * step;
  for (let value = start; value <= end; value += step) ticks.push(value);
  return ticks;
}

function formatTick(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
