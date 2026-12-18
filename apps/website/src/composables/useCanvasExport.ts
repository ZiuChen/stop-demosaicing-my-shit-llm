import { onBeforeUnmount, ref } from "vue";

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Canvas export failed"));
      }
    }, "image/png");
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function outputFilename(): string {
  const suffix = Math.floor(Math.random() * 0xffffffff)
    .toString(36)
    .padStart(6, "0");
  return `mosaic-${suffix}.png`;
}

export type ExportFeedback = "idle" | "copied" | "copyFailed";

export function useCanvasExport() {
  const feedback = ref<ExportFeedback>("idle");
  let timer: number | undefined;

  const setFeedback = (value: ExportFeedback) => {
    feedback.value = value;
    if (timer !== undefined) {
      window.clearTimeout(timer);
    }
    timer = window.setTimeout(() => {
      feedback.value = "idle";
    }, 2500);
  };

  const download = async (canvas: HTMLCanvasElement) => {
    const blob = await canvasToBlob(canvas);
    triggerDownload(blob, outputFilename());
  };

  const copy = async (canvas: HTMLCanvasElement) => {
    try {
      if (
        typeof ClipboardItem === "undefined" ||
        !navigator.clipboard ||
        typeof navigator.clipboard.write !== "function"
      ) {
        throw new Error("Clipboard image write is not supported");
      }
      const blob = await canvasToBlob(canvas);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setFeedback("copied");
    } catch {
      setFeedback("copyFailed");
    }
  };

  onBeforeUnmount(() => {
    if (timer !== undefined) {
      window.clearTimeout(timer);
    }
  });

  return { feedback, download, copy };
}
