import { createRng } from "./rng.ts";
import { type DecoyPreset, findPreset, presetsForLocale } from "./presets.ts";
import { type CorpusLocale, adjustTextToCounts, splitGraphemes } from "./text.ts";

export interface GenerateDecoyOptions {
  /** Grapheme count of the original text per paragraph. */
  counts: number[];
  locale: CorpusLocale;
  /** "random" picks any preset of the locale; otherwise a preset id. */
  presetId: string;
  seed: number;
}

export interface GeneratedDecoy {
  text: string;
  presetId: string;
  locale: CorpusLocale;
}

function fillParagraph(preset: DecoyPreset, length: number, rng: () => number): string {
  if (length <= 0) {
    return "";
  }
  const tokenPool = preset.tokens
    .map((token) => splitGraphemes(token))
    .filter((token) => token.length > 0);
  const joiner = splitGraphemes(preset.joiner);
  const out: string[] = [];
  let lastIndex = -1;

  while (out.length < length) {
    const remaining = length - out.length;
    const withSeparator = out.length > 0 && joiner.length > 0;
    const separatorCost = withSeparator ? joiner.length : 0;

    const fitting: number[] = [];
    for (let index = 0; index < tokenPool.length; index += 1) {
      if (index === lastIndex && tokenPool.length > 1) {
        continue;
      }
      if ((tokenPool[index]?.length ?? 0) + separatorCost <= remaining) {
        fitting.push(index);
      }
    }

    if (fitting.length > 0) {
      const picked = fitting[Math.floor(rng() * fitting.length)] ?? 0;
      if (withSeparator) {
        out.push(...joiner);
      }
      out.push(...(tokenPool[picked] ?? []));
      lastIndex = picked;
      continue;
    }

    // Nothing fits whole: fill the tail with a prefix of a random token.
    if (withSeparator && remaining > joiner.length) {
      out.push(...joiner);
    }
    const rest = length - out.length;
    if (rest <= 0) {
      break;
    }
    let picked = Math.floor(rng() * tokenPool.length);
    if (picked === lastIndex && tokenPool.length > 1) {
      picked = (picked + 1) % tokenPool.length;
    }
    out.push(...(tokenPool[picked] ?? []).slice(0, rest));
  }

  return out.slice(0, length).join("");
}

/**
 * Generates a decoy text whose paragraphs match the original grapheme counts exactly.
 * The original text itself never touches this function — only its counts do.
 */
export function generateDecoy(options: GenerateDecoyOptions): GeneratedDecoy {
  const pool = presetsForLocale(options.locale);
  const rng = createRng(options.seed);
  const explicit = options.presetId === "random" ? undefined : findPreset(options.presetId);
  const preset =
    explicit && explicit.locale === options.locale
      ? explicit
      : (pool[Math.floor(rng() * pool.length)] ?? pool[0]!);
  const text = options.counts.map((count) => fillParagraph(preset, count, rng)).join("\n");
  return { text, presetId: preset.id, locale: preset.locale };
}

export function adjustCustomDecoy(text: string, counts: number[], locale: CorpusLocale): string {
  const fill = locale === "en" ? "." : "。";
  return adjustTextToCounts(text, counts, fill);
}
