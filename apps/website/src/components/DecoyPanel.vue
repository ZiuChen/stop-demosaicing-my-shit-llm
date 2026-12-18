<script setup lang="ts">
import { RefreshCw } from "@lucide/vue";
import { cn } from "cn";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { adjustCustomDecoy, generateDecoy } from "@/core/decoy";
import { presetsForLocale } from "@/core/presets";
import { randomSeed } from "@/core/rng";
import {
  type CorpusLocale,
  detectLanguage,
  paragraphGraphemeCounts,
  totalGraphemeCount,
} from "@/core/text";

const props = defineProps<{
  originalText: string;
  modelValue: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const { t, locale } = useI18n();

const CORPUS_LOCALES: { value: CorpusLocale; label: string }[] = [
  { value: "zh-CN", label: "中文" },
  { value: "en", label: "English" },
  { value: "ja", label: "日本語" },
];

const corpusLocale = ref<"auto" | CorpusLocale>("auto");
const presetId = ref<string>("random");
const seed = ref<number>(randomSeed());
const isCustom = ref(false);
const customText = ref("");

const counts = computed(() => paragraphGraphemeCounts(props.originalText));
const originalTotal = computed(() => totalGraphemeCount(props.originalText));
const hasOriginal = computed(() => originalTotal.value > 0);

const effectiveLocale = computed<CorpusLocale>(() => {
  if (corpusLocale.value !== "auto") {
    return corpusLocale.value;
  }
  if (props.originalText.trim() !== "") {
    return detectLanguage(props.originalText);
  }
  return locale.value as CorpusLocale;
});

const presets = computed(() => presetsForLocale(effectiveLocale.value));
const corpusLocaleLabel = computed(() => {
  if (corpusLocale.value === "auto") {
    return t("decoy.languageAuto");
  }
  return CORPUS_LOCALES.find((item) => item.value === corpusLocale.value)?.label ?? "";
});

const generated = computed(() => {
  if (!hasOriginal.value) {
    return { text: "", presetId: presetId.value, locale: effectiveLocale.value };
  }
  return generateDecoy({
    counts: counts.value,
    locale: effectiveLocale.value,
    presetId: presetId.value,
    seed: seed.value,
  });
});

const finalText = computed(() => {
  if (!hasOriginal.value) {
    return "";
  }
  return isCustom.value ? customText.value : generated.value.text;
});

const customCounts = computed(() => paragraphGraphemeCounts(customText.value));
const customTotal = computed(() => totalGraphemeCount(customText.value));
const customMatches = computed(() => {
  if (customCounts.value.length !== counts.value.length) {
    return false;
  }
  return customCounts.value.every((count, index) => count === counts.value[index]);
});

watch(
  effectiveLocale,
  () => {
    if (
      presetId.value !== "random" &&
      !presets.value.some((preset) => preset.id === presetId.value)
    ) {
      presetId.value = "random";
    }
  },
  { immediate: true },
);

watch(finalText, (value) => emit("update:modelValue", value), { immediate: true });

function selectPreset(id: string) {
  isCustom.value = false;
  if (presetId.value === id) {
    seed.value = randomSeed();
  }
  presetId.value = id;
}

function regenerate() {
  seed.value = randomSeed();
}

function enterCustom() {
  if (!isCustom.value) {
    customText.value = generated.value.text;
  }
  isCustom.value = true;
}

function adaptCustom() {
  customText.value = adjustCustomDecoy(customText.value, counts.value, effectiveLocale.value);
}
</script>

<template>
  <section class="flex flex-col gap-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0 space-y-1">
        <h2 class="text-base font-semibold">{{ t("decoy.title") }}</h2>
        <p class="text-muted-foreground text-xs leading-relaxed">{{ t("decoy.hint") }}</p>
      </div>
      <Button
        v-if="!isCustom"
        variant="outline"
        size="sm"
        :disabled="!hasOriginal"
        @click="regenerate"
      >
        <RefreshCw />
        {{ t("common.regenerate") }}
      </Button>
    </div>

    <div class="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
      <div class="flex items-center gap-2">
        <span class="text-muted-foreground shrink-0 text-xs font-medium">{{
          t("decoy.language")
        }}</span>
        <Select v-model="corpusLocale">
          <SelectTrigger class="h-9 w-40 sm:h-8" :aria-label="t('decoy.language')">
            <SelectValue>{{ corpusLocaleLabel }}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="auto">{{ t("decoy.languageAuto") }}</SelectItem>
              <SelectItem v-for="item in CORPUS_LOCALES" :key="item.value" :value="item.value">
                {{ item.label }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>

    <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t('decoy.title')">
      <button
        type="button"
        :aria-pressed="!isCustom && presetId === 'random'"
        :class="
          cn(
            'rounded-full border px-3 py-1.5 text-xs transition-colors',
            !isCustom && presetId === 'random'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border hover:bg-muted',
          )
        "
        @click="selectPreset('random')"
      >
        {{ t("decoy.random") }}
      </button>
      <button
        v-for="preset in presets"
        :key="preset.id"
        type="button"
        :aria-pressed="!isCustom && presetId === preset.id"
        :class="
          cn(
            'rounded-full border px-3 py-1.5 text-xs transition-colors',
            !isCustom && presetId === preset.id
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border hover:bg-muted',
          )
        "
        @click="selectPreset(preset.id)"
      >
        {{ t(preset.nameKey) }}
      </button>
      <button
        type="button"
        :aria-pressed="isCustom"
        :class="
          cn(
            'rounded-full border px-3 py-1.5 text-xs transition-colors',
            isCustom
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border hover:bg-muted',
          )
        "
        @click="enterCustom"
      >
        {{ t("decoy.custom") }}
      </button>
    </div>

    <div v-if="isCustom" class="space-y-2">
      <Textarea
        v-model="customText"
        rows="2"
        class="min-h-16"
        :placeholder="t('decoy.customPlaceholder')"
        :aria-label="t('decoy.custom')"
      />
      <div class="flex flex-wrap items-center gap-2">
        <Badge :variant="customMatches ? 'secondary' : 'destructive'">
          {{
            customMatches
              ? t("decoy.match")
              : t("decoy.mismatch", { orig: originalTotal, decoy: customTotal })
          }}
        </Badge>
        <Button variant="outline" size="sm" :disabled="!hasOriginal" @click="adaptCustom">
          {{ t("common.adaptCount") }}
        </Button>
      </div>
    </div>

    <div class="space-y-1.5">
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-muted-foreground text-xs font-medium">{{ t("decoy.current") }}</span>
        <Badge v-if="hasOriginal && !isCustom" variant="secondary">{{ t("decoy.match") }}</Badge>
      </div>
      <div
        class="bg-muted/50 min-h-11 rounded-lg border px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap"
        aria-live="polite"
      >
        <template v-if="hasOriginal">{{ finalText || "—" }}</template>
        <span v-else class="text-muted-foreground">{{ t("decoy.noOriginal") }}</span>
      </div>
    </div>
  </section>
</template>
