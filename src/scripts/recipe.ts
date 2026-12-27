import {
  crustFactor,
  formatAmount,
  isPositiveInteger,
  isPositiveNumber,
  panFactor,
  ratioFactor,
  type CrustPan,
  type Pan,
} from '../lib/scale';

interface RecipeData {
  slug: string;
  by: 'servings' | 'grams' | 'pan';
  base: number | null;
  pan: Pan | null;
  ownBorder: boolean | null;
  crust: CrustPan | null;
  lang: 'en' | 'de';
  errors: { number: string; whole: string };
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

type Field = HTMLInputElement | HTMLSelectElement;

function setError(input: Field, message: string) {
  input.setAttribute('aria-invalid', String(Boolean(message)));
  const error = $(`${input.id}-error`);
  if (error) error.textContent = message;
}

function readNumber(input: Field, integer: boolean, errors: RecipeData['errors']): number | null {
  const value = Number(input.value.replace(',', '.'));
  const ok = integer ? isPositiveInteger(value) : isPositiveNumber(value);
  setError(input, ok ? '' : integer ? errors.whole : errors.number);
  return ok ? value : null;
}

// Scaler inputs and checkmarks per recipe, kept in this browser across reloads.
// Keyed by slug, so switching language keeps the same state.
interface SavedState {
  inputs: Record<string, string | boolean>;
  checks: number[];
}

const stateKey = (slug: string) => `recipes:state:v1:${slug}`;

function readState(slug: string): SavedState | null {
  try {
    const value = JSON.parse(localStorage.getItem(stateKey(slug)) ?? 'null');
    if (!value || typeof value !== 'object' || !Array.isArray(value.checks)) return null;
    return value as SavedState;
  } catch {
    return null;
  }
}

function writeState(slug: string, state: SavedState) {
  try {
    localStorage.setItem(stateKey(slug), JSON.stringify(state));
  } catch {
    // Storage can be blocked (private mode); the page still works without saving.
  }
}

export function initRecipe() {
  const data = JSON.parse($('recipe-data')!.textContent!) as RecipeData;
  const form = $<HTMLFormElement>('scaler')!;
  const amount = $<HTMLInputElement>('amount');
  const diameter = $<HTMLSelectElement>('diameter');
  const count = $<HTMLInputElement>('count');
  const border = $<HTMLInputElement>('border');
  const amounts = [...document.querySelectorAll<HTMLElement>('[data-amount]')];

  // Returns null while any input is invalid, so the last valid amounts stay visible.
  function factors(): { main: number; crust: number } | null {
    if (data.by !== 'pan') {
      const value = readNumber(amount!, false, data.errors);
      return value === null ? null : { main: ratioFactor(value, data.base!), crust: 1 };
    }
    const d = readNumber(diameter!, false, data.errors);
    const n = readNumber(count!, true, data.errors);
    if (d === null || n === null) return null;
    const withBorder = border?.checked ?? false;
    const main =
      data.ownBorder === null
        ? panFactor({ diameter: d, count: n }, data.pan!)
        : crustFactor({ diameter: d, count: n, border: withBorder }, { ...data.pan!, border: data.ownBorder });
    const crust = data.crust ? crustFactor({ diameter: d, count: n, border: withBorder }, data.crust) : 1;
    return { main, crust };
  }

  function update() {
    const f = factors();
    if (!f) return;
    for (const el of amounts) {
      const factor = el.dataset.group === 'crust' ? f.crust : f.main;
      el.textContent = formatAmount(Number(el.dataset.amount) * factor, data.lang);
    }
  }

  const fields = [amount, diameter, count].filter((f): f is Field => f !== null);
  const checkboxes = () => [...document.querySelectorAll<HTMLInputElement>('.ingredients input, .checklist input')];

  function save() {
    const inputs: SavedState['inputs'] = Object.fromEntries(fields.map((f) => [f.id, f.value]));
    if (border) inputs.border = border.checked;
    const checks = checkboxes().flatMap((box, i) => (box.checked ? [i] : []));
    writeState(data.slug, { inputs, checks });
  }

  function restore() {
    const saved = readState(data.slug);
    if (!saved) return;
    for (const field of fields) {
      const value = saved.inputs?.[field.id];
      if (typeof value !== 'string' || !value) continue;
      // A saved pan size must still be one of the dropdown options.
      if (field instanceof HTMLSelectElement && ![...field.options].some((o) => o.value === value)) continue;
      field.value = value;
    }
    if (border && typeof saved.inputs?.border === 'boolean') border.checked = saved.inputs.border;
    const boxes = checkboxes();
    for (const box of boxes) box.checked = false;
    for (const i of saved.checks) if (boxes[i]) boxes[i].checked = true;
  }

  form.addEventListener('input', () => {
    update();
    save();
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  document.addEventListener('change', (event) => {
    if ((event.target as HTMLElement).closest('.ingredients, .checklist')) save();
  });

  form.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = button.parentElement!.querySelector('input')!;
      const step = Number(input.step) || 1;
      const current = Number(input.value) || 0;
      const next = Math.max(step, current + Number(button.dataset.step) * step);
      input.value = String(next);
      update();
      save();
    });
  });

  // Back to the amounts the recipe is written for, with no checkmarks.
  $('reset-recipe')?.addEventListener('click', () => {
    for (const field of fields) {
      field.value =
        field instanceof HTMLSelectElement
          ? ([...field.options].find((o) => o.defaultSelected)?.value ?? field.value)
          : field.defaultValue;
      setError(field, '');
    }
    if (border) border.checked = border.defaultChecked;
    for (const box of checkboxes()) box.checked = false;
    update();
    try {
      localStorage.removeItem(stateKey(data.slug));
    } catch {
      // Storage blocked; nothing was saved.
    }
  });

  // Tapping a step's text toggles it, except on links.
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const body = target.closest('.check-body');
    if (!body || target.closest('a')) return;
    const box = body.previousElementSibling as HTMLInputElement | null;
    if (box?.type === 'checkbox') {
      box.checked = !box.checked;
      save();
    }
  });

  // Back/forward cache and form autofill can show stale values; re-apply the saved state.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    restore();
    update();
  });

  restore();
  update();
}
