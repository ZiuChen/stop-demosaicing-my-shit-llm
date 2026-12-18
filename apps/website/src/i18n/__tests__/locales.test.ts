import { expect, test } from "vite-plus/test";
import en from "../locales/en.ts";
import ja from "../locales/ja.ts";
import zhCN from "../locales/zh-CN.ts";

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

test("all locales expose exactly the same translation keys", () => {
  const base = flattenKeys(zhCN).sort();
  expect(flattenKeys(en).sort()).toEqual(base);
  expect(flattenKeys(ja).sort()).toEqual(base);
});

test("no translation value is empty", () => {
  for (const locale of [zhCN, en, ja]) {
    const values: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") {
        values.push(value);
      } else if (typeof value === "object" && value !== null) {
        Object.values(value).forEach(walk);
      }
    };
    walk(locale);
    for (const value of values) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
  }
});

test("every preset name key used by generated presets exists in messages", () => {
  const keys = new Set(flattenKeys(zhCN));
  // Spot-check the convention used by presets.ts: decoy.presets.<camelCase>
  const expectedPresetKeys = [
    "crazyThursday",
    "nextTime",
    "officeMeltdown",
    "absurdNews",
    "neutralZh",
    "crazyThursdayEn",
    "memeEn",
    "neutralEn",
    "absurdEn",
    "crazyThursdayJa",
    "memeJa",
    "neutralJa",
    "absurdJa",
  ];
  for (const key of expectedPresetKeys) {
    expect(keys.has(`decoy.presets.${key}`)).toBe(true);
  }
});
