// Turns ordered/unordered lists under a "## Steps" heading into checklists.
// Other lists in the recipe stay untouched.

import { formatAmount, formatFraction, parseIngredient, usesFractions } from './scale.ts';
import { ui } from './i18n.ts';

interface Node {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

interface RecipeFile {
  path?: string;
  history?: string[];
  data?: { astro?: { frontmatter?: { ingredients?: unknown; crust?: unknown } } };
}

const STEP_HEADING = /^(steps|method|instructions|zubereitung|anleitung)$/i;

function textOf(node: Node): string {
  if (node.type === 'text') return node.value ?? '';
  return (node.children ?? []).map(textOf).join('');
}

function prefixFor(file: { path?: string; history?: string[] } | undefined, fallback: number): string {
  const path = file?.path ?? file?.history?.[0];
  const name = path?.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '');
  return (name ?? `doc${fallback}`).replace(/[^a-z0-9-]/gi, '-').toLowerCase();
}

const isBlank = (node: Node) => node.type === 'text' && !node.value?.trim();

function takeTimer(item: Node, context: string) {
  let timer: { dataRecipeTimer: number; dataRecipeTimerEarly?: number; dataRecipeTimerPrep?: string } | undefined;
  function duration(value: string): number {
    const match = /^([1-9]\d*)([smh])$/.exec(value.trim());
    if (!match) throw new Error(`${context}: use a positive timer duration such as 30m`);
    const seconds = Number(match[1]) * (match[2] === 'h' ? 3600 : match[2] === 'm' ? 60 : 1);
    if (seconds > 7 * 24 * 3600) throw new Error(`${context}: timers cannot exceed 7 days`);
    return seconds;
  }

  function filter(child: Node): boolean {
    const comment =
      child.type === 'comment' ? child.value : child.type === 'raw' ? child.value?.match(/^\s*<!--([\s\S]*?)-->\s*$/)?.[1] : undefined;
    if (!comment || !/^\s*timer\s*:/.test(comment)) return true;
    if (timer) throw new Error(`${context}: only one timer is allowed per step`);
    const marker = /^\s*timer:\s*([1-9]\d*[smh])(?:\s*-\s*([1-9]\d*[smh])|\s*;\s*prep:\s*([1-9]\d*[smh])(?:\s*;\s*(\S[^\r\n]*))?)?\s*$/.exec(comment);
    if (!marker) throw new Error(`${context}: use a timer such as <!-- timer:30m -->`);
    const [, first, end, prep, message] = marker;
    const seconds = duration(first);
    const total = end ? duration(end) : seconds;
    const early = end ? seconds : prep ? total - duration(prep) : undefined;
    if (early !== undefined && (early <= 0 || early >= total)) {
      throw new Error(`${context}: the early reminder must be after the start and before the end`);
    }
    timer = {
      dataRecipeTimer: total,
      ...(early !== undefined && { dataRecipeTimerEarly: early }),
      ...(prep && { dataRecipeTimerPrep: message?.trim() ?? '' }),
    };
    return false;
  }

  item.children = (item.children ?? []).filter((child) => {
    if (child.tagName === 'p') child.children = (child.children ?? []).filter(filter);
    return filter(child);
  });
  return timer;
}

function inlineAmounts(node: Node, file: RecipeFile | undefined, lang: 'en' | 'de', context: string) {
  const children = node.children;
  if (!children) return;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    const raw = child.type === 'raw' ? child.value : undefined;
    if (!raw || !/^<span\b[^>]*\sdata-ingredient(?=[\s=>])/i.test(raw)) {
      inlineAmounts(child, file, lang, context);
      continue;
    }

    // At this point Astro represents an inline HTML span as open, text, and close nodes.
    const marker = /^<span data-ingredient="([^"]+)"( data-portion)?>$/.exec(raw);
    const quantity = children[i + 1];
    const close = children[i + 2];
    if (!marker || quantity?.type !== 'text' || !quantity.value?.trim() || quantity.value.includes('|') ||
        close?.type !== 'raw' || close.value !== '</span>') {
      throw new Error(`${context}: use <span data-ingredient="Group|name">200 g</span> with a plain quantity inside.`);
    }

    const [, reference, portion] = marker;
    const [nameOrGroup, groupedName, extra] = reference.split('|');
    const ingredients = file?.data?.astro?.frontmatter?.ingredients;
    const lines: unknown = groupedName === undefined
      ? ingredients
      : ingredients && typeof ingredients === 'object' && !Array.isArray(ingredients)
        ? Object.entries(ingredients).find(([title]) => title === nameOrGroup)?.[1]
        : undefined;
    const matches = Array.isArray(lines) && lines.every((line): line is string => typeof line === 'string')
      ? lines.map(parseIngredient).filter((entry) => entry.kind === 'amount' && !entry.struck && entry.name === (groupedName ?? nameOrGroup))
      : [];
    if (extra !== undefined || matches.length !== 1 || matches[0].kind !== 'amount') {
      throw new Error(`${context}: "${reference}" must match exactly one active ingredient with an amount in the recipe.`);
    }
    const ingredient = matches[0];
    const expected = `${ingredient.amount}${ingredient.unit ? ` ${ingredient.unit}` : ''}`;
    let written: ReturnType<typeof parseIngredient>;
    try {
      written = parseIngredient(`${quantity.value} | step amount`);
    } catch (error) {
      throw new Error(`${context}: invalid quantity for "${reference}": ${quantity.value}`, { cause: error });
    }
    if (written.kind !== 'amount' || !Number.isFinite(written.amount) || written.unit !== ingredient.unit ||
        (portion ? written.amount >= ingredient.amount : written.amount !== ingredient.amount)) {
      throw new Error(`${context}: "${reference}" needs ${portion ? 'an exact portion below' : 'the full amount'} ${expected}, in the same unit.`);
    }

    const amount = portion ? written.amount : ingredient.amount;
    const fraction = usesFractions(ingredient.unit);
    children.splice(i, 3, {
      type: 'element',
      tagName: 'span',
      properties: { dataAmount: amount, ...(fraction && { dataFraction: true }) },
      children: [{ type: 'text', value: fraction ? formatFraction(amount, lang) : formatAmount(amount, lang) }],
    }, ...(ingredient.unit ? [{ type: 'text', value: `\u202f${ingredient.unit}` }] : []));
  }
}

/** A step whose whole text is wrapped in one inline tag: `del` (~~struck~~) or `ins` (added). */
function isWrappedIn(item: Node, tagName: 'del' | 'ins'): boolean {
  const children = (item.children ?? []).filter((c) => !isBlank(c));
  const head = children[0];
  if (!head) return false;
  const inline = head.tagName === 'p' ? (head.children ?? []).filter((c) => !isBlank(c)) : children.filter((c) => c.tagName !== 'ul' && c.tagName !== 'ol');
  if (inline.length > 0 && inline.every((c) => c.tagName === tagName)) return true;
  // Markdown passes inline HTML through as raw nodes: <ins>, text…, </ins>.
  const first = inline[0];
  const last = inline[inline.length - 1];
  return inline.length > 2 && first.type === 'raw' && first.value?.trim() === `<${tagName}>` && last.type === 'raw' && last.value?.trim() === `</${tagName}>`;
}

let documents = 0;

const BLOCK = new Set(['p', 'ul', 'ol', 'li', 'div', 'figure', 'blockquote', 'table', 'pre', 'h3', 'h4', 'h5', 'h6', 'hr']);
const isInline = (node: Node) => !(node.type === 'element' && BLOCK.has(node.tagName ?? ''));

/** Wraps each run of step text in `span.strike`, so a checked step's strikethrough can be drawn as a bar. Images stay unwrapped. */
function wrapStrike(nodes: Node[]): Node[] {
  const out: Node[] = [];
  let run: Node[] = [];
  const flush = () => {
    if (run.some((n) => n.type !== 'comment' && !isBlank(n) && n.tagName !== 'img')) {
      out.push({ type: 'element', tagName: 'span', properties: { className: ['strike'] }, children: run });
    } else out.push(...run);
    run = [];
  };
  for (const node of nodes) {
    if (isInline(node)) {
      run.push(node);
      continue;
    }
    flush();
    out.push({ ...node, children: wrapStrike(node.children ?? []) });
  }
  flush();
  return out;
}

export function rehypeChecklist() {
  return (tree: Node, file?: RecipeFile) => {
    const prefix = prefixFor(file, ++documents);
    const path = file?.path ?? file?.history?.[0] ?? prefix;
    const lang = path.split(/[\\/]/).at(-2) === 'de' ? 'de' : 'en';
    let inSteps = false;
    let step = 0;

    for (const node of tree.children ?? []) {
      if (node.type !== 'element') continue;
      if (node.tagName === 'h1' || node.tagName === 'h2') {
        inSteps = node.tagName === 'h2' && STEP_HEADING.test(textOf(node).trim());
        if (inSteps) {
          // Hidden where this recipe is embedded as a crust; on a recipe with a crust, it names the filling part.
          node.properties = { ...node.properties, className: ['steps-heading'] };
          if (file?.data?.astro?.frontmatter?.crust) node.children = [{ type: 'text', value: ui[lang].filling }];
        }
        continue;
      }
      if (!inSteps || (node.tagName !== 'ol' && node.tagName !== 'ul')) continue;

      node.properties = { ...node.properties, className: ['checklist'] };
      node.children = (node.children ?? []).map((item) => {
        if (item.type !== 'element' || item.tagName !== 'li') return item;
        const id = `step-${prefix}-${++step}`;
        const context = `${path}, step ${step}`;
        const timer = takeTimer(item, context);
        const struck = isWrappedIn(item, 'del');
        const mark = struck ? 'struck' : isWrappedIn(item, 'ins') ? 'added' : null;
        inlineAmounts(item, file, lang, context);
        return {
          ...item,
          properties: {
            ...item.properties,
            ...(mark && { className: [mark] }),
            ...(!struck && timer),
          },
          children: [
            {
              type: 'element',
              tagName: 'input',
              properties: { type: 'checkbox', id, ariaLabelledBy: `${id}-text`, autoComplete: 'off', disabled: struck },
              children: [],
            },
            {
              type: 'element',
              tagName: 'div',
              properties: { id: `${id}-text`, className: ['check-body'] },
              children: wrapStrike(item.children ?? []),
            },
          ],
        };
      });
    }
  };
}
