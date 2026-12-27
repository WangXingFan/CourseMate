import { downloadBlob } from "@/shared/lib/export-download";

export async function saveCourseMapImage(svg: SVGSVGElement, format: "svg" | "png", name: string) {
  const copy = svg.cloneNode(true);
  if (!(copy instanceof SVGSVGElement)) throw new Error("Invalid course map");
  const style = getComputedStyle(svg);
  for (const token of ["background", "card", "foreground", "muted-foreground", "border", "primary", "accent", "success", "warning", "font-sans", "font-mono", "font-display"]) {
    copy.style.setProperty(`--${token}`, style.getPropertyValue(`--${token}`));
  }
  copy.style.removeProperty("width");
  copy.style.removeProperty("height");
  const { width, height } = svg.viewBox.baseVal;
  const scale = format === "png" ? Math.min(2, 8192 / Math.max(width, height)) : 1;
  copy.setAttribute("width", String(Math.round(width * scale)));
  copy.setAttribute("height", String(Math.round(height * scale)));
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const file = new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml;charset=utf-8" });
  if (format === "svg") { downloadBlob(file, `${name}.svg`); return; }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!png) throw new Error("PNG encoding failed");
    downloadBlob(png, `${name}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}
