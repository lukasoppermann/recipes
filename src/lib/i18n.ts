export const LANGS = ['en', 'de'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

export const LANG_NAMES: Record<Lang, string> = { en: 'English', de: 'Deutsch' };
type TimerUnit = 'hour' | 'minute' | 'second';

const en = {
  siteTitle: 'Recipes',
  otherTheme: 'Switch to classic design',
  siteDescription: 'Bread, cakes and everyday cooking.',
  recipes: 'Recipes',
  favorites: 'Favorites',
  languageNav: 'Language',
  heading: 'What are we making?',
  searchLabel: 'Search recipes',
  filterLabel: 'Filter recipes',
  backToAll: 'back to all recipes',
  recipeOne: 'recipe',
  recipeMany: 'recipes',
  noMatches: 'No recipes match. Try a different word or filter.',
  favorite: 'Favorite',
  categoryAndTags: 'Category and tags',
  ingredients: 'Ingredients',
  servings: 'Servings',
  totalWeight: 'Total weight',
  volume: 'Volume',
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
  timer: {
    label: 'Timer',
    start: (amount: number | string, unit: TimerUnit) => `Start ${amount}-${unit} timer`,
    checkNow: 'Check now',
    prepareNow: 'Prepare now',
    pause: 'Pause',
    resume: 'Resume',
    reset: 'Reset timer',
    silence: 'Silence alarm',
    started: 'Started',
    paused: 'Paused',
    finished: 'Finished',
    soundUnavailable: 'Alarm sound unavailable',
  },
};

export type Strings = typeof en;

const de: Strings = {
  siteTitle: 'Rezepte',
  otherTheme: 'Zum klassischen Design wechseln',
  siteDescription: 'Brot, Kuchen und Alltagsküche.',
  recipes: 'Rezepte',
  favorites: 'Favoriten',
  languageNav: 'Sprache',
  heading: 'Was machen wir heute?',
  searchLabel: 'Rezepte suchen',
  filterLabel: 'Rezepte filtern',
  backToAll: 'zurück zu allen Rezepten',
  recipeOne: 'Rezept',
  recipeMany: 'Rezepte',
  noMatches: 'Keine passenden Rezepte. Versuch ein anderes Wort oder einen anderen Filter.',
  favorite: 'Favorit',
  categoryAndTags: 'Kategorie und Tags',
  ingredients: 'Zutaten',
  servings: 'Portionen',
  totalWeight: 'Gesamtgewicht',
  volume: 'Menge',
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
  timer: {
    label: 'Timer',
    start: (amount, unit) =>
      `${amount}-${{ hour: 'Stunden', minute: 'Minuten', second: 'Sekunden' }[unit]}-Timer starten`,
    checkNow: 'Jetzt prüfen',
    prepareNow: 'Jetzt vorbereiten',
    pause: 'Pausieren',
    resume: 'Fortsetzen',
    reset: 'Timer zurücksetzen',
    silence: 'Alarm stoppen',
    started: 'Gestartet',
    paused: 'Pausiert',
    finished: 'Abgelaufen',
    soundUnavailable: 'Alarmton nicht verfügbar',
  },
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
