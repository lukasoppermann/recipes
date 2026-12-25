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
  by: 'servings' | 'grams' | 'pan';
  base: number | null;
  pan: Pan | null;
  ownBorder: boolean | null;
  crust: CrustPan | null;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

function setError(input: HTMLInputElement, message: string) {
  input.setAttribute('aria-invalid', String(Boolean(message)));
  const error = $(`${input.id}-error`);
  if (error) error.textContent = message;
}

function readNumber(input: HTMLInputElement, integer: boolean): number | null {
  const value = Number(input.value.replace(',', '.'));
  const ok = integer ? isPositiveInteger(value) : isPositiveNumber(value);
  setError(input, ok ? '' : integer ? 'Enter a whole number above 0.' : 'Enter a number above 0.');
  return ok ? value : null;
}

export function initRecipe() {
  const data = JSON.parse($('recipe-data')!.textContent!) as RecipeData;
  const form = $<HTMLFormElement>('scaler')!;
  const factorOutput = $<HTMLOutputElement>('factor')!;
  const amount = $<HTMLInputElement>('amount');
  const diameter = $<HTMLInputElement>('diameter');
  const count = $<HTMLInputElement>('count');
  const border = $<HTMLInputElement>('border');
  const amounts = [...document.querySelectorAll<HTMLElement>('[data-amount]')];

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

  function update() {
    const f = factors();
    if (!f) return;
    for (const el of amounts) {
      const factor = el.dataset.group === 'crust' ? f.crust : f.main;
      el.textContent = formatAmount(Number(el.dataset.amount) * factor);
    }
    const x = (n: number) => `×${Number(n.toFixed(2))}`;
    factorOutput.textContent = data.crust ? `Filling ${x(f.main)} · Crust ${x(f.crust)}` : x(f.main);
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('reset', () => requestAnimationFrame(update));

  form.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = button.parentElement!.querySelector('input')!;
      const step = Number(input.step) || 1;
      const current = Number(input.value) || 0;
      const next = Math.max(step, current + Number(button.dataset.step) * step);
      input.value = String(next);
      update();
    });
  });

  const clearChecks = () => {
    document.querySelectorAll<HTMLInputElement>('.ingredients input, .checklist input').forEach((c) => {
      c.checked = false;
    });
  };
  $('clear-checks')?.addEventListener('click', clearChecks);

  // Tapping a step's text toggles it, except on links.
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const body = target.closest('.check-body');
    if (!body || target.closest('a')) return;
    const box = body.previousElementSibling as HTMLInputElement | null;
    if (box?.type === 'checkbox') box.checked = !box.checked;
  });

  // Checks start fresh when coming back to a page from the back/forward cache.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) clearChecks();
  });

  update();
}
