import { isDeepStrictEqual } from 'node:util';
import { findLinkErrors, findTranslationErrors, type TranslatableRecipe } from './links.ts';

type Entry = TranslatableRecipe & { data: { versionNote?: string }; body?: string };

function publishedBody(snapshot: Entry) {
  // Snapshots are two directory levels farther from the shared image folder.
  return snapshot.body?.trim().replace(/(\]\(<?)\.\.\/\.\.\/\.\.\/images\//g, '$1../images/');
}

export interface RecipeVersion<T> {
  id: string;
  lang: string;
  entry: T;
}

export function versionDate(id: string): string | undefined {
  const date = /^(\d{4}-\d{2}-\d{2})(?:-(?:0[2-9]|[1-9]\d))?$/.exec(id)?.[1];
  if (!date) return undefined;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : undefined;
}

export function buildRecipeHistory<T extends Entry>(entries: T[], finalSlugs: string[], langs: readonly string[]) {
  const published = entries.filter((entry) => !entry.id.startsWith('versions/'));
  const live = new Map(published.map((entry) => [entry.id, entry]));
  const archives = new Map<string, RecipeVersion<T>[]>();
  const errors: string[] = [];

  for (const entry of published) {
    if (entry.data.versionNote !== undefined) {
      errors.push(`recipes/${entry.id}.md: "versionNote" belongs in a snapshot, not the published recipe.`);
    }
  }

  for (const entry of entries) {
    if (!entry.id.startsWith('versions/')) continue;
    const [, slug, lang, id] = entry.id.split('/');
    const file = `recipes/${entry.id}.md`;
    if (id !== 'original' && !versionDate(id)) {
      errors.push(`${file}: use "original", a valid YYYY-MM-DD date, or YYYY-MM-DD-02 through YYYY-MM-DD-99.`);
      continue;
    }
    if (!entry.data.versionNote) errors.push(`${file}: add a short "versionNote".`);
    const versions = archives.get(slug) ?? [];
    versions.push({ id, lang, entry });
    archives.set(slug, versions);
  }

  const snapshots = [...archives].flatMap(([slug, versions]) =>
    versions.map(({ id, lang, entry }) => ({
      id: `${lang}/${slug}~${id}`,
      filePath: `recipes/${entry.id}.md`,
      data: entry.data,
    })),
  );
  errors.push(...findTranslationErrors(snapshots, langs), ...findLinkErrors(snapshots, published));

  const final = new Set(finalSlugs);
  for (const slug of final) {
    if (!archives.has(slug)) errors.push(`recipes/versions/${slug}/FINAL: no version history.`);
  }

  const histories = new Map<string, { current: string; versions: RecipeVersion<T>[] }>();
  for (const [slug, versions] of archives) {
    versions.sort((a, b) => {
      if (a.id === b.id) return 0;
      if (a.id === 'original') return 1;
      if (b.id === 'original') return -1;
      return a.id < b.id ? 1 : -1;
    });
    if (!versions.some(({ id }) => id === 'original')) {
      errors.push(`recipes/versions/${slug}: save the original recipe before adding trials.`);
    }
    const current = final.has(slug) ? 'final' : versions[0].id;
    for (const lang of langs) {
      const recipe = live.get(`${lang}/${slug}`);
      if (!recipe) {
        errors.push(`recipes/versions/${slug}: missing published recipe recipes/${lang}/${slug}.md.`);
        continue;
      }
      const selected = versions.find((version) => version.id === current && version.lang === lang);
      if (selected) {
        const { versionNote, ...data } = selected.entry.data;
        if (!isDeepStrictEqual(data, recipe.data) || publishedBody(selected.entry) !== recipe.body?.trim()) {
          errors.push(`recipes/${recipe.id}.md: must match the latest snapshot recipes/${selected.entry.id}.md (except "versionNote" and relative photo paths).`);
        }
      }
    }
    histories.set(slug, { current, versions: current === 'final' ? [] : versions });
  }
  return { published, histories, errors };
}
