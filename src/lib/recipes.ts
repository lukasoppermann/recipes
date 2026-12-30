import { getCollection, type CollectionEntry } from 'astro:content';
import { LANGS, type Lang } from './i18n';
import { findLinkErrors, findTranslationErrors } from './links';
import { buildRecipeHistory } from './recipe-history';

export type Recipe = CollectionEntry<'recipes'> & { lang: Lang; slug: string };

const finalMarkers = import.meta.glob('/recipes/versions/*/FINAL', { eager: true, query: '?raw', import: 'default' });
const finalSlugs = Object.keys(finalMarkers).map((path) => path.split('/')[3]);

let cache: ReturnType<typeof loadRecipes> | undefined;

async function loadRecipes() {
  const entries = await getCollection('recipes');
  const { published, histories, errors } = buildRecipeHistory(entries, finalSlugs, LANGS);
  errors.push(...findTranslationErrors(published, LANGS), ...findLinkErrors(published));
  if (errors.length) throw new Error(`Recipe errors:\n- ${errors.join('\n- ')}`);
  const recipes = published.map((entry) => {
    const [lang, slug] = entry.id.split('/') as [Lang, string];
    return { ...entry, lang, slug };
  });
  return { recipes, histories };
}

function getAll() {
  return cache ??= loadRecipes();
}

/** Recipes in one language, sorted by title. */
export async function getRecipes(lang: Lang): Promise<Recipe[]> {
  return (await getAll()).recipes
    .filter((r) => r.lang === lang)
    .sort((a, b) => a.data.title.localeCompare(b.data.title, lang));
}

/** Language-neutral recipe slugs, for redirects from old URLs. */
export async function getSlugs(): Promise<string[]> {
  return [...new Set((await getAll()).recipes.map((r) => r.slug))];
}

export async function getRecipeHistory(recipe: Recipe) {
  const history = (await getAll()).histories.get(recipe.slug);
  if (!history) return undefined;
  return {
    current: history.current,
    versions: history.versions
      .filter(({ lang }) => lang === recipe.lang)
      .map(({ id, entry }) => ({ id, entry: { ...entry, slug: recipe.slug, lang: recipe.lang } })),
  };
}

