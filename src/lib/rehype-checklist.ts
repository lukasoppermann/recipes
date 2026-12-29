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
        const struck = isWrappedIn(item, 'del');
        const mark = struck ? 'struck' : isWrappedIn(item, 'ins') ? 'added' : null;
        return {
          ...item,
          properties: mark ? { ...item.properties, className: [mark] } : item.properties,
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
