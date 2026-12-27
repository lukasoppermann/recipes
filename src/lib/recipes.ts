import { getCollection, type CollectionEntry } from 'astro:content';
import { LANGS, ui, type Lang } from './i18n';
import { findLinkErrors, findTranslationErrors } from './links';
import { formatAmount } from './scale';

export type Recipe = CollectionEntry<'recipes'> & { lang: Lang; slug: string };

let cache: Promise<Recipe[]> | undefined;

/** All recipes in all languages. Fails the build on broken crust links or mismatched translations. */
function getAll(): Promise<Recipe[]> {
  cache ??= getCollection('recipes').then((entries) => {
    const errors = [...findTranslationErrors(entries, LANGS), ...findLinkErrors(entries)];
    if (errors.length) throw new Error(`Recipe errors:\n- ${errors.join('\n- ')}`);
    return entries.map((entry) => {
      const [lang, slug] = entry.id.split('/') as [Lang, string];
      return { ...entry, lang, slug };
    });
  });
  return cache;
}

/** Recipes in one language, sorted by title. */
export async function getRecipes(lang: Lang): Promise<Recipe[]> {
  return (await getAll())
    .filter((r) => r.lang === lang)
    .sort((a, b) => a.data.title.localeCompare(b.data.title, lang));
}

/** Language-neutral recipe slugs, for redirects from old URLs. */
export async function getSlugs(): Promise<string[]> {
  return [...new Set((await getAll()).map((r) => r.slug))];
}

export function scaleLabel(recipe: Recipe): string {
  const t = ui[recipe.lang];
  const s = recipe.data.scale;
  if (s.by === 'servings') return `${t.serves} ${s.base}`;
  if (s.by === 'grams') return `${formatAmount(s.base, recipe.lang)} ${t.gramsTotal}`;
  return `${s.count > 1 ? `${s.count} × ` : ''}${formatAmount(s.diameter, recipe.lang)} ${t.pan}`;
}
