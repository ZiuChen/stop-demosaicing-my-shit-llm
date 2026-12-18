<script setup lang="ts">
import { Copy, Download, ImagePlus, Upload, X } from "@lucide/vue";
import { cn } from "cn";
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import DecoyPanel from "@/components/DecoyPanel.vue";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { useCanvasExport } from "@/composables/useCanvasExport";
import { contrastColor, dominantColor } from "@/core/color";
import {
  type PatchResult,
  type Rect,
  composeScreenshot,
  createSourceCanvas,
  drawCanvasInto,
  fitPatchFontSize,
  patchPadding,
  renderMosaicPatch,
} from "@/core/render";
import { splitParagraphs, totalGraphemeCount } from "@/core/text";

const props = withDefaults(defineProps<{ active?: boolean }>(), { active: true });

const { t } = useI18n();
const { feedback, download, copy } = useCanvasExport();

const MIN_SELECTION = 8;
const HANDLES = ["nw", "ne", "sw", "se"] as const;
type Handle = (typeof HANDLES)[number];

const HANDLE_CLASS: Record<Handle, string> = {
  nw: "-top-1.5 -left-1.5 cursor-nwse-resize",
  ne: "-top-1.5 -right-1.5 cursor-nesw-resize",
  sw: "-bottom-1.5 -left-1.5 cursor-nesw-resize",
  se: "-bottom-1.5 -right-1.5 cursor-nwse-resize",
};

const fileInput = ref<HTMLInputElement | null>(null);
const previewCanvas = ref<HTMLCanvasElement | null>(null);
const overlayEl = ref<HTMLDivElement | null>(null);

const sourceCanvas = shallowRef<HTMLCanvasElement | null>(null);
const imageWidth = ref(0);
const imageHeight = ref(0);
const isDraggingFile = ref(false);

const originalText = ref("");
const decoyText = ref("");
const selection = ref<Rect | null>(null);

const sampledBg = ref("#ffffff");
const bgOverride = ref<string | null>(null);
const fgOverride = ref<string | null>(null);
const fontSizeManual = ref<number | null>(null);
const blockSizeManual = ref<number | null>(null);

const patchResult = shallowRef<PatchResult | null>(null);
const notice = ref<string | null>(null);

interface DragState {
  mode: "create" | "move" | "resize";
  handle: Handle | null;
  startX: number;
  startY: number;
  startRect: Rect;
}

let drag: DragState | null = null;
let frameId = 0;
let sampleTimer: number | undefined;
let noticeTimer: number | undefined;

const originalChars = computed(() => totalGraphemeCount(originalText.value));
const originalParagraphs = computed(() => splitParagraphs(originalText.value).length);
const hasOriginal = computed(() => originalChars.value > 0);

const region = computed<Rect | null>(() => {
  const current = selection.value;
  const width = imageWidth.value;
  const height = imageHeight.value;
  if (!current || width <= 0 || height <= 0) {
    return null;
  }
  const w = Math.min(width, Math.max(1, Math.round(current.w)));
  const h = Math.min(height, Math.max(1, Math.round(current.h)));
  const x = clamp(Math.round(current.x), 0, width - w);
  const y = clamp(Math.round(current.y), 0, height - h);
  if (w < MIN_SELECTION || h < MIN_SELECTION) {
    return null;
  }
  return { x, y, w, h };
});

const effectiveBg = computed(() => bgOverride.value ?? sampledBg.value);
const effectiveFg = computed(() => fgOverride.value ?? contrastColor(effectiveBg.value));

const autoFontSize = computed(() => {
  const rect = region.value;
  if (!rect || decoyText.value === "") {
    return 16;
  }
  return fitPatchFontSize(decoyText.value, rect.w, rect.h, patchPadding(rect.w, rect.h));
});

const effectiveFontSize = computed(() => fontSizeManual.value ?? autoFontSize.value);
const effectiveBlockSize = computed(
  () => blockSizeManual.value ?? Math.max(3, Math.round(effectiveFontSize.value * 0.35)),
);

const canExport = computed(
  () => patchResult.value !== null && decoyText.value !== "" && region.value !== null,
);

const selectionStyle = computed(() => {
  const current = selection.value;
  const width = imageWidth.value;
  const height = imageHeight.value;
  if (!current || width <= 0 || height <= 0) {
    return {};
  }
  return {
    left: `${(current.x / width) * 100}%`,
    top: `${(current.y / height) * 100}%`,
    width: `${(current.w / width) * 100}%`,
    height: `${(current.h / height) * 100}%`,
  };
});

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampRect(rect: Rect, width: number, height: number): Rect {
  const w = Math.min(Math.max(1, rect.w), width);
  const h = Math.min(Math.max(1, rect.h), height);
  return {
    x: clamp(rect.x, 0, width - w),
    y: clamp(rect.y, 0, height - h),
    w,
    h,
  };
}

function showNotice(key: string) {
  notice.value = key;
  if (noticeTimer !== undefined) {
    window.clearTimeout(noticeTimer);
  }
  noticeTimer = window.setTimeout(() => {
    notice.value = null;
  }, 3000);
}

function openPicker() {
  fileInput.value?.click();
}

async function loadFile(file: File) {
  if (!file.type.startsWith("image/")) {
    showNotice("image.loadFailed");
    return;
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height) {
      throw new Error("Empty image");
    }
    sourceCanvas.value = createSourceCanvas(image, width, height);
    imageWidth.value = width;
    imageHeight.value = height;
    selection.value = null;
    patchResult.value = null;
    sampledBg.value = "#ffffff";
    bgOverride.value = null;
    fgOverride.value = null;
    fontSizeManual.value = null;
    blockSizeManual.value = null;
    notice.value = null;
  } catch {
    showNotice("image.loadFailed");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (file) {
    void loadFile(file);
  }
}

function onDrop(event: DragEvent) {
  isDraggingFile.value = false;
  const file = event.dataTransfer?.files?.[0];
  if (file) {
    void loadFile(file);
  }
}

function onPaste(event: ClipboardEvent) {
  if (!props.active) {
    return;
  }
  const target = event.target as HTMLElement | null;
  if (target && typeof target.closest === "function" && target.closest("textarea, input")) {
    return;
  }
  const items = event.clipboardData?.items;
  if (!items) {
    return;
  }
  for (const item of items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) {
        event.preventDefault();
        void loadFile(file);
        return;
      }
    }
  }
  showNotice("image.pasteEmpty");
}

function clearSelection() {
  selection.value = null;
}

function toNatural(event: PointerEvent): { x: number; y: number } {
  const overlay = overlayEl.value;
  if (!overlay) {
    return { x: 0, y: 0 };
  }
  const box = overlay.getBoundingClientRect();
  const width = imageWidth.value;
  const height = imageHeight.value;
  if (box.width <= 0 || box.height <= 0) {
    return { x: 0, y: 0 };
  }
  return {
    x: clamp(((event.clientX - box.left) / box.width) * width, 0, width),
    y: clamp(((event.clientY - box.top) / box.height) * height, 0, height),
  };
}

function onPointerDown(event: PointerEvent) {
  const overlay = overlayEl.value;
  if (!overlay || !sourceCanvas.value || event.button !== 0) {
    return;
  }
  event.preventDefault();
  const target = event.target as HTMLElement;
  const handleAttr = target.dataset.handle;
  const handle = HANDLES.find((item) => item === handleAttr) ?? null;
  const point = toNatural(event);
  const current = selection.value;

  let mode: DragState["mode"] = "create";
  if (handle && current) {
    mode = "resize";
  } else if (
    current &&
    point.x >= current.x &&
    point.x <= current.x + current.w &&
    point.y >= current.y &&
    point.y <= current.y + current.h
  ) {
    mode = "move";
  }

  drag = {
    mode,
    handle,
    startX: point.x,
    startY: point.y,
    startRect:
      current && mode !== "create" ? { ...current } : { x: point.x, y: point.y, w: 0, h: 0 },
  };
  overlay.setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent) {
  if (!drag) {
    return;
  }
  const point = toNatural(event);
  const start = drag.startRect;
  const width = imageWidth.value;
  const height = imageHeight.value;

  if (drag.mode === "create") {
    selection.value = {
      x: Math.min(drag.startX, point.x),
      y: Math.min(drag.startY, point.y),
      w: Math.abs(point.x - drag.startX),
      h: Math.abs(point.y - drag.startY),
    };
    return;
  }

  if (drag.mode === "move") {
    const dx = point.x - drag.startX;
    const dy = point.y - drag.startY;
    selection.value = {
      x: clamp(start.x + dx, 0, Math.max(0, width - start.w)),
      y: clamp(start.y + dy, 0, Math.max(0, height - start.h)),
      w: start.w,
      h: start.h,
    };
    return;
  }

  const handle = drag.handle;
  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;

  if (handle === "nw") {
    left = point.x;
    top = point.y;
  } else if (handle === "ne") {
    right = point.x;
    top = point.y;
  } else if (handle === "sw") {
    left = point.x;
    bottom = point.y;
  } else {
    right = point.x;
    bottom = point.y;
  }

  if (handle === "nw" || handle === "sw") {
    left = Math.min(left, right - MIN_SELECTION);
  } else {
    right = Math.max(right, left + MIN_SELECTION);
  }
  if (handle === "nw" || handle === "ne") {
    top = Math.min(top, bottom - MIN_SELECTION);
  } else {
    bottom = Math.max(bottom, top + MIN_SELECTION);
  }

  selection.value = clampRect(
    {
      x: Math.min(left, right),
      y: Math.min(top, bottom),
      w: Math.abs(right - left),
      h: Math.abs(bottom - top),
    },
    width,
    height,
  );
}

function endDrag(event: PointerEvent) {
  if (!drag) {
    return;
  }
  if (drag.mode === "create") {
    const current = selection.value;
    if (!current || current.w < MIN_SELECTION || current.h < MIN_SELECTION) {
      selection.value = null;
    }
  }
  drag = null;
  try {
    overlayEl.value?.releasePointerCapture(event.pointerId);
  } catch {
    // Pointer capture may already be released.
  }
}

function sampleBackground(rect: Rect) {
  const canvas = sourceCanvas.value;
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) {
    return;
  }
  const x = clamp(rect.x, 0, canvas.width - 1);
  const y = clamp(rect.y, 0, canvas.height - 1);
  const w = Math.min(rect.w, canvas.width - x);
  const h = Math.min(rect.h, canvas.height - y);
  if (w <= 0 || h <= 0) {
    return;
  }
  const data = ctx.getImageData(x, y, w, h).data;
  const hex = dominantColor(data, w, h);
  if (hex) {
    sampledBg.value = hex;
  }
}

function resampleBackground() {
  bgOverride.value = null;
  if (region.value) {
    sampleBackground(region.value);
  }
}

function onBgInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (value) {
    bgOverride.value = value.toLowerCase();
  }
}

function onFgInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (value) {
    fgOverride.value = value.toLowerCase();
  }
}

function resetFg() {
  fgOverride.value = null;
}

function firstValue(value: number | number[]): number {
  return Array.isArray(value) ? (value[0] ?? 0) : value;
}

function setFontSize(value: number | number[]) {
  fontSizeManual.value = Math.max(6, Math.round(firstValue(value)));
}

function setBlockSize(value: number | number[]) {
  blockSizeManual.value = Math.max(1, Math.round(firstValue(value)));
}

function resetFontSize() {
  fontSizeManual.value = null;
}

function resetBlockSize() {
  blockSizeManual.value = null;
}

function renderNow() {
  const source = sourceCanvas.value;
  const canvasEl = previewCanvas.value;
  if (!source || !canvasEl) {
    patchResult.value = null;
    return;
  }
  const rect = region.value;
  let patch: PatchResult | null = null;
  if (rect && decoyText.value !== "") {
    patch = renderMosaicPatch({
      text: decoyText.value,
      width: rect.w,
      height: rect.h,
      blockSize: effectiveBlockSize.value,
      padding: patchPadding(rect.w, rect.h),
      background: effectiveBg.value,
      foreground: effectiveFg.value,
      fontSize: effectiveFontSize.value,
    });
  }
  const composite = composeScreenshot(
    source,
    imageWidth.value,
    imageHeight.value,
    patch?.canvas ?? null,
    rect,
  );
  drawCanvasInto(canvasEl, composite);
  patchResult.value = patch;
}

function scheduleRender() {
  if (frameId) {
    cancelAnimationFrame(frameId);
  }
  frameId = requestAnimationFrame(renderNow);
}

watch(
  [
    region,
    decoyText,
    effectiveBg,
    effectiveFg,
    effectiveFontSize,
    effectiveBlockSize,
    sourceCanvas,
    previewCanvas,
  ],
  scheduleRender,
  { immediate: true },
);

watch(region, (rect) => {
  if (!rect) {
    return;
  }
  bgOverride.value = null;
  fgOverride.value = null;
  if (sampleTimer !== undefined) {
    window.clearTimeout(sampleTimer);
  }
  sampleTimer = window.setTimeout(() => {
    const current = region.value;
    if (current) {
      sampleBackground(current);
    }
  }, 60);
});

onMounted(() => {
  window.addEventListener("paste", onPaste);
});

onBeforeUnmount(() => {
  window.removeEventListener("paste", onPaste);
  if (frameId) {
    cancelAnimationFrame(frameId);
  }
  if (sampleTimer !== undefined) {
    window.clearTimeout(sampleTimer);
  }
  if (noticeTimer !== undefined) {
    window.clearTimeout(noticeTimer);
  }
});
</script>

<template>
  <div class="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
    <div class="flex min-w-0 flex-col gap-5">
      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        class="sr-only"
        tabindex="-1"
        :aria-label="t('common.chooseFile')"
        @change="onFileChange"
      />

      <Card v-if="!sourceCanvas">
        <CardContent>
          <button
            type="button"
            :class="
              cn(
                'flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-12 text-center transition-colors',
                isDraggingFile ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50',
              )
            "
            @click="openPicker"
            @dragover.prevent="isDraggingFile = true"
            @dragleave="isDraggingFile = false"
            @drop.prevent="onDrop"
          >
            <ImagePlus class="text-muted-foreground size-8" />
            <span class="font-medium">{{ t("image.dropTitle") }}</span>
            <span class="text-muted-foreground text-xs">{{ t("image.dropHint") }}</span>
          </button>
          <p class="text-muted-foreground mt-3 text-center text-xs">{{ t("image.privacyNote") }}</p>
        </CardContent>
      </Card>

      <Card v-else>
        <CardHeader>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{{ t("image.selectHint") }}</CardTitle>
            <Button variant="outline" size="sm" @click="openPicker">
              <Upload />
              {{ t("image.changeImage") }}
            </Button>
          </div>
          <CardDescription>{{ t("image.selectionTip") }}</CardDescription>
        </CardHeader>
        <CardContent class="space-y-3">
          <div class="mx-auto w-fit max-w-full">
            <div class="relative inline-block max-w-full align-top">
              <canvas
                ref="previewCanvas"
                class="block h-auto max-h-[60vh] w-auto max-w-full rounded-md"
                role="img"
                :aria-label="t('image.alt')"
              />
              <div
                ref="overlayEl"
                class="absolute inset-0 touch-none select-none"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="endDrag"
                @pointercancel="endDrag"
              >
                <div
                  v-if="selection"
                  class="border-primary bg-primary/15 absolute cursor-move border-2"
                  :style="selectionStyle"
                >
                  <span
                    v-for="handle in HANDLES"
                    :key="handle"
                    :data-handle="handle"
                    :class="
                      cn(
                        'border-primary bg-background absolute size-3.5 rounded-full border-2 shadow after:absolute after:-inset-2.5',
                        HANDLE_CLASS[handle],
                      )
                    "
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <Badge v-if="selection" variant="secondary">
              {{ t("image.selectionInfo", { width: region?.w ?? 0, height: region?.h ?? 0 }) }}
            </Badge>
            <Badge v-else variant="outline">{{ t("image.noSelection") }}</Badge>
            <Button v-if="selection" variant="ghost" size="sm" @click="clearSelection">
              <X />
              {{ t("image.clearSelection") }}
            </Button>
          </div>
          <p class="text-muted-foreground text-xs">{{ t("image.privacyNote") }}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{{ t("original.title") }}</CardTitle>
            <Badge v-if="hasOriginal" variant="secondary">
              {{ t("original.count", { chars: originalChars, paragraphs: originalParagraphs }) }}
            </Badge>
          </div>
          <CardDescription>{{ t("original.hint") }}</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            v-model="originalText"
            rows="3"
            class="min-h-24"
            :placeholder="t('original.placeholder')"
            :aria-label="t('original.title')"
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <DecoyPanel v-model="decoyText" :original-text="originalText" />
        </CardContent>
      </Card>
    </div>

    <div class="min-w-0 space-y-4 lg:sticky lg:top-6">
      <Alert v-if="notice" variant="destructive">
        <AlertDescription>{{ t(notice) }}</AlertDescription>
      </Alert>

      <Card v-if="sourceCanvas">
        <CardHeader>
          <CardTitle>{{ t("image.styleTitle") }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
          <p v-if="!region" class="text-muted-foreground text-sm">{{ t("image.needSelection") }}</p>

          <template v-if="region">
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <Label>{{ t("image.bgTitle") }}</Label>
                <div class="flex items-center gap-2">
                  <span class="text-muted-foreground text-xs tabular-nums">
                    {{ bgOverride ?? t("image.bgSampled") }}
                  </span>
                  <input
                    type="color"
                    :value="effectiveBg"
                    class="h-8 w-10 rounded-md border bg-transparent p-0.5"
                    :aria-label="t('image.bgPick')"
                    @input="onBgInput"
                  />
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                :disabled="bgOverride === null"
                @click="resampleBackground"
              >
                {{ t("image.bgResample") }}
              </Button>
            </div>

            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <Label>{{ t("image.foreground") }}</Label>
                <div class="flex items-center gap-2">
                  <Button variant="ghost" size="sm" @click="resetFg">
                    {{ t("image.foregroundAuto") }}
                  </Button>
                  <input
                    type="color"
                    :value="effectiveFg"
                    class="h-8 w-10 rounded-md border bg-transparent p-0.5"
                    :aria-label="t('image.foreground')"
                    @input="onFgInput"
                  />
                </div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-sm">
                <Label>{{ t("image.fontSize") }}</Label>
                <div class="flex items-center gap-2">
                  <span class="text-muted-foreground text-xs tabular-nums">
                    {{ effectiveFontSize }}px
                    <template v-if="fontSizeManual === null"> · {{ t("common.auto") }}</template>
                  </span>
                  <Button
                    v-if="fontSizeManual !== null"
                    variant="ghost"
                    size="sm"
                    @click="resetFontSize"
                  >
                    {{ t("common.auto") }}
                  </Button>
                </div>
              </div>
              <Slider
                :model-value="[effectiveFontSize]"
                :min="8"
                :max="120"
                :step="1"
                :aria-label="t('image.fontSize')"
                @update:model-value="setFontSize"
              />
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-sm">
                <Label>{{ t("image.blockSize") }}</Label>
                <div class="flex items-center gap-2">
                  <span class="text-muted-foreground text-xs tabular-nums">
                    {{ effectiveBlockSize }}px
                    <template v-if="blockSizeManual === null"> · {{ t("common.auto") }}</template>
                  </span>
                  <Button
                    v-if="blockSizeManual !== null"
                    variant="ghost"
                    size="sm"
                    @click="resetBlockSize"
                  >
                    {{ t("common.auto") }}
                  </Button>
                </div>
              </div>
              <Slider
                :model-value="[effectiveBlockSize]"
                :min="2"
                :max="64"
                :step="1"
                :aria-label="t('image.blockSize')"
                @update:model-value="setBlockSize"
              />
            </div>

            <p v-if="patchResult" class="text-muted-foreground text-xs tabular-nums">
              {{
                t("image.info", {
                  size: patchResult.fontSize,
                  block: patchResult.blockSize,
                  lines: patchResult.lineCount,
                })
              }}
            </p>
            <p v-else-if="!hasOriginal" class="text-muted-foreground text-sm">
              {{ t("image.needText") }}
            </p>
          </template>

          <div class="flex flex-col gap-2 sm:flex-row">
            <Button
              class="sm:flex-1"
              :disabled="!canExport"
              @click="previewCanvas && download(previewCanvas)"
            >
              <Download />
              {{ t("image.download") }}
            </Button>
            <Button
              variant="outline"
              class="sm:flex-1"
              :disabled="!canExport"
              @click="previewCanvas && copy(previewCanvas)"
            >
              <Copy />
              {{ t("common.copyImage") }}
            </Button>
          </div>
          <p
            v-if="feedback !== 'idle'"
            :class="
              feedback === 'copied'
                ? 'text-sm text-green-600 dark:text-green-400'
                : 'text-destructive text-sm'
            "
            role="status"
          >
            {{ feedback === "copied" ? t("common.copied") : t("common.copyFailed") }}
          </p>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
