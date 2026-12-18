import { expect, test } from "vite-plus/test";
import { DECOY_PRESETS, presetsForLocale } from "../presets.ts";
import { adjustCustomDecoy, generateDecoy } from "../decoy.ts";
import {
  type CorpusLocale,
  graphemeCount,
  paragraphGraphemeCounts,
  splitGraphemes,
} from "../text.ts";

const LOCALES: CorpusLocale[] = ["zh-CN", "en", "ja"];

test("every locale has presets and all preset ids are unique", () => {
  for (const locale of LOCALES) {
    expect(presetsForLocale(locale).length).toBeGreaterThan(0);
  }
  const ids = new Set(DECOY_PRESETS.map((preset) => preset.id));
  expect(ids.size).toBe(DECOY_PRESETS.length);
  for (const preset of DECOY_PRESETS) {
    expect(preset.tokens.length).toBeGreaterThan(0);
  }
});

test("generated decoy always matches requested grapheme counts for every preset", () => {
  for (const preset of DECOY_PRESETS) {
    for (let n = 1; n <= 40; n += 1) {
      for (const seed of [1, 42, 9999]) {
        const result = generateDecoy({
          counts: [n],
          locale: preset.locale,
          presetId: preset.id,
          seed,
        });
        expect(result.presetId).toBe(preset.id);
        expect(result.text.includes("\n")).toBe(false);
        expect(graphemeCount(result.text)).toBe(n);
      }
    }
  }
});

test("multi-paragraph and empty paragraph counts are preserved", () => {
  for (const locale of LOCALES) {
    for (let seed = 1; seed <= 25; seed += 1) {
      const counts = [0, 1, 7, 0, 33, 2];
      const result = generateDecoy({ counts, locale, presetId: "random", seed });
      expect(paragraphGraphemeCounts(result.text)).toEqual(counts);
    }
  }
});

test("same seed and inputs are deterministic, different seeds vary", () => {
  const options = { counts: [10], locale: "zh-CN" as const, presetId: "random", seed: 7 };
  const first = generateDecoy(options);
  const second = generateDecoy(options);
  expect(second.text).toBe(first.text);
  const texts = new Set(
    Array.from(
      { length: 12 },
      (_, index) =>
        generateDecoy({ counts: [20], locale: "zh-CN", presetId: "random", seed: index + 1 }).text,
    ),
  );
  expect(texts.size).toBeGreaterThan(1);
});

test("unknown preset id falls back to a locale preset", () => {
  const result = generateDecoy({ counts: [5], locale: "en", presetId: "crazy-thursday", seed: 3 });
  expect(presetsForLocale("en").some((preset) => preset.id === result.presetId)).toBe(true);
  expect(graphemeCount(result.text)).toBe(5);
});

test("emoji in original counts safely", () => {
  const result = generateDecoy({
    counts: [graphemeCount("👨‍👩‍👧‍👦👍")],
    locale: "zh-CN",
    presetId: "crazy-thursday",
    seed: 5,
  });
  expect(graphemeCount(result.text)).toBe(2);
});

test("adjustCustomDecoy adapts custom text to the original counts", () => {
  const adjusted = adjustCustomDecoy("abc\n好", [5, 3], "en");
  expect(paragraphGraphemeCounts(adjusted)).toEqual([5, 3]);
  expect(splitGraphemes(adjusted).length).toBe(9);
});
