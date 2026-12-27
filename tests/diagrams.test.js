// tests/diagrams.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { softmax, arcPath, staggerDelay, pairwiseVerdict, has, builders, overviews } = require('../assets/diagrams.js');

test('softmax at T=1 for logits 2,1 gives 73% / 27%', () => {
  const [a, b] = softmax([2, 1], 1);
  assert.equal(Math.round(a * 100), 73);
  assert.equal(Math.round(b * 100), 27);
});

test('softmax sums to 1 and lower temperature sharpens the top token', () => {
  const sharp = softmax([3, 2, 1, 0.5], 0.3);
  const flat = softmax([3, 2, 1, 0.5], 2);
  assert.ok(Math.abs(sharp.reduce((x, y) => x + y) - 1) < 1e-9);
  assert.ok(sharp[0] > flat[0]);
});

test('arcPath draws a quadratic curve lifted above the baseline', () => {
  assert.equal(arcPath(10, 110, 100, 40), 'M10 100Q60 60 110 100');
});

test('staggerDelay scales by index', () => {
  assert.equal(staggerDelay(0), '0s');
  assert.equal(staggerDelay(3), '0.36s');
  assert.equal(staggerDelay(2, 0.5), '1s');
});

test('pairwiseVerdict keeps a winner only when both orders agree', () => {
  assert.equal(pairwiseVerdict('A', 'A'), 'A');
  assert.equal(pairwiseVerdict('B', 'B'), 'B');
  assert.equal(pairwiseVerdict('A', 'B'), 'tie');
});

test('judge-biases diagram is registered', () => {
  assert.ok(has('judge-biases'));
});

test('reliable-json-output diagram is registered', () => {
  assert.ok(has('reliable-json-output'));
});

test('utcp diagram is registered', () => {
  assert.ok(has('utcp'));
});

test('multi-head attention and feed-forward diagrams are registered', () => {
  assert.ok(has('multi-head-attention'));
  assert.ok(has('feed-forward-network-mlp'));
});

test('ollama diagram is registered', () => {
  assert.ok(has('ollama'));
});

test('model distillation diagram is registered', () => {
  assert.ok(has('model-distillation'));
});

test('gptq and awq diagrams are registered', () => {
  assert.ok(has('gptq'));
  assert.ok(has('awq'));
});

test('model pruning diagram is registered', () => {
  assert.ok(has('model-pruning'));
});

test('serving and parallelism diagrams are registered', () => {
  assert.ok(has('continuous-batching'));
  assert.ok(has('tensor-parallelism'));
  assert.ok(has('pipeline-parallelism'));
});

// Collect the visible labels from a builder without a browser DOM.
function diagramText(slug) {
  const labels = [];
  builders[slug]({
    makeFigure: () => ({ figure: { classList: new Set() } }),
    svgNode: (_, tag, attrs, text) => { if (tag === 'text') labels.push(text); },
    box: (_, { label }) => labels.push(label),
    arrow() {}
  });
  return labels.join(' ');
}

test('mixture-of-experts shows the router probabilities and the top-2 weighted sum', () => {
  assert.ok(has('mixture-of-experts'));
  const text = diagramText('mixture-of-experts');
  assert.ok(text.includes('[0.55, 0.12, 0.25, 0.08]'));
  assert.ok(text.includes('E1 → 0.55/0.80 ≈ 0.69'));
  assert.ok(text.includes('E3 → 0.25/0.80 ≈ 0.31'));
  assert.ok(text.includes('0.7·[2, 4] + 0.3·[6, 2] = [3.2, 3.4]'));
});

test('transformers follows puzzles through attention, both residuals and softmax', () => {
  assert.ok(has('transformers'));
  const text = diagramText('transformers');
  assert.ok(text.includes('puzzles'));
  assert.ok(text.includes('0.5·[2, 6] + 0.5·[4, 3] = [3, 4.5]'));
  assert.ok(text.includes('[2, 1] + [3, 4.5] = [5, 5.5]'));
  assert.ok(text.includes('FFN(x) = ReLU(x·W1)·W2'));
  assert.ok(text.includes('[5, 5.5] + [1, 2] = [6, 7.5]'));
  assert.ok(text.includes('[0.45, 0.45, 0.10]'));
});

test('mixture-of-experts and transformers keep their simple overview diagrams', () => {
  for (const slug of ['mixture-of-experts', 'transformers']) {
    const labels = [];
    overviews[slug]({
      makeFigure: () => ({ figure: {}, svg: {} }),
      svgNode: (_, tag, attrs, text) => { if (tag === 'text') labels.push(text); },
      box: (_, { label }) => labels.push(label),
      arrow() {}
    });
    assert.ok(labels.length > 0, slug);
  }
  assert.ok(Object.keys(overviews).every(has), 'every overview pairs with a detailed diagram');
});

test('every diagram named by a term topic has a builder with labels', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const notes = JSON.parse(html.match(/const notes = ([\s\S]*?);\n/)[1]);
  const keys = notes.flatMap(n => n.topics || []).map(t => t.diagram).filter(Boolean);
  assert.ok(keys.length > 0);
  for (const key of keys) {
    assert.ok(has(key), key);
    assert.ok(diagramText(key).length > 0, key);
  }
});
