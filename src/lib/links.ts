// Cross-recipe checks that a per-file schema can't express.

export type Scale =
  | { by: 'servings'; base: number }
  | { by: 'grams'; base: number }
  | { by: 'items'; base: number; item: string }
  | { by: 'ml'; base: number }
  | { by: 'pan'; diameter: number; count: number; border?: boolean };

export interface LinkableRecipe {
  id: string;
  data: { scale: Scale; crust?: string };
}

/** A crust recipe scales by pan and says whether its amounts include a border. */
export function isCrust(scale: Scale): boolean {
  return scale.by === 'pan' && scale.border !== undefined;
}

export function findLinkErrors(recipes: LinkableRecipe[]): string[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const errors: string[] = [];

  for (const recipe of recipes) {
    const link = recipe.data.crust;
    if (!link) continue;
    const where = `recipes/${recipe.id}.md`;

    if (recipe.data.scale.by !== 'pan') {
      errors.push(`${where}: "crust" needs "scale.by: pan".`);
      continue;
    }
    if (isCrust(recipe.data.scale)) {
      errors.push(`${where}: a crust recipe (with "scale.border") can't link another crust.`);
      continue;
    }
    // Links resolve within the same language folder.
    const folder = recipe.id.slice(0, recipe.id.lastIndexOf('/') + 1);
    const target = byId.get(folder + link);
    if (!target) {
      errors.push(`${where}: crust "${link}" doesn't exist. Use the file name without ".md".`);
      continue;
    }
    if (!isCrust(target.data.scale)) {
      errors.push(
        `${where}: "${link}" isn't a crust recipe. It needs "scale.by: pan" and "scale.border: true|false".`,
      );
    }
  }
  return errors;
}

type Ingredient = ({ kind: 'amount'; amount: number; unit: string; name: string } | { kind: 'text'; text: string }) & { struck?: true; added?: true };

export interface TranslatableRecipe {
  /** "<lang>/<slug>", as the collection loader builds it from the file path. */
  id: string;
  data: { scale: Scale; crust?: string; ingredients: { title: string | null; items: Ingredient[] }[] };
}

// Spoon and pinch units are the only units that change name between languages.
const UNIT_ALIASES: Record<string, string> = { tl: 'tsp', el: 'tbsp', 'msp.': 'pinch' };
const sameUnit = (a: string, b: string) => {
  const norm = (u: string) => UNIT_ALIASES[u.toLowerCase()] ?? u.toLowerCase();
  return norm(a) === norm(b);
};

/** Every recipe exists in every language, with the same numbers. Only words may differ. */
// The item label ("Scones") is translated; everything else in `scale` must match.
function numbersOnly(scale: Scale) {
  if (scale.by !== 'items') return scale;
  const { item: _item, ...rest } = scale;
  return rest;
}

export function findTranslationErrors(recipes: TranslatableRecipe[], langs: readonly string[]): string[] {
  const errors: string[] = [];
  const bySlug = new Map<string, Map<string, TranslatableRecipe>>();

  for (const recipe of recipes) {
    const [lang, slug, ...rest] = recipe.id.split('/');
    if (!slug || rest.length || !langs.includes(lang)) {
      errors.push(`recipes/${recipe.id}.md: put recipes in ${langs.map((l) => `recipes/${l}/`).join(' or ')}.`);
      continue;
    }
    if (!bySlug.has(slug)) bySlug.set(slug, new Map());
    bySlug.get(slug)!.set(lang, recipe);
  }

  for (const [slug, versions] of bySlug) {
    const missing = langs.filter((l) => !versions.has(l));
    if (missing.length) {
      errors.push(`recipes/${[...versions.keys()][0]}/${slug}.md: missing translation ${missing.map((l) => `recipes/${l}/${slug}.md`).join(', ')}.`);
      continue;
    }
    const [first, ...others] = langs.map((l) => versions.get(l)!);
    for (const other of others) {
      const where = `recipes/${first.id}.md ↔ recipes/${other.id}.md`;
      const a = first.data;
      const b = other.data;
      if (JSON.stringify(numbersOnly(a.scale)) !== JSON.stringify(numbersOnly(b.scale))) errors.push(`${where}: "scale" differs.`);
      if ((a.crust ?? '') !== (b.crust ?? '')) errors.push(`${where}: "crust" differs.`);
      if (a.ingredients.length !== b.ingredients.length) {
        errors.push(`${where}: different number of ingredient groups.`);
        continue;
      }
      a.ingredients.forEach((group, g) => {
        const otherItems = b.ingredients[g].items;
        if (group.items.length !== otherItems.length) {
          errors.push(`${where}: ingredient group ${g + 1} has a different number of lines.`);
          return;
        }
        group.items.forEach((x, i) => {
          const y = otherItems[i];
          const line = `${where}: ingredient group ${g + 1}, line ${i + 1}`;
          if (Boolean(x.struck) !== Boolean(y.struck)) errors.push(`${line}: struck through in only one language.`);
          else if (Boolean(x.added) !== Boolean(y.added)) errors.push(`${line}: marked <ins> in only one language.`);
          else if (x.kind !== y.kind) errors.push(`${line}: one has an amount, the other doesn't.`);
          else if (x.kind === 'amount' && y.kind === 'amount' && (x.amount !== y.amount || !sameUnit(x.unit, y.unit)))
            errors.push(`${line}: "${x.amount} ${x.unit}" ≠ "${y.amount} ${y.unit}".`);
        });
      });
    }
  }
  return errors;
}
