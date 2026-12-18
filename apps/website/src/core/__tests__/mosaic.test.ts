import { expect, test } from "vite-plus/test";
import { pixelateBlocks } from "../mosaic.ts";

function bufferFromPixels(pixels: number[][], width: number, height: number) {
  const data = new Uint8ClampedArray(width * height * 4);
  pixels.forEach((pixel, index) => data.set(pixel, index * 4));
  return { data, width, height };
}

function pixelAt(data: Uint8ClampedArray, index: number): number[] {
  return [data[index * 4], data[index * 4 + 1], data[index * 4 + 2], data[index * 4 + 3]];
}

test("averages each block into a single color", () => {
  const buffer = bufferFromPixels(
    [
      [255, 0, 0, 255],
      [0, 0, 255, 255],
      [0, 255, 0, 255],
      [255, 255, 255, 255],
    ],
    2,
    2,
  );
  pixelateBlocks(buffer, 2);
  const expected = [128, 128, 128, 255];
  for (let index = 0; index < 4; index += 1) {
    expect(pixelAt(buffer.data, index)).toEqual(expected);
  }
});

test("averages in premultiplied alpha space for transparent backgrounds", () => {
  // One fully transparent pixel + one opaque red pixel in a 2x1 block.
  const buffer = bufferFromPixels(
    [
      [0, 255, 0, 0],
      [255, 0, 0, 255],
    ],
    2,
    1,
  );
  pixelateBlocks(buffer, 2);
  expect(pixelAt(buffer.data, 0)).toEqual([255, 0, 0, 128]);
  expect(pixelAt(buffer.data, 1)).toEqual([255, 0, 0, 128]);
});

test("fully transparent blocks stay fully transparent", () => {
  const buffer = bufferFromPixels(
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    2,
    1,
  );
  pixelateBlocks(buffer, 2);
  expect(pixelAt(buffer.data, 0)).toEqual([0, 0, 0, 0]);
});

test("handles blocks that do not divide the canvas size", () => {
  const buffer = bufferFromPixels(
    [
      [10, 0, 0, 255],
      [20, 0, 0, 255],
      [30, 0, 0, 255],
      [0, 10, 0, 255],
      [0, 20, 0, 255],
      [0, 30, 0, 255],
    ],
    3,
    2,
  );
  pixelateBlocks(buffer, 2);
  // Block (0,0) covers 2x2: red avg 7.5, green avg 7.5
  expect(pixelAt(buffer.data, 0)).toEqual([8, 8, 0, 255]);
  expect(pixelAt(buffer.data, 3)).toEqual([8, 8, 0, 255]);
  // Block (2,0) is 1x2: red 30 and green 30 → avg 15, 15
  expect(pixelAt(buffer.data, 2)).toEqual([15, 15, 0, 255]);
});

test("block size 1 leaves pixels untouched", () => {
  const pixels = [
    [1, 2, 3, 255],
    [4, 5, 6, 255],
    [7, 8, 9, 255],
    [10, 11, 12, 255],
  ];
  const buffer = bufferFromPixels(pixels, 2, 2);
  pixelateBlocks(buffer, 1);
  pixels.forEach((pixel, index) => expect(pixelAt(buffer.data, index)).toEqual(pixel));
});

test("clamps invalid block sizes to 1", () => {
  const buffer = bufferFromPixels(
    [
      [1, 2, 3, 255],
      [4, 5, 6, 255],
    ],
    2,
    1,
  );
  pixelateBlocks(buffer, 0);
  expect(pixelAt(buffer.data, 0)).toEqual([1, 2, 3, 255]);
  expect(pixelAt(buffer.data, 1)).toEqual([4, 5, 6, 255]);
});
