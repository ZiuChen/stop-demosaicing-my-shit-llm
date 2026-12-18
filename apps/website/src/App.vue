<script setup lang="ts">
import { ShieldCheck } from "@lucide/vue";
import { computed, ref, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import ImageMode from "@/components/ImageMode.vue";
import TextMode from "@/components/TextMode.vue";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LOCALE_LABELS, SUPPORTED_LOCALES, type UiLocale, persistLocale } from "@/i18n";

const { t, locale } = useI18n();

const tab = ref<"text" | "image">("text");
const uiLocale = ref(locale.value);
const currentLocaleLabel = computed(() => LOCALE_LABELS[locale.value as UiLocale] ?? locale.value);

watchEffect(() => {
  document.documentElement.lang = locale.value;
  document.title = t("app.title");
});

function onLocaleChange(value: unknown) {
  if (typeof value === "string") {
    locale.value = value;
    persistLocale(value as typeof locale.value);
  }
}
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header
      class="bg-background/95 supports-[backdrop-filter]:bg-background/80 border-b backdrop-blur"
    >
      <div class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 max-w-3xl space-y-1">
            <h1
              class="text-xl leading-tight font-semibold tracking-tight text-balance sm:text-2xl lg:text-3xl"
            >
              {{ t("app.title") }}
            </h1>
            <p class="text-muted-foreground text-sm leading-relaxed">{{ t("app.tagline") }}</p>
          </div>
          <Select :model-value="uiLocale" @update:model-value="onLocaleChange">
            <SelectTrigger class="h-9 w-36" :aria-label="t('app.langLabel')">
              <SelectValue>{{ currentLocaleLabel }}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem v-for="code in SUPPORTED_LOCALES" :key="code" :value="code">
                  {{ LOCALE_LABELS[code] }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <Tabs v-model="tab">
            <TabsList
              class="grid h-auto w-full grid-cols-2 gap-1 p-1 sm:inline-flex sm:h-9 sm:w-auto"
            >
              <TabsTrigger value="text" class="h-9 px-3 sm:h-full">{{
                t("tabs.text")
              }}</TabsTrigger>
              <TabsTrigger value="image" class="h-9 px-3 sm:h-full">{{
                t("tabs.image")
              }}</TabsTrigger>
            </TabsList>
          </Tabs>
          <Badge variant="secondary" class="gap-1 py-1">
            <ShieldCheck class="size-3.5" />
            {{ t("app.privacy") }}
          </Badge>
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
      <div v-show="tab === 'text'">
        <TextMode />
      </div>
      <div v-show="tab === 'image'">
        <ImageMode :active="tab === 'image'" />
      </div>
    </main>

    <footer
      class="text-muted-foreground mx-auto w-full max-w-6xl px-4 pb-8 text-center text-xs sm:px-6"
    >
      {{ t("app.footer") }}
    </footer>
  </div>
</template>
