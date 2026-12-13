"use client";

import { useEffect, useRef } from "react";

// Partial sums of the square-wave Fourier series, redrawn as harmonics are
// added one by one. Purely decorative; the canvas is aria-hidden.
export function FourierCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = reduceMotion ? 270 : 0;
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const style = getComputedStyle(canvas);
      const ink = style.getPropertyValue("--wave-ink").trim() || style.getPropertyValue("--primary").trim();
      const line = style.getPropertyValue("--wave-line").trim() || style.getPropertyValue("--chart-2").trim();
      ctx.clearRect(0, 0, w, h);

      const mid = h / 2;
      const amp = h * 0.3;
      const t = frame / 60;
      // 1 → 15 odd harmonics, holding briefly at the end of each cycle.
      const cycle = (t % 9) / 9;
      const terms = Math.max(1, Math.min(8, Math.floor(cycle * 10) + 1));
      const phase = t * 0.35;

      // Axis
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(w, mid);
      ctx.stroke();

      // Earlier partial sums as faint ghosts
      for (let k = 1; k <= terms; k++) {
        ctx.globalAlpha = k === terms ? 1 : 0.06 + (k / terms) * 0.12;
        ctx.strokeStyle = k === terms ? line : ink;
        ctx.lineWidth = k === terms ? 1.75 : 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const theta = (x / w) * Math.PI * (w < 260 ? 3 : 5) + phase;
          let y = 0;
          for (let n = 0; n < k; n++) {
            const m = 2 * n + 1;
            y += Math.sin(m * theta) / m;
          }
          const py = mid - y * (4 / Math.PI) * amp;
          if (x === 0) ctx.moveTo(x, py);
          else ctx.lineTo(x, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (!reduceMotion) {
        frame += 1;
        raf = requestAnimationFrame(draw);
      }
    };

    // Resizing clears the bitmap, including the static reduced-motion frame.
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      resize();
      if (canvas.width && canvas.height) draw();
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="h-full w-full" />;
}
