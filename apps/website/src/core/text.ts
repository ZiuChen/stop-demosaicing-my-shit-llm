export type CorpusLocale = "zh-CN" | "en" | "ja";

const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Split text into grapheme clusters (handles emoji, ZWJ sequences, combining marks). */
export function splitGraphemes(text: string): string[] {
  return Array.from(graphemeSegmenter.segment(text), (part) => part.segment);
}

export function graphemeCount(text: string): number {
  let count = 0;
  for (const _part of graphemeSegmenter.segment(text)) {
    count += 1;
  }
  return count;
}

/** Normalizes line endings and drops trailing blank lines. */
export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/\n+$/u, "");
}

export function splitParagraphs(text: string): string[] {
  return normalizeNewlines(text).split("\n");
}

/** Grapheme count per paragraph (explicit newlines are preserved as paragraph boundaries). */
export function paragraphGraphemeCounts(text: string): number[] {
  return splitParagraphs(text).map((paragraph) => graphemeCount(paragraph));
}

export function totalGraphemeCount(text: string): number {
  return paragraphGraphemeCounts(text).reduce((sum, n) => sum + n, 0);
}

export function detectLanguage(text: string): CorpusLocale {
  if (/[\u3040-\u30ff]/u.test(text)) {
    return "ja";
  }
  if (/[\u3400-\u9fff\uf900-\ufaff]/u.test(text)) {
    return "zh-CN";
  }
  return "en";
}

/**
 * Truncate or pad each paragraph of `text` so it matches `counts` grapheme-for-grapheme.
 * Padding uses `fill` (one grapheme per missing slot).
 */
export function adjustTextToCounts(text: string, counts: number[], fill = "。"): string {
  const paragraphs = splitParagraphs(text);
  const fillGraphemes = splitGraphemes(fill);
  return counts
    .map((target, index) => {
      const graphemes = splitGraphemes(paragraphs[index] ?? "");
      if (graphemes.length === target) {
        return graphemes.join("");
      }
      if (graphemes.length > target) {
        return graphemes.slice(0, target).join("");
      }
      const out = [...graphemes];
      let fillIndex = 0;
      while (out.length < target) {
        out.push(fillGraphemes[fillIndex % fillGraphemes.length] ?? "。");
        fillIndex += 1;
      }
      return out.join("");
    })
    .join("\n");
}
