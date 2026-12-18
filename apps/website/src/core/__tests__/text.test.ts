import { expect, test } from "vite-plus/test";
import {
  adjustTextToCounts,
  detectLanguage,
  graphemeCount,
  paragraphGraphemeCounts,
  splitGraphemes,
  totalGraphemeCount,
} from "../text.ts";

test("counts grapheme clusters instead of UTF-16 code units", () => {
  expect("😀".length).toBe(2);
  expect(graphemeCount("😀")).toBe(1);
  expect(graphemeCount("👨‍👩‍👧‍👦")).toBe(1);
  expect(graphemeCount("e\u0301")).toBe(1);
  expect(splitGraphemes("a👨‍👩‍👧‍👦b")).toEqual(["a", "👨‍👩‍👧‍👦", "b"]);
});

test("counts CJK and ASCII graphemes", () => {
  expect(graphemeCount("今晚打算吃什么")).toBe(7);
  expect(graphemeCount("疯狂星期四 V 我 50")).toBe(12);
  expect(graphemeCount("")).toBe(0);
});

test("splits paragraphs and ignores trailing blank lines", () => {
  expect(paragraphGraphemeCounts("第一行\n第二行\n\n第四行\n\n")).toEqual([3, 3, 0, 3]);
  expect(paragraphGraphemeCounts("a\r\nb")).toEqual([1, 1]);
  expect(totalGraphemeCount("ab\ncde")).toBe(5);
  expect(paragraphGraphemeCounts("")).toEqual([0]);
});

test("detects language by script", () => {
  expect(detectLanguage("今晚吃什么")).toBe("zh-CN");
  expect(detectLanguage("こんにちは世界")).toBe("ja");
  expect(detectLanguage("今日はいい天気")).toBe("ja");
  expect(detectLanguage("hello world")).toBe("en");
});

test("adjustTextToCounts truncates and pads per paragraph", () => {
  expect(adjustTextToCounts("abcdef", [3])).toBe("abc");
  expect(adjustTextToCounts("ab", [5], "。")).toBe("ab。。。");
  expect(adjustTextToCounts("ab\ncd", [4, 1], "。")).toBe("ab。。\nc");
  expect(adjustTextToCounts("\nab", [0, 2], "。")).toBe("\nab");
  const emojiAdjusted = adjustTextToCounts("👨‍👩‍👧‍👦", [2], "。");
  expect(graphemeCount(emojiAdjusted)).toBe(2);
});
