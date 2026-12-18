<script setup lang="ts">
import { Copy, Download } from "@lucide/vue";
import { cn } from "cn";
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import DecoyPanel from "@/components/DecoyPanel.vue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { useCanvasExport } from "@/composables/useCanvasExport";
import { contrastColor } from "@/core/color";
import { type RenderOutput, drawCanvasInto, renderMosaicText } from "@/core/render";
import { splitParagraphs, totalGraphemeCount } from "@/core/text";

const { t } = useI18n();
const { feedback, download, copy } = useCanvasExport();

const BACKGROUNDS = [
  { key: "text.bgWhite", value: "#ffffff" },
  { key: "text.bgGray", value: "#f5f5f5" },
  { key: "text.bgDark", value: "#111827" },
  { key: "text.bgBlack", value: "#000000" },
  { key: "text.bgTransparent", value: "transparent" },
] as const;

const originalText = ref("");
const decoyText = ref("");
const background = ref("#ffffff");
const foreground = ref("#111827");
const foregroundTouched = ref(false);
const fontSize = ref(36);
const blockSize = ref(12);
const wrapWidth = ref(420);
const scale = ref("2");

const previewCanvas = ref<HTMLCanvasElement | null>(null);
const rendered = shallowRef<RenderOutput | null>(null);

const originalChars = computed(() => totalGraphemeCount(originalText.value));
const originalParagraphs = computed(() => splitParagraphs(originalText.value).length);
const hasOriginal = computed(() => originalChars.value > 0);
const canRender = computed(() => hasOriginal.value && decoyText.value !== "");
const blockPx = computed(() => Math.max(1, Math.round(blockSize.value * Number(scale.value))));

function syncAutoForeground() {
  if (foregroundTouched.value) {
    return;
  }
  foreground.value =
    background.value === "transparent" ? "#111827" : contrastColor(background.value);
}

watch(background, syncAutoForeground);

function pickBackground(value: string) {
  background.value = value;
}

function onBackgroundInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (value) {
    background.value = value.toLowerCase();
  }
}

function resetAutoForeground() {
  foregroundTouched.value = false;
  syncAutoForeground();
}

function onForegroundInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (value) {
    foreground.value = value.toLowerCase();
    foregroundTouched.value = true;
  }
}

function firstValue(value: number | number[]): number {
  return Array.isArray(value) ? (value[0] ?? 0) : value;
}

let frameId = 0;

function renderNow() {
  if (!canRender.value) {
    rendered.value = null;
    return;
  }
  const output = renderMosaicText({
    text: decoyText.value,
    maxWidth: wrapWidth.value,
    fontSize: fontSize.value,
    blockSize: blockSize.value,
    padding: blockSize.value,
    background: background.value,
    foreground: foreground.value,
    scale: Number(scale.value),
  });
  rendered.value = output;
  void nextTick(() => {
    if (previewCanvas.value) {
      drawCanvasInto(previewCanvas.value, output.canvas);
    }
  });
}

function scheduleRender() {
  if (frameId) {
    cancelAnimationFrame(frameId);
  }
  frameId = requestAnimationFrame(renderNow);
}

watch(
  [
    originalText,
    decoyText,
    background,
    foreground,
    fontSize,
    blockSize,
    wrapWidth,
    scale,
    canRender,
  ],
  scheduleRender,
  { immediate: true },
);

onBeforeUnmount(() => {
  if (frameId) {
    cancelAnimationFrame(frameId);
  }
});
</script>

<template>
  <div class="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
    <div class="flex min-w-0 flex-col gap-5">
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

      <Card>
        <CardHeader>
          <CardTitle>{{ t("text.styleTitle") }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-5">
          <div class="space-y-2">
            <Label>{{ t("text.background") }}</Label>
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-for="item in BACKGROUNDS"
                :key="item.value"
                type="button"
                :title="t(item.key)"
                :aria-label="t(item.key)"
                :aria-pressed="background === item.value"
                :class="
                  cn(
                    'flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs transition-colors',
                    background === item.value
                      ? 'border-primary ring-primary/40 ring-2'
                      : 'border-border hover:bg-muted',
                  )
                "
                @click="pickBackground(item.value)"
              >
                <span
                  v-if="item.value === 'transparent'"
                  class="bg-checkerboard size-4 rounded-full border"
                />
                <span
                  v-else
                  class="size-4 rounded-full border"
                  :style="{ backgroundColor: item.value }"
                />
                {{ t(item.key) }}
              </button>
              <label class="inline-flex items-center gap-2 text-xs">
                <span class="text-muted-foreground">{{ t("text.customColor") }}</span>
                <input
                  type="color"
                  :value="background === 'transparent' ? '#ffffff' : background"
                  class="h-8 w-10 rounded-md border bg-transparent p-0.5"
                  :aria-label="t('text.background')"
                  @input="onBackgroundInput"
                />
              </label>
            </div>
          </div>

          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Label>{{ t("text.foreground") }}</Label>
              <div class="flex items-center gap-2">
                <Button variant="ghost" size="sm" @click="resetAutoForeground">
                  {{ t("text.foregroundAuto") }}
                </Button>
                <input
                  type="color"
                  :value="foreground"
                  class="h-8 w-10 rounded-md border bg-transparent p-0.5"
                  :aria-label="t('text.foreground')"
                  @input="onForegroundInput"
                />
              </div>
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2 text-sm">
              <Label>{{ t("text.fontSize") }}</Label>
              <span class="text-muted-foreground text-xs tabular-nums">{{ fontSize }}px</span>
            </div>
            <Slider
              :model-value="[fontSize]"
              :min="16"
              :max="96"
              :step="1"
              :aria-label="t('text.fontSize')"
              @update:model-value="(value) => (fontSize = firstValue(value))"
            />
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2 text-sm">
              <Label>{{ t("text.blockSize") }}</Label>
              <span class="text-muted-foreground text-xs tabular-nums">{{ blockSize }}px</span>
            </div>
            <Slider
              :model-value="[blockSize]"
              :min="2"
              :max="40"
              :step="1"
              :aria-label="t('text.blockSize')"
              @update:model-value="(value) => (blockSize = firstValue(value))"
            />
            <p class="text-muted-foreground text-xs leading-relaxed">{{ t("text.blockHint") }}</p>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2 text-sm">
              <Label>{{ t("text.wrapWidth") }}</Label>
              <span class="text-muted-foreground text-xs tabular-nums">{{ wrapWidth }}px</span>
            </div>
            <Slider
              :model-value="[wrapWidth]"
              :min="160"
              :max="800"
              :step="10"
              :aria-label="t('text.wrapWidth')"
              @update:model-value="(value) => (wrapWidth = firstValue(value))"
            />
          </div>

          <div class="flex items-center justify-between gap-3">
            <Label for="export-scale">{{ t("text.scale") }}</Label>
            <Select v-model="scale">
              <SelectTrigger id="export-scale" class="w-28" :aria-label="t('text.scale')">
                <SelectValue>{{ scale }}×</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="1">1×</SelectItem>
                  <SelectItem value="2">2×</SelectItem>
                  <SelectItem value="3">3×</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <p
            v-if="background === 'transparent'"
            class="text-muted-foreground text-xs leading-relaxed"
          >
            {{ t("text.transparentNote") }}
          </p>
        </CardContent>
      </Card>
    </div>

    <div class="min-w-0 lg:sticky lg:top-6">
      <Card>
        <CardHeader>
          <CardTitle>{{ t("text.preview") }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
          <div
            class="bg-muted/40 flex min-h-56 items-center justify-center overflow-auto rounded-lg border p-4"
          >
            <div
              v-if="rendered && canRender"
              :class="background === 'transparent' ? 'bg-checkerboard rounded-md p-2' : ''"
            >
              <canvas
                ref="previewCanvas"
                class="block h-auto max-h-[65vh] w-auto max-w-full rounded-md shadow-sm"
                role="img"
                :aria-label="decoyText"
              />
            </div>
            <p v-else class="text-muted-foreground max-w-xs text-center text-sm">
              {{ t("text.previewEmpty") }}
            </p>
          </div>

          <p v-if="rendered && canRender" class="text-muted-foreground text-xs tabular-nums">
            {{
              t("text.outputInfo", {
                width: rendered.width,
                height: rendered.height,
                block: blockPx,
                lines: rendered.lineCount,
              })
            }}
          </p>

          <div class="flex flex-col gap-2 sm:flex-row">
            <Button
              class="sm:flex-1"
              :disabled="!rendered"
              @click="rendered && download(rendered.canvas)"
            >
              <Download />
              {{ t("common.downloadPng") }}
            </Button>
            <Button
              variant="outline"
              class="sm:flex-1"
              :disabled="!rendered"
              @click="rendered && copy(rendered.canvas)"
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
