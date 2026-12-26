import { downloadBlob } from "@/shared/lib/export-download";

export async function savePointChart(svg: SVGSVGElement, filename: string) {
  const copy = svg.cloneNode(true);
  if (!(copy instanceof SVGSVGElement)) throw new Error("Invalid score chart");
  const theme = getComputedStyle(svg);
  for (const key of ["card", "border", "foreground", "muted-foreground", "font-sans", "font-mono", "font-display", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5"]) {
    copy.style.setProperty(`--${key}`, theme.getPropertyValue(`--${key}`));
  }
  const { width, height } = svg.viewBox.baseVal;
  const canvas = document.createElement("canvas");
  const scale = Math.min(3, 12000 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  copy.setAttribute("width", String(canvas.width));
  copy.setAttribute("height", String(canvas.height));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0);
    const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!file) throw new Error("PNG encoding failed");
    downloadBlob(file, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}
