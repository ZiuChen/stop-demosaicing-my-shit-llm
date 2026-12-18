import { splitGraphemes } from "./text.ts";

export type MeasureText = (text: string, fontSize: number, fontWeight: number) => number;

export interface WrapOptions {
  maxWidth: number;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  measure: MeasureText;
}

export interface TextLine {
  text: string;
  width: number;
}

export interface TextLayout {
  lines: TextLine[];
  width: number;
  height: number;
}

const CJK_CHAR =
  /[\u2E80-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/u;

function isBreakable(grapheme: string): boolean {
  return /\s/u.test(grapheme) || CJK_CHAR.test(grapheme);
}

/**
 * Splits a paragraph into wrap units: CJK glyphs and whitespace break individually,
 * Latin words stay together as one unit.
 */
export function splitBreakUnits(paragraph: string): string[] {
  const units: string[] = [];
  let word = "";
  for (const grapheme of splitGraphemes(paragraph)) {
    if (isBreakable(grapheme)) {
      if (word) {
        units.push(word);
        word = "";
      }
      units.push(grapheme);
    } else {
      word += grapheme;
    }
  }
  if (word) {
    units.push(word);
  }
  return units;
}

function wrapParagraph(paragraph: string, options: WrapOptions): TextLine[] {
  const measure = (text: string) => options.measure(text, options.fontSize, options.fontWeight);
  if (paragraph === "") {
    return [{ text: "", width: 0 }];
  }

  const lines: TextLine[] = [];
  let current = "";

  const pushCurrent = () => {
    const text = current.replace(/\s+$/u, "");
    lines.push({ text, width: measure(text) });
    current = "";
  };

  for (const unit of splitBreakUnits(paragraph)) {
    if (measure(unit) > options.maxWidth) {
      // Single unit wider than the line: fall back to grapheme-level breaking.
      for (const grapheme of splitGraphemes(unit)) {
        if (current !== "" && measure(current + grapheme) > options.maxWidth) {
          pushCurrent();
        }
        current += grapheme;
      }
      continue;
    }
    if (current !== "" && measure(current + unit) > options.maxWidth) {
      pushCurrent();
      if (/^\s+$/u.test(unit)) {
        continue;
      }
    }
    current += unit;
  }
  pushCurrent();

  return lines;
}

export function wrapText(text: string, options: WrapOptions): TextLayout {
  const paragraphs = text.replace(/\r\n?/g, "\n").split("\n");
  const lines = paragraphs.flatMap((paragraph) => wrapParagraph(paragraph, options));
  let width = 0;
  for (const line of lines) {
    if (line.width > width) {
      width = line.width;
    }
  }
  const height = lines.length * options.fontSize * options.lineHeight;
  return { lines, width, height };
}

export interface FitOptions {
  fontWeight: number;
  lineHeight: number;
  measure: MeasureText;
  minFontSize?: number;
  maxFontSize?: number;
  maxLines?: number;
}

export interface FitResult {
  fontSize: number;
  lines: TextLine[];
  layout: TextLayout;
}

/**
 * Picks the largest integer font size at which `text` wraps inside the box.
 * Every line count target is tried; the biggest achievable font size wins.
 */
export function fitTextToBox(
  text: string,
  boxWidth: number,
  boxHeight: number,
  options: FitOptions,
): FitResult {
  const minFontSize = Math.max(1, Math.floor(options.minFontSize ?? 8));
  const maxLines = Math.max(1, options.maxLines ?? 8);

  const layoutAt = (fontSize: number) =>
    wrapText(text, {
      maxWidth: Math.max(1, boxWidth),
      fontSize,
      fontWeight: options.fontWeight,
      lineHeight: options.lineHeight,
      measure: options.measure,
    });

  if (text === "") {
    const layout = layoutAt(minFontSize);
    return { fontSize: minFontSize, lines: layout.lines, layout };
  }

  const heightCap = Math.floor(boxHeight / options.lineHeight);
  const maxPossible = Math.max(minFontSize, Math.min(options.maxFontSize ?? 400, heightCap));

  let best: { fontSize: number; layout: TextLayout } | null = null;

  for (let targetLines = 1; targetLines <= maxLines; targetLines += 1) {
    let low = minFontSize;
    let high = maxPossible;
    let found = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const layout = layoutAt(mid);
      if (
        layout.lines.length <= targetLines &&
        layout.height <= boxHeight + 0.001 &&
        layout.width <= boxWidth + 0.001
      ) {
        found = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    if (found > 0) {
      const layout = layoutAt(found);
      if (
        !best ||
        found > best.fontSize ||
        (found === best.fontSize && layout.lines.length < best.layout.lines.length)
      ) {
        best = { fontSize: found, layout };
      }
    }
  }

  if (!best) {
    const layout = layoutAt(minFontSize);
    best = { fontSize: minFontSize, layout };
  }

  return { fontSize: best.fontSize, lines: best.layout.lines, layout: best.layout };
}
