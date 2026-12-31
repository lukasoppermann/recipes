import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rehypeChecklist } from '../src/lib/rehype-checklist.ts';
import { changeTimer, expireTimer, isSavedTimer, timerRemaining } from '../src/lib/timer.ts';

test('pause freezes the countdown, resume keeps the start time, and only paused timers reset', () => {
  const started = changeTimer(undefined, 'play', 30_000, 1000)!;
  assert.equal(changeTimer(started, 'reset', 30_000, 11_000), started);
  const paused = changeTimer(started, 'pause', 30_000, 11_000)!;
  assert.deepEqual(paused, { status: 'paused', startedAt: 1000, remaining: 20_000, pausedAt: 11_000 });
  assert.ok(isSavedTimer(JSON.parse(JSON.stringify(paused))));
  assert.ok(isSavedTimer({ status: 'paused', startedAt: 1000, remaining: 20_000 }));
  assert.equal(timerRemaining(paused, 30_000, 70_000), 20_000);
  assert.equal(changeTimer(paused, 'reset', 30_000, 70_000), undefined);
  const resumed = changeTimer(paused, 'play', 30_000, 70_000)!;
  assert.deepEqual(expireTimer(resumed, 90_000), { status: 'finished', startedAt: 1000, finishedAt: 90_000 });
});

test('an overdue saved timer records its deadline and remains finished regardless of controls', () => {
  const saved: unknown = JSON.parse('{"status":"running","startedAt":1000,"deadline":31000}');
  assert.ok(isSavedTimer(saved));
  assert.equal(expireTimer(saved, 30_999), saved);
  const finished = expireTimer(saved, 65_000);
  assert.deepEqual(finished, { status: 'finished', startedAt: 1000, finishedAt: 31_000 });
  assert.equal(changeTimer(saved, 'pause', 30_000, 65_000)?.status, 'finished');
  for (const action of ['play', 'pause', 'reset'] as const) {
    assert.equal(changeTimer(finished, action, 30_000, 65_000), finished);
  }
  assert.equal(isSavedTimer({ status: 'running', startedAt: 1000 }), false);
});

type Node = Parameters<ReturnType<typeof rehypeChecklist>>[0];
const el = (tagName: string, ...children: Node[]): Node => ({ type: 'element', tagName, children });
const text = (value: string): Node => ({ type: 'text', value });
const raw = (value: string): Node => ({ type: 'raw', value });
const marker = (duration: string): Node => raw(`<!-- timer:${duration} -->`);
const steps = (...items: Node[]): Node => ({
  type: 'root',
  children: [el('h2', text('Steps')), el('ol', ...items)],
});

test('timer markers leave step text and experiment status intact', () => {
  const tree = steps(
    el('li', el('p', raw('<ins>'), text('Rest'), raw('</ins>'), marker('30m'))),
    el('li', el('del', text('Rest longer')), { type: 'comment', value: ' timer:1h ' }),
  );
  rehypeChecklist()(tree, { path: '/en/bread.md' });
  const [active, struck] = tree.children![1].children!;
  assert.equal(active.properties?.dataRecipeTimer, 1800);
  assert.deepEqual(active.properties?.className, ['added']);
  assert.ok(!JSON.stringify(active).includes('timer:30m'));
  assert.equal(struck.properties?.dataRecipeTimer, undefined);
  assert.equal(struck.children![0].properties?.disabled, true);
});

test('invalid or duplicate timer markers fail with step context', () => {
  const transform = rehypeChecklist();
  for (const markers of [[marker('0m')], [marker('169h')], [marker('1m'), marker('10s')]]) {
    assert.throws(() => transform(steps(el('li', text('Rest'), ...markers)), { path: '/en/bread.md' }), /bread\.md, step 1:/);
  }
});

const ingredientSpan = (reference: string, quantity: string, portion = false) => [
  raw(`<span data-ingredient="${reference}"${portion ? ' data-portion' : ''}>`),
  text(quantity),
  raw('</span>'),
];

test('checklist steps render linked amounts and exact portions while retaining prose and timers', () => {
  const tree = steps(el('li', text('Add '), ...ingredientSpan('Teig|Wasser', '200 g'),
    text(' Wasser, then '), ...ingredientSpan('Glasur|Wasser', '2,5 g', true), text(' Wasser.'), marker('10m')));
  const file = {
    path: '/de/bread.md',
    data: { astro: { frontmatter: { ingredients: { Teig: ['200 g | Wasser'], Glasur: ['10 g | Wasser'] } } } },
  };
  rehypeChecklist()(tree, file);
  const item = tree.children![1].children![0];
  assert.equal(item.properties?.dataRecipeTimer, 600);
  const [strike] = item.children![1].children!;
  assert.deepEqual(strike.properties?.className, ['strike']);
  assert.deepEqual(strike.children, [
    text('Add '),
    { ...el('span', text('200')), properties: { dataAmount: 200 } },
    text('\u202fg'),
    text(' Wasser, then '),
    { ...el('span', text('2,5')), properties: { dataAmount: 2.5 } },
    text('\u202fg'),
    text(' Wasser.'),
  ]);
});

test('step text, paragraphs and sub-bullets get strike wrappers; image-only lines do not', () => {
  const tree = steps(el('li',
    el('p', text('Shape the dough.')),
    el('p', { type: 'element', tagName: 'img', properties: { src: 'a.jpg' }, children: [] }),
    el('ul', el('li', text('Keep it taut.'))),
  ));
  rehypeChecklist()(tree, { path: '/en/bread.md' });
  const [shape, image, details] = tree.children![1].children![0].children![1].children!;
  assert.equal(shape.children![0].properties?.className?.toString(), 'strike');
  assert.equal(image.children![0].tagName, 'img');
  assert.equal(details.children![0].children![0].properties?.className?.toString(), 'strike');
});

test('invalid inline amounts fail with step context instead of silently scaling the wrong quantity', () => {
  const file = {
    path: '/en/bread.md',
    data: { astro: { frontmatter: { ingredients: ['200 g | flour', '20 g | sugar', '30 g | sugar', 'Salt to taste'] } } },
  };
  for (const [reference, quantity, portion] of [
    ['flour', '50 g', false],
    ['flour', '250 g', true],
    ['flour', '50 ml', true],
    ['flour', '0 g', true],
    ['sugar', '20 g', false],
    ['Salt to taste', '1 g', false],
    ['Water', '1 g', false],
  ] as const) {
    const tree = steps(el('li', ...ingredientSpan(reference, quantity, portion)));
    assert.throws(() => rehypeChecklist()(tree, file), /bread\.md, step 1:/);
  }
});
