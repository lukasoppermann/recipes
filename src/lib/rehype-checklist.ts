// Turns ordered/unordered lists under a "## Steps" heading into checklists.
// Other lists in the recipe stay untouched.

interface Node {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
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

function takeTimer(item: Node, context: string): number | undefined {
  let seconds: number | undefined;
  function filter(child: Node): boolean {
    const comment =
      child.type === 'comment' ? child.value : child.type === 'raw' ? child.value?.match(/^\s*<!--([\s\S]*?)-->\s*$/)?.[1] : undefined;
    if (!comment || !/^\s*timer\s*:/.test(comment)) return true;
    const marker = /^\s*timer:\s*([1-9]\d*)([smh])\s*$/.exec(comment);
    if (!marker) throw new Error(`${context}: use a positive timer duration such as <!-- timer:30m -->`);
    if (seconds !== undefined) throw new Error(`${context}: only one timer is allowed per step`);
    const unit = marker[2];
    seconds = Number(marker[1]) * (unit === 'h' ? 3600 : unit === 'm' ? 60 : 1);
    if (seconds > 7 * 24 * 3600) throw new Error(`${context}: timers cannot exceed 7 days`);
    return false;
  }

  item.children = (item.children ?? []).filter((child) => {
    if (child.tagName === 'p') child.children = (child.children ?? []).filter(filter);
    return filter(child);
  });
  return seconds;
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

export function rehypeChecklist() {
  return (tree: Node, file?: { path?: string; history?: string[] }) => {
    const prefix = prefixFor(file, ++documents);
    let inSteps = false;
    let step = 0;

    for (const node of tree.children ?? []) {
      if (node.type !== 'element') continue;
      if (node.tagName === 'h1' || node.tagName === 'h2') {
        inSteps = node.tagName === 'h2' && STEP_HEADING.test(textOf(node).trim());
        continue;
      }
      if (!inSteps || (node.tagName !== 'ol' && node.tagName !== 'ul')) continue;

      node.properties = { ...node.properties, className: ['checklist'] };
      node.children = (node.children ?? []).map((item) => {
        if (item.type !== 'element' || item.tagName !== 'li') return item;
        const id = `step-${prefix}-${++step}`;
        const timer = takeTimer(item, `${file?.path ?? prefix}, step ${step}`);
        const struck = isWrappedIn(item, 'del');
        const mark = struck ? 'struck' : isWrappedIn(item, 'ins') ? 'added' : null;
        return {
          ...item,
          properties: {
            ...item.properties,
            ...(mark && { className: [mark] }),
            ...(timer !== undefined && !struck && { dataRecipeTimer: timer }),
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
              children: item.children ?? [],
            },
          ],
        };
      });
    }
  };
}
