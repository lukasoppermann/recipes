// Favorites live in this browser only.
const KEY = 'recipes:favorites:v1';

export function readFavorites(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeFavorites(slugs: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(slugs));
  } catch {
    // Storage can be blocked (private mode); the toggle still works for this page.
  }
}

export function initFavoriteButtons(onChange?: (favorites: string[]) => void) {
  let favorites = readFavorites();
  const buttons = document.querySelectorAll<HTMLButtonElement>('button[data-fav]');

  const sync = () => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(favorites.includes(b.dataset.fav!))));
  };

  buttons.forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const slug = button.dataset.fav!;
      favorites = favorites.includes(slug) ? favorites.filter((s) => s !== slug) : [...favorites, slug];
      writeFavorites(favorites);
      sync();
      onChange?.(favorites);
    });
  });

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    favorites = readFavorites();
    sync();
    onChange?.(favorites);
  });

  sync();
  return () => favorites;
}
