import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRecipeHistory } from '../src/lib/recipe-history.ts';

const langs = ['en', 'de'];
const slug = 'lemon-tart';

function pair(version: string | undefined, amount: number, body = '## Method\n\n1. Mix.') {
  return langs.map((lang) => ({
    id: version ? `versions/${slug}/${lang}/${version}` : `${lang}/${slug}`,
    body,
    data: {
      scale: { by: 'servings' as const, base: 4 },
      ingredients: [{ title: null, items: [{ kind: 'amount' as const, unit: 'g', amount, name: 'Lemon' }] }],
      ...(version ? { versionNote: 'Less lemon' } : {}),
    },
  }));
}

test('shows only published recipes in the index and orders trials newest first', () => {
  const entries = [
    ...pair(undefined, 20),
    ...pair('2026-04-04', 25),
    ...pair('original', 30),
    ...pair('2026-04-04-02', 20),
  ];
  const { published, histories, errors } = buildRecipeHistory(entries, [], langs);
  assert.deepEqual(errors, []);
  assert.deepEqual(published.map(({ id }) => id), ['en/lemon-tart', 'de/lemon-tart']);
  const history = histories.get(slug)!;
  assert.equal(history.current, '2026-04-04-02');
  assert.deepEqual(history.versions.filter(({ lang }) => lang === 'en').map(({ id }) => id), [
    '2026-04-04-02', '2026-04-04', 'original',
  ]);
});

test('finalization unpublishes all snapshots and allows a newly written final', () => {
  const entries = [...pair(undefined, 15), ...pair('original', 30), ...pair('2026-04-04', 20)];
  const { histories, errors } = buildRecipeHistory(entries, [slug], langs);
  assert.deepEqual(errors, []);
  assert.deepEqual(histories.get(slug), { current: 'final', versions: [] });
});

test('allows a published recipe and its snapshot to reference the same photo from different folders', () => {
  const entries = [
    ...pair(undefined, 20, '![Tart](../images/tart.jpg)'),
    ...pair('original', 20, '![Tart](../../../images/tart.jpg)'),
  ];
  assert.deepEqual(buildRecipeHistory(entries, [], langs).errors, []);
});

test('rejects a testing recipe that differs from its latest trial or lacks a translation', () => {
  const [untranslated] = pair('2026-04-04', 20);
  const entries = [
    ...pair(undefined, 20, '## Method\n\n1. Whisk.'),
    ...pair('original', 30),
    untranslated,
  ];
  const { errors } = buildRecipeHistory(entries, [], langs);
  assert.equal(errors.length, 2);
  assert.match(errors[0], /missing translation recipes\/versions\/lemon-tart\/de\/2026-04-04\.md/);
  assert.match(errors[1], /recipes\/en\/lemon-tart\.md: must match the latest snapshot/);
});

test('rejects impossible dates and trials without an original', () => {
  const entries = [...pair(undefined, 20), ...pair('2026-02-29', 30), ...pair('2026-04-04', 20)];
  const { errors } = buildRecipeHistory(entries, [], langs);
  assert.ok(errors.some((error) => error.includes('2026-02-29.md: use "original", a valid YYYY-MM-DD date')));
  assert.ok(errors.some((error) => error.includes('save the original recipe')));
});
