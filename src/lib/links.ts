// Cross-recipe checks that a per-file schema can't express.

export type Scale =
  | { by: 'servings'; base: number }
  | { by: 'grams'; base: number }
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
    const target = byId.get(link);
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
