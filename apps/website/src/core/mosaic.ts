export interface PixelBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Replaces every cell with the average color of the pixels it covers.
 * Averages are computed in premultiplied-alpha space so transparent backgrounds
 * don't produce dark fringes.
 */
export function pixelateBlocks(buffer: PixelBuffer, blockSize: number): void {
  const size = Math.max(1, Math.floor(blockSize));
  const { data, width, height } = buffer;

  for (let top = 0; top < height; top += size) {
    const bottom = Math.min(top + size, height);
    for (let left = 0; left < width; left += size) {
      const right = Math.min(left + size, width);
      const count = (right - left) * (bottom - top);

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;

      for (let y = top; y < bottom; y += 1) {
        let index = (y * width + left) * 4;
        for (let x = left; x < right; x += 1) {
          const alpha = data[index + 3] ?? 0;
          sumR += (data[index] ?? 0) * alpha;
          sumG += (data[index + 1] ?? 0) * alpha;
          sumB += (data[index + 2] ?? 0) * alpha;
          sumA += alpha;
          index += 4;
        }
      }

      let outR = 0;
      let outG = 0;
      let outB = 0;
      let outA = 0;
      if (sumA > 0) {
        outR = Math.round(sumR / sumA);
        outG = Math.round(sumG / sumA);
        outB = Math.round(sumB / sumA);
        outA = Math.round(sumA / count);
      }

      for (let y = top; y < bottom; y += 1) {
        let index = (y * width + left) * 4;
        for (let x = left; x < right; x += 1) {
          data[index] = outR;
          data[index + 1] = outG;
          data[index + 2] = outB;
          data[index + 3] = outA;
          index += 4;
        }
      }
    }
  }
}
