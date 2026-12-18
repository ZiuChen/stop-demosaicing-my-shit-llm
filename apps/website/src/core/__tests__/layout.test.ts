import { expect, test } from "vite-plus/test";
import { type MeasureText, fitTextToBox, splitBreakUnits, wrapText } from "../layout.ts";
import { splitGraphemes } from "../text.ts";

const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/u;

/** Fake measure: CJK = 1em, everything else = 0.55em. */
const fakeMeasure: MeasureText = (text, fontSize) => {
  let em = 0;
  for (const grapheme of splitGraphemes(text)) {
    em += CJK.test(grapheme) ? 1 : 0.55;
  }
  return em * fontSize;
};

const baseOptions = { fontSize: 10, fontWeight: 400, lineHeight: 1.2, measure: fakeMeasure };

test("splits break units keeping Latin words together", () => {
  expect(splitBreakUnits("hello world")).toEqual(["hello", " ", "world"]);
  expect(splitBreakUnits("今晚eat饭")).toEqual(["今", "晚", "eat", "饭"]);
});

test("wraps CJK by grapheme and respects max width", () => {
  const layout = wrapText("今晚打算吃什么", { ...baseOptions, maxWidth: 40 });
  expect(layout.lines.map((line) => line.text)).toEqual(["今晚打算", "吃什么"]);
  expect(layout.height).toBeCloseTo(24);
});

test("wraps Latin at word boundaries", () => {
  const layout = wrapText("hello world", { ...baseOptions, maxWidth: 50 });
  expect(layout.lines.map((line) => line.text)).toEqual(["hello", "world"]);
});

test("breaks a single overlong word by grapheme", () => {
  const layout = wrapText("supercalifragilistic", { ...baseOptions, maxWidth: 30 });
  expect(layout.lines.length).toBeGreaterThan(1);
  for (const line of layout.lines) {
    expect(line.width).toBeLessThanOrEqual(30.0001);
    expect(line.text.length).toBeGreaterThan(0);
  }
});

test("preserves explicit blank lines", () => {
  const layout = wrapText("ab\n\ncd", { ...baseOptions, maxWidth: 100 });
  expect(layout.lines.map((line) => line.text)).toEqual(["ab", "", "cd"]);
  expect(layout.height).toBeCloseTo(36);
});

test("fitTextToBox picks the largest font size that fits", () => {
  const result = fitTextToBox("今晚打算吃什么", 200, 60, {
    fontWeight: 400,
    lineHeight: 1.2,
    measure: fakeMeasure,
  });
  // 7 CJK glyphs on one line: 7 * 28 = 196 <= 200, 28 * 1.2 = 33.6 <= 60
  expect(result.fontSize).toBe(28);
  expect(result.lines.length).toBe(1);
  expect(result.layout.width).toBeLessThanOrEqual(200);
  expect(result.layout.height).toBeLessThanOrEqual(60);
});

test("fitTextToBox wraps to multiple lines in narrow boxes and always fits", () => {
  const boxes = [
    { width: 100, height: 100 },
    { width: 90, height: 160 },
    { width: 240, height: 44 },
    { width: 32, height: 24 },
  ];
  for (const box of boxes) {
    const result = fitTextToBox("疯狂星期四 V 我 50，谁请我吃肯德基", box.width, box.height, {
      fontWeight: 400,
      lineHeight: 1.2,
      measure: fakeMeasure,
      minFontSize: 4,
      maxLines: 12,
    });
    expect(result.fontSize).toBeGreaterThan(0);
    expect(result.layout.width).toBeLessThanOrEqual(box.width);
    expect(result.layout.height).toBeLessThanOrEqual(box.height + 0.001);
  }
});

test("fitTextToBox handles empty text", () => {
  const result = fitTextToBox("", 100, 50, {
    fontWeight: 400,
    lineHeight: 1.2,
    measure: fakeMeasure,
    minFontSize: 10,
  });
  expect(result.fontSize).toBe(10);
});
