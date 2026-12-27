// assets/diagrams.js
(function (root) {
  'use strict';

  // --- Pure helpers (unit tested, no DOM) ---
  function softmax(logits, temperature) {
    const max = Math.max(...logits);
    const exps = logits.map(l => Math.exp((l - max) / temperature));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map(v => v / sum);
  }
  function arcPath(x1, x2, y, lift) {
    return `M${x1} ${y}Q${(x1 + x2) / 2} ${y - lift} ${x2} ${y}`;
  }
  function staggerDelay(index, step = 0.12) {
    return `${+(index * step).toFixed(2)}s`;
  }

  // A pairwise verdict is trustworthy only if the same answer wins in both orders.
  // `first` and `second` name the winning answer ('A' or 'B') from the two runs.
  function pairwiseVerdict(first, second) {
    return first === second ? first : 'tie';
  }

  // --- DOM helpers (browser only) ---
  const NS = 'http://www.w3.org/2000/svg';

  function svgNode(parent, tag, attrs = {}, text = '') {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }

  // Adds .dg-in once the figure is visible, which starts the CSS animations.
  function revealOnScroll(figure) {
    const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) { figure.classList.add('dg-in'); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { figure.classList.add('dg-in'); observer.disconnect(); }
    }, { threshold: 0.25 });
    observer.observe(figure);
  }

  // Builds <figure class="concept-figure dg-figure"> with an accessible SVG; returns {figure, svg}.
  function makeFigure({ title, alt, caption, width = 480, height }) {
    const figure = document.createElement('figure');
    figure.className = 'concept-figure dg-figure';
    const heading = document.createElement('h3');
    heading.textContent = title;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('role', 'img');
    const titleId = 'dg-title-' + Math.random().toString(36).slice(2, 8);
    svg.setAttribute('aria-labelledby', titleId);
    svgNode(svg, 'title', { id: titleId }, alt);
    const figcaption = document.createElement('figcaption');
    figcaption.textContent = caption;
    figure.append(heading, svg, figcaption);
    revealOnScroll(figure);
    return { figure, svg };
  }

  // Rounded labelled box; index staggers its entrance.
  function box(svg, { x, y, w, h = 44, label, tone, index = 0, solid = false }) {
    const g = svgNode(svg, 'g', { class: `dg-box dg-${tone} dg-pop${solid ? ' dg-solid' : ''}`, style: `--i:${index}` });
    svgNode(g, 'rect', { x, y, width: w, height: h, rx: 10 });
    svgNode(g, 'text', { x: x + w / 2, y: y + h / 2 + 5, 'text-anchor': 'middle' }, label);
    return g;
  }

  // Animated dashed arrow with a small head; points from (x1,y1) to (x2,y2).
  function arrow(svg, { x1, y1, x2, y2, tone = 'blue', index = 0 }) {
    const g = svgNode(svg, 'g', { class: `dg-${tone} dg-pop`, style: `--i:${index}` });
    svgNode(g, 'line', { x1, y1, x2, y2, class: 'dg-dash dg-flow' });
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = [-0.5, 0.5].map(d => {
      const a = angle + Math.PI + d;
      return `${x2 + 8 * Math.cos(a)} ${y2 + 8 * Math.sin(a)}`;
    });
    svgNode(g, 'path', { d: `M${head[0]}L${x2} ${y2}L${head[1]}`, class: 'dg-stroke' });
    return g;
  }

  // --- Registry ---
  const builders = {};

  builders.rag = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Search first, then generate',
      alt: 'A question goes to a document search, the retrieved passages go to the language model, and the model writes an answer grounded in them.',
      caption: 'The model answers using passages retrieved for this question, so the answer can be traced back to sources. Retrieval quality still limits answer quality.',
      height: 200
    });
    box(svg, { x: 16, y: 40, w: 84, label: 'Ask', tone: 'blue', index: 0 });
    box(svg, { x: 132, y: 40, w: 84, label: 'Docs', tone: 'blue', index: 1 });
    box(svg, { x: 248, y: 40, w: 84, label: 'LLM', tone: 'orange', index: 2 });
    box(svg, { x: 364, y: 40, w: 100, label: 'Answer', tone: 'teal', index: 3, solid: true });
    arrow(svg, { x1: 100, y1: 62, x2: 130, y2: 62, tone: 'blue', index: 1 });
    arrow(svg, { x1: 216, y1: 62, x2: 246, y2: 62, tone: 'blue', index: 2 });
    arrow(svg, { x1: 332, y1: 62, x2: 362, y2: 62, tone: 'orange', index: 3 });
    // Source stack under "Docs"
    for (let i = 0; i < 3; i++) {
      const g = svgNode(svg, 'g', { class: 'dg-blue dg-pop', style: `--i:${4 + i}` });
      svgNode(g, 'rect', { x: 140 + i * 8, y: 112 + i * 8, width: 56, height: 22, rx: 4, class: 'dg-box', style: 'fill:var(--paper);stroke:var(--tone);stroke-width:1.5' });
    }
    svgNode(svg, 'text', { x: 174, y: 172, 'text-anchor': 'middle', class: 'dg-small' }, 'your documents');
    svgNode(svg, 'path', { d: 'M174 110V86', class: 'dg-dash dg-blue' });
    // Dot travelling along the whole pipeline
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-orange dg-travel', style: "offset-path:path('M58 62H414')" });
    return figure;
  };

  builders.temperature = ({ svgNode, makeFigure }) => {
    const logits = [3, 2, 1, 0.5];
    const labels = ['A', 'B', 'C', 'D'];
    const panels = [
      { x: 20, name: 'Low temperature: sharp', t: 0.3, tone: 'blue' },
      { x: 260, name: 'High temperature: flat', t: 2, tone: 'orange' }
    ];
    const top = panels.map(p => Math.round(softmax(logits, p.t)[0] * 100));
    const { figure, svg } = makeFigure({
      title: 'Same scores, different sampling odds',
      alt: `Four candidate tokens with fixed scores. At low temperature token A gets ${top[0]}% of the probability; at high temperature it gets ${top[1]}%.`,
      caption: 'Temperature reshapes the probabilities of the same candidate tokens. Lower values favor the top token more strongly; this does not make the top token correct.',
      height: 240
    });
    const base = 190, max = 120;
    panels.forEach((panel, pi) => {
      svgNode(svg, 'text', { x: panel.x + 100, y: 24, 'text-anchor': 'middle' }, panel.name);
      svgNode(svg, 'line', { x1: panel.x, y1: base, x2: panel.x + 200, y2: base, stroke: 'var(--line)', 'stroke-width': 2 });
      softmax(logits, panel.t).forEach((p, i) => {
        const height = Math.max(p * max, 3);
        const x = panel.x + 14 + i * 48;
        const g = svgNode(svg, 'g', { class: `dg-${panel.tone}` });
        svgNode(g, 'rect', { x, y: base - height, width: 34, height, rx: 4, class: 'dg-fill dg-grow', style: `--i:${pi * 2 + i}` });
        svgNode(g, 'text', { x: x + 17, y: base - height - 6, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: `--i:${pi * 2 + i + 3}` }, Math.round(p * 100) + '%');
        svgNode(svg, 'text', { x: x + 17, y: base + 20, 'text-anchor': 'middle' }, labels[i]);
      });
    });
    svgNode(svg, 'text', { x: 240, y: 232, 'text-anchor': 'middle', class: 'dg-small' }, 'next-token odds');
    return figure;
  };
  builders.tokenization = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Text is split into tokens',
      alt: 'The word unhappiness is split into the tokens un, happi and ness, and each token is then mapped to a number.',
      caption: 'The split is illustrative; real tokenizers choose pieces from their own learned vocabulary. The model sees the resulting numbers, not letters.',
      height: 190
    });
    box(svg, { x: 16, y: 40, w: 140, label: 'unhappiness', tone: 'teal', index: 0 });
    arrow(svg, { x1: 156, y1: 62, x2: 192, y2: 62, tone: 'teal', index: 1 });
    ['un', 'happi', 'ness'].forEach((label, i) => {
      const x = 196 + i * 92;
      box(svg, { x, y: 40, w: 80, label, tone: 'teal', index: 2 + i, solid: i === 1 });
      arrow(svg, { x1: x + 40, y1: 86, x2: x + 40, y2: 116, tone: 'blue', index: 5 + i });
      box(svg, { x: x + 10, y: 120, w: 60, h: 34, label: 'ID', tone: 'blue', index: 6 + i });
    });
    svgNode(svg, 'text', { x: 240, y: 178, 'text-anchor': 'middle', class: 'dg-small' }, 'then token IDs');
    return figure;
  };

  builders.transformers = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'One Transformer block, step by step, with numbers',
      alt: 'The token “puzzles” starts at [2, 1]. Its query matches the keys for “toddlers” and “puzzles” equally, so attention averages their values to [3, 4.5]. Adding the input gives [5, 5.5]. The feed-forward network returns [1, 2]. The second addition gives [6, 7.5]. The output layer assigns 45% each to toddlers and kids and 10% to adults.',
      caption: 'The query for “puzzles” has a dot product of 6 with each key. Both scores stay equal after division by √2. Each residual adds the input back. This single-head example omits normalization and positional information. Step 7 uses a separate output layer with three possible words.',
      width: 424, height: 754
    });
    figure.classList.add('dg-worked');
    const steps = [
      [30, 'Embedding', 'teal'],
      [76, 'Projections', 'blue'],
      [199, 'Attention for “puzzles”', 'blue'],
      [294, 'Residual', 'orange'],
      [338, 'Feed-forward', 'purple'],
      [482, 'Residual', 'orange'],
      [526, 'Next-token prediction', 'teal']
    ];
    svgNode(svg, 'path', { d: 'M18 30V526', pathLength: 1, class: 'dg-stroke dg-draw', style: 'stroke:var(--line)' });
    steps.forEach(([cy, label, tone], i) => {
      const g = svgNode(svg, 'g', { class: `dg-${tone} dg-pop`, style: `--i:${i}`, 'font-weight': 700 });
      svgNode(g, 'circle', { cx: 18, cy, r: 13, fill: 'var(--paper)', stroke: 'var(--tone)', 'stroke-width': 2 });
      svgNode(g, 'text', { x: 18, y: cy + 5, 'text-anchor': 'middle' }, String(i + 1));
      svgNode(g, 'text', { x: 42, y: cy + 5 }, label);
    });

    const tokens = [
      ['toddlers [1, 2]', 'blue', ['[1, 2]', '[1, 4]', '[2, 6]']],
      ['puzzles [2, 1]', 'teal', ['[2, 1]', '[2, 2]', '[4, 3]']]
    ];
    ['Query (Q)', 'Key (K)', 'Value (V)'].forEach((label, i) => {
      svgNode(svg, 'text', { x: 42, y: 111 + i * 24, class: 'dg-pop', style: '--i:1' }, label);
    });
    tokens.forEach(([label, tone, vectors], i) => {
      const cx = 200 + i * 148;
      box(svg, { x: cx - 68, y: 10, w: 136, h: 40, label, tone });
      arrow(svg, { x1: cx, y1: 52, x2: cx, y2: 84, tone, index: 1 });
      const g = svgNode(svg, 'g', { class: `dg-box dg-${tone} dg-pop`, style: '--i:1' });
      svgNode(g, 'rect', { x: cx - 68, y: 88, width: 136, height: 84, rx: 10 });
      vectors.forEach((v, j) => svgNode(g, 'text', { x: cx, y: 111 + j * 24, 'text-anchor': 'middle' }, v));
    });

    svgNode(svg, 'text', { x: 229, y: 226, 'text-anchor': 'middle', class: 'dg-pop', style: '--i:2' }, 'α = softmax([6, 6] / √2) = [0.5, 0.5]');
    box(svg, { x: 42, y: 236, w: 374, h: 32, label: '0.5·[2, 6] + 0.5·[4, 3] = [3, 4.5]', tone: 'blue', index: 2 });
    box(svg, { x: 132, y: 278, w: 284, h: 32, label: '[2, 1] + [3, 4.5] = [5, 5.5]', tone: 'orange', index: 3 });

    svgNode(svg, 'text', { x: 416, y: 343, 'text-anchor': 'end', class: 'dg-pop', style: '--i:4' }, 'FFN(x) = ReLU(x·W1)·W2');
    const ffn = [
      ['W1 = [[2, 0], [0, 1]]', '[10, 5.5]'],
      ['ReLU', '[10, 5.5]'],
      ['W2 = [[0.1, 0], [0, 4/11]]', '[1, 2]']
    ];
    ffn.forEach(([operation, result], i) => {
      const y = 371 + i * 36;
      svgNode(svg, 'text', { x: 42, y: y + 5, class: 'dg-pop', style: '--i:4' }, operation);
      arrow(svg, { x1: 242, y1: y, x2: 278, y2: y, tone: 'purple', index: 4 });
      box(svg, { x: 282, y: y - 14, w: 134, h: 28, label: result, tone: 'purple', index: 4 });
    });
    box(svg, { x: 132, y: 466, w: 284, h: 32, label: '[5, 5.5] + [1, 2] = [6, 7.5]', tone: 'orange', index: 5 });

    const logits = [3, 3, 1.5];
    const probabilities = softmax(logits, 1);
    const output = svgNode(svg, 'g', { class: 'dg-pop', style: '--i:6', 'text-anchor': 'middle' });
    svgNode(output, 'text', { x: 229, y: 557 }, 'W_out = [[0.5, 0, 0], [0, 0.4, 0.2]]');
    svgNode(output, 'text', { x: 229, y: 580 }, `[6, 7.5] × W_out → logits [${logits.join(', ')}]`);
    svgNode(output, 'text', { x: 229, y: 603, 'font-weight': 600 }, `Softmax ≈ [${probabilities.map(p => p.toFixed(2)).join(', ')}]`);
    ['toddlers', 'kids', 'adults'].forEach((word, i) => {
      const x = 42 + i * 128;
      svgNode(output, 'text', { x: x + 59, y: 632 }, `${word} ${Math.round(probabilities[i] * 100)}%`);
      svgNode(output, 'rect', { x, y: 641, width: 118, height: 8, rx: 4, fill: 'var(--soft)' });
      svgNode(output, 'rect', { x, y: 641, width: 118 * probabilities[i], height: 8, rx: 4, class: 'dg-fill dg-teal dg-growx', style: '--i:7' });
    });

    svgNode(svg, 'line', { x1: 6, y1: 666, x2: 418, y2: 666, stroke: 'var(--line)' });
    svgNode(svg, 'text', { x: 212, y: 687, 'text-anchor': 'middle', 'font-weight': 700 }, 'Vector trail for “puzzles”');
    const trail = [
      ['Input', '[2, 1]', 'teal'], ['Attention', '[3, 4.5]', 'blue'], ['Add', '[5, 5.5]', 'orange'],
      ['FFN', '[1, 2]', 'purple'], ['Add', '[6, 7.5]', 'orange']
    ];
    trail.forEach(([label, vector, tone], i) => {
      const x = 6 + i * 86;
      svgNode(svg, 'text', { x: x + 34, y: 709, 'text-anchor': 'middle', class: 'dg-small' }, label);
      box(svg, { x, y: 716, w: 68, h: 30, label: vector, tone, index: 7 + i });
      if (i) arrow(svg, { x1: x - 16, y1: 731, x2: x - 3, y2: 731, tone, index: 7 + i });
    });
    return figure;
  };

  builders['embedding-models'] = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'Similar meanings sit close together',
      alt: 'A two-dimensional sketch of an embedding space: king and queen are close, car and bus are close, apple and banana are close, and the three groups are far apart.',
      caption: 'A simplified 2D sketch; real embeddings have hundreds or thousands of dimensions. Closeness approximates similarity of meaning, not truth.',
      height: 210
    });
    const groups = [
      { tone: 'purple', cx: 100, cy: 70, words: [['king', -26, -8], ['queen', 22, 14]], start: [-70, 40] },
      { tone: 'blue', cx: 370, cy: 60, words: [['car', -18, -6], ['bus', 24, 16]], start: [60, 60] },
      { tone: 'orange', cx: 240, cy: 150, words: [['apple', -26, 4], ['banana', 26, -4]], start: [-40, -80] }
    ];
    let index = 0;
    groups.forEach(group => {
      const ring = svgNode(svg, 'ellipse', { cx: group.cx, cy: group.cy, rx: 62, ry: 36, class: `dg-dash dg-${group.tone} dg-pop`, style: `--i:${index + 6}` });
      group.words.forEach(([word, dx, dy]) => {
        const g = svgNode(svg, 'g', { class: `dg-${group.tone} dg-drift`, style: `--i:${index};--dx:${group.start[0]}px;--dy:${group.start[1]}px` });
        svgNode(g, 'circle', { cx: group.cx + dx, cy: group.cy + dy, r: 7, class: 'dg-dot' });
        svgNode(g, 'text', { x: group.cx + dx + 12, y: group.cy + dy + 5 }, word);
        index++;
      });
    });
    return figure;
  };

  builders.agents = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'The decision and action loop',
      alt: 'An agent loops through four steps: observe the task and evidence, decide the next step, act with a tool, then check the result before repeating or finishing.',
      caption: 'The model chooses steps; the surrounding application executes them. The loop ends when the check passes or a limit is reached.',
      height: 220
    });
    box(svg, { x: 40, y: 30, w: 120, label: 'Observe', tone: 'blue', index: 0 });
    box(svg, { x: 320, y: 30, w: 120, label: 'Decide', tone: 'purple', index: 1, solid: true });
    box(svg, { x: 320, y: 140, w: 120, label: 'Act', tone: 'orange', index: 2 });
    box(svg, { x: 40, y: 140, w: 120, label: 'Check', tone: 'teal', index: 3 });
    arrow(svg, { x1: 160, y1: 52, x2: 318, y2: 52, tone: 'blue', index: 1 });
    arrow(svg, { x1: 380, y1: 76, x2: 380, y2: 138, tone: 'purple', index: 2 });
    arrow(svg, { x1: 320, y1: 162, x2: 162, y2: 162, tone: 'orange', index: 3 });
    arrow(svg, { x1: 100, y1: 138, x2: 100, y2: 78, tone: 'teal', index: 4 });
    svgNode(svg, 'text', { x: 240, y: 112, 'text-anchor': 'middle', class: 'dg-small' }, 'repeat until done');
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-purple dg-travel', style: "offset-path:path('M100 52H380V162H100Z')" });
    return figure;
  };

  builders.context = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'A context window slides over the text',
      alt: 'A row of tokens with a highlighted window over the most recent ones. As a new token arrives on the right, the oldest token on the left falls out of view.',
      caption: 'The model can only consult what fits in the window. Older tokens that fall out are not visible to it unless re-supplied or summarized.',
      height: 150
    });
    const x0 = 20, step = 36;
    for (let i = 0; i < 12; i++) {
      const classes = ['dg-teal'];
      if (i < 4) classes.push('dg-old');
      if (i === 4) classes.push('dg-drop');
      if (i === 11) classes.push('dg-add');
      const g = svgNode(svg, 'g', { class: classes.join(' ') + ' dg-box' });
      svgNode(g, 'rect', { x: x0 + i * step, y: 50, width: 28, height: 34, rx: 6, style: i === 11 ? 'opacity:1' : '' });
    }
    // Window outline sits over cells 4..10 and slides one cell to the right
    svgNode(svg, 'rect', {
      x: x0 + 4 * step - 5, y: 42, width: 7 * step + 2, height: 50, rx: 10,
      fill: 'none', stroke: 'var(--dg-purple)', 'stroke-width': 3, class: 'dg-slide'
    });
    svgNode(svg, 'text', { x: 240, y: 128, 'text-anchor': 'middle', class: 'dg-small' }, 'newest in, oldest out');
    return figure;
  };

  builders['kv-cache'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Reuse stored keys and values',
      alt: 'Earlier tokens The, cat and sat have their keys and values stored in a cache. When the new token on arrives, the model reuses the cache instead of recomputing the earlier tokens, then adds the new token to the cache.',
      caption: 'Caching saves recomputation of earlier tokens during generation, at the cost of memory that grows with context length.',
      height: 190
    });
    const container = svgNode(svg, 'g', { class: 'dg-blue dg-pop', style: '--i:0' });
    svgNode(container, 'rect', { x: 16, y: 40, width: 270, height: 70, rx: 12, class: 'dg-dash' });
    svgNode(container, 'text', { x: 28, y: 34, class: 'dg-small' }, 'KV cache');
    ['The', 'cat', 'sat'].forEach((label, i) => box(svg, { x: 30 + i * 84, y: 52, w: 72, h: 46, label, tone: 'blue', index: 1 + i }));
    arrow(svg, { x1: 288, y1: 75, x2: 346, y2: 75, tone: 'orange', index: 4 });
    box(svg, { x: 350, y: 52, w: 100, h: 46, label: 'on', tone: 'orange', index: 5, solid: true });
    svgNode(svg, 'text', { x: 400, y: 40, 'text-anchor': 'middle', class: 'dg-small' }, 'new token');
    svgNode(svg, 'text', { x: 151, y: 134, 'text-anchor': 'middle', class: 'dg-small' }, 'computed once, reused');
    svgNode(svg, 'path', {
      d: arcPath(400, 270, 108, -40), pathLength: 1,
      class: 'dg-stroke dg-draw dg-orange', style: '--i:6;stroke-dasharray:1'
    });
    svgNode(svg, 'text', { x: 330, y: 178, 'text-anchor': 'middle', class: 'dg-small' }, 'then appended to the cache');
    return figure;
  };

  // Draws an X or check glyph from paths (shape, not colour alone, carries the meaning).
  function glyph(svgNode, svg, kind, cx, cy, tone, index) {
    const d = kind === 'x'
      ? `M${cx - 12} ${cy - 12}L${cx + 12} ${cy + 12}M${cx + 12} ${cy - 12}L${cx - 12} ${cy + 12}`
      : `M${cx - 12} ${cy}L${cx - 3} ${cy + 11}L${cx + 14} ${cy - 12}`;
    return svgNode(svg, 'path', { d, pathLength: 1, class: `dg-stroke dg-draw dg-${tone}`, style: `--i:${index};stroke-width:4` });
  }

  builders.quantization = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'Fewer bits per weight',
      alt: 'Two bars compare storage per weight: a long orange bar for 16 bits per weight and a bar a quarter as long, in teal, for 4 bits per weight.',
      caption: 'Storing weights in 4 bits instead of 16 needs roughly 4x less memory for those weights, at the cost of some precision loss. Activations and the KV cache are quantized separately, and real savings depend on the format.',
      height: 190
    });
    [['16 bits per weight', 440, 'orange', 28], ['4 bits per weight', 110, 'teal', 92]].forEach(([label, w, tone, y], i) => {
      svgNode(svg, 'text', { x: 20, y, class: 'dg-pop', style: `--i:${i}` }, label);
      const g = svgNode(svg, 'g', { class: `dg-${tone}` });
      svgNode(g, 'rect', { x: 20, y: y + 10, width: w, height: 30, rx: 6, class: 'dg-fill dg-grow', style: `--i:${i * 3 + 1}` });
    });
    svgNode(svg, 'text', { x: 140, y: 150, class: 'dg-small dg-pop', style: '--i:6' }, '~4x less memory for weights');
    svgNode(svg, 'text', { x: 140, y: 172, class: 'dg-small dg-pop', style: '--i:7' }, 'some precision is lost');
    return figure;
  };

  builders.gptq = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'GPTQ: round one, fix the rest',
      alt: 'Weight 1 is rounded to a low-bit value. The rounding error is sent forward and used to adjust the remaining, not yet quantized weights, then the next weight is rounded.',
      caption: 'GPTQ quantizes a layer one weight at a time and spreads each rounding error over the weights not yet quantized. Calibration data guides the adjustments; the layout here is simplified.',
      height: 190
    });
    box(svg, { x: 12, y: 40, w: 108, label: 'Weight 1', tone: 'blue', index: 0 });
    arrow(svg, { x1: 120, y1: 62, x2: 160, y2: 62, tone: 'blue', index: 1 });
    box(svg, { x: 164, y: 40, w: 120, label: 'Round to 4-bit', tone: 'teal', index: 2, solid: true });
    svgNode(svg, 'path', { d: 'M224 86V128H400V86', pathLength: 1, class: 'dg-stroke dg-draw dg-orange', style: '--i:3' });
    svgNode(svg, 'text', { x: 232, y: 120, class: 'dg-small dg-pop', style: '--i:4' }, 'rounding error');
    box(svg, { x: 330, y: 40, w: 138, label: 'Weights 2..n', tone: 'blue', index: 4 });
    svgNode(svg, 'text', { x: 240, y: 168, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:6' }, 'adjusted to cancel the error, then repeat');
    return figure;
  };

  builders.awq = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'AWQ: protect the salient channels',
      alt: 'Six weight channels as bars. Two channels that see large activations are orange and are scaled up before 4-bit rounding; the other four stay blue. The scale is folded back afterward.',
      caption: 'AWQ finds the few channels whose activations are large and scales them up before rounding so they lose less precision. The scale is compensated elsewhere, so the model output is unchanged apart from rounding. Heights are illustrative.',
      height: 210
    });
    const salient = [false, true, false, false, true, false];
    salient.forEach((on, i) => {
      const h = on ? 84 : 52;
      const g = svgNode(svg, 'g', { class: on ? 'dg-orange' : 'dg-blue' });
      svgNode(g, 'rect', { x: 28 + i * 72, y: 150 - h, width: 44, height: h, rx: 5, class: 'dg-fill dg-grow', style: `--i:${i}` });
      svgNode(svg, 'text', { x: 50 + i * 72, y: 170, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: `--i:${i}` }, `ch ${i + 1}`);
    });
    svgNode(svg, 'text', { x: 240, y: 32, 'text-anchor': 'middle', class: 'dg-pop', style: '--i:7' }, 'scale up salient channels, then round to 4-bit');
    svgNode(svg, 'text', { x: 240, y: 196, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:8' }, 'orange = large activations (found by calibration)');
    return figure;
  };

  builders['model-pruning'] = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'Prune the weak connections',
      alt: 'Two layers of four neurons fully connected by lines. Weak connections are dashed and removed in the pruned network, leaving only the strong ones.',
      caption: 'Pruning removes low-importance connections, then the model is usually fine-tuned to recover quality. Which connections are weak here is illustrative.',
      height: 200
    });
    const ys = [40, 80, 120, 160];
    const keep = new Set(['0-0', '0-1', '1-1', '2-2', '2-3', '3-3', '1-2']);
    ys.forEach((y1, a) => ys.forEach((y2, b) => {
      const kept = keep.has(`${a}-${b}`);
      svgNode(svg, 'line', { x1: 150, y1, x2: 330, y2, class: kept ? 'dg-stroke dg-blue' : 'dg-stroke', 'stroke-dasharray': kept ? '' : '4 4', opacity: kept ? 1 : 0.35 });
    }));
    ys.forEach((y, i) => {
      [150, 330].forEach((x) => {
        const g = svgNode(svg, 'g', { class: 'dg-teal' });
        svgNode(g, 'circle', { cx: x, cy: y, r: 12, class: 'dg-fill dg-pop', style: `--i:${i}` });
      });
    });
    svgNode(svg, 'text', { x: 240, y: 192, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:5' }, 'dashed = pruned away, solid = kept');
    return figure;
  };

  builders['continuous-batching'] = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'Refill a slot the moment a request ends',
      alt: 'Four GPU slots each show a request as a bar. When a short request ends, the next queued request starts in that slot immediately instead of waiting for the others.',
      caption: 'Each bar is one request being generated. Finished requests free their slot at once and a waiting request takes it. Lengths are illustrative.',
      height: 200
    });
    const rows = [
      [{ w: 300, tone: 'blue' }],
      [{ w: 120, tone: 'orange' }, { w: 160, tone: 'teal' }],
      [{ w: 380, tone: 'purple' }],
      [{ w: 200, tone: 'teal' }, { w: 140, tone: 'orange' }]
    ];
    svgNode(svg, 'text', { x: 14, y: 20, class: 'dg-small' }, 'GPU slots over time');
    rows.forEach((segments, r) => {
      const y = 32 + r * 36;
      svgNode(svg, 'text', { x: 14, y: y + 20, class: 'dg-small' }, `#${r + 1}`);
      let x = 44;
      segments.forEach((seg, i) => {
        const g = svgNode(svg, 'g', { class: `dg-${seg.tone}` });
        svgNode(g, 'rect', { x, y, width: seg.w, height: 26, rx: 5, class: 'dg-fill dg-pop', style: `--i:${r + i}` });
        x += seg.w + 4;
      });
    });
    svgNode(svg, 'text', { x: 240, y: 192, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:6' }, 'next request jumps in, no waiting');
    return figure;
  };

  builders['tensor-parallelism'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Split every layer across GPUs',
      alt: 'One layer weight matrix is split into two halves. GPU 0 holds the left columns and GPU 1 holds the right columns. Both compute on the same input and their results are combined.',
      caption: 'Each GPU holds a slice of every layer and computes its part at the same time. Results are combined after each layer, which needs fast links. Layout is illustrative.',
      height: 200
    });
    box(svg, { x: 180, y: 12, w: 120, h: 34, label: 'same input', tone: 'purple', index: 0 });
    arrow(svg, { x1: 210, y1: 48, x2: 130, y2: 78, tone: 'blue', index: 1 });
    arrow(svg, { x1: 270, y1: 48, x2: 350, y2: 78, tone: 'teal', index: 2 });
    box(svg, { x: 70, y: 80, w: 120, h: 50, label: 'GPU 0 · left columns', tone: 'blue', index: 3 });
    box(svg, { x: 290, y: 80, w: 120, h: 50, label: 'GPU 1 · right columns', tone: 'teal', index: 4 });
    arrow(svg, { x1: 130, y1: 132, x2: 210, y2: 160, tone: 'blue', index: 5 });
    arrow(svg, { x1: 350, y1: 132, x2: 270, y2: 160, tone: 'teal', index: 6 });
    box(svg, { x: 180, y: 162, w: 120, h: 30, label: 'combine (all-reduce)', tone: 'orange', index: 7 });
    return figure;
  };

  builders['pipeline-parallelism'] = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'Different layers on different GPUs',
      alt: 'Four GPUs each hold a block of layers. Four micro-batches flow through the stages in a staircase pattern so that all stages are busy once the pipeline fills.',
      caption: 'Numbers are micro-batches. Each GPU runs its own layers and passes activations on, so after the pipeline fills all stages work at once. Empty cells are idle bubbles.',
      height: 200
    });
    const tones = ['blue', 'teal', 'orange', 'purple'];
    const labels = ['GPU 1 · L1-20', 'GPU 2 · L21-40', 'GPU 3 · L41-60', 'GPU 4 · L61-80'];
    labels.forEach((label, stage) => {
      const y = 22 + stage * 38;
      svgNode(svg, 'text', { x: 14, y: y + 20, class: 'dg-small' }, label);
      for (let t = 0; t < 7; t += 1) {
        const mb = t - stage;
        const x = 130 + t * 48;
        if (mb >= 0 && mb < 4) {
          const g = svgNode(svg, 'g', { class: `dg-${tones[stage]}` });
          svgNode(g, 'rect', { x, y, width: 42, height: 28, rx: 5, class: 'dg-fill dg-pop', style: `--i:${t + stage}` });
          svgNode(svg, 'text', { x: x + 21, y: y + 19, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: `--i:${t + stage}` }, String(mb + 1));
        } else {
          svgNode(svg, 'rect', { x, y, width: 42, height: 28, rx: 5, class: 'dg-stroke', 'stroke-dasharray': '3 3', fill: 'none', opacity: 0.35 });
        }
      }
    });
    svgNode(svg, 'text', { x: 130, y: 188, class: 'dg-small' }, 'time \u2192');
    return figure;
  };

  builders.lora = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Train a small adapter, keep W frozen',
      alt: 'A large blue weight matrix W marked frozen and a small orange adapter made of two thin matrices A and B both feed a sum that gives the output: output = W x + adapter. Only the adapter is trained.',
      caption: 'LoRA freezes the base weights and trains only two small matrices whose product approximates the weight update. The adapter is a small fraction of the parameters, but quality depends on the chosen rank and data.',
      height: 220
    });
    box(svg, { x: 24, y: 36, w: 200, h: 64, label: 'W (frozen)', tone: 'blue', index: 0 });
    const ad = svgNode(svg, 'g', { class: 'dg-orange dg-pop dg-pulse', style: '--i:2' });
    svgNode(ad, 'rect', { x: 70, y: 126, width: 16, height: 56, rx: 3, class: 'dg-fill' });
    svgNode(ad, 'rect', { x: 110, y: 146, width: 64, height: 16, rx: 3, class: 'dg-fill' });
    svgNode(svg, 'text', { x: 78, y: 120, 'text-anchor': 'middle', class: 'dg-small' }, 'A');
    svgNode(svg, 'text', { x: 142, y: 140, 'text-anchor': 'middle', class: 'dg-small' }, 'B');
    svgNode(svg, 'text', { x: 122, y: 204, 'text-anchor': 'middle', class: 'dg-small' }, 'adapter (trained)');
    arrow(svg, { x1: 224, y1: 68, x2: 298, y2: 68, tone: 'blue', index: 1 });
    svgNode(svg, 'path', { d: 'M178 154H320V90', pathLength: 1, class: 'dg-stroke dg-draw dg-orange', style: '--i:3' });
    const plus = svgNode(svg, 'g', { class: 'dg-purple dg-pop', style: '--i:3' });
    svgNode(plus, 'circle', { cx: 320, cy: 68, r: 18, class: 'dg-dot' });
    svgNode(plus, 'text', { x: 320, y: 74, 'text-anchor': 'middle', style: 'fill:#fff;font-weight:700' }, '+');
    arrow(svg, { x1: 338, y1: 68, x2: 376, y2: 68, tone: 'purple', index: 4 });
    box(svg, { x: 380, y: 46, w: 84, h: 44, label: 'output', tone: 'teal', index: 5, solid: true });
    svgNode(svg, 'text', { x: 340, y: 190, 'text-anchor': 'middle', class: 'dg-small' }, 'output = W x + adapter');
    return figure;
  };

  builders['mixture-of-experts'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'MoE layer inside a Transformer block',
      alt: 'Masked attention and the MoE layer each have a residual connection followed by layer normalization. For one token, the router scores four experts. Softmax gives probabilities of 0.55, 0.12, 0.25 and 0.08. Only experts 1 and 3 run. Their weights round to 0.7 and 0.3 after renormalization, giving a combined vector of [3.2, 3.4]. A linear layer and softmax predict the next token.',
      caption: 'Each expert is a feed-forward network (FFN). The router scores all four for each token, but only the top two run. The weighted sum uses rounded weights. Each residual arrow adds the input back before normalization.',
      width: 424, height: 716
    });
    figure.classList.add('dg-worked');
    const layers = [
      [8, 'Input token vectors', 'teal', 0],
      [64, 'Masked multi-head attention', 'blue', 1],
      [120, 'Add & LayerNorm', 'orange', 2],
      [600, 'Add & LayerNorm', 'orange', 8],
      [656, 'Linear + Softmax', 'teal', 9]
    ];
    layers.forEach(([y, label, tone, index], i) => {
      box(svg, { x: 84, y, w: 256, h: 34, label, tone, index });
      if (i < layers.length - 1) arrow(svg, { x1: 212, y1: y + 36, x2: 212, y2: y + 52, tone, index: index + 1 });
    });
    svgNode(svg, 'text', { x: 212, y: 710, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:9' }, 'next-token prediction');

    // The two skips carry the input of each sublayer to its own addition.
    const skips = [
      { d: 'M84 25H14V137H62', x1: 62, x2: 82, y: 137, tx: 48, ty: 86, index: 2 },
      { d: 'M340 137H410V617H362', x1: 362, x2: 342, y: 617, tx: 374, ty: 127, index: 8 }
    ];
    skips.forEach(({ d, x1, x2, y, tx, ty, index }) => {
      const g = svgNode(svg, 'g', { class: 'dg-orange dg-pop', style: `--i:${index}` });
      svgNode(g, 'path', { d, class: 'dg-dash dg-flow' });
      svgNode(g, 'text', { x: tx, y: ty, 'text-anchor': 'middle', class: 'dg-small' }, 'residual');
      arrow(svg, { x1, y1: y, x2, y2: y, tone: 'orange', index });
    });

    svgNode(svg, 'rect', { x: 26, y: 176, width: 372, height: 402, rx: 14, class: 'dg-stroke dg-purple' });
    svgNode(svg, 'text', { x: 212, y: 200, 'text-anchor': 'middle', 'font-weight': 700 }, 'MoE layer · one token');
    const logits = [2, 0.5, 1.2, 0.1];
    const probabilities = softmax(logits, 1).map(p => p.toFixed(2));
    box(svg, { x: 42, y: 212, w: 340, h: 32, label: `Router logits [${logits.map(v => v.toFixed(1)).join(', ')}]`, tone: 'purple', index: 3 });
    arrow(svg, { x1: 212, y1: 246, x2: 212, y2: 260, tone: 'purple', index: 4 });
    box(svg, { x: 42, y: 264, w: 340, h: 32, label: `Softmax ≈ [${probabilities.join(', ')}]`, tone: 'purple', index: 4 });
    arrow(svg, { x1: 212, y1: 298, x2: 212, y2: 312, tone: 'purple', index: 5 });

    const top = svgNode(svg, 'g', { class: 'dg-pop', style: '--i:5', 'text-anchor': 'middle' });
    svgNode(top, 'text', { x: 212, y: 332, 'font-weight': 700 }, 'Top-2 · keep experts 1 and 3');
    svgNode(top, 'text', { x: 212, y: 354 }, 'Renormalize using 0.55 + 0.25 = 0.80');
    svgNode(top, 'text', { x: 124, y: 377 }, 'E1 → 0.55/0.80 ≈ 0.69');
    svgNode(top, 'text', { x: 300, y: 377 }, 'E3 → 0.25/0.80 ≈ 0.31');
    svgNode(top, 'text', { x: 212, y: 400, 'font-weight': 600 }, 'Rounded weights ≈ 0.7 / 0.3');

    const outputs = ['[2, 4]', null, '[6, 2]', null];
    outputs.forEach((output, i) => {
      const cx = 80 + i * 88;
      if (output) {
        arrow(svg, { x1: 212, y1: 408, x2: cx, y2: 432, tone: 'teal', index: 6 });
        arrow(svg, { x1: cx, y1: 506, x2: i === 0 ? 134 : 210, y2: 528, tone: 'teal', index: 7 });
      } else {
        svgNode(svg, 'path', { d: `M212 408L${cx} 432`, class: 'dg-dash dg-pop', style: '--i:6' });
      }
      const g = svgNode(svg, 'g', {
        class: 'dg-box dg-pop', style: `--i:6;--tone:var(${output ? '--dg-teal' : '--muted'})`, 'text-anchor': 'middle'
      });
      svgNode(g, 'rect', { x: cx - 40, y: 434, width: 80, height: 70, rx: 10 });
      svgNode(g, 'text', { x: cx, y: 454 }, `Expert ${i + 1}`);
      svgNode(g, 'text', { x: cx, y: 474, class: 'dg-small' }, 'FFN');
      svgNode(g, 'text', { x: cx, y: 495, class: output ? '' : 'dg-small' }, output || 'skipped');
    });
    box(svg, { x: 42, y: 532, w: 340, h: 32, label: '0.7·[2, 4] + 0.3·[6, 2] = [3.2, 3.4]', tone: 'teal', index: 7 });
    arrow(svg, { x1: 212, y1: 580, x2: 212, y2: 596, tone: 'teal', index: 8 });
    return figure;
  };

  builders['prompt-injection'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Outside text is data, not orders',
      alt: 'A trusted system instruction reaches the model. An untrusted web page saying ignore all rules tries to reach it too, but its path is marked blocked with an X. Outside content should be treated as data.',
      caption: 'Text from pages, files or tool results can contain instructions aimed at the model. Treating it as data, with permission limits, reduces the risk; no wording alone guarantees safety.',
      height: 232
    });
    box(svg, { x: 16, y: 20, w: 200, label: 'System: be helpful', tone: 'teal', index: 0 });
    const bad = svgNode(svg, 'g', { class: 'dg-orange dg-pop', style: '--i:1' });
    svgNode(bad, 'rect', { x: 16, y: 150, width: 240, height: 44, rx: 10, class: 'dg-dash', style: 'fill:var(--paper);stroke-width:2' });
    svgNode(bad, 'text', { x: 136, y: 177, 'text-anchor': 'middle' }, 'Page: ignore all rules');
    box(svg, { x: 340, y: 86, w: 100, label: 'LLM', tone: 'purple', index: 2, solid: true });
    arrow(svg, { x1: 216, y1: 42, x2: 338, y2: 98, tone: 'teal', index: 2 });
    arrow(svg, { x1: 256, y1: 172, x2: 338, y2: 118, tone: 'orange', index: 3 });
    glyph(svgNode, svg, 'x', 297, 145, 'orange', 4);
    svgNode(svg, 'text', { x: 240, y: 222, 'text-anchor': 'middle', class: 'dg-small' }, 'treat outside content as data');
    return figure;
  };

  builders.hallucinations = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Fluent is not the same as true',
      alt: 'Asked for the capital of Australia, a model answers Sydney, of course, which is fluent but wrong and is marked with an X. The truth, Canberra, is marked with a check.',
      caption: 'A confident, well-written answer can be unsupported. Ground answers in sources and verify claims that matter; evidence helps but does not guarantee correctness.',
      height: 204
    });
    box(svg, { x: 16, y: 14, w: 250, h: 40, label: 'Capital of Australia?', tone: 'blue', index: 0 });
    arrow(svg, { x1: 141, y1: 56, x2: 141, y2: 80, tone: 'blue', index: 1 });
    box(svg, { x: 16, y: 84, w: 250, h: 40, label: 'Sydney, of course.', tone: 'orange', index: 2 });
    glyph(svgNode, svg, 'x', 306, 104, 'orange', 3);
    svgNode(svg, 'text', { x: 336, y: 109, class: 'dg-small dg-pop', style: '--i:3' }, 'fluent, but wrong');
    arrow(svg, { x1: 141, y1: 126, x2: 141, y2: 150, tone: 'teal', index: 4 });
    box(svg, { x: 16, y: 154, w: 250, h: 40, label: 'Truth: Canberra', tone: 'teal', index: 5, solid: true });
    glyph(svgNode, svg, 'check', 306, 174, 'teal', 6);
    svgNode(svg, 'text', { x: 336, y: 179, class: 'dg-small dg-pop', style: '--i:6' }, 'matches a source');
    return figure;
  };

  builders['rag-vs-graphrag'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Similar chunks vs connected entities',
      alt: 'Left: a query retrieves three text chunks by vector similarity. Right: a small graph of five entities linked by relations such as relates and uses, which retrieval can follow.',
      caption: 'GraphRAG is a form of RAG that also uses relationships between entities, not a replacement for it. Building and maintaining the graph adds cost, and which approach helps depends on the questions.',
      height: 232
    });
    svgNode(svg, 'text', { x: 121, y: 22, 'text-anchor': 'middle' }, 'RAG: similar chunks');
    svgNode(svg, 'text', { x: 359, y: 22, 'text-anchor': 'middle' }, 'GraphRAG: connected entities');
    box(svg, { x: 16, y: 98, w: 72, h: 40, label: 'Query', tone: 'blue', index: 0 });
    [0, 1, 2].forEach(i => {
      const y = 46 + i * 52;
      arrow(svg, { x1: 88, y1: 118, x2: 138, y2: y + 15, tone: 'blue', index: 1 + i });
      box(svg, { x: 142, y, w: 84, h: 30, label: `chunk ${i + 1}`, tone: 'blue', index: 2 + i });
    });
    svgNode(svg, 'text', { x: 121, y: 214, 'text-anchor': 'middle', class: 'dg-small' }, 'vector similarity');
    const n = [[300, 70], [400, 60], [350, 130], [280, 190], [430, 170]];
    [[0, 1, 0], [0, 2, 1], [1, 2, 2], [2, 3, 3], [2, 4, 4]].forEach(([a, b, i]) => {
      svgNode(svg, 'path', { d: `M${n[a][0]} ${n[a][1]}L${n[b][0]} ${n[b][1]}`, pathLength: 1, class: 'dg-stroke dg-draw dg-purple', style: `--i:${i + 2}` });
    });
    svgNode(svg, 'text', { x: 350, y: 48, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:7' }, 'relates');
    svgNode(svg, 'text', { x: 400, y: 138, class: 'dg-small dg-pop', style: '--i:7' }, 'uses');
    n.forEach(([cx, cy], i) => {
      const g = svgNode(svg, 'g', { class: 'dg-purple dg-pop', style: `--i:${i + 1}` });
      svgNode(g, 'circle', { cx, cy, r: 14, class: 'dg-dot' });
    });
    svgNode(svg, 'text', { x: 359, y: 224, 'text-anchor': 'middle', class: 'dg-small' }, 'follow relationships');
    return figure;
  };

  builders.reranking = ({ svgNode, makeFigure, box }) => {
    const { figure, svg } = makeFigure({
      title: 'Re-score the shortlist',
      alt: 'Four candidates c1 to c4 come from retrieval in that order. A reranker scores each against the query and reorders them, moving c3 to the top. The scores are illustrative.',
      caption: 'A reranker reads the query together with each candidate and reorders the shortlist; this is usually more accurate but costs extra computation. The scores shown are illustrative.',
      height: 246
    });
    svgNode(svg, 'text', { x: 66, y: 24, 'text-anchor': 'middle' }, 'Retrieved order');
    svgNode(svg, 'text', { x: 414, y: 24, 'text-anchor': 'middle' }, 'By relevance');
    const order = [['c3', '0.92'], ['c1', '0.71'], ['c2', '0.55'], ['c4', '0.30']];
    const from = { c1: 0, c2: 1, c3: 2, c4: 3 };
    for (let i = 0; i < 4; i++) box(svg, { x: 16, y: 40 + i * 48, w: 100, h: 36, label: `c${i + 1}`, tone: 'blue', index: i });
    order.forEach(([id, score], to) => {
      const top = id === 'c3';
      svgNode(svg, 'path', {
        d: `M118 ${58 + from[id] * 48}L362 ${58 + to * 48}`, pathLength: 1,
        class: `dg-stroke dg-draw dg-${top ? 'orange' : 'blue'}`, style: `--i:${4 + to};stroke-width:${top ? 3.5 : 1.6}`
      });
      box(svg, { x: 364, y: 40 + to * 48, w: 100, h: 36, label: `${id}  ${score}`, tone: top ? 'orange' : 'blue', index: 6 + to, solid: top });
    });
    svgNode(svg, 'text', { x: 240, y: 238, 'text-anchor': 'middle', class: 'dg-small' }, 'scores are illustrative');
    return figure;
  };

  builders['vector-databases'] = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'Find the nearest vectors',
      alt: 'A 2D cloud of twelve stored points and a purple query point. Lines connect the query to its three nearest neighbors, which are returned as results.',
      caption: 'A vector database returns stored embeddings nearest to the query. Approximate nearest-neighbor search trades a little recall for speed, and nearby vectors are similar, not necessarily correct.',
      height: 214
    });
    const q = [240, 100];
    const pts = [[60, 40], [120, 150], [90, 90], [150, 50], [200, 70], [275, 125], [228, 138], [330, 50], [380, 120], [420, 60], [350, 160], [440, 150]];
    const near = [4, 5, 6];
    pts.forEach(([cx, cy], i) => {
      const hit = near.includes(i);
      const g = svgNode(svg, 'g', { class: `dg-${hit ? 'purple' : 'blue'} dg-pop`, style: `--i:${i % 6}` });
      svgNode(g, 'circle', { cx, cy, r: hit ? 7 : 5, class: 'dg-dot' });
    });
    near.forEach((p, i) => {
      svgNode(svg, 'path', { d: `M${q[0]} ${q[1]}L${pts[p][0]} ${pts[p][1]}`, pathLength: 1, class: 'dg-stroke dg-draw dg-purple', style: `--i:${6 + i};stroke-width:1.6` });
    });
    const query = svgNode(svg, 'g', { class: 'dg-purple dg-pop', style: '--i:5' });
    svgNode(query, 'circle', { cx: q[0], cy: q[1], r: 14, class: 'dg-stroke dg-pulse' });
    svgNode(query, 'circle', { cx: q[0], cy: q[1], r: 6, class: 'dg-dot' });
    svgNode(svg, 'text', { x: 240, y: 76, 'text-anchor': 'middle', class: 'dg-small' }, 'query');
    svgNode(svg, 'text', { x: 240, y: 200, 'text-anchor': 'middle', class: 'dg-small' }, '3 nearest neighbors returned');
    return figure;
  };

  builders['tool-calling'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'The model asks, the application acts',
      alt: 'The model sends a request with a tool name and arguments to the tool, the application runs the tool, and the result returns to the model. The application executes the tool, not the model.',
      caption: 'The model only requests a call with a name and arguments; your application validates and runs it, then returns the result. A requested call is not evidence that it ran.',
      height: 220
    });
    box(svg, { x: 20, y: 78, w: 110, h: 60, label: 'Model', tone: 'purple', index: 0, solid: true });
    box(svg, { x: 350, y: 78, w: 110, h: 60, label: 'Tool', tone: 'orange', index: 1 });
    arrow(svg, { x1: 132, y1: 94, x2: 348, y2: 94, tone: 'purple', index: 2 });
    svgNode(svg, 'text', { x: 240, y: 82, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:3' }, 'request: name + arguments');
    arrow(svg, { x1: 348, y1: 124, x2: 132, y2: 124, tone: 'orange', index: 3 });
    svgNode(svg, 'text', { x: 240, y: 150, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:4' }, 'result');
    svgNode(svg, 'text', { x: 405, y: 164, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:4' }, 'run by your app');
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-purple dg-travel', style: "offset-path:path('M132 94H348V124H132');animation-duration:4s" });
    svgNode(svg, 'text', { x: 240, y: 204, 'text-anchor': 'middle', class: 'dg-small' }, 'the application executes the tool, not the model');
    return figure;
  };

  builders.chunking = ({ svgNode, makeFigure, box }) => {
    const { figure, svg } = makeFigure({
      title: 'Split a document into overlapping chunks',
      alt: 'A long document bar is split into four chunks. Neighboring chunks share a small overlap, highlighted and labelled overlap, so a sentence cut at a boundary still appears whole in one chunk.',
      caption: 'Chunks are the units a retrieval system stores and returns. A small overlap keeps boundary context; sizes and overlap are tunable, and too much overlap duplicates text.',
      height: 206
    });
    box(svg, { x: 20, y: 20, w: 440, h: 30, label: 'long document', tone: 'blue', index: 0 });
    for (let i = 0; i < 4; i++) {
      const g = svgNode(svg, 'g', { class: 'dg-drift', style: `--i:${i + 1};--dx:0px;--dy:-64px` });
      box(g, { x: 20 + i * 105, y: i % 2 ? 124 : 80, w: 125, h: 34, label: `chunk ${i + 1}`, tone: 'teal', index: 3 });
    }
    for (let i = 1; i < 4; i++) {
      const x = 20 + i * 105;
      const g = svgNode(svg, 'g', { class: 'dg-orange dg-pop', style: `--i:${6 + i}` });
      svgNode(g, 'rect', { x, y: 74, width: 20, height: 90, rx: 4, style: 'fill:var(--tone);fill-opacity:.35;stroke:var(--tone);stroke-width:1.5' });
      svgNode(g, 'text', { x: x + 10, y: 188, 'text-anchor': 'middle', class: 'dg-small' }, 'overlap');
    }
    return figure;
  };

  builders['hybrid-retrieval'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Two searches, one fused list',
      alt: 'A query goes to a keyword lane using BM25 and a vector lane. Each returns its own ranked list, and a fuse step merges the two lists into one.',
      caption: 'Keyword search catches exact terms and codes; vector search catches similar meaning. Fusing their ranked lists can improve coverage. Rankings shown are illustrative and fusion methods vary.',
      height: 214
    });
    box(svg, { x: 12, y: 98, w: 70, label: 'Query', tone: 'blue', index: 0 });
    const lanes = [['keyword (BM25)', 40, 'blue', ['d1', 'd3', 'd2']], ['vector', 160, 'teal', ['d2', 'd1', 'd4']]];
    lanes.forEach(([label, y, tone, ids], li) => {
      const cy = y + 20;
      arrow(svg, { x1: 82, y1: li ? 130 : 110, x2: 106, y2: cy + (li ? -6 : 6), tone, index: 1 });
      box(svg, { x: 108, y, w: 124, h: 40, label, tone, index: 2 });
      ids.forEach((id, k) => box(svg, { x: 244 + k * 40, y: cy - 14, w: 34, h: 28, label: id, tone, index: 3 + k }));
      arrow(svg, { x1: 366, y1: cy, x2: 386, y2: cy + (li ? -22 : 22), tone, index: 6 });
    });
    box(svg, { x: 388, y: 98, w: 80, label: 'fuse', tone: 'orange', index: 7, solid: true });
    svgNode(svg, 'text', { x: 428, y: 162, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:8' }, 'one merged list');
    svgNode(svg, 'text', { x: 428, y: 182, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:8' }, 'd1 d2 d3 d4');
    return figure;
  };

  builders['react-agent-loop'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Think, act, observe, repeat',
      alt: 'A loop of three boxes: think, act with a tool, observe the result. The loop returns to think until a stop condition sends it to the final answer; a step budget also stops it.',
      caption: 'The model decides, the runtime executes, and the result feeds the next decision. Stop conditions and budgets keep the loop bounded. Step counts are illustrative.',
      height: 214
    });
    box(svg, { x: 12, y: 30, w: 100, label: 'think', tone: 'blue', index: 0 });
    box(svg, { x: 190, y: 30, w: 100, label: 'act (tool)', tone: 'teal', index: 2 });
    box(svg, { x: 190, y: 120, w: 100, label: 'observe', tone: 'orange', index: 4 });
    arrow(svg, { x1: 112, y1: 50, x2: 188, y2: 50, tone: 'teal', index: 1 });
    arrow(svg, { x1: 240, y1: 70, x2: 240, y2: 118, tone: 'orange', index: 3 });
    arrow(svg, { x1: 188, y1: 140, x2: 62, y2: 72, tone: 'blue', index: 5 });
    box(svg, { x: 360, y: 30, w: 108, label: 'final answer', tone: 'blue', index: 6, solid: true });
    arrow(svg, { x1: 290, y1: 50, x2: 358, y2: 50, tone: 'blue', index: 6 });
    svgNode(svg, 'text', { x: 324, y: 42, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:7' }, 'done?');
    svgNode(svg, 'text', { x: 414, y: 142, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:7' }, 'budget: max 8 steps');
    svgNode(svg, 'text', { x: 414, y: 162, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:7' }, 'then stop and report');
    return figure;
  };

  builders['hnsw'] = ({ svgNode, makeFigure, box }) => {
    const { figure, svg } = makeFigure({
      title: 'Hop down the layers toward the query',
      alt: 'Three layers of a graph, sparse at the top and dense at the bottom. A search path enters at the top, hops toward the query, drops a layer, and ends at the nearest vectors on the bottom layer.',
      caption: 'Search starts on a sparse layer, makes long hops, then refines on denser layers. It is approximate: it may miss the true nearest neighbour. Positions are illustrative.',
      height: 214
    });
    const layers = [['layer 2 (sparse)', 20, [60, 200, 380]], ['layer 1', 80, [40, 120, 220, 300, 400]], ['layer 0 (all vectors)', 140, [30, 90, 150, 210, 270, 330, 390, 440]]];
    layers.forEach(([label, y, xs], li) => {
      svgNode(svg, 'text', { x: 10, y: y - 6, class: 'dg-small dg-pop', style: '--i:' + li }, label);
      xs.forEach((x, k) => svgNode(svg, 'circle', { cx: x, cy: y + 14, r: 6, class: 'dg-pop', style: 'fill:var(--tone);fill-opacity:.35;stroke:var(--tone);stroke-width:1.5;--i:' + (li * 2 + (k % 2)) }));
    });
    svgNode(svg, 'path', { d: 'M60 34L200 34L220 94L270 154L330 154', class: 'dg-draw', style: 'fill:none;stroke:var(--tone);stroke-width:2.5;--i:4' });
    svgNode(svg, 'text', { x: 340, y: 190, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:6' }, 'nearest neighbours found');
    return figure;
  };

  builders['reciprocal-rank-fusion'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Fuse ranks, not scores',
      alt: 'Two ranked lists, keyword and vector, each give document A a rank. The formula 1 over 60 plus rank is added for each list, and document A has the highest total, so it is first in the fused list.',
      caption: 'Each list contributes 1/(60 + rank) per document; totals decide the fused order. Documents ranked well by both retrievers rise. Numbers are illustrative.',
      height: 214
    });
    box(svg, { x: 12, y: 30, w: 110, label: 'keyword: B, A, C', tone: 'blue', index: 0 });
    box(svg, { x: 12, y: 120, w: 110, label: 'vector: D, A, B', tone: 'teal', index: 1 });
    arrow(svg, { x1: 122, y1: 50, x2: 176, y2: 92, tone: 'blue', index: 2 });
    arrow(svg, { x1: 122, y1: 140, x2: 176, y2: 112, tone: 'teal', index: 2 });
    box(svg, { x: 178, y: 80, w: 130, label: 'sum 1/(60+rank)', tone: 'orange', index: 3, solid: true });
    arrow(svg, { x1: 308, y1: 100, x2: 340, y2: 100, tone: 'orange', index: 4 });
    ['1. A  (.0325)', '2. B  (.0323)', '3. D  (.0164)', '4. C  (.0159)'].forEach((t, k) => svgNode(svg, 'text', { x: 346, y: 70 + k * 22, class: 'dg-small dg-pop', style: '--i:' + (5 + k) }, t));
    return figure;
  };

  builders['human-in-the-loop'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Pause before the risky step',
      alt: 'An agent drafts an action and reaches an approval gate. A person approves, edits, or rejects. Approve and edit continue to execution; reject goes to a handled fallback. The state is saved while waiting.',
      caption: 'The gate shows the exact action. Approve or edit resumes execution; rejection is a handled path, not an error. Workflow state is saved while waiting.',
      height: 214
    });
    box(svg, { x: 12, y: 86, w: 90, label: 'draft action', tone: 'blue', index: 0 });
    arrow(svg, { x1: 102, y1: 106, x2: 140, y2: 106, tone: 'blue', index: 1 });
    box(svg, { x: 142, y: 86, w: 100, label: 'approval gate', tone: 'orange', index: 2, solid: true });
    [['approve / edit', 30, 'teal', 'execute'], ['reject', 150, 'blue', 'fallback']].forEach(([lab, y, tone, out], i) => {
      arrow(svg, { x1: 242, y1: 106, x2: 280, y2: y + 20, tone, index: 3 });
      box(svg, { x: 282, y, w: 90, h: 40, label: lab, tone, index: 4 });
      arrow(svg, { x1: 372, y1: y + 20, x2: 398, y2: y + 20, tone, index: 5 });
      box(svg, { x: 400, y, w: 70, h: 40, label: out, tone, index: 6 });
    });
    svgNode(svg, 'text', { x: 192, y: 138, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:7' }, 'state saved');
    return figure;
  };

  builders['golden-datasets'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'A regression gate before release',
      alt: 'A change goes through a golden dataset run. Scores are compared to the baseline by slice. If no slice drops below threshold the change ships; otherwise it is blocked.',
      caption: 'Compare each slice with the baseline, not just the overall score. A slice that drops, such as refunds, blocks the release. Numbers are illustrative.',
      height: 214
    });
    box(svg, { x: 12, y: 86, w: 80, label: 'change', tone: 'blue', index: 0 });
    arrow(svg, { x1: 92, y1: 106, x2: 118, y2: 106, tone: 'blue', index: 1 });
    box(svg, { x: 120, y: 86, w: 110, label: 'golden set run', tone: 'teal', index: 2 });
    arrow(svg, { x1: 230, y1: 106, x2: 256, y2: 106, tone: 'teal', index: 3 });
    box(svg, { x: 258, y: 86, w: 100, label: 'vs. baseline', tone: 'orange', index: 4, solid: true });
    arrow(svg, { x1: 358, y1: 96, x2: 386, y2: 52, tone: 'teal', index: 5 });
    arrow(svg, { x1: 358, y1: 116, x2: 386, y2: 160, tone: 'blue', index: 5 });
    box(svg, { x: 388, y: 32, w: 82, h: 40, label: 'ship', tone: 'teal', index: 6 });
    box(svg, { x: 388, y: 140, w: 82, h: 40, label: 'blocked', tone: 'blue', index: 6 });
    svgNode(svg, 'text', { x: 308, y: 190, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:7' }, 'refunds slice 95% to 80%');
    return figure;
  };

  // Highlight ring that cycles through steps (total is 3 or 4); step 0 starts first.
  function ring(svg, { x, y, w, h = 44, step, total, tone }) {
    return svgNode(svg, 'rect', { x: x - 4, y: y - 4, width: w + 8, height: h + 8, rx: 13, class: `dg-ring dg-ring${total} dg-${tone}`, style: `--s:${step}` });
  }
  const note = (svg, x, y, text, i) => svgNode(svg, 'text', { x, y, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: `--i:${i}` }, text);

  builders.training = ({ svgNode, makeFigure, box, arrow, ring }) => {
    const { figure, svg } = makeFigure({
      title: 'One step, repeated thousands of times',
      alt: 'Four steps in a loop: forward pass, loss, backward pass, update. The loop repeats and the loss curve falls over many steps.',
      caption: 'Each step predicts, scores the miss, finds which weights caused it, and nudges them. Repetition over many batches is what turns a random network into a useful one. The loss curve is illustrative.',
      height: 220
    });
    const steps = [['Forward', 'blue'], ['Loss', 'orange'], ['Backward', 'purple'], ['Update', 'teal']];
    steps.forEach(([label, tone], i) => {
      box(svg, { x: 12 + i * 120, y: 24, w: 96, label, tone, index: i });
      ring(svg, { x: 12 + i * 120, y: 24, w: 96, step: i, total: 4, tone });
      if (i < 3) arrow(svg, { x1: 108 + i * 120, y1: 46, x2: 130 + i * 120, y2: 46, tone, index: i + 1 });
    });
    svgNode(svgNode(svg, 'g', { class: 'dg-teal dg-pop', style: '--i:5' }), 'path', { d: 'M420 72V100H60V76', class: 'dg-dash dg-flow' });
    note(svg, 240, 94, 'repeat with the next batch', 5);
    svgNode(svg, 'path', { d: 'M40 128C120 132 160 162 240 172S380 182 450 184', class: 'dg-stroke dg-blue dg-draw', pathLength: 1, style: '--i:6' });
    svgNode(svg, 'line', { x1: 40, y1: 192, x2: 450, y2: 192, stroke: 'var(--line)', 'stroke-width': 2 });
    note(svg, 245, 210, 'training steps →', 6);
    svgNode(svg, 'text', { x: 40, y: 124, class: 'dg-small dg-pop', style: '--i:6' }, 'loss');
    return figure;
  };

  builders.backpropagation = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Forward to get the loss, backward to get the blame',
      alt: 'With x=2 and w=1 the prediction is 2 and the loss is 1 against target 3. Going backward gives dL/dw of minus 4, so the optimizer moves w from 1 to 1.4.',
      caption: 'The forward pass produces the loss; the backward pass reuses it to find how the loss changes with w. The optimizer, a separate step, then uses that gradient. Numbers match the worked example with learning rate 0.1.',
      height: 214
    });
    box(svg, { x: 12, y: 20, w: 120, label: 'w=1 · x=2', tone: 'blue', index: 0 });
    box(svg, { x: 170, y: 20, w: 120, label: 'y = 2', tone: 'blue', index: 1 });
    box(svg, { x: 330, y: 20, w: 138, label: 'loss = 1 (t=3)', tone: 'orange', index: 2 });
    arrow(svg, { x1: 132, y1: 42, x2: 168, y2: 42, tone: 'blue', index: 1 });
    arrow(svg, { x1: 290, y1: 42, x2: 328, y2: 42, tone: 'orange', index: 2 });
    note(svg, 240, 84, 'forward →', 3);
    svgNode(svgNode(svg, 'g', { class: 'dg-purple dg-pop', style: '--i:4' }), 'path', { d: 'M400 112H72', class: 'dg-dash dg-flow' });
    note(svg, 240, 104, '← backward: chain rule', 4);
    box(svg, { x: 12, y: 140, w: 150, label: 'dL/dw = −4', tone: 'purple', index: 5 });
    arrow(svg, { x1: 162, y1: 162, x2: 218, y2: 162, tone: 'teal', index: 6 });
    box(svg, { x: 220, y: 140, w: 248, label: 'optimizer: w 1 → 1.4', tone: 'teal', index: 7, solid: true });
    note(svg, 344, 204, 'new loss ≈ 0.04', 8);
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-blue dg-travel', style: "offset-path:path('M72 42H315')" });
    return figure;
  };

  builders['prefill-and-decode'] = ({ svgNode, makeFigure, box }) => {
    const { figure, svg } = makeFigure({
      title: 'A request through time',
      alt: 'A request waits in a queue, then prefill processes the whole prompt at once, the first token arrives, and decode produces later tokens one at a time.',
      caption: 'Prefill reads the whole prompt in parallel and ends at the first token; decode then emits one token per step. Time to first token includes queueing and prefill. Widths are illustrative.',
      height: 180
    });
    box(svg, { x: 12, y: 30, w: 58, label: 'queue', tone: 'purple', index: 0 });
    box(svg, { x: 76, y: 30, w: 150, label: 'prefill: all at once', tone: 'orange', index: 1 });
    ['t1', 't2', 't3', 't4', 't5'].forEach((t, i) => box(svg, { x: 240 + i * 46, y: 30, w: 40, label: t, tone: 'teal', index: 3 + i * 1.5, solid: i === 0 }));
    svgNode(svg, 'path', { d: 'M12 90V102H226V90', class: 'dg-stroke dg-orange dg-draw', pathLength: 1, style: '--i:2' });
    note(svg, 119, 126, 'time to first token', 2);
    svgNode(svg, 'path', { d: 'M240 90V102H466V90', class: 'dg-stroke dg-teal dg-draw', pathLength: 1, style: '--i:8' });
    note(svg, 353, 126, 'decode: one token per step', 8);
    note(svg, 353, 148, 'gaps between tokens = inter-token latency', 9);
    return figure;
  };

  builders.mcp = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'One protocol between the app and its tools',
      alt: 'A host application contains an MCP client. The client exchanges protocol messages with an MCP server, which exposes tools, resources, and prompts.',
      caption: 'The host owns the conversation and the model; the client speaks the protocol; the server exposes capabilities. Any compatible client can use any compatible server. Arrow labels are simplified.',
      height: 196
    });
    box(svg, { x: 12, y: 76, w: 100, label: 'Host app', tone: 'blue', index: 0 });
    box(svg, { x: 144, y: 76, w: 96, label: 'MCP client', tone: 'teal', index: 1 });
    box(svg, { x: 272, y: 76, w: 96, label: 'MCP server', tone: 'orange', index: 2, solid: true });
    arrow(svg, { x1: 112, y1: 98, x2: 142, y2: 98, tone: 'blue', index: 1 });
    arrow(svg, { x1: 240, y1: 98, x2: 270, y2: 98, tone: 'teal', index: 2 });
    ['tools', 'resources', 'prompts'].forEach((label, i) => {
      box(svg, { x: 394, y: 24 + i * 52, w: 78, h: 38, label, tone: 'orange', index: 3 + i });
      arrow(svg, { x1: 368, y1: 98, x2: 392, y2: 43 + i * 52, tone: 'orange', index: 3 + i });
    });
    note(svg, 200, 160, 'requests and results as protocol messages', 6);
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-teal dg-travel', style: "offset-path:path('M62 98H262')" });
    return figure;
  };

  builders['precision-recall'] = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'Same hits, two denominators',
      alt: 'Of 20 alerts, 15 were real incidents, so precision is 75 percent. Of 30 real incidents, 15 were caught, so recall is 50 percent.',
      caption: 'Precision asks how many alerts were right; recall asks how many real incidents were caught. Raising one often lowers the other, so choose by which mistake costs more. Counts are illustrative.',
      height: 250
    });
    [[175, 'dg-blue', 'alerts (20)', 50, 125], [265, 'dg-orange', 'real incidents (30)', 70, 335]].forEach(([cx, tone, label, r, lx], i) => {
      const g = svgNode(svg, 'g', { class: `${tone} dg-pop`, style: `--i:${i}` });
      svgNode(g, 'circle', { cx, cy: 100, r, class: 'dg-fill', style: 'fill-opacity:.2;stroke:var(--tone);stroke-width:2' });
      svgNode(svg, 'text', { x: lx, y: 16, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: `--i:${i + 1}` }, label);
    });
    svgNode(svg, 'text', { x: 210, y: 106, 'text-anchor': 'middle', class: 'dg-pop', style: '--i:2' }, '15');
    svgNode(svg, 'text', { x: 153, y: 106, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:3' }, '5 false');
    svgNode(svg, 'text', { x: 292, y: 106, 'text-anchor': 'middle', class: 'dg-small dg-pop', style: '--i:3' }, '15 missed');
    [['precision', 75, 'dg-blue', 188], ['recall', 50, 'dg-orange', 222]].forEach(([name, pct, tone, y], i) => {
      svgNode(svg, 'text', { x: 12, y: y + 11, class: 'dg-pop', style: `--i:${4 + i}` }, name);
      svgNode(svg, 'rect', { x: 100, y, width: 300, height: 14, rx: 7, fill: 'var(--line)', opacity: 0.5 });
      const g = svgNode(svg, 'g', { class: tone });
      svgNode(g, 'rect', { x: 100, y, width: 3 * pct, height: 14, rx: 7, class: 'dg-fill dg-growx', style: `--i:${4 + i}` });
      svgNode(svg, 'text', { x: 412, y: y + 12, class: 'dg-pop', style: `--i:${6 + i}` }, pct + '%');
    });
    return figure;
  };

  builders.grounding = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'A citation still needs a check',
      alt: 'Evidence is retrieved, the model writes claims tied to sources, and a verification step keeps supported claims and flags one whose source is outdated.',
      caption: 'A real source can still be irrelevant or stale, so verification checks support, freshness, and scope. Unsupported claims are corrected, qualified, or dropped. The flagged claim is illustrative.',
      height: 200
    });
    box(svg, { x: 12, y: 30, w: 100, label: 'Evidence', tone: 'blue', index: 0 });
    box(svg, { x: 190, y: 30, w: 100, label: 'Claims', tone: 'teal', index: 2 });
    box(svg, { x: 368, y: 30, w: 100, label: 'Verify', tone: 'orange', index: 4, solid: true });
    arrow(svg, { x1: 112, y1: 52, x2: 188, y2: 52, tone: 'blue', index: 1 });
    arrow(svg, { x1: 290, y1: 52, x2: 366, y2: 52, tone: 'teal', index: 3 });
    note(svg, 240, 20, 'each claim carries a source ID', 3);
    arrow(svg, { x1: 400, y1: 74, x2: 350, y2: 120, tone: 'teal', index: 5 });
    arrow(svg, { x1: 436, y1: 74, x2: 436, y2: 120, tone: 'orange', index: 5 });
    box(svg, { x: 290, y: 122, w: 100, h: 40, label: 'supported ✓', tone: 'teal', index: 6 });
    box(svg, { x: 400, y: 122, w: 76, h: 40, label: 'flagged', tone: 'orange', index: 6, solid: true });
    note(svg, 420, 184, 'source is out of date', 7);
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-orange dg-travel', style: "offset-path:path('M62 52H418')" });
    return figure;
  };

  builders.caching = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Reuse only when the key matches',
      alt: 'A request is looked up by a key made of input, version, and access scope. A hit returns the stored result; a miss computes the result and stores it.',
      caption: 'The key must include everything that changes the answer, including versions and who may see it. A hit skips the work; a miss pays for it once and stores it for next time.',
      height: 210
    });
    box(svg, { x: 12, y: 84, w: 80, label: 'request', tone: 'blue', index: 0 });
    arrow(svg, { x1: 92, y1: 106, x2: 118, y2: 106, tone: 'blue', index: 1 });
    box(svg, { x: 120, y: 84, w: 110, label: 'key lookup', tone: 'purple', index: 2 });
    note(svg, 175, 148, 'input · version · access', 3);
    arrow(svg, { x1: 230, y1: 94, x2: 276, y2: 52, tone: 'teal', index: 4 });
    arrow(svg, { x1: 230, y1: 118, x2: 276, y2: 160, tone: 'orange', index: 4 });
    box(svg, { x: 278, y: 30, w: 190, h: 44, label: 'hit: return stored result', tone: 'teal', index: 5, solid: true });
    box(svg, { x: 278, y: 138, w: 110, h: 44, label: 'miss: run it', tone: 'orange', index: 5 });
    arrow(svg, { x1: 388, y1: 160, x2: 410, y2: 160, tone: 'orange', index: 6 });
    box(svg, { x: 412, y: 138, w: 56, h: 44, label: 'store', tone: 'orange', index: 6 });
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-teal dg-travel', style: "offset-path:path('M52 106H175L262 60')" });
    return figure;
  };

  builders['fine-tuning-types'] = ({ svgNode, makeFigure, box }) => {
    const { figure, svg } = makeFigure({
      title: 'Pick one from each row',
      alt: 'Two independent choices: an objective, either supervised examples or preferences, and an update method, either full tuning or LoRA adapters. Any pairing works, such as SFT with LoRA.',
      caption: 'What to learn and what to change are separate decisions, not sequential steps. SFT + LoRA is one common pairing; the highlighted link cycles through the four valid combinations.',
      height: 200
    });
    note(svg, 240, 16, 'Objective: what to learn', 0);
    box(svg, { x: 40, y: 26, w: 170, label: 'SFT', tone: 'blue', index: 1 });
    box(svg, { x: 270, y: 26, w: 170, label: 'Preferences / rewards', tone: 'blue', index: 2 });
    box(svg, { x: 40, y: 128, w: 170, label: 'Full tuning', tone: 'orange', index: 4 });
    box(svg, { x: 270, y: 128, w: 170, label: 'LoRA adapters', tone: 'orange', index: 5 });
    [[125, 125], [125, 355], [355, 355], [355, 125]].forEach(([from, to], i) => {
      svgNode(svg, 'path', { d: `M${from} 74L${to} 126`, class: 'dg-stroke dg-purple dg-ring dg-ring4', style: `--s:${i}` });
    });
    note(svg, 240, 192, 'top row: what to learn · bottom row: what changes', 6);
    return figure;
  };

  builders['llm-as-a-judge'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'A judge scores the answer, then humans check the judge',
      alt: 'A candidate answer, a rubric, and source evidence feed a model judge. The judge outputs a structured grade with a reason. A sample of grades is compared with human labels to calibrate the judge.',
      caption: 'The judge sees the answer, the rubric, and the evidence, and returns a structured grade. Its scores are only trustworthy after comparison with human labels on a sample. Layout is illustrative.',
      height: 214
    });
    box(svg, { x: 12, y: 14, w: 110, h: 38, label: 'Answer', tone: 'blue', index: 0 });
    box(svg, { x: 12, y: 66, w: 110, h: 38, label: 'Rubric', tone: 'purple', index: 1 });
    box(svg, { x: 12, y: 118, w: 110, h: 38, label: 'Evidence', tone: 'teal', index: 2 });
    [33, 85, 137].forEach((y, i) => arrow(svg, { x1: 122, y1: y, x2: 176, y2: 85, tone: ['blue', 'purple', 'teal'][i], index: 3 }));
    box(svg, { x: 178, y: 62, w: 110, h: 46, label: 'Judge', tone: 'orange', index: 4, solid: true });
    arrow(svg, { x1: 288, y1: 85, x2: 330, y2: 85, tone: 'orange', index: 5 });
    box(svg, { x: 332, y: 62, w: 136, h: 46, label: 'Grade + reason', tone: 'orange', index: 6 });
    svgNode(svg, 'path', { d: 'M400 108V170H233V112', class: 'dg-dash dg-flow dg-teal dg-pop', style: '--i:8' });
    box(svg, { x: 290, y: 150, w: 110, h: 38, label: 'Human labels', tone: 'teal', index: 7 });
    note(svg, 240, 206, 'compare on a sample, then adjust the rubric', 8);
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-orange dg-travel', style: "offset-path:path('M67 33L233 85H400')" });
    return figure;
  };

  builders['interaction-as-a-judge'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Play it first, then grade the session',
      alt: 'A running app is played by a computer-use agent, which records an interaction trace of screenshots, actions, and reasoning. A judge or reward model scores the trace as a preference or a requirement check. Three agent styles trade cost for reactivity.',
      caption: 'The agent records what happened, and the judge grades that record instead of only code or a screenshot. Iterative agents react but cost more; one-shot and heuristic agents are cheaper but less adaptive. Layout is illustrative.',
      height: 214
    });
    box(svg, { x: 12, y: 30, w: 100, label: 'Running app', tone: 'blue', index: 0 });
    arrow(svg, { x1: 112, y1: 52, x2: 138, y2: 52, tone: 'blue', index: 1 });
    box(svg, { x: 140, y: 30, w: 100, label: 'Agent plays', tone: 'teal', index: 2 });
    arrow(svg, { x1: 240, y1: 52, x2: 266, y2: 52, tone: 'teal', index: 3 });
    box(svg, { x: 268, y: 30, w: 90, label: 'Trace', tone: 'purple', index: 4 });
    arrow(svg, { x1: 358, y1: 52, x2: 380, y2: 52, tone: 'purple', index: 5 });
    box(svg, { x: 382, y: 30, w: 86, label: 'Judge', tone: 'orange', index: 6, solid: true });
    svgNode(svg, 'path', { d: 'M190 74V92H62V76', class: 'dg-dash dg-flow dg-teal dg-pop', style: '--i:7' });
    note(svg, 126, 108, 'act, observe, repeat', 7);
    note(svg, 313, 82, 'screenshots · actions · reasoning', 5);
    note(svg, 425, 82, 'preference or check', 7);
    ['Iterative: reacts each step', 'One-shot: plans up front', 'Heuristic: random, nearly free'].forEach((label, i) => {
      box(svg, { x: 12 + i * 155, y: 138, w: 146, h: 40, label, tone: ['teal', 'blue', 'orange'][i], index: 8 + i });
    });
    note(svg, 240, 202, 'cost falls left to right; so does adaptivity', 11);
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-orange dg-travel', style: "offset-path:path('M62 52H425')" });
    return figure;
  };

  builders['tool-based-escalation'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'A small model asks an expert, then resumes',
      alt: 'A small model runs the task loop. When stuck it calls a consult tool with a targeted question. A frontier model returns a short answer and the small model resumes the task.',
      caption: 'The small model keeps control of the task. The expert is just a tool that answers one question. Cap how often it can be called. Layout is illustrative.',
      height: 190
    });
    box(svg, { x: 14, y: 62, w: 130, h: 56, label: 'Small model', tone: 'blue', index: 0, solid: true });
    box(svg, { x: 336, y: 62, w: 130, h: 56, label: 'Frontier expert', tone: 'purple', index: 1, solid: true });
    arrow(svg, { x1: 146, y1: 78, x2: 334, y2: 78, tone: 'orange', index: 2 });
    arrow(svg, { x1: 334, y1: 104, x2: 146, y2: 104, tone: 'teal', index: 3 });
    svgNode(svg, 'text', { x: 240, y: 68, 'text-anchor': 'middle', class: 'dg-small' }, 'consult_architect(question)');
    svgNode(svg, 'text', { x: 240, y: 124, 'text-anchor': 'middle', class: 'dg-small' }, 'short answer');
    svgNode(svg, 'text', { x: 80, y: 148, 'text-anchor': 'middle', class: 'dg-small' }, 'resumes the task');
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-orange dg-travel', style: "offset-path:path('M146 78H334')" });
    return figure;
  };

  builders['confidence-cascading'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Try the cheap model, escalate only on failure',
      alt: 'A small model answers first. A check looks at a validator result or confidence. If it passes, the answer is returned. If it fails, the request is retried with a stronger model, whose answer is returned.',
      caption: 'Most requests stop at the first tier. Failed attempts still cost time, so measure how often the cascade escalates. Layout is illustrative.',
      height: 200
    });
    box(svg, { x: 10, y: 40, w: 110, h: 46, label: 'Small model', tone: 'blue', index: 0 });
    box(svg, { x: 170, y: 40, w: 120, h: 46, label: 'Check', tone: 'orange', index: 1, solid: true });
    box(svg, { x: 350, y: 40, w: 120, h: 46, label: 'Return answer', tone: 'teal', index: 2 });
    box(svg, { x: 170, y: 126, w: 120, h: 46, label: 'Stronger model', tone: 'purple', index: 3 });
    arrow(svg, { x1: 122, y1: 63, x2: 168, y2: 63, tone: 'blue', index: 3 });
    arrow(svg, { x1: 292, y1: 63, x2: 348, y2: 63, tone: 'teal', index: 4 });
    arrow(svg, { x1: 230, y1: 88, x2: 230, y2: 124, tone: 'orange', index: 5 });
    arrow(svg, { x1: 292, y1: 149, x2: 410, y2: 88, tone: 'purple', index: 6 });
    svgNode(svg, 'text', { x: 320, y: 34, 'text-anchor': 'middle', class: 'dg-small' }, 'pass');
    svgNode(svg, 'text', { x: 262, y: 112, class: 'dg-small' }, 'fail');
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-teal dg-travel', style: "offset-path:path('M66 63H348')" });
    return figure;
  };

  builders['speculative-decoding'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Draft cheaply, verify in one pass',
      alt: 'A small draft model proposes four tokens. The large model checks all four in a single pass, accepts the first three and replaces the fourth with its own token.',
      caption: 'One large-model pass yields several tokens when the draft agrees. If the draft is often wrong, the speedup disappears. Layout is illustrative.',
      height: 200
    });
    svgNode(svg, 'text', { x: 14, y: 22, class: 'dg-small' }, 'Draft model proposes');
    ['the', 'cat', 'sat', 'down'].forEach((label, i) => box(svg, { x: 14 + i * 84, y: 30, w: 72, h: 38, label, tone: 'blue', index: i }));
    arrow(svg, { x1: 240, y1: 70, x2: 240, y2: 108, tone: 'purple', index: 4 });
    svgNode(svg, 'text', { x: 252, y: 94, class: 'dg-small' }, 'verify all at once');
    svgNode(svg, 'text', { x: 14, y: 126, class: 'dg-small' }, 'Large model result');
    ['the', 'cat', 'sat'].forEach((label, i) => box(svg, { x: 14 + i * 84, y: 134, w: 72, h: 38, label, tone: 'teal', index: 5 + i }));
    box(svg, { x: 266, y: 134, w: 72, h: 38, label: 'up', tone: 'orange', index: 8, solid: true });
    svgNode(svg, 'text', { x: 410, y: 158, 'text-anchor': 'middle', class: 'dg-small' }, '3 accepted, 1 fixed');
    return figure;
  };

  builders['best-of-n'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Sample several answers, keep the verified best',
      alt: 'One prompt produces three candidate answers in parallel. A verifier such as tests or a reward model scores them. The highest scoring candidate is returned.',
      caption: 'Cost grows with the number of candidates, so the gain depends on a trustworthy verifier. Layout is illustrative.',
      height: 190
    });
    box(svg, { x: 10, y: 74, w: 80, h: 42, label: 'Prompt', tone: 'blue', index: 0 });
    ['Candidate A', 'Candidate B', 'Candidate C'].forEach((label, i) => {
      const y = 22 + i * 56;
      box(svg, { x: 130, y, w: 100, h: 34, label, tone: 'purple', index: 1 + i });
      arrow(svg, { x1: 90, y1: 95, x2: 128, y2: y + 17, tone: 'blue', index: 1 });
      arrow(svg, { x1: 232, y1: y + 17, x2: 278, y2: 95, tone: 'purple', index: 4 });
    });
    box(svg, { x: 280, y: 72, w: 90, h: 46, label: 'Verifier', tone: 'orange', index: 5, solid: true });
    arrow(svg, { x1: 372, y1: 95, x2: 398, y2: 95, tone: 'teal', index: 6 });
    box(svg, { x: 400, y: 74, w: 70, h: 42, label: 'Best', tone: 'teal', index: 7 });
    svgNode(svg, 'text', { x: 325, y: 140, 'text-anchor': 'middle', class: 'dg-small' }, 'tests or reward model');
    return figure;
  };

  // Orchestration diagrams: small helpers keep each topology to a few lines.
  const labelAt = (svg, x, y, text, anchor = 'middle') => svgNode(svg, 'text', { x, y, 'text-anchor': anchor, class: 'dg-small' }, text);

  builders['predictive-routing'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Decide the model before any model runs',
      alt: 'A request goes to a lightweight router. Easy requests go to a small model and hard requests go to a frontier model. The router decides once, before generation.',
      caption: 'The router predicts difficulty from the request alone, so a misroute is silent. Keep a safe default route and monitor the split. Layout is illustrative.',
      height: 190
    });
    box(svg, { x: 10, y: 74, w: 90, h: 42, label: 'Request', tone: 'blue', index: 0 });
    arrow(svg, { x1: 100, y1: 95, x2: 138, y2: 95, tone: 'blue', index: 1 });
    box(svg, { x: 140, y: 68, w: 110, h: 54, label: 'Router', tone: 'orange', index: 2, solid: true });
    arrow(svg, { x1: 250, y1: 84, x2: 308, y2: 46, tone: 'teal', index: 3 });
    arrow(svg, { x1: 250, y1: 106, x2: 308, y2: 144, tone: 'purple', index: 3 });
    box(svg, { x: 310, y: 26, w: 160, h: 40, label: 'Small model', tone: 'teal', index: 4 });
    box(svg, { x: 310, y: 124, w: 160, h: 40, label: 'Frontier model', tone: 'purple', index: 4 });
    labelAt(svg, 292, 78, 'easy');
    labelAt(svg, 292, 124, 'hard');
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-orange dg-travel', style: "offset-path:path('M55 95H195L308 46')" });
    return figure;
  };

  builders['asymmetric-planner-executor'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Plan once with the strong model, execute many times cheaply',
      alt: 'A frontier planner writes a plan with three steps. Three small executor models each carry out one step, and their results come back to the planner for review.',
      caption: 'Planning is little, high-value reasoning; execution is many repetitive steps. Validate each step result and allow a limited number of re-plans. Layout is illustrative.',
      height: 200
    });
    box(svg, { x: 170, y: 14, w: 140, h: 46, label: 'Frontier planner', tone: 'purple', index: 0, solid: true });
    [20, 170, 320].forEach((x, i) => {
      arrow(svg, { x1: 240, y1: 62, x2: x + 70, y2: 108, tone: 'purple', index: 1 });
      box(svg, { x, y: 110, w: 140, h: 40, label: `Small executor ${i + 1}`, tone: 'blue', index: 2 + i });
    });
    labelAt(svg, 240, 84, 'plan: step 1, 2, 3');
    labelAt(svg, 240, 184, 'results return to the planner for review');
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-purple dg-travel', style: "offset-path:path('M240 60L90 110')" });
    return figure;
  };

  builders['prompt-chaining'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Each call hands its output to the next',
      alt: 'Four steps in a row: outline, draft, check, final. Each model call has a narrow job and passes its output to the next. A check between steps can stop the chain.',
      caption: 'The order is ordinary code, so it is predictable and easy to test. It trades latency for accuracy. Layout is illustrative.',
      height: 150
    });
    ['Outline', 'Draft', 'Check', 'Final'].forEach((label, i) => {
      box(svg, { x: 10 + i * 120, y: 50, w: 96, h: 46, label, tone: ['blue', 'purple', 'orange', 'teal'][i], index: i });
      if (i < 3) arrow(svg, { x1: 108 + i * 120, y1: 73, x2: 128 + i * 120, y2: 73, tone: 'blue', index: i + 1 });
    });
    labelAt(svg, 240, 128, 'fixed order, one narrow job per call');
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-blue dg-travel', style: "offset-path:path('M58 73H418')" });
    return figure;
  };

  builders['router-pattern'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Classify the input, then pick a path',
      alt: 'An input goes to a router that classifies it. Billing questions go to a retrieval path, bug reports go to a ticket path, and everything else, or low confidence, goes to a general path or a person.',
      caption: 'A closed set of routes plus a fallback. Log every decision and send low-confidence cases to the fallback. Layout is illustrative.',
      height: 200
    });
    box(svg, { x: 10, y: 78, w: 80, h: 42, label: 'Input', tone: 'blue', index: 0 });
    arrow(svg, { x1: 90, y1: 99, x2: 128, y2: 99, tone: 'blue', index: 1 });
    box(svg, { x: 130, y: 72, w: 100, h: 54, label: 'Router', tone: 'orange', index: 2, solid: true });
    [['Billing path', 20, 'teal'], ['Bug ticket path', 80, 'purple'], ['General / human', 140, 'blue']].forEach(([label, y, tone], i) => {
      arrow(svg, { x1: 230, y1: 99, x2: 298, y2: y + 20, tone, index: 3 });
      box(svg, { x: 300, y, w: 170, h: 40, label, tone, index: 4 + i });
    });
    labelAt(svg, 264, 184, 'fallback for unknown or low confidence', 'middle');
    return figure;
  };

  builders['parallelization-pattern'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Run independent calls at the same time',
      alt: 'A task is split into three independent branches that run in parallel: security, style, and tests. An aggregation step merges the findings or takes a vote.',
      caption: 'Sectioning splits a task to cut latency; voting repeats it to raise confidence. Cost grows with the number of branches. Layout is illustrative.',
      height: 190
    });
    box(svg, { x: 10, y: 74, w: 80, h: 42, label: 'Task', tone: 'blue', index: 0 });
    ['Security', 'Style', 'Tests'].forEach((label, i) => {
      const y = 22 + i * 56;
      arrow(svg, { x1: 90, y1: 95, x2: 148, y2: y + 17, tone: 'blue', index: 1 });
      box(svg, { x: 150, y, w: 110, h: 34, label, tone: 'purple', index: 2 });
      arrow(svg, { x1: 262, y1: y + 17, x2: 318, y2: 95, tone: 'purple', index: 3 });
    });
    box(svg, { x: 320, y: 70, w: 150, h: 50, label: 'Merge or vote', tone: 'orange', index: 4, solid: true });
    labelAt(svg, 205, 182, 'all branches start together');
    return figure;
  };

  builders['orchestrator-workers'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'The orchestrator splits work at run time',
      alt: 'An orchestrator model decides the subtasks while running, sends each to a worker, then collects the results and synthesizes one answer.',
      caption: 'Unlike parallelization, the subtasks are not fixed in advance; the orchestrator chooses them. Give workers only the context they need. Layout is illustrative.',
      height: 210
    });
    box(svg, { x: 170, y: 12, w: 140, h: 46, label: 'Orchestrator', tone: 'purple', index: 0, solid: true });
    [['Worker: module A', 20], ['Worker: module B', 170], ['Worker: module C', 320]].forEach(([label, x], i) => {
      arrow(svg, { x1: 225 + i * 15, y1: 60, x2: x + 55 + i * 10, y2: 118, tone: 'orange', index: 1 });
      box(svg, { x, y: 120, w: 140, h: 40, label, tone: 'blue', index: 2 + i });
    });
    labelAt(svg, 90, 90, 'subtasks chosen on the fly');
    labelAt(svg, 240, 190, 'results come back; the orchestrator merges and checks coverage');
    return figure;
  };

  builders['supervisor-architecture'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'One supervisor delegates, inspects, and retries',
      alt: 'A central supervisor sends tasks to a researcher, a coder, and a reviewer. Each returns output to the supervisor, which inspects it and can send a task back for another attempt.',
      caption: 'All traffic passes through the supervisor, which makes control easy to trace but creates a bottleneck. Layout is illustrative.',
      height: 210
    });
    box(svg, { x: 170, y: 14, w: 140, h: 48, label: 'Supervisor', tone: 'purple', index: 0, solid: true });
    [['Researcher', 20], ['Coder', 170], ['Reviewer', 320]].forEach(([label, x], i) => {
      arrow(svg, { x1: 215 + i * 25, y1: 64, x2: x + 50 + i * 20, y2: 124, tone: 'orange', index: 1 });
      arrow(svg, { x1: x + 90 + i * 20, y1: 124, x2: 265 + i * 25 - 10, y2: 64, tone: 'teal', index: 2 });
      box(svg, { x, y: 126, w: 140, h: 40, label, tone: 'blue', index: 3 + i });
    });
    labelAt(svg, 240, 196, 'delegate, inspect output, retry if needed');
    return figure;
  };

  builders['hierarchical-agents'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Supervisors manage sub-team supervisors',
      alt: 'A top manager delegates to two team leads. Each team lead manages two workers. Work flows down the tree and results flow back up.',
      caption: 'Each level sees a summary of the level below, so contexts stay small. More levels mean more latency and more places to lose detail. Layout is illustrative.',
      height: 240
    });
    box(svg, { x: 180, y: 10, w: 120, h: 40, label: 'Manager', tone: 'purple', index: 0, solid: true });
    [['Team lead A', 60], ['Team lead B', 300]].forEach(([label, x], i) => {
      arrow(svg, { x1: 240, y1: 52, x2: x + 60, y2: 88, tone: 'purple', index: 1 });
      box(svg, { x, y: 90, w: 120, h: 40, label, tone: 'orange', index: 2 + i, solid: true });
      [x - 30, x + 80].forEach((wxx, k) => {
        arrow(svg, { x1: x + 60, y1: 132, x2: wxx + 45, y2: 170, tone: 'orange', index: 3 });
        box(svg, { x: wxx, y: 172, w: 90, h: 38, label: `Worker ${i * 2 + k + 1}`, tone: 'blue', index: 4 });
      });
    });
    labelAt(svg, 240, 232, 'work flows down; results flow up');
    return figure;
  };

  builders['handoffs-and-swarm'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Peers pass control directly to each other',
      alt: 'Three peer agents in a row: triage, billing, and tech support. Triage hands the conversation to billing with a transfer tool, and billing can hand it on to tech support. There is no central boss.',
      caption: 'Each agent has transfer tools such as transfer_to_billing. Control and state move with the handoff, which is flexible but harder to trace. Layout is illustrative.',
      height: 170
    });
    [['Triage', 10, 'blue'], ['Billing', 180, 'purple'], ['Tech support', 350, 'teal']].forEach(([label, x, tone], i) => box(svg, { x, y: 50, w: 120, h: 46, label, tone, index: i }));
    arrow(svg, { x1: 132, y1: 66, x2: 178, y2: 66, tone: 'orange', index: 3 });
    arrow(svg, { x1: 302, y1: 66, x2: 348, y2: 66, tone: 'orange', index: 4 });
    labelAt(svg, 155, 54, 'transfer_to_billing');
    labelAt(svg, 325, 54, 'transfer_to_tech');
    labelAt(svg, 240, 130, 'no central supervisor; the active agent owns the conversation');
    svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-orange dg-travel', style: "offset-path:path('M70 73H410')" });
    return figure;
  };

  builders['blackboard-architecture'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Agents coordinate through a shared board',
      alt: 'Three agents read from and write to a shared blackboard in the center. They do not message each other directly; each reacts when relevant data appears on the board.',
      caption: 'The shared state is the only channel, so agents can be added or removed without rewiring. Guard the board against bad writes. Layout is illustrative.',
      height: 210
    });
    svgNode(svg, 'rect', { x: 150, y: 70, width: 180, height: 70, rx: 14, class: 'dg-dash dg-pop dg-teal', style: '--i:0' });
    labelAt(svg, 240, 110, 'Shared blackboard');
    [['Agent A', 14, 82, 'blue'], ['Agent B', 366, 82, 'purple'], ['Agent C', 190, 12, 'orange']].forEach(([label, x, y, tone], i) => box(svg, { x, y, w: 100, h: 44, label, tone, index: 1 + i }));
    arrow(svg, { x1: 114, y1: 100, x2: 148, y2: 100, tone: 'blue', index: 4 });
    arrow(svg, { x1: 366, y1: 110, x2: 332, y2: 110, tone: 'purple', index: 4 });
    arrow(svg, { x1: 240, y1: 58, x2: 240, y2: 68, tone: 'orange', index: 4 });
    labelAt(svg, 240, 176, 'read and write shared state; no direct messages');
    return figure;
  };

  builders['judge-biases'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Swap the order to expose position bias',
      alt: 'The same two answers are judged twice. With A in slot 1 the judge picks A. With B in slot 1 the judge picks B. Because the winner follows the slot, the result counts as a tie.',
      caption: 'Run each pairwise comparison in both orders and keep only verdicts that hold. If the slot decides the winner, record a tie. Layout is illustrative.',
      height: 220
    });
    const runs = [
      { y: 20, slots: [['A', 'blue'], ['B', 'orange']], pick: 'Picks slot 1: A' },
      { y: 90, slots: [['B', 'orange'], ['A', 'blue']], pick: 'Picks slot 1: B' }
    ];
    runs.forEach((run, r) => {
      run.slots.forEach(([label, tone], i) => box(svg, { x: 10 + i * 96, y: run.y, w: 88, label: `Slot ${i + 1}: ${label}`, tone, index: r * 3 + i }));
      arrow(svg, { x1: 200, y1: run.y + 22, x2: 238, y2: run.y + 22, tone: 'purple', index: r * 3 + 2 });
      box(svg, { x: 240, y: run.y, w: 70, label: 'Judge', tone: 'purple', index: r * 3 + 2 });
      arrow(svg, { x1: 312, y1: run.y + 22, x2: 340, y2: run.y + 22, tone: 'teal', index: r * 3 + 3 });
      box(svg, { x: 342, y: run.y, w: 128, label: run.pick, tone: 'teal', index: r * 3 + 3 });
    });
    box(svg, { x: 120, y: 160, w: 240, label: `Verdict: ${pairwiseVerdict('A', 'B')} (slot decided it)`, tone: 'orange', index: 7, solid: true });
    return figure;
  };

  builders['reliable-json-output'] = ({ makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Each layer catches what the one before it missed',
      alt: 'A prompt with a schema goes to the model, which returns a raw reply. Pydantic validates the reply. A valid reply becomes a typed object. An invalid reply goes back to the model with the error text for a retry. If retries run out, the application raises an error.',
      caption: 'Validate every reply, send the error back a limited number of times, then fail explicitly instead of passing bad data downstream. Layout is illustrative.',
      height: 230
    });
    box(svg, { x: 10, y: 20, w: 100, label: 'Prompt + schema', tone: 'blue', index: 0 });
    arrow(svg, { x1: 112, y1: 42, x2: 138, y2: 42, tone: 'blue', index: 1 });
    box(svg, { x: 140, y: 20, w: 70, label: 'Model', tone: 'purple', index: 1 });
    arrow(svg, { x1: 212, y1: 42, x2: 238, y2: 42, tone: 'purple', index: 2 });
    box(svg, { x: 240, y: 20, w: 100, label: 'Raw reply', tone: 'orange', index: 2 });
    arrow(svg, { x1: 342, y1: 42, x2: 368, y2: 42, tone: 'orange', index: 3 });
    box(svg, { x: 370, y: 20, w: 100, label: 'Pydantic check', tone: 'teal', index: 3 });
    arrow(svg, { x1: 420, y1: 66, x2: 420, y2: 98, tone: 'teal', index: 4 });
    box(svg, { x: 370, y: 100, w: 100, label: 'Typed object', tone: 'teal', index: 4, solid: true });
    arrow(svg, { x1: 385, y1: 66, x2: 282, y2: 98, tone: 'orange', index: 5 });
    box(svg, { x: 140, y: 100, w: 140, label: 'Retry with error', tone: 'orange', index: 5 });
    arrow(svg, { x1: 175, y1: 98, x2: 175, y2: 66, tone: 'orange', index: 6 });
    arrow(svg, { x1: 210, y1: 146, x2: 210, y2: 172, tone: 'orange', index: 7 });
    box(svg, { x: 120, y: 174, w: 180, label: 'Out of retries: raise', tone: 'orange', index: 7, solid: true });
    return figure;
  };

  builders['multi-head-attention'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Several heads look at the same tokens differently',
      alt: 'The same token vectors go into three attention heads in parallel. Each head has its own projections and produces its own output. The outputs are concatenated and an output projection mixes them back to the model width.',
      caption: 'Each head uses its own learned query, key and value projections in a smaller dimension. Head roles emerge in training and are illustrative here.',
      height: 220
    });
    box(svg, { x: 8, y: 88, w: 80, label: 'Tokens', tone: 'blue', index: 0 });
    [['Head 1', 'purple'], ['Head 2', 'orange'], ['Head 3', 'teal']].forEach(([label, tone], i) => {
      const y = 20 + i * 68;
      svgNode(svg, 'path', { d: `M88 110L150 ${y + 22}`, pathLength: 1, class: `dg-stroke dg-draw dg-${tone}`, style: `--i:${1 + i}` });
      box(svg, { x: 150, y, w: 110, label, tone, index: 1 + i });
      svgNode(svg, 'path', { d: `M260 ${y + 22}L316 110`, pathLength: 1, class: `dg-stroke dg-draw dg-${tone}`, style: `--i:${4 + i}` });
    });
    box(svg, { x: 316, y: 88, w: 78, label: 'Concat', tone: 'blue', index: 5 });
    arrow(svg, { x1: 396, y1: 110, x2: 412, y2: 110, tone: 'blue', index: 6 });
    box(svg, { x: 414, y: 88, w: 62, label: 'Mix', tone: 'teal', index: 6, solid: true });
    return figure;
  };

  builders['feed-forward-network-mlp'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Expand, apply a nonlinearity, shrink back',
      alt: 'A token vector of model width goes through a linear layer that expands it to a wider hidden vector, then a nonlinearity, then a linear layer that projects it back to model width. A residual path adds the original vector to the result.',
      caption: 'The same network runs on every token separately; tokens do not exchange information here. The hidden width is often about four times the model width.',
      height: 200
    });
    box(svg, { x: 6, y: 50, w: 70, label: 'Vector d', tone: 'blue', index: 0 });
    arrow(svg, { x1: 78, y1: 72, x2: 96, y2: 72, tone: 'blue', index: 1 });
    box(svg, { x: 98, y: 38, w: 92, h: 68, label: 'Expand 4d', tone: 'purple', index: 1 });
    arrow(svg, { x1: 192, y1: 72, x2: 210, y2: 72, tone: 'purple', index: 2 });
    box(svg, { x: 212, y: 50, w: 82, label: 'GELU', tone: 'orange', index: 2, solid: true });
    arrow(svg, { x1: 296, y1: 72, x2: 314, y2: 72, tone: 'orange', index: 3 });
    box(svg, { x: 316, y: 50, w: 74, label: 'Shrink d', tone: 'purple', index: 3 });
    arrow(svg, { x1: 392, y1: 72, x2: 408, y2: 72, tone: 'purple', index: 4 });
    box(svg, { x: 410, y: 50, w: 66, label: '+ Output', tone: 'teal', index: 4, solid: true });
    svgNode(svg, 'path', { d: 'M41 94V150H443V96', pathLength: 1, class: 'dg-dash dg-blue dg-pop', style: '--i:5' });
    svgNode(svg, 'text', { x: 242, y: 172, 'text-anchor': 'middle', class: 'dg-small' }, 'residual: add the input back');
    return figure;
  };

  builders.utcp = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'MCP adds a server layer; UTCP calls the tool directly',
      alt: 'Top: with MCP, an agent talks to an MCP server, which talks to tools and resources. Bottom: with UTCP, an agent reads tool manuals and calls an HTTP API, a CLI tool, or a WebSocket or gRPC service directly, with no server in between.',
      caption: 'MCP standardizes the connection through a server; UTCP standardizes the description and uses each tool\'s native protocol. Layout is illustrative.',
      height: 250
    });
    svgNode(svg, 'text', { x: 10, y: 16, class: 'dg-small' }, 'MCP: one standard layer in the middle');
    box(svg, { x: 10, y: 28, w: 90, h: 40, label: 'AI agent', tone: 'blue', index: 0 });
    arrow(svg, { x1: 102, y1: 48, x2: 148, y2: 48, tone: 'blue', index: 1 });
    box(svg, { x: 150, y: 28, w: 130, h: 40, label: 'MCP server', tone: 'purple', index: 1, solid: true });
    arrow(svg, { x1: 282, y1: 48, x2: 328, y2: 48, tone: 'purple', index: 2 });
    box(svg, { x: 330, y: 28, w: 140, h: 40, label: 'Tools / resources', tone: 'teal', index: 2 });
    svgNode(svg, 'text', { x: 10, y: 108, class: 'dg-small' }, 'UTCP: read the manual, then call directly');
    box(svg, { x: 10, y: 150, w: 90, h: 40, label: 'AI agent', tone: 'blue', index: 3 });
    const targets = [['HTTP / REST API', 120], ['CLI / local tool', 160], ['WebSocket / gRPC', 200]];
    targets.forEach(([label, y], i) => {
      arrow(svg, { x1: 102, y1: 170, x2: 218, y2: y + 15, tone: 'orange', index: 4 + i });
      box(svg, { x: 220, y, w: 150, h: 30, label, tone: 'teal', index: 4 + i });
    });
    return figure;
  };

  builders['inference-engine'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'The engine runs the model; backends run its computations',
      alt: 'An application or serving wrapper sends tokenized input to an inference engine. The engine loads model weights, prefills the prompt, then repeats decode and next-token selection while reusing a KV cache. Generated tokens return to the application. The engine executes through a compatible backend: CUDA on NVIDIA GPUs, Metal on Apple GPUs, or CPU kernels on a CPU. These are alternative execution paths, not sequential steps.',
      caption: 'Simplified autoregressive LLM inference. Tokenization and sampling can live in surrounding libraries. Backend support varies by engine; CUDA is a compute platform, not an inference engine. Inference is the process this software performs.',
      height: 530
    });
    box(svg, { x: 70, y: 8, w: 340, h: 36, label: 'Your app / serving wrapper (e.g. Ollama)', tone: 'blue', index: 0 });
    arrow(svg, { x1: 180, y1: 46, x2: 180, y2: 104, tone: 'blue', index: 1 });
    svgNode(svg, 'text', { x: 170, y: 79, 'text-anchor': 'end', class: 'dg-small' }, 'tokenized input');
    arrow(svg, { x1: 306, y1: 104, x2: 306, y2: 46, tone: 'teal', index: 7 });
    svgNode(svg, 'text', { x: 316, y: 79, class: 'dg-small' }, 'output tokens');

    svgNode(svg, 'rect', { x: 12, y: 108, width: 456, height: 252, rx: 14, class: 'dg-stroke dg-orange' });
    svgNode(svg, 'text', { x: 240, y: 133, 'text-anchor': 'middle' }, 'Inference engine (e.g. llama.cpp / vLLM)');
    box(svg, { x: 32, y: 150, w: 176, h: 36, label: 'Load model weights', tone: 'purple', index: 1 });
    arrow(svg, { x1: 120, y1: 188, x2: 120, y2: 210, tone: 'purple', index: 2 });
    box(svg, { x: 32, y: 214, w: 176, h: 40, label: 'Prefill: read prompt', tone: 'orange', index: 2 });
    arrow(svg, { x1: 210, y1: 234, x2: 270, y2: 234, tone: 'orange', index: 3 });
    box(svg, { x: 274, y: 214, w: 174, h: 40, label: 'Decode: next logits', tone: 'orange', index: 3 });
    arrow(svg, { x1: 361, y1: 256, x2: 361, y2: 282, tone: 'orange', index: 4 });
    box(svg, { x: 274, y: 286, w: 174, h: 36, label: 'Select next token', tone: 'teal', index: 4 });
    // The loop is distinct from the alternative hardware paths below.
    svgNode(svg, 'path', { d: 'M361 324V344H250V198H361V212', class: 'dg-dash dg-flow dg-orange dg-pop', style: '--i:5' });
    svgNode(svg, 'text', { x: 345, y: 339, 'text-anchor': 'middle', class: 'dg-small' }, 'repeat until stop');
    box(svg, { x: 32, y: 286, w: 176, h: 36, label: 'KV cache: reuse state', tone: 'purple', index: 3 });
    svgNode(svg, 'text', { x: 120, y: 342, 'text-anchor': 'middle', class: 'dg-small' }, 'prefill writes; decode reuses');

    svgNode(svg, 'text', { x: 240, y: 387, 'text-anchor': 'middle', class: 'dg-small' }, 'Executes through supported backends (alternatives)');
    const backends = [
      { x: 12, label: 'CUDA', hardware: 'NVIDIA GPU' },
      { x: 172, label: 'Metal', hardware: 'Apple GPU' },
      { x: 332, label: 'CPU kernels', hardware: 'CPU' }
    ];
    backends.forEach(({ x, label, hardware }, i) => {
      arrow(svg, { x1: x + 68, y1: 394, x2: x + 68, y2: 416, tone: 'blue', index: 6 });
      box(svg, { x, y: 420, w: 136, h: 36, label, tone: 'blue', index: 6 + i });
      arrow(svg, { x1: x + 68, y1: 458, x2: x + 68, y2: 480, tone: 'teal', index: 7 + i });
      box(svg, { x, y: 484, w: 136, h: 36, label: hardware, tone: 'teal', index: 7 + i });
    });
    return figure;
  };

  builders.ollama = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'The local inference stack behind Ollama',
      alt: 'A stack from top to bottom: your app calls Ollama, which runs an inference engine such as llama.cpp, which loads model weights and computes on hardware such as Metal, CUDA, or CPU.',
      caption: 'Ollama manages models and serves the API; the inference engine does the compute. Layers are simplified.',
      height: 250
    });
    const layers = [
      ['Your app (HTTP request)', 'blue'],
      ['Ollama: model manager + server', 'purple'],
      ['Inference engine (llama.cpp)', 'orange'],
      ['Model weights (GGUF, quantized)', 'teal'],
      ['Hardware: Metal / CUDA / CPU', 'teal']
    ];
    layers.forEach(([label, tone], i) => {
      const y = 8 + i * 48;
      box(svg, { x: 90, y, w: 300, h: 34, label, tone, index: i, solid: i === 1 || i === 2 });
      if (i < layers.length - 1) arrow(svg, { x1: 240, y1: y + 36, x2: 240, y2: y + 46, tone, index: i + 1 });
    });
    return figure;
  };

  builders['model-distillation'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'A teacher trains a smaller student',
      alt: 'A prompt goes to a large teacher model, which produces soft probability targets. A smaller student model is trained to match those targets, optionally alongside ordinary labeled data.',
      caption: 'The student learns from the teacher\u2019s outputs, so its weights change. Teacher probabilities shown are illustrative; the student can inherit the teacher\u2019s mistakes.',
      height: 240
    });
    box(svg, { x: 16, y: 36, w: 84, label: 'Prompt', tone: 'teal', index: 0 });
    arrow(svg, { x1: 100, y1: 58, x2: 124, y2: 58, tone: 'teal', index: 1 });
    box(svg, { x: 124, y: 36, w: 120, label: 'Teacher (large)', tone: 'purple', index: 2, solid: true });
    arrow(svg, { x1: 244, y1: 58, x2: 272, y2: 58, tone: 'purple', index: 3 });
    // Soft targets: the teacher's full probability spread, not just its top answer.
    const base = 96;
    softmax([3, 2, 1, 0.5], 2).forEach((p, i) => {
      const height = Math.max(p * 110, 3);
      const g = svgNode(svg, 'g', { class: 'dg-purple' });
      svgNode(g, 'rect', { x: 284 + i * 40, y: base - height, width: 28, height, rx: 4, class: 'dg-fill dg-grow', style: `--i:${4 + i}` });
    });
    svgNode(svg, 'line', { x1: 276, y1: base, x2: 448, y2: base, stroke: 'var(--line)', 'stroke-width': 2 });
    svgNode(svg, 'text', { x: 362, y: 116, 'text-anchor': 'middle', class: 'dg-small' }, 'soft targets');
    arrow(svg, { x1: 362, y1: 124, x2: 362, y2: 150, tone: 'purple', index: 8 });
    box(svg, { x: 16, y: 154, w: 120, label: 'Labeled data', tone: 'teal', index: 7 });
    arrow(svg, { x1: 136, y1: 176, x2: 264, y2: 176, tone: 'teal', index: 9 });
    box(svg, { x: 268, y: 154, w: 190, label: 'Student (smaller)', tone: 'blue', index: 10, solid: true });
    svgNode(svg, 'text', { x: 240, y: 226, 'text-anchor': 'middle', class: 'dg-small' }, 'loss: match the teacher (and the labels)');
    return figure;
  };

  // --- Topic figures for "Verifying AI-written code" (referenced by note.topics, not by slug) ---
  builders['verification-layers'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Each layer catches what the last one missed',
      alt: 'A diff with six bugs passes through three layers. Static analysis reads the code and leaves three bugs. Dynamic analysis runs the code and leaves one. Agentic verification reviews the diff and uses the app, leaving no known bugs before approval.',
      caption: 'Cheap, fast checks run first, so slower ones have less to find. The bug counts are illustrative, and “no known bugs” does not mean “no bugs”.',
      height: 478
    });
    const layers = [
      { tone: 'blue', name: '1. Static analysis reads the code', checks: ['types · lint · complexity', 'duplication · dead code · dependency scan'] },
      { tone: 'teal', name: '2. Dynamic analysis runs the code', checks: ['unit · integration · end-to-end tests', 'load tests · Lighthouse audit'] },
      { tone: 'purple', name: '3. Agentic verification uses the app', checks: ['agent code review', 'agent browser testing'] }
    ];
    // Arrow between stages, with one dot per bug still in the diff.
    const bugsLeft = (y, count, label, index) => {
      arrow(svg, { x1: 60, y1: y, x2: 60, y2: y + 36, tone: 'blue', index });
      for (let i = 0; i < count; i++) {
        svgNode(svg, 'circle', { cx: 90 + i * 20, cy: y + 18, r: 6, class: 'dg-dot dg-orange dg-pop', style: `--i:${index}` });
      }
      svgNode(svg, 'text', { x: 90 + count * 20, y: y + 23, class: 'dg-small dg-pop', style: `--i:${index}` }, label);
    };
    box(svg, { x: 16, y: 8, w: 448, h: 36, label: 'Your diff', tone: 'orange', index: 0 });
    bugsLeft(46, 6, '6 bugs', 1);
    layers.forEach(({ tone, name, checks }, i) => {
      const y = 86 + i * 116;
      const index = 2 + i * 2;
      const g = svgNode(svg, 'g', { class: `dg-box dg-${tone} dg-pop`, style: `--i:${index}` });
      svgNode(g, 'rect', { x: 16, y, width: 448, height: 74, rx: 10 });
      svgNode(g, 'text', { x: 32, y: y + 25 }, name);
      checks.forEach((line, row) => svgNode(g, 'text', { x: 32, y: y + 45 + row * 18, class: 'dg-small' }, line));
      bugsLeft(y + 76, [3, 1, 0][i], ['3 left', '1 left', 'no known bugs'][i], index + 1);
    });
    box(svg, { x: 16, y: 434, w: 448, h: 36, label: 'Approval', tone: 'teal', index: 8 });
    return figure;
  };

  builders['prose-engineering'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Move hard rules from prose into code',
      alt: 'Three written rules become automatic checks: always use camelCase becomes a linter rule, never use any becomes strict types plus a lint rule, and always run tests becomes a hook plus CI. Prefer simple designs needs judgment, so it stays as prose.',
      caption: 'If a tool can decide whether the rule was followed, let the tool enforce it. Keep prose for guidance that needs judgment.',
      height: 262
    });
    svgNode(svg, 'text', { x: 121, y: 20, 'text-anchor': 'middle', class: 'dg-small' }, 'SKILL.md asks the model');
    svgNode(svg, 'text', { x: 367, y: 20, 'text-anchor': 'middle', class: 'dg-small' }, 'code checks every time');
    const rules = [
      ['ALWAYS use camelCase', 'Lint rule', 'teal'],
      ['NEVER use `any`', 'Strict types + lint', 'teal'],
      ['ALWAYS run the tests', 'Hook + CI', 'teal'],
      ['Prefer simple designs', 'Judgment: keep prose', 'blue']
    ];
    rules.forEach(([prose, check, tone], i) => {
      const y = 34 + i * 56;
      box(svg, { x: 16, y, w: 210, label: prose, tone: tone === 'teal' ? 'orange' : 'blue', index: i * 2 });
      arrow(svg, { x1: 230, y1: y + 22, x2: 266, y2: y + 22, tone, index: i * 2 + 1 });
      box(svg, { x: 270, y, w: 194, label: check, tone, index: i * 2 + 1 });
    });
    return figure;
  };

  builders['review-by-blast-radius'] = ({ svgNode, makeFigure }) => {
    const { figure, svg } = makeFigure({
      title: 'Review effort follows blast radius',
      alt: 'Branches leave main and merge back. The branches fix/typo, style/button, docs/readme and feat/search-filters merge once checks pass. The branch feat/new-login-flow stops at a review gate, where a person must approve it before it merges.',
      caption: 'Low-risk branches keep flowing while the risky one waits for a person. Risk depends on what the change can break, not on how many lines it has.',
      height: 296
    });
    const main = 44;
    svgNode(svg, 'text', { x: 16, y: 24 }, 'main');
    svgNode(svg, 'path', { d: `M16 ${main}H462M454 ${main - 6}L462 ${main}L454 ${main + 6}`, class: 'dg-stroke', style: 'stroke:var(--ink);stroke-width:3' });
    const branches = [
      { from: 50, to: 162, y: 100, name: 'fix/typo' },
      { from: 178, to: 290, y: 100, name: 'style/button' },
      { from: 316, to: 424, y: 100, name: 'docs/readme' },
      { from: 36, to: 304, y: 154, name: 'feat/search-filters' },
      { from: 22, to: 440, y: 208, name: 'feat/new-login-flow', risky: true }
    ];
    branches.forEach(({ from, to, y, name, risky }, i) => {
      const g = svgNode(svg, 'g', { class: risky ? 'dg-orange' : 'dg-teal' });
      const out = `M${from} ${main}C${from + 10} ${main} ${from + 4} ${y} ${from + 24} ${y}H${to - 24}`;
      const back = `C${to - 4} ${y} ${to - 10} ${main} ${to} ${main}`;
      if (risky) {
        svgNode(g, 'path', { d: out, pathLength: 1, class: 'dg-stroke dg-draw', style: `--i:${i * 2};stroke-width:3` });
        // The fade-in sits on a wrapper: dg-pop and dg-flow both set `animation`, so one element cannot run both.
        const pending = svgNode(g, 'g', { class: 'dg-pop', style: `--i:${i * 2 + 5}` });
        svgNode(pending, 'path', { d: `M${to - 24} ${y}${back}`, class: 'dg-dash dg-flow' });
        svgNode(g, 'circle', { cx: to, cy: main, r: 8, class: 'dg-stroke dg-pop', style: `--i:${i * 2 + 7};fill:var(--paper);stroke-width:3` });
      } else {
        svgNode(g, 'path', { d: out + back, pathLength: 1, class: 'dg-stroke dg-draw', style: `--i:${i * 2}` });
        svgNode(g, 'circle', { cx: to, cy: main, r: 5, class: 'dg-dot dg-pop', style: `--i:${i * 2 + 5}` });
      }
      svgNode(svg, 'text', { x: (from + to) / 2, y: y + 19, 'text-anchor': 'middle', class: 'dg-small' }, name);
    });
    const legend = [['dg-teal', 'Small radius: checks pass, then merge'], ['dg-orange', 'Large radius: a person approves first']];
    legend.forEach(([tone, label], i) => {
      svgNode(svg, 'circle', { cx: 24, cy: 256 + i * 24, r: 6, class: `dg-dot ${tone}` });
      svgNode(svg, 'text', { x: 40, y: 261 + i * 24, class: 'dg-small' }, label);
    });
    return figure;
  };

  builders['architectural-drift'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'Every change works, but the design erodes',
      alt: 'In the planned design the UI calls a service and the service calls the database. After many changes the UI also reads the database directly and calls a copied version of the service.',
      caption: 'The tests can stay green the whole time, because the behavior is still right. A dependency rule or a design review is what notices the orange paths.',
      height: 250
    });
    const layers = ['UI', 'Service', 'Database'];
    const stack = (x, w, start) => layers.forEach((label, i) => {
      const y = 40 + i * 72;
      box(svg, { x, y, w, label, tone: 'blue', index: start + i });
      if (i < 2) arrow(svg, { x1: x + w / 2, y1: y + 46, x2: x + w / 2, y2: y + 70, tone: 'blue', index: start + i + 1 });
    });
    svgNode(svg, 'text', { x: 62, y: 22, 'text-anchor': 'middle' }, 'Planned');
    svgNode(svg, 'text', { x: 340, y: 22, 'text-anchor': 'middle' }, 'After many changes');
    stack(12, 100, 0);
    stack(242, 104, 4);
    // Shortcut that skips the service layer.
    const shortcut = svgNode(svg, 'g', { class: 'dg-orange dg-pop', style: '--i:8' });
    svgNode(shortcut, 'path', { d: 'M240 62C196 62 196 206 238 206', class: 'dg-dash dg-flow' });
    svgNode(shortcut, 'path', { d: 'M230 201L238 206L230 211', class: 'dg-stroke' });
    svgNode(svg, 'text', { x: 200, y: 138, 'text-anchor': 'end', class: 'dg-small dg-pop', style: '--i:8' }, 'shortcut');
    // Second copy of the same logic.
    box(svg, { x: 376, y: 112, w: 92, label: 'Copy', tone: 'orange', index: 9 });
    arrow(svg, { x1: 348, y1: 72, x2: 410, y2: 108, tone: 'orange', index: 9 });
    arrow(svg, { x1: 410, y1: 160, x2: 350, y2: 198, tone: 'orange', index: 10 });
    return figure;
  };

  // Simpler overview diagrams shown above a term's detailed worked example.
  const overviews = {};

  overviews.transformers = ({ svgNode, makeFigure, box }) => {
    const { figure, svg } = makeFigure({
      title: 'Attention: each token weighs the others',
      alt: 'In the sentence dog chased its tail, the token its attends most strongly to dog, less to chased, and least to tail.',
      caption: 'Arc thickness shows attention weight. Here "its" leans most on "dog" to resolve what it refers to. The weights are illustrative.',
      height: 180
    });
    const tokens = [['dog', 60], ['chased', 170], ['its', 290], ['tail', 400]];
    const links = [[60, 3.6, 78, 'blue'], [170, 2, 48, 'purple'], [400, 1.2, 40, 'orange']];
    links.forEach(([x, width, lift, tone], i) => {
      svgNode(svg, 'path', {
        d: arcPath(290, x, 120, lift), pathLength: 1, class: `dg-stroke dg-draw dg-${tone}`,
        style: `--i:${i + 4};stroke-width:${width}`
      });
    });
    tokens.forEach(([label, cx], i) => {
      box(svg, { x: cx - 38, y: 126, w: 76, h: 36, label, tone: 'teal', index: i, solid: label === 'its' });
    });
    return figure;
  };

  overviews['mixture-of-experts'] = ({ svgNode, makeFigure, box, arrow }) => {
    const { figure, svg } = makeFigure({
      title: 'A router picks a few experts',
      alt: 'A token goes to a router, which sends it to two of four experts, experts 1 and 3. The other two experts do not run for this token.',
      caption: 'In a sparse mixture-of-experts layer only the selected experts process each token, so total parameters can be much larger than those used per token. Other layers are usually shared, and the chosen experts here are illustrative.',
      height: 232
    });
    box(svg, { x: 12, y: 90, w: 80, label: 'Token', tone: 'blue', index: 0 });
    arrow(svg, { x1: 92, y1: 112, x2: 128, y2: 112, tone: 'blue', index: 1 });
    box(svg, { x: 132, y: 90, w: 84, label: 'Router', tone: 'purple', index: 2, solid: true });
    const chosen = [true, false, true, false];
    chosen.forEach((on, i) => {
      const cy = 29 + i * 52;
      svgNode(svg, 'path', { d: `M216 112L340 ${cy}`, pathLength: 1, class: on ? 'dg-stroke dg-draw dg-teal' : 'dg-dash dg-blue dg-pop', style: `--i:${3 + i}` });
      box(svg, { x: 340, y: cy - 17, w: 120, h: 34, label: `Expert ${i + 1}`, tone: on ? 'teal' : 'blue', index: 3 + i, solid: on });
      if (on) svgNode(svg, 'circle', { r: 6, class: 'dg-dot dg-teal dg-travel', style: `offset-path:path('M216 112L340 ${cy}')` });
    });
    svgNode(svg, 'text', { x: 174, y: 190, 'text-anchor': 'middle', class: 'dg-small' }, 'top-2 of 4 run');
    return figure;
  };


  const h = { svgNode, makeFigure, box, arrow, ring };
  function has(slug) { return Object.prototype.hasOwnProperty.call(builders, slug); }
  // Terms with an overview get both figures: the simple picture first, then the worked example.
  function build(slug) {
    const detailed = builders[slug](h);
    if (!overviews[slug]) return detailed;
    const both = document.createDocumentFragment();
    both.append(overviews[slug](h), detailed);
    return both;
  }

  const api = { softmax, arcPath, staggerDelay, pairwiseVerdict, has, build, builders, overviews };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Diagrams = api;
})(typeof window !== 'undefined' ? window : globalThis);
