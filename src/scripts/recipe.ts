import {
  crustFactor,
  formatAmount,
  formatFraction,
  isPositiveInteger,
  isPositiveNumber,
  panFactor,
  ratioFactor,
  type CrustPan,
  type Pan,
} from '../lib/scale';
import type { Timer } from '../lib/timer';
import { initRecipeTimers } from './recipe-timers';

interface RecipeData {
  slug: string;
  by: 'servings' | 'grams' | 'pan';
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

function readNumber(input: HTMLInputElement, integer: boolean): number | null {
  const value = Number(input.value.replace(',', '.'));
  const ok = integer ? isPositiveInteger(value) : isPositiveNumber(value);
  setInvalid(input, !ok);
  return ok ? value : null;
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
      const value = readNumber(amount!, false);
      return value === null ? null : { main: ratioFactor(value, data.base!), crust: 1 };
    }
    const d = readNumber(diameter!, false);
    const n = readNumber(count!, true);
    if (d === null || n === null) return null;
    const withBorder = border?.checked ?? false;
    const main =
      data.ownBorder === null
        ? panFactor({ diameter: d, count: n }, data.pan!)
        : crustFactor({ diameter: d, count: n, border: withBorder }, { ...data.pan!, border: data.ownBorder });
    const crust = data.crust ? crustFactor({ diameter: d, count: n, border: withBorder }, data.crust) : 1;
    return { main, crust };
  }

  // Keeps each grey unit right behind its number.
  const affixes = [...document.querySelectorAll<HTMLElement>('[data-affix]:has(.suffix)')].map((el) => ({
    input: el.querySelector('input')!,
    ghost: el.querySelector<HTMLElement>('.ghost')!,
    suffix: el.querySelector<HTMLElement>('.suffix')!,
  }));
  function syncAffixes() {
    for (const { input, ghost, suffix } of affixes) {
      ghost.textContent = input.value;
      // Centered fields reserve the unit's width on the right so number and unit center together.
      if (suffix.parentElement!.classList.contains('centered')) {
        const unit = suffix.lastChild as Text;
        const range = document.createRange();
        range.selectNode(unit);
        input.style.paddingRight = `calc(0.6rem + ${range.getBoundingClientRect().width}px)`;
        input.style.paddingLeft = '0.6rem';
      }
    }
  }

  // One text line for paper, since the form itself isn't printed. Only set from valid input.
  const printScale = $('print-scale');
  const units: Record<string, string> = { amount: data.by === 'grams' ? '\u00a0g' : '', diameter: '\u00a0cm', count: '' };
  function syncPrintScale() {
    if (!printScale) return;
    const parts = fields.map((field) => {
      const label = form.querySelector(`label[for="${field.id}"]`)?.textContent?.trim();
      return `${label}: ${formatAmount(Number(field.value.replace(',', '.')), data.lang)}${units[field.id]}`;
    });
    if (border?.checked) parts.push(border.nextElementSibling!.textContent!.trim());
    printScale.textContent = parts.join(' · ');
  }

  function update() {
    syncAffixes();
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
  const showTestTimer = data.slug === 'roggenbrot' && new URLSearchParams(location.search).has('test-timer');
  const timers = initRecipeTimers(data.lang, showTestTimer, save);

  function save() {
    const inputs: SavedState['inputs'] = Object.fromEntries(fields.map((f) => [f.id, f.value]));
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
      if (typeof value === 'string' && value) field.value = value;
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

  initPanMenu(() => {
    update();
    save();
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

// Dropdown of common pan sizes. Picking one fills the diameter field, which stays editable.
function initPanMenu(onPick: () => void) {
  const combo = $('diameter-combo');
  if (!combo) return;
  const input = combo.querySelector('input')!;
  const toggle = combo.querySelector<HTMLButtonElement>('.combo-toggle')!;
  const menu = combo.querySelector<HTMLElement>('.combo-menu')!;
  const options = [...menu.querySelectorAll<HTMLElement>('[role="option"]')];

  const isOpen = () => !menu.hidden;
  function open() {
    const current = Number(input.value.replace(',', '.'));
    for (const o of options) o.setAttribute('aria-selected', String(Number(o.dataset.value) === current));
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    (options.find((o) => o.getAttribute('aria-selected') === 'true') ?? options[0])?.focus();
  }
  function close(focusToggle = false) {
    if (!isOpen()) return;
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (focusToggle) toggle.focus();
  }
  function pick(option: HTMLElement) {
    input.value = option.dataset.value!;
    close();
    input.focus();
    onPick();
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
}
