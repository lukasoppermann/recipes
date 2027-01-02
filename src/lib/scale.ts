// Pure scaling and ingredient helpers, shared by the build and the browser.

export const BORDER_CM = 3;

/** Pan diameters (cm) offered in the size dropdown, plus the recipe's own size. */
export const PAN_SIZES = [7, 13, 26];

/**
 * Experiment marks: `struck` is a line replaced or removed (shown crossed out, not cooked);
 * `added` is a line being tried out (highlighted).
 */
type Marks = { struck?: true; added?: true };
export type Ingredient =
  | ({ kind: 'amount'; amount: number; unit: string; name: string } & Marks)
  | ({ kind: 'text'; text: string } & Marks);

export interface Pan {
  diameter: number;
  count: number;
}

export interface CrustPan extends Pan {
  border: boolean;
}

/** Parses "500", "1.5", "1,5", "1/2" or "1 1/2". Returns NaN when invalid. */
export function parseAmount(raw: string): number {
  const value = raw.trim().replace(',', '.');
  const mixed = value.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = value.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  if (!/^\d+(\.\d+)?$/.test(value)) return NaN;
  return Number(value);
}

/**
 * "500 g | wheat flour" scales; "2 | eggs" scales without a unit.
 * Lines without a pipe, like "salt to taste", stay as written.
 * A line wrapped in ~~…~~ is struck through; one wrapped in <ins>…</ins> is added.
 */
export function parseIngredient(raw: string): Ingredient {
  const struck = raw.trim().match(/^~~(.+)~~$/);
  if (struck) return { ...parseIngredient(struck[1]), struck: true };
  const added = raw.trim().match(/^<ins>(.+)<\/ins>$/);
  if (added) return { ...parseIngredient(added[1]), added: true };
  const line = raw;
  const pipe = line.indexOf('|');
  if (pipe === -1) return { kind: 'text', text: line.trim() };

  const quantity = line.slice(0, pipe).trim();
  const name = line.slice(pipe + 1).trim();
  const match = quantity.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!match || !name) {
    throw new Error(`Ingredient "${line}" must look like "500 g | flour" or "2 | eggs".`);
  }
  const amount = parseAmount(match[1]);
  if (!(amount > 0)) throw new Error(`Ingredient "${line}" needs an amount above 0.`);
  return { kind: 'amount', amount, unit: match[2].trim(), name };
}

/**
 * Moves `start` by `ticks` steps, never below one step. With `snap`, the first tick lands on
 * the step grid: 1267 → 1300 up, 1250 down. Zero ticks always returns `start` unchanged.
 */
export function stepValue(start: number, ticks: number, step: number, snap = false): number {
  if (ticks === 0) return start;
  const from = !snap ? start : ticks > 0 ? Math.floor(start / step) * step : Math.ceil(start / step) * step;
  // Rounding keeps decimal steps like 0.5 free of float noise.
  return Math.max(step, Math.round((from + ticks * step) * 1e6) / 1e6);
}

/** Servings, items, total grams and ml all scale by target / base. */
export function ratioFactor(target: number, base: number): number {
  return target / base;
}

export function panArea({ diameter, count }: Pan): number {
  const r = diameter / 2;
  return count * Math.PI * r * r;
}

/** Bottom area, plus a straight 3 cm side wall when border is on. */
export function crustArea({ diameter, count, border }: CrustPan): number {
  const wall = border ? Math.PI * diameter * BORDER_CM * count : 0;
  return panArea({ diameter, count }) + wall;
}

/** Filling or cake: assumes the same depth, so amounts follow the bottom area. */
export function panFactor(target: Pan, base: Pan): number {
  return panArea(target) / panArea(base);
}

/** Crust: target pans and border choice vs. the crust recipe's own original pans and border. */
export function crustFactor(target: CrustPan, base: CrustPan): number {
  return crustArea(target) / crustArea(base);
}

/** Readable rounding that never forces small amounts to whole numbers. */
/** Rounds for display. German uses a decimal comma. */
export function formatAmount(value: number, lang: 'en' | 'de' = 'en'): string {
  if (!Number.isFinite(value)) return '–';
  let rounded: number;
  if (value >= 10) rounded = Math.round(value);
  else if (value >= 1) rounded = Math.round(value * 10) / 10;
  else rounded = Number(value.toPrecision(2));
  return lang === 'de' ? String(rounded).replace('.', ',') : String(rounded);
}

/** Metric weights and volumes read as decimals; counts, spoons and pinches read as fractions. */
export function usesFractions(unit: string): boolean {
  return !/^(m?g|kg|[mcd]?l)$/i.test(unit.trim());
}

const FRACTIONS: [number, string][] = [[1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾']];

/** Rounds to the nearest common fraction: 0.5 → "½", 1.7 → "1⅔". Values that would round to 0 keep a decimal. */
export function formatFraction(value: number, lang: 'en' | 'de' = 'en'): string {
  if (!Number.isFinite(value)) return '–';
  if (value >= 10) return formatAmount(value, lang);
  let whole = Math.floor(value);
  const [part, glyph] = [[0, ''] as [number, string], ...FRACTIONS, [1, ''] as [number, string]].reduce((best, option) =>
    Math.abs(value - whole - option[0]) < Math.abs(value - whole - best[0]) ? option : best);
  if (part === 1) whole += 1;
  if (whole === 0 && !glyph) return formatAmount(value, lang);
  return `${whole || ''}${glyph}`;
}

export function isPositiveNumber(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}
