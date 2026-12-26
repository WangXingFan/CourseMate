import type { LabSeries } from "@/public/vendor/signal-lab/core.mjs";

type Control = [label: string, values: number[]];
type Experiment = { task: string; controls: Control[]; trials: number[][]; headings: string[] };

// Keys are the first appended field in each paper. Earlier editions have
// none of these keys and keep their original forms.
export const operations: Record<string, Experiment> = {
  reverseSpan: { task: "L1-1", controls: [["mirror", [0, 1]], ["t / s", [0, 0.5, 1, 2, 3, 4]]], trials: [[1, 0.5]], headings: ["x(t)", "x(−t)", "xₑ+xₒ"] },
  energyWindows: { task: "L1-1", controls: [["T / s", [1, 2, 4, 8]]], trials: [[2], [4]], headings: ["E₁", "P₁", "E₂", "P₂"] },
  cascade: { task: "L1-2", controls: [["connection", [0, 1]]], trials: [[0], [1]], headings: ["h₁(1)", "h₂(1)", "y(1)"] },
  wideRise: { task: "L1-3", controls: [["T / s", [1, 0.5, 0.2, 0.05]]], trials: [[0.5], [0.05]], headings: ["1/T", "y(0⁻)", "y(T)"] },
  convArea: { task: "L1-4", controls: [["A", [1, 2, 3]], ["W / s", [1, 1.5, 2]], ["limit", [2, 4]]], trials: [[2, 1.5, 2], [2, 1.5, 4]], headings: ["∫x", "∫h", "∫₀ᵇ y"] },
  factorDelays: { task: "L1-4", controls: [["Δx / s", [0, -1, 0.5, 1.5]], ["Δh / s", [0, -0.5, 0.5, 1]]], trials: [[0, 0], [1.5, -0.5]], headings: ["startX", "startH", "startY"] },
  projection: { task: "L2-1", controls: [["k", [2, 1, 3]]], trials: [[1], [3]], headings: ["⟨x,φ⟩", "⟨φ,φ⟩", "coefficient", "residual"] },
  inverseLow: { task: "L2-2", controls: [["B / Hz", [0.5, 1, 2, 3, 6]]], trials: [[1], [3]], headings: ["x(0)", "x̂(0)", "error"] },
  sidebands: { task: "L2-2", controls: [["f₀ / Hz", [3, 4, 6, 8]]], trials: [[6]], headings: ["negative", "positive"] },
  linearError: { task: "L2-3", controls: [["N", [4, 5, 6, 8]]], trials: [[4], [6]], headings: ["y[0]", "ŷ[0]", "maxError"] },
  gateSpectrum: { task: "L2-4", controls: [["T / s", [0.5, 0.25, 1, 2]]], trials: [[0.25], [1]], headings: ["nulls", "width", "|Y(11)|/T"] },
  poleShift: { task: "L3-1", controls: [["a / s⁻¹", [0, -2, 1, 3]]], trials: [[3], [-2]], headings: ["pole", "roc"] },
  rocStrip: { task: "L3-3", controls: [["r / s⁻¹", [-2, 0, 1]], ["l / s⁻¹", [1, -2, 0]]], trials: [[-2, 1], [1, -2], [1, 1]], headings: ["right", "left", "roc"] },
};

type Curve = [string, (x: number) => number];
type Reading = {
  range: [number, number];
  series: LabSeries[];
  values: (string | number)[];
  unit?: string;
  cursor?: number;
};

function curves(range: [number, number], series: Curve[], values: Reading["values"], unit = "s", cursor?: number): Reading {
  return { range, values, unit, cursor, series: series.map(([label, fn]) => ({
    label, points: Array.from({ length: 401 }, (_, i) => {
      const x = range[0] + (range[1] - range[0]) * i / 400;
      return [x, fn(x)];
    }),
  })) };
}

const tau = 2 * Math.PI;
const sinc = (x: number) => x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
const triangle = (x: number) => Math.max(0, Math.min(2 * (x + 1), 4 * (4 - x) / 3));

function symmetry(reverse: number, t: number) {
  const a = triangle(t), b = triangle(-t);
  const view = curves([-4, 4], [["x(t)", triangle]], [a, b, (a+b)/2 + (a-b)/2]);
  if (reverse) view.series.push({ label: "x(−t)", points: [[-4, 0], [-1, 4], [1, 0], [4, 0]], dash: "6 4" });
  view.series.push({ label: "±t", pointsOnly: true, stems: true, points: [[-t, b], [t, a]] });
  return view;
}

function energy(window: number) {
  const pulse = (x: number) => Number(Math.abs(x) < 0.5);
  const cosine = (x: number) => Math.cos(tau * x);
  // All selectable windows contain the full pulse and whole cosine cycles.
  return curves([-window/2, window/2], [["|x₁|²", pulse], ["|x₂|²", (x) => cosine(x) ** 2]], [1, 1/window, window/2, 0.5]);
}

function branches(parallel: number) {
  const h1 = (t: number) => Math.exp(-t);
  const h2 = (t: number) => 2 * h1(t);
  const output = (t: number) => parallel ? h1(t) + h2(t) : 2 * t * h1(t);
  return curves([0, 4], [["h₁", h1], ["h₂", h2], ["y", output]], [h1(1), h2(1), output(1)], "s", 1);
}

function pulseResponse(width: number) {
  const response = (t: number) => t <= 0 ? 0 : -Math.expm1(-Math.min(t, width)) / width * Math.exp(-Math.max(0, t-width));
  return curves([-0.25, 2.25], [["y(t)", response], ["h(t)", (t) => t < 0 ? 0 : Math.exp(-t)]], [1/width, response(0), response(width)], "s", width);
}

function rectangles(height: number, width: number, limit: number, dx = 0, dh = 0): Reading {
  const shifted = limit === 0;
  const w = shifted ? 1 : 2;
  const start = dx + dh;
  const range: [number, number] = shifted ? [-2, 5] : [0, 4];
  const rect = (a: number, b: number, h: number): LabSeries["points"] => [[range[0], 0], [a, 0], [a, h], [b, h], [b, 0], [range[1], 0]];
  const plateau = height*width;
  const loss = height * Math.max(0, width + w - limit) ** 2 / 2;
  return {
    range, cursor: shifted ? undefined : limit,
    values: shifted ? [dx, dh, start] : [plateau, w, plateau*w - loss],
    series: [
      { label: "x", points: rect(dx, dx+width, height), dash: "6 4" },
      { label: "h", points: rect(dh, dh+w, 1), dash: "3 3" },
      { label: "x ∗ h", points: [[range[0], 0], [start, 0], [start+width, plateau], [start+w, plateau], [start+w+width, 0], [range[1], 0]] },
    ],
  };
}

function projection(k: number) {
  const input = (t: number) => 2*Math.cos(tau*t) + Math.sin(2*tau*t);
  const basis = (t: number) => Math.cos(k*tau*t);
  const mean = (fn: (t: number) => number) => Array.from({length: 128}, (_, i) => fn(i/128)).reduce((a, b) => a+b) / 128;
  const dot = mean((t) => input(t)*basis(t)), norm = mean((t) => basis(t)**2);
  const projected = (t: number) => dot/norm * basis(t);
  const residual = (t: number) => input(t) - projected(t);
  return curves([0, 1], [["x", input], ["cφ", projected], ["x−cφ", residual]], [dot, norm, dot/norm, mean((t) => residual(t)**2)]);
}

function inverse(b: number) {
  // Even spectrum; midpoint quadrature of the positive-frequency half.
  const df = b/256;
  const recovered = (t: number) => {
    let sum = 0;
    for (let i=0; i<256; i++) {
      const f = (i+0.5)*df;
      sum += Math.cos(tau*f*t)/(1+f*f);
    }
    return 2*df*sum/Math.PI;
  };
  const peak = recovered(0);
  return curves([-1, 1], [["x", (t) => Math.exp(-tau*Math.abs(t))], ["x̂", recovered]], [1, peak, 1-peak], "s", 0);
}

function modulation(fc: number) {
  const spectrum = (f: number) => Math.max(0, 1-Math.abs(f)/2);
  const edges = (f: number) => [f-2, f, f+2].join(" · ");
  return curves([-10, 10], [["X", spectrum], ["Y", (f) => (spectrum(f-fc)+spectrum(f+fc))/2]], [edges(-fc), edges(fc)], "Hz");
}

// Compare full linear convolution with the inverse DFT of X[k]H[k].
function filtering(n: number): Reading {
  const x = [1, 2, 1, 1], h = [1, -1, 2];
  const y = Array.from({ length: x.length+h.length-1 }, (_, i) => h.reduce((sum, v, j) => sum + v*(x[i-j] ?? 0), 0));
  function dft(input: number[], k: number) {
    let real = 0, imag = 0;
    input.forEach((v, i) => {
      real += v*Math.cos(tau*k*i/n);
      imag -= v*Math.sin(tau*k*i/n);
    });
    return { real, imag };
  }
  const product = Array.from({ length: n }, (_, k) => {
    const a = dft(x, k), b = dft(h, k);
    return { real: a.real*b.real - a.imag*b.imag, imag: a.imag*b.real + a.real*b.imag };
  });
  const output = product.map((_, i) => product.reduce((sum, v, k) =>
    sum + v.real*Math.cos(tau*k*i/n) - v.imag*Math.sin(tau*k*i/n), 0) / n);
  const error = Math.max(...y.map((v, i) => Math.abs(v - (output[i] ?? 0))));
  return {
    range: [-0.5, Math.max(n, y.length)-0.5], unit: "n", values: [y[0], output[0], error],
    series: [
      { label: "x ∗ h", stems: true, pointsOnly: true, points: y.map((v, i) => [i, v]) },
      { label: "IDFT(XH)", pointsOnly: true, points: output.map((v, i) => [i, v]) },
    ],
  };
}

function gatedSpectrum(width: number) {
  const first = (f: number) => sinc((f-10)*width);
  const second = (f: number) => sinc((f-12)*width);
  const total = (f: number) => Math.abs(first(f)+second(f));
  return curves([4, 18], [["|Y|/T", total], ["|W(f−10)|/T", (f) => Math.abs(first(f))], ["|W(f−12)|/T", (f) => Math.abs(second(f))]],
    [[10-1/width, 10+1/width].join(" · "), 2/width, total(11)], "Hz");
}

function convergence(right: number, left?: number): Reading {
  const series: LabSeries[] = [{ label: left == null ? "ROC" : "R", points: [[right, 1], [4, 1]] }];
  const values: string[] = [];
  if (left == null) {
    values.push(String(right), `σ > ${right}`);
  } else {
    series.push({ label: "L", points: [[-4, 2], [left, 2]] });
    const common = right < left;
    series.push({ label: "ROC", points: [[right, 3], [left, 3]] });
    values.push(`σ > ${right}`, `σ < ${left}`, common ? `${right} < σ < ${left}` : "∅");
  }
  return { range: [-4, 4], unit: "s⁻¹", series, values };
}

export function observeOperation(id: string, [a, b, c]: number[]): Reading {
  switch (id) {
    case "reverseSpan": return symmetry(a, b);
    case "energyWindows": return energy(a);
    case "cascade": return branches(a);
    case "wideRise": return pulseResponse(a);
    case "convArea": return rectangles(a, b, c);
    case "factorDelays": return rectangles(1, 1, 0, a, b);
    case "projection": return projection(a);
    case "inverseLow": return inverse(a);
    case "sidebands": return modulation(a);
    case "linearError": return filtering(a);
    case "gateSpectrum": return gatedSpectrum(a);
    case "poleShift": return convergence(a-1);
    case "rocStrip": return convergence(a, b);
    default: throw new Error(`Unknown lab operation: ${id}`);
  }
}
