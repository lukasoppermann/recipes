export const LANGS = ['en', 'de'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

export const LANG_NAMES: Record<Lang, string> = { en: 'English', de: 'Deutsch' };

const en = {
  siteTitle: 'Recipes',
  otherTheme: 'Switch to classic design',
  siteDescription: 'Bread, cakes and everyday cooking.',
  allRecipes: 'All recipes',
  favorites: 'Favorites',
  mainNav: 'Main',
  languageNav: 'Language',
  heading: 'What are we making?',
  searchLabel: 'Search recipes',
  searchPlaceholder: 'Search by name, category or tag',
  filterLabel: 'Filter recipes',
  all: 'All',
  recipeOne: 'recipe',
  recipeMany: 'recipes',
  noFavorites: 'No favorites yet. Tap the heart on a recipe to keep it here.',
  noMatches: 'No recipes match. Try a different word or filter.',
  favorite: 'Favorite',
  categoryAndTags: 'Category and tags',
  ingredients: 'Ingredients',
  servings: 'Servings',
  totalWeight: 'Total weight',
  less: 'Less',
  more: 'More',
  panDiameter: 'Pan Ø',
  panPresets: 'Common pan sizes',
  panCount: 'Number of pans',
  fewerPans: 'Fewer pans',
  morePans: 'More pans',
  crustBorder: 'cm crust border',
  crust: 'Crust',
  filling: 'Filling',
  resetRecipe: 'Reset recipe',
  versionHistory: 'Version history',
  originalVersion: 'Original',
  currentVersion: 'current',
  currentRecipe: 'Current recipe',
};

export type Strings = typeof en;

const de: Strings = {
  siteTitle: 'Rezepte',
  otherTheme: 'Zum klassischen Design wechseln',
  siteDescription: 'Brot, Kuchen und Alltagsküche.',
  allRecipes: 'Alle Rezepte',
  favorites: 'Favoriten',
  mainNav: 'Hauptmenü',
  languageNav: 'Sprache',
  heading: 'Was machen wir heute?',
  searchLabel: 'Rezepte suchen',
  searchPlaceholder: 'Nach Name, Kategorie oder Tag suchen',
  filterLabel: 'Rezepte filtern',
  all: 'Alle',
  recipeOne: 'Rezept',
  recipeMany: 'Rezepte',
  noFavorites: 'Noch keine Favoriten. Tippe bei einem Rezept auf das Herz, um es hier zu sammeln.',
  noMatches: 'Keine passenden Rezepte. Versuch ein anderes Wort oder einen anderen Filter.',
  favorite: 'Favorit',
  categoryAndTags: 'Kategorie und Tags',
  ingredients: 'Zutaten',
  servings: 'Portionen',
  totalWeight: 'Gesamtgewicht',
  less: 'Weniger',
  more: 'Mehr',
  panDiameter: 'Form-Ø',
  panPresets: 'Gängige Formgrößen',
  panCount: 'Anzahl Formen',
  fewerPans: 'Weniger Formen',
  morePans: 'Mehr Formen',
  crustBorder: 'cm Rand',
  crust: 'Boden',
  filling: 'Füllung',
  resetRecipe: 'Rezept zurücksetzen',
  versionHistory: 'Rezeptverlauf',
  originalVersion: 'Original',
  currentVersion: 'aktuell',
  currentRecipe: 'Aktuelles Rezept',
};

export const ui: Record<Lang, Strings> = { en, de };

export function isLang(value: unknown): value is Lang {
  return LANGS.includes(value as Lang);
}

/** Site-relative URL for a page in a language, e.g. href('de', 'recipes/brot/'). */
export function href(lang: Lang, path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return `${base}${lang}/${path}`;
}
