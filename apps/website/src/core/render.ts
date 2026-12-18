import { type MeasureText, type TextLayout, fitTextToBox, wrapText } from "./layout.ts";
import { pixelateBlocks } from "./mosaic.ts";

export const DEFAULT_FONT_STACK =
  'ui-sans-serif, system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function canvasFont(
  fontWeight: number,
  fontSize: number,
  fontFamily = DEFAULT_FONT_STACK,
): string {
  return `${fontWeight} ${fontSize}px ${fontFamily}`;
}

export function createTextMeasure(fontFamily = DEFAULT_FONT_STACK): MeasureText {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas is not supported in this browser");
  }
  return (text, fontSize, fontWeight) => {
    ctx.font = canvasFont(fontWeight, fontSize, fontFamily);
    return ctx.measureText(text).width;
  };
}

function require2d(
  canvas: HTMLCanvasElement,
  options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", options);
  if (!ctx) {
    throw new Error("2D canvas is not supported in this browser");
  }
  return ctx;
}

function pixelateCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  blockSize: number,
): void {
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  pixelateBlocks(
    { data: imageData.data, width: imageData.width, height: imageData.height },
    blockSize,
  );
  ctx.putImageData(imageData, 0, 0);
}

export interface TextRenderOptions {
  /** The decoy text to rasterize and pixelate. Never the original text. */
  text: string;
  maxWidth: number;
  fontSize: number;
  fontWeight?: number;
  lineHeight?: number;
  blockSize: number;
  padding?: number;
  background: string;
  foreground: string;
  scale?: number;
  fontFamily?: string;
}

export interface RenderOutput {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  logicalWidth: number;
  logicalHeight: number;
  lineCount: number;
}

/** Renders decoy text to a canvas and pixelates it into mosaic blocks. */
export function renderMosaicText(options: TextRenderOptions): RenderOutput {
  const scale = options.scale ?? 2;
  const fontWeight = options.fontWeight ?? 400;
  const lineHeight = options.lineHeight ?? 1.35;
  const padding = Math.max(0, options.padding ?? options.blockSize);
  const fontFamily = options.fontFamily ?? DEFAULT_FONT_STACK;

  const measure = createTextMeasure(fontFamily);
  const layout = wrapText(options.text, {
    maxWidth: Math.max(1, options.maxWidth),
    fontSize: options.fontSize,
    fontWeight,
    lineHeight,
    measure,
  });

  let contentWidth = 1;
  for (const line of layout.lines) {
    if (line.width > contentWidth) {
      contentWidth = line.width;
    }
  }

  const logicalWidth = Math.ceil(contentWidth + padding * 2);
  const logicalHeight = Math.ceil(layout.height + padding * 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(logicalWidth * scale));
  canvas.height = Math.max(1, Math.round(logicalHeight * scale));

  const ctx = require2d(canvas);
  if (options.background !== "transparent") {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.scale(scale, scale);
  ctx.font = canvasFont(fontWeight, options.fontSize, fontFamily);
  ctx.fillStyle = options.foreground;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const lineBox = options.fontSize * lineHeight;
  layout.lines.forEach((line, index) => {
    if (line.text) {
      ctx.fillText(line.text, padding, padding + lineBox * (index + 0.5));
    }
  });

  pixelateCanvas(canvas, ctx, Math.max(1, Math.round(options.blockSize * scale)));

  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
    logicalWidth,
    logicalHeight,
    lineCount: layout.lines.length,
  };
}

export interface PatchOptions {
  text: string;
  width: number;
  height: number;
  blockSize: number;
  padding: number;
  background: string;
  foreground: string;
  fontWeight?: number;
  lineHeight?: number;
  /** null → auto-fit the largest font size that fits the box. */
  fontSize?: number | null;
  maxFontSize?: number;
  fontFamily?: string;
}

export interface PatchResult {
  canvas: HTMLCanvasElement;
  fontSize: number;
  blockSize: number;
  lineCount: number;
  autoFontSize: boolean;
}

export function patchPadding(width: number, height: number): number {
  return Math.min(8, Math.max(2, Math.floor(Math.min(width, height) * 0.03)));
}

export interface FitPatchOptions {
  fontWeight?: number;
  lineHeight?: number;
  maxFontSize?: number;
  maxLines?: number;
  fontFamily?: string;
}

/** Largest font size at which `text` wraps inside a selection of the given size. */
export function fitPatchFontSize(
  text: string,
  width: number,
  height: number,
  padding: number,
  options: FitPatchOptions = {},
): number {
  const innerWidth = Math.max(1, Math.round(width) - padding * 2);
  const innerHeight = Math.max(1, Math.round(height) - padding * 2);
  const measure = createTextMeasure(options.fontFamily);
  const fit = fitTextToBox(text, innerWidth, innerHeight, {
    fontWeight: options.fontWeight ?? 400,
    lineHeight: options.lineHeight ?? 1.3,
    measure,
    minFontSize: 6,
    maxFontSize: options.maxFontSize ?? 160,
    maxLines: options.maxLines ?? 16,
  });
  return fit.fontSize;
}

/** Renders a decoy mosaic patch sized exactly to a screenshot selection. */
export function renderMosaicPatch(options: PatchOptions): PatchResult {
  const width = Math.max(1, Math.round(options.width));
  const height = Math.max(1, Math.round(options.height));
  const fontWeight = options.fontWeight ?? 400;
  const lineHeight = options.lineHeight ?? 1.3;
  const fontFamily = options.fontFamily ?? DEFAULT_FONT_STACK;
  const padding = Math.min(
    Math.max(0, Math.round(options.padding)),
    Math.floor(Math.min(width, height) / 4),
  );
  const innerWidth = Math.max(1, width - padding * 2);
  const innerHeight = Math.max(1, height - padding * 2);

  const measure = createTextMeasure(fontFamily);
  const autoFontSize = options.fontSize == null;
  let fontSize: number;
  let layout: TextLayout;

  if (autoFontSize) {
    const fit = fitTextToBox(options.text, innerWidth, innerHeight, {
      fontWeight,
      lineHeight,
      measure,
      minFontSize: 6,
      maxFontSize: options.maxFontSize ?? 160,
      maxLines: 16,
    });
    fontSize = fit.fontSize;
    layout = fit.layout;
  } else {
    fontSize = options.fontSize ?? 16;
    layout = wrapText(options.text, {
      maxWidth: innerWidth,
      fontSize,
      fontWeight,
      lineHeight,
      measure,
    });
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = require2d(canvas);

  if (options.background !== "transparent") {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.font = canvasFont(fontWeight, fontSize, fontFamily);
  ctx.fillStyle = options.foreground;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const lineBox = fontSize * lineHeight;
  layout.lines.forEach((line, index) => {
    if (line.text) {
      ctx.fillText(line.text, padding, padding + lineBox * (index + 0.5));
    }
  });

  const blockSize = Math.max(1, Math.round(options.blockSize));
  pixelateCanvas(canvas, ctx, blockSize);

  return { canvas, fontSize, blockSize, lineCount: layout.lines.length, autoFontSize };
}

export function createSourceCanvas(
  image: CanvasImageSource,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = require2d(canvas, { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Draws the untouched screenshot, then overlays the mosaic patch on the selected region. */
export function composeScreenshot(
  source: CanvasImageSource,
  width: number,
  height: number,
  patch: HTMLCanvasElement | null,
  rect: Rect | null,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = require2d(canvas);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (patch && rect) {
    ctx.drawImage(patch, rect.x, rect.y, rect.w, rect.h);
  }
  return canvas;
}

export function drawCanvasInto(target: HTMLCanvasElement, source: HTMLCanvasElement): void {
  if (target.width !== source.width) {
    target.width = source.width;
  }
  if (target.height !== source.height) {
    target.height = source.height;
  }
  const ctx = require2d(target);
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.drawImage(source, 0, 0);
}
