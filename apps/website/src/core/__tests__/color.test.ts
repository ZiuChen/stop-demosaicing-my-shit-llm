import { expect, test } from "vite-plus/test";
import { contrastColor, dominantColor, hexToRgb, relativeLuminance, rgbToHex } from "../color.ts";

test("parses short and long hex colors", () => {
  expect(hexToRgb("#fff")).toEqual({ r: 255, g: 255, b: 255 });
  expect(hexToRgb("1a2B3c")).toEqual({ r: 26, g: 43, b: 60 });
  expect(hexToRgb("transparent")).toBeNull();
  expect(hexToRgb("#12345")).toBeNull();
});

test("formats rgb as hex and clamps out-of-range channels", () => {
  expect(rgbToHex(255, 0, 128)).toBe("#ff0080");
  expect(rgbToHex(-5, 300, 12.6)).toBe("#00ff0d");
});

test("relative luminance is ordered from black to white", () => {
  expect(relativeLuminance("#000000")).toBeCloseTo(0);
  expect(relativeLuminance("#ffffff")).toBeCloseTo(1);
  expect(relativeLuminance("#777777")).toBeGreaterThan(0.1);
  expect(relativeLuminance("transparent")).toBe(1);
});

test("contrastColor picks black on light backgrounds and white on dark ones", () => {
  expect(contrastColor("#ffffff")).toBe("#111111");
  expect(contrastColor("#f5f5f5")).toBe("#111111");
  expect(contrastColor("#000000")).toBe("#ffffff");
  expect(contrastColor("#111827")).toBe("#ffffff");
});

test("dominantColor finds the most frequent quantized background color", () => {
  const width = 20;
  const height = 10;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    const x = index % width;
    const y = Math.floor(index / width);
    const isText = x > 4 && x < 9 && y > 2 && y < 7;
    const color = isText ? [20, 20, 20] : [245, 245, 245];
    data.set([...color, 255], index * 4);
  }
  expect(dominantColor(data, width, height)).toBe("#f5f5f5");
});

test("dominantColor returns null for empty input", () => {
  expect(dominantColor(new Uint8ClampedArray(0), 0, 0)).toBeNull();
});
