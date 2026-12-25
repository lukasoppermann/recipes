import { getCollection, type CollectionEntry } from 'astro:content';
import { findLinkErrors } from './links';

export type Recipe = CollectionEntry<'recipes'>;

let cache: Promise<Recipe[]> | undefined;

/** All recipes, sorted by title. Fails the build on broken crust links. */
export function getRecipes(): Promise<Recipe[]> {
  cache ??= getCollection('recipes').then((recipes) => {
    const errors = findLinkErrors(recipes);
    if (errors.length) throw new Error(`Recipe errors:\n- ${errors.join('\n- ')}`);
    return recipes.sort((a, b) => a.data.title.localeCompare(b.data.title));
  });
  return cache;
}

export function scaleLabel(recipe: Recipe): string {
  const s = recipe.data.scale;
  if (s.by === 'servings') return `Serves ${s.base}`;
  if (s.by === 'grams') return `${s.base} g total`;
  return `${s.count > 1 ? `${s.count} × ` : ''}${s.diameter} cm pan`;
}
