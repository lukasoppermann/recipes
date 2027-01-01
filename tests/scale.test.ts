import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findLinkErrors, findTranslationErrors, type LinkableRecipe, type TranslatableRecipe } from '../src/lib/links.ts';
import { rehypeChecklist } from '../src/lib/rehype-checklist.ts';
import { crustFactor, formatAmount, formatFraction, panFactor, parseAmount, parseIngredient, ratioFactor, stepValue, usesFractions } from '../src/lib/scale.ts';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

test('parses scalable and fixed ingredient lines', () => {
  assert.deepEqual(parseIngredient('500 g | wheat flour'), { kind: 'amount', amount: 500, unit: 'g', name: 'wheat flour' });
  assert.deepEqual(parseIngredient('2 | eggs'), { kind: 'amount', amount: 2, unit: '', name: 'eggs' });
  assert.equal((parseIngredient('1 1/2 tsp | salt') as { amount: number }).amount, 1.5);
  assert.equal((parseIngredient('0,5 l | milk') as { amount: number }).amount, 0.5);
  assert.deepEqual(parseIngredient('salt to taste'), { kind: 'text', text: 'salt to taste' });
  assert.deepEqual(parseIngredient('~~255 g | Roggenmehl~~'), { kind: 'amount', amount: 255, unit: 'g', name: 'Roggenmehl', struck: true });
  assert.deepEqual(parseIngredient('~~Salz nach Geschmack~~'), { kind: 'text', text: 'Salz nach Geschmack', struck: true });
  assert.deepEqual(parseIngredient('<ins>20 g | Honig</ins>'), { kind: 'amount', amount: 20, unit: 'g', name: 'Honig', added: true });
  assert.throws(() => parseIngredient('some | flour'));
  assert.throws(() => parseIngredient('0 g | flour'));
});

test('servings and grams scale by target / base', () => {
  assert.equal(ratioFactor(6, 2), 3);
  assert.equal(ratioFactor(920, 1840), 0.5);
});

test('steps snap weights to the step grid and keep the start at zero ticks', () => {
  assert.equal(stepValue(1267, 0, 50, true), 1267);
  assert.equal(stepValue(1267, 1, 50, true), 1300);
  assert.equal(stepValue(1267, 2, 50, true), 1350);
  assert.equal(stepValue(1267, -1, 50, true), 1250);
  assert.equal(stepValue(1300, 1, 50, true), 1350);
  assert.equal(stepValue(1300, -1, 50, true), 1250);
  assert.equal(stepValue(40, -1, 50, true), 50);
  assert.equal(stepValue(3, 1, 1), 4);
  assert.equal(stepValue(2.5, 1, 1), 3.5);
  assert.equal(stepValue(1, -3, 1), 1);
});

test('scaler input accepts decimal commas but not other number syntax', () => {
  assert.equal(parseAmount('2,5'), 2.5);
  assert.ok(Number.isNaN(parseAmount('0x10')));
  assert.ok(Number.isNaN(parseAmount('1e3')));
});

test('five 13 cm pans from one 26 cm pan', () => {
  // 5 × 6.5² / 13² = 1.25
  close(panFactor({ diameter: 13, count: 5 }, { diameter: 26, count: 1 }), 1.25);
});

test('crust border adds only the side wall and uses the crust’s own baseline', () => {
  const base = { diameter: 24, count: 1, border: true };
  close(crustFactor({ diameter: 24, count: 1, border: true }, base), 1);

  const bottom = Math.PI * 12 * 12;
  const wall = Math.PI * 24 * 3;
  close(crustFactor({ diameter: 24, count: 1, border: false }, base), bottom / (bottom + wall));

  // Tart in a 26 cm pan using a crust written for 24 cm with a border.
  const target26 = Math.PI * 13 * 13 + Math.PI * 26 * 3;
  close(crustFactor({ diameter: 26, count: 1, border: true }, base), target26 / (bottom + wall));

  // Crust written without a border, now with one.
  close(crustFactor({ diameter: 24, count: 1, border: true }, { ...base, border: false }), (bottom + wall) / bottom);
});

test('rounding keeps small amounts fractional', () => {
  assert.equal(formatAmount(1234.4), '1234');
  assert.equal(formatAmount(12.6), '13');
  assert.equal(formatAmount(1.25), '1.3');
  assert.equal(formatAmount(0.375), '0.38');
  assert.equal(formatAmount(1.25, 'de'), '1,3');
});

test('counts, spoons and pinches show common fractions; metric units keep decimals', () => {
  assert.equal(usesFractions(''), true);
  assert.equal(usesFractions('tsp'), true);
  assert.equal(usesFractions('Msp.'), true);
  assert.equal(usesFractions('g'), false);
  assert.equal(usesFractions('ml'), false);
  assert.equal(usesFractions('L'), false);
  assert.equal(formatFraction(0.5), '½');
  assert.equal(formatFraction(0.25), '¼');
  assert.equal(formatFraction(1.7), '1⅔');
  assert.equal(formatFraction(2), '2');
  assert.equal(formatFraction(2.9), '3');
  assert.equal(formatFraction(0.05, 'de'), '0,05');
});

const recipe = (id: string, data: LinkableRecipe['data']): LinkableRecipe => ({ id, data });
const crust = recipe('crust', { scale: { by: 'pan', diameter: 24, count: 1, border: true } });

test('accepts a valid crust link and mixed scaling modes in one category', () => {
  const recipes = [
    crust,
    recipe('tart', { scale: { by: 'pan', diameter: 26, count: 1 }, crust: 'crust' }),
    recipe('loaf', { scale: { by: 'grams', base: 1800 } }),
    recipe('rolls', { scale: { by: 'servings', base: 8 } }),
  ];
  assert.deepEqual(findLinkErrors(recipes), []);
});

test('rejects broken crust links', () => {
  const errors = findLinkErrors([
    crust,
    recipe('plain-cake', { scale: { by: 'pan', diameter: 20, count: 1 } }),
    recipe('missing', { scale: { by: 'pan', diameter: 26, count: 1 }, crust: 'nope' }),
    recipe('not-crust', { scale: { by: 'pan', diameter: 26, count: 1 }, crust: 'plain-cake' }),
    recipe('servings', { scale: { by: 'servings', base: 2 }, crust: 'crust' }),
    recipe('nested', { scale: { by: 'pan', diameter: 24, count: 1, border: false }, crust: 'crust' }),
  ]);
  assert.equal(errors.length, 4);
  assert.match(errors.join('\n'), /missing\.md.*doesn't exist/);
  assert.match(errors.join('\n'), /not-crust\.md.*isn't a crust/);
  assert.match(errors.join('\n'), /servings\.md.*scale\.by: pan/);
  assert.match(errors.join('\n'), /nested\.md.*can't link/);
});

test('crust links resolve within the same language folder', () => {
  const tart = (id: string) => ({ id, data: { scale: { by: 'pan' as const, diameter: 26, count: 1 }, crust: 'crust' } });
  const errors = findLinkErrors([{ ...crust, id: 'de/crust' }, tart('de/tart'), tart('en/tart')]);
  assert.deepEqual(errors, [`recipes/en/tart.md: crust "crust" doesn't exist. Use the file name without ".md".`]);
});

test('translations must exist and keep every amount and unit', () => {
  const bread = (id: string, items: string[][]): TranslatableRecipe => ({
    id,
    data: {
      scale: { by: 'grams', base: 500 },
      ingredients: [{ title: null, items: items.map(([line]) => parseIngredient(line)) }],
    },
  });
  const ok = [bread('de/brot', [['500 g | Mehl'], ['1 TL | Salz']]), bread('en/brot', [['500 g | flour'], ['1 tsp | salt']])];
  assert.deepEqual(findTranslationErrors(ok, ['en', 'de']), []);

  const errors = findTranslationErrors(
    [
      bread('de/brot', [['500 g | Mehl'], ['1 TL | Salz']]),
      bread('en/brot', [['500 kg | flour'], ['salt to taste']]),
      bread('de/only-german', [['1 g | x']]),
      bread('loose', [['1 g | x']]),
    ],
    ['en', 'de'],
  ).join('\n');
  assert.match(errors, /line 1: "500 kg" ≠ "500 g"/);
  assert.match(errors, /line 2: one has an amount/);
  assert.match(errors, /missing translation recipes\/en\/only-german\.md/);
  assert.match(errors, /loose\.md: put recipes in/);

  const struck = findTranslationErrors(
    [bread('de/zopf', [['~~500 g | Mehl~~'], ['520 g | Mehl']]), bread('en/zopf', [['500 g | flour'], ['520 g | flour']])],
    ['en', 'de'],
  ).join('\n');
  assert.match(struck, /line 1: struck through in only one language/);

  const scones = (id: string, item: string, base = 8): TranslatableRecipe => ({
    id,
    data: { scale: { by: 'items', base, item }, ingredients: [] },
  });
  assert.deepEqual(findTranslationErrors([scones('de/scones', 'Scones'), scones('en/scones', 'Scones (each)')], ['en', 'de']), []);
  assert.match(
    findTranslationErrors([scones('de/scones', 'Scones', 6), scones('en/scones', 'Scones')], ['en', 'de']).join('\n'),
    /"scale" differs/,
  );
});

test('turns only lists under a Steps heading into checklists', () => {
  const el = (tagName: string, children: object[] = []) => ({ type: 'element', tagName, properties: {}, children });
  const text = (value: string) => ({ type: 'text', value });
  const tree = {
    type: 'root',
    children: [
      el('ul', [el('li', [text('intro list')])]),
      el('h2', [text('Steps')]),
      el('h3', [text('Day 1')]),
      el('ol', [el('li', [text('Mix')]), el('li', [text('Bake')])]),
      el('h2', [text('Notes')]),
      el('ul', [el('li', [text('note')])]),
    ],
  };
  rehypeChecklist()(tree as never, { path: '/x/bread.md' });
  const [intro, , , steps, , notes] = tree.children as { properties: { className?: string[] }; children: { children: { tagName: string; properties: { id?: string } }[] }[] }[];
  assert.equal(intro.properties.className, undefined);
  assert.equal(notes.properties.className, undefined);
  assert.deepEqual(steps.properties.className, ['checklist']);
  assert.equal(steps.children[0].children[0].tagName, 'input');
  assert.equal(steps.children[1].children[0].properties.id, 'step-bread-2');
});

test('a recipe with a crust names its method heading as the filling part', () => {
  const el = (tagName: string, children: object[] = []) => ({ type: 'element', tagName, properties: {}, children });
  const text = (value: string) => ({ type: 'text', value });
  const build = () => ({ type: 'root', children: [el('h2', [text('Zubereitung')]), el('ol', [el('li', [text('Mix')])]), el('h2', [text('Backtest')])] });
  type Heading = { properties: { className?: string[] }; children: { value: string }[] };

  const withCrust = build();
  rehypeChecklist()(withCrust as never, { path: '/de/cake.md', data: { astro: { frontmatter: { crust: 'base' } } } });
  const [filling, , notes] = withCrust.children as unknown as Heading[];
  assert.equal(filling.children[0].value, 'Füllung');
  assert.deepEqual(filling.properties.className, ['steps-heading']);
  assert.equal(notes.properties.className, undefined);

  const standalone = build();
  rehypeChecklist()(standalone as never, { path: '/de/base.md' });
  const [method] = standalone.children as unknown as Heading[];
  assert.equal(method.children[0].value, 'Zubereitung');
  assert.deepEqual(method.properties.className, ['steps-heading']);
});

test('a fully struck-through step gets a disabled checkbox, partly struck stays active, <ins> marks added', () => {
  const el = (tagName: string, children: object[] = []) => ({ type: 'element', tagName, properties: {}, children });
  const text = (value: string) => ({ type: 'text', value });
  const tree = {
    type: 'root',
    children: [
      el('h2', [text('Steps')]),
      el('ol', [
        el('li', [el('del', [text('Bake 50 min')])]),
        el('li', [text('Bake 60 min')]),
        el('li', [text('Use '), el('del', [text('176 g')]), text(' 130 g water')]),
        el('li', [el('ins', [text('Bake 55 min')])]),
        el('li', [{ type: 'raw', value: '<ins>' }, text('Bake 50 min'), { type: 'raw', value: '</ins>' }]),
      ]),
    ],
  };
  rehypeChecklist()(tree as never, { path: '/x/bread.md' });
  const items = (tree.children[1] as { children: { properties: { className?: string[] }; children: { properties: { disabled?: boolean } }[] }[] }).children;
  assert.deepEqual(items.map((li) => li.children[0].properties.disabled), [true, false, false, false, false]);
  assert.deepEqual(items[0].properties.className, ['struck']);
  assert.deepEqual(items[3].properties.className, ['added']);
  assert.deepEqual(items[4].properties.className, ['added']);
});
