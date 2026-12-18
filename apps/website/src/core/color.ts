export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const value = hex.trim().replace(/^#/u, "");
  if (/^[0-9a-f]{3}$/iu.test(value)) {
    return {
      r: Number.parseInt(value[0]! + value[0]!, 16),
      g: Number.parseInt(value[1]! + value[1]!, 16),
      b: Number.parseInt(value[2]! + value[2]!, 16),
    };
  }
  if (/^[0-9a-f]{6}$/iu.test(value)) {
    return {
      r: Number.parseInt(value.slice(0, 2), 16),
      g: Number.parseInt(value.slice(2, 4), 16),
      b: Number.parseInt(value.slice(4, 6), 16),
    };
  }
  return null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (channel: number) =>
    Math.max(0, Math.min(255, Math.round(channel)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance, 0 (black) .. 1 (white). */
export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return 1;
  }
  return (
    0.2126 * channelLuminance(rgb.r) +
    0.7152 * channelLuminance(rgb.g) +
    0.0722 * channelLuminance(rgb.b)
  );
}

function contrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const DARK_TEXT = "#111111";
const LIGHT_TEXT = "#ffffff";

/** Picks near-black or white, whichever contrasts more with `backgroundHex`. */
export function contrastColor(backgroundHex: string): string {
  const bg = relativeLuminance(backgroundHex);
  const againstDark = contrastRatio(bg, relativeLuminance(DARK_TEXT));
  const againstLight = contrastRatio(bg, relativeLuminance(LIGHT_TEXT));
  return againstLight >= againstDark ? LIGHT_TEXT : DARK_TEXT;
}

/**
 * Most frequent quantized color in a pixel buffer, returned as hex.
 * Used to auto-sample the background color of a screenshot selection.
 */
export function dominantColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  const total = width * height;
  if (total <= 0) {
    return null;
  }
  const step = Math.max(1, Math.floor(Math.sqrt(total / 40000)));
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const index = (y * width + x) * 4;
      if ((data[index + 3] ?? 0) < 8) {
        continue;
      }
      const r = data[index] ?? 0;
      const g = data[index + 1] ?? 0;
      const b = data[index + 2] ?? 0;
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { count: 0, r: 0, g: 0, b: 0 };
        buckets.set(key, bucket);
      }
      bucket.count += 1;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
    }
  }

  let best: { count: number; r: number; g: number; b: number } | null = null;
  for (const bucket of buckets.values()) {
    if (!best || bucket.count > best.count) {
      best = bucket;
    }
  }
  if (!best) {
    return null;
  }
  return rgbToHex(best.r / best.count, best.g / best.count, best.b / best.count);
}
