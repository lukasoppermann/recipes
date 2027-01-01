import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rehypeChecklist } from '../src/lib/rehype-checklist.ts';
import { changeTimer, expireTimer, isSavedTimer, reachedTimerReminder, timerRemaining } from '../src/lib/timer.ts';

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

test('a prep checkpoint moves with a paused countdown and does not replace the end', () => {
  const minute = 60_000;
  const total = 45 * minute;
  const lead = 5 * minute;
  const started = changeTimer(undefined, 'play', total, 0)!;
  assert.equal(reachedTimerReminder(started, lead, 40 * minute - 1), false);
  const paused = changeTimer(started, 'pause', total, 39 * minute)!;
  assert.equal(reachedTimerReminder(paused, lead, 60 * minute), false);
  const resumed = changeTimer(paused, 'play', total, 60 * minute)!;
  assert.equal(reachedTimerReminder(resumed, lead, 61 * minute), true);
  assert.equal(expireTimer(resumed, 66 * minute - 1), resumed);
  const finished = expireTimer(resumed, 66 * minute);
  assert.equal(finished.status, 'finished');
  assert.equal(reachedTimerReminder(finished, lead, 66 * minute), false);
});

test('completing a running or paused range early preserves finish history', () => {
  const started = changeTimer(undefined, 'play', 90_000, 1000)!;
  const paused = changeTimer(started, 'pause', 90_000, 78_000)!;
  assert.equal(reachedTimerReminder(paused, 15_000, 100_000), true);
  for (const timer of [started, paused]) {
    const completed = changeTimer(timer, 'complete', 90_000, 80_000)!;
    assert.deepEqual(completed, { status: 'finished', startedAt: 1000, finishedAt: 80_000 });
    assert.ok(isSavedTimer(completed));
    assert.equal(expireTimer(completed, 91_000), completed);
  }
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
  for (const markers of [
    ...['0m', '169h', '60m-1h', '90m-75m', '1h-169h', '45m; prep:0m', '45m; prep:45m',
      '45m; prep:1h', '40m-45m; prep:5m'].map((value) => [marker(value)]),
    [marker('1m'), marker('10s')],
  ]) {
    assert.throws(() => transform(steps(el('li', text('Rest'), ...markers)), { path: '/en/bread.md' }), /bread\.md, step 1:/);
  }
});

test('range and prep markers render the same checkpoint metadata with distinct labels', () => {
  const tree = steps(...['75m-90m', '45m; prep:5m;  Prepare the dough for the oven ', '45m; prep:300s']
    .map((value) => el('li', text('Rest'), marker(value))));
  rehypeChecklist()(tree, { path: '/en/bread.md' });
  const items = tree.children![1].children!;
  assert.deepEqual(items.map((item) => item.properties), [
    { dataRecipeTimer: 5400, dataRecipeTimerEarly: 4500 },
    { dataRecipeTimer: 2700, dataRecipeTimerEarly: 2400, dataRecipeTimerPrep: 'Prepare the dough for the oven' },
    { dataRecipeTimer: 2700, dataRecipeTimerEarly: 2400, dataRecipeTimerPrep: '' },
  ]);
  assert.ok(!JSON.stringify(items).includes('timer:'));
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
