import { getCollection, type CollectionEntry } from 'astro:content';
import { LANGS, type Lang } from './i18n';
import { findLinkErrors, findTranslationErrors } from './links';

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

/** Recipes in one language, sorted by the title shown on their card. */
export async function getRecipes(lang: Lang): Promise<Recipe[]> {
  return (await getAll())
    .filter((r) => r.lang === lang)
    .sort((a, b) => (a.data.cardTitle ?? a.data.title).localeCompare(b.data.cardTitle ?? b.data.title, lang));
}

/** Language-neutral recipe slugs, for redirects from old URLs. */
export async function getSlugs(): Promise<string[]> {
  return [...new Set((await getAll()).map((r) => r.slug))];
}

