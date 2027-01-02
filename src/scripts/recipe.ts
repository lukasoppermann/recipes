import {
  crustFactor,
  formatAmount,
  formatFraction,
  isPositiveInteger,
  isPositiveNumber,
  panFactor,
  parseAmount,
  ratioFactor,
  stepValue,
  type CrustPan,
  type Pan,
} from '../lib/scale';
import type { Timer } from '../lib/timer';
import { initRecipeTimers } from './recipe-timers';
import { bump, initGestures } from './scaler-gestures';

interface RecipeData {
  slug: string;
  by: 'servings' | 'grams' | 'ml' | 'items' | 'pan';
  base: number | null;
  pan: Pan | null;
  ownBorder: boolean | null;
  crust: CrustPan | null;
  lang: 'en' | 'de';
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

// Invalid input only gets a red outline; the last valid amounts stay visible.
function setInvalid(input: HTMLInputElement, invalid: boolean) {
  input.setAttribute('aria-invalid', String(invalid));
}

// One parser for typing, steps, swipes and saved state. Counts must be whole numbers.
function parseField(input: HTMLInputElement, value = input.value): number | null {
  const n = parseAmount(value);
  const ok = input.hasAttribute('data-integer') ? isPositiveInteger(n) : isPositiveNumber(n);
  return ok ? n : null;
}

function readNumber(input: HTMLInputElement): number | null {
  const value = parseField(input);
  setInvalid(input, value === null);
  return value;
}

// While the field is invalid, steps start from the recipe's own amount.
const currentValue = (input: HTMLInputElement) => parseField(input) ?? Number(input.defaultValue);

// Sizes the input to its text so the grey unit sits right behind the number.
function fit(input: HTMLInputElement) {
  input.style.width = `calc(${Math.max(1, input.value.length)}ch + 2px)`;
}

// Scaler inputs, checkmarks and timers per recipe, kept in this browser across reloads.
// Keyed by slug, so switching language keeps the same state.
interface SavedState {
  inputs: Record<string, string | boolean>;
  checks: number[];
  // Plan-ahead ticks, stored apart so adding a plan doesn't shift the saved step ticks.
  plan?: number[];
  timers?: Record<string, Timer>;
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
  const diameter = $<HTMLInputElement>('diameter');
  const count = $<HTMLInputElement>('count');
  const border = $<HTMLInputElement>('border');
  const amounts = [...document.querySelectorAll<HTMLElement>('[data-amount]')].map((el) => ({
    el,
    isCrust: Boolean(el.closest('[data-group="crust"]')),
  }));

  // Returns null while any input is invalid, so the last valid amounts stay visible.
  function factors(): { main: number; crust: number } | null {
    if (data.by !== 'pan') {
      const value = readNumber(amount!);
      return value === null ? null : { main: ratioFactor(value, data.base!), crust: 1 };
    }
    const d = readNumber(diameter!);
    const n = readNumber(count!);
    if (d === null || n === null) return null;
    const withBorder = border?.checked ?? false;
    const main =
      data.ownBorder === null
        ? panFactor({ diameter: d, count: n }, data.pan!)
        : crustFactor({ diameter: d, count: n, border: withBorder }, { ...data.pan!, border: data.ownBorder });
    const crust = data.crust ? crustFactor({ diameter: d, count: n, border: withBorder }, data.crust) : 1;
    return { main, crust };
  }

  // One text line for paper, since the form itself isn't printed. Only set from valid input.
  const printScale = $('print-scale');
  const units: Record<string, string> = { amount: data.by === 'grams' ? '\u00a0g' : data.by === 'ml' ? '\u00a0ml' : '', diameter: '\u00a0cm', count: '' };
  function syncPrintScale() {
    if (!printScale) return;
    const parts = fields.map((field) => {
      const label = form.querySelector(`label[for="${field.id}"]`)?.textContent?.trim();
      return `${label}: ${formatAmount(parseAmount(field.value), data.lang)}${units[field.id]}`;
    });
    if (border?.checked) parts.push(border.nextElementSibling!.textContent!.trim());
    printScale.textContent = parts.join(' · ');
  }

  function update() {
    fields.forEach(fit);
    const f = factors();
    if (!f) return;
    for (const { el, isCrust } of amounts) {
      const value = Number(el.dataset.amount) * (isCrust ? f.crust : f.main);
      el.textContent = el.dataset.fraction === undefined ? formatAmount(value, data.lang) : formatFraction(value, data.lang);
    }
    syncPrintScale();
  }

  const fields = [amount, diameter, count].filter((f): f is HTMLInputElement => f !== null);
  const checkboxes = () =>
    [...document.querySelectorAll<HTMLInputElement>('.ingredients input, .checklist input:not([data-plan])')];
  const planBoxes = () => [...document.querySelectorAll<HTMLInputElement>('input[data-plan]')];
  const checkedIndexes = (boxes: HTMLInputElement[]) => boxes.flatMap((box, i) => (box.checked ? [i] : []));
  const timers = initRecipeTimers(data.lang, save);

  function save() {
    const inputs: SavedState['inputs'] = Object.fromEntries(
      fields.filter((f) => parseField(f) !== null).map((f) => [f.id, f.value]),
    );
    if (border) inputs.border = border.checked;
    const checks = checkedIndexes(checkboxes());
    writeState(data.slug, { inputs, checks, plan: checkedIndexes(planBoxes()), timers: timers.snapshot() });
  }

  function restore() {
    const saved = readState(data.slug);
    if (!saved) {
      timers.reset();
      return;
    }
    for (const field of fields) {
      const value = saved.inputs?.[field.id];
      // Skips values a recipe change made invalid, like a decimal for a new item count.
      field.value = typeof value === 'string' && parseField(field, value) !== null ? value : field.defaultValue;
    }
    if (border && typeof saved.inputs?.border === 'boolean') border.checked = saved.inputs.border;
    const boxes = checkboxes();
    for (const box of boxes) box.checked = false;
    for (const i of saved.checks) if (boxes[i] && !boxes[i].disabled) boxes[i].checked = true;
    const plan = planBoxes();
    plan.forEach((box, i) => (box.checked = saved.plan?.includes(i) ?? false));
    timers.restore(saved.timers);
  }

  form.addEventListener('input', () => {
    update();
    save();
  });
  form.addEventListener('submit', (e) => e.preventDefault());

  // Sets a control's value as if typed: scales, saves and nudges the number in the direction it moved.
  function setValue(input: HTMLInputElement, value: number) {
    const text = data.lang === 'de' ? String(value).replace('.', ',') : String(value);
    if (text === input.value) return;
    const dir = Math.sign(value - currentValue(input));
    input.value = text;
    update();
    save();
    bump(input, dir);
  }

  // Minus, plus, arrow keys and swipes on servings, items, weight and number of pans.
  form.querySelectorAll<HTMLElement>('.stepper').forEach((stepper) => {
    const input = stepper.querySelector('input')!;
    const step = Number(input.dataset.stepSize) || 1;
    const snap = input.hasAttribute('data-snap');
    const stepBy = (ticks: number, from = currentValue(input)) => setValue(input, stepValue(from, ticks, step, snap));

    stepper.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) => {
      button.addEventListener('click', () => stepBy(Number(button.dataset.step)));
    });
    stepKeys(input, stepBy);
    let start = 0;
    initGestures(stepper, {
      input,
      flick: stepBy,
      slide: { start: () => (start = currentValue(input)), move: (ticks) => stepBy(ticks, start) },
    });
  });

  initPanMenu(diameter, setValue);

  // Back to the amounts the recipe is written for, with no checkmarks.
  $('reset-recipe')?.addEventListener('click', () => {
    for (const field of fields) {
      field.value = field.defaultValue;
      setInvalid(field, false);
    }
    if (border) border.checked = border.defaultChecked;
    for (const box of [...checkboxes(), ...planBoxes()]) box.checked = false;
    timers.reset();
    update();
    try {
      localStorage.removeItem(stateKey(data.slug));
    } catch {
      // Storage blocked; nothing was saved.
    }
  });

  function onCheck(box: HTMLInputElement) {
    if (!timers.checked(box)) save();
  }

  document.addEventListener('change', (event) => {
    const box = event.target;
    if (box instanceof HTMLInputElement && box.matches('.ingredients input, .checklist input')) onCheck(box);
  });

  // Tapping a step's text toggles it, except on links.
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const body = target.closest('.check-body');
    if (!body || target.closest('a')) return;
    const box = body.previousElementSibling as HTMLInputElement | null;
    if (box?.type === 'checkbox' && !box.disabled) {
      box.checked = !box.checked;
      onCheck(box);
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

function stepKeys(input: HTMLInputElement, step: (dir: 1 | -1) => void) {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input.blur();
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    step(e.key === 'ArrowUp' ? 1 : -1);
  });
}

// Dropdown of common pan sizes. Picking one fills the diameter field, which stays editable.
// Arrow keys and flicks move to the next or previous size, also while the list is open.
function initPanMenu(input: HTMLInputElement | null, setValue: (input: HTMLInputElement, value: number) => void) {
  const combo = $('diameter-combo');
  if (!combo || !input) return;
  const toggle = combo.querySelector<HTMLButtonElement>('.combo-toggle')!;
  const menu = combo.querySelector<HTMLElement>('.combo-menu')!;
  const options = [...menu.querySelectorAll<HTMLElement>('[role="option"]')];
  const sizes = options.map((o) => Number(o.dataset.value));

  const isOpen = () => !menu.hidden;
  const selected = () => options.find((o) => o.getAttribute('aria-selected') === 'true');
  function mark() {
    const current = parseAmount(input!.value);
    for (const o of options) o.setAttribute('aria-selected', String(Number(o.dataset.value) === current));
  }
  function open() {
    mark();
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    (selected() ?? options[0])?.focus();
  }
  function close(focusToggle = false) {
    if (!isOpen()) return;
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (focusToggle) toggle.focus();
  }
  function pick(option: HTMLElement) {
    setValue(input!, Number(option.dataset.value));
    close();
    input!.focus();
  }
  function stepSize(dir: 1 | -1) {
    const current = parseAmount(input!.value) || 0;
    const next = dir > 0 ? sizes.find((s) => s > current) : [...sizes].reverse().find((s) => s < current);
    if (next === undefined) return;
    setValue(input!, next);
    mark();
    if (isOpen()) selected()?.focus();
  }

  toggle.addEventListener('click', () => (isOpen() ? close() : open()));
  toggle.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open();
    }
  });
  menu.addEventListener('click', (e) => {
    const option = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (option) pick(option);
  });
  menu.addEventListener('keydown', (e) => {
    const i = options.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') options[Math.min(i + 1, options.length - 1)].focus();
    else if (e.key === 'ArrowUp') options[Math.max(i - 1, 0)].focus();
    else if (e.key === 'Home') options[0].focus();
    else if (e.key === 'End') options[options.length - 1].focus();
    else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) pick(options[i]);
    else if (e.key === 'Escape') close(true);
    else {
      if (e.key === 'Tab') close();
      return;
    }
    e.preventDefault();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!combo.contains(e.target as Node)) close();
  });
  stepKeys(input, stepSize);
  initGestures(combo, { input, flick: stepSize });
}
