'use strict';

// Math notation, spoken math, vector experiments and practice problems.
// Lesson text stays data. Everything here builds DOM nodes and never parses HTML from a lesson.
window.StudioMath = (() => {
const svgNS = 'http://www.w3.org/2000/svg';

function el(name, text, className) {
  const node = document.createElement(name);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function math(tex, display = false) {
  const node = el('span', null, display ? 'mathblock' : 'mathinline');
  window.katex.render(tex, node, {displayMode:display, throwOnError:false, trust:false, strict:'ignore'});
  return node;
}

function inline(node, text) {
  // $math$, **bold** and *italic*. Write \$ for a dollar sign.
  const pattern = /\$\$([\s\S]+?)\$\$|\$((?:\\.|[^$\\])+)\$|\*\*(.+?)\*\*|\*(.+?)\*/g;
  let from = 0, match;
  const plain = value => value && node.append(value.replace(/\\\$/g, '$'));
  while ((match = pattern.exec(text))) {
    plain(text.slice(from, match.index));
    if (match[1] != null) node.append(math(match[1].trim(), true));
    else if (match[2] != null) node.append(math(match[2]));
    else node.append(inline(el(match[3] != null ? 'strong' : 'em'), match[3] ?? match[4]));
    from = pattern.lastIndex;
  }
  plain(text.slice(from));
  return node;
}

// Fill a node with paragraphs and lists. Set block to false inside buttons and headings.
function rich(node, text, block = true) {
  node.replaceChildren();
  node.classList.add('rich');
  if (!block) return inline(node, text);
  for (const part of text.trim().split(/\n\s*\n/)) {
    const lines = part.split('\n');
    const bullet = lines.every(line => /^- /.test(line));
    const number = lines.every(line => /^\d+\. /.test(line));
    if (bullet || number) {
      const list = el(bullet ? 'ul' : 'ol');
      list.append(...lines.map(line => inline(el('li'), line.replace(/^(- |\d+\. )/, ''))));
      node.append(list);
    } else node.append(inline(el('div', null, 'para'), part));
  }
  return node;
}

// Turn TeX into words so that a device voice can read a passage aloud.
function sayMath(tex) {
  let s = tex;
  s = s.replace(/\\begin\{[bp]matrix\}([\s\S]*?)\\end\{[bp]matrix\}/g, (_, body) => {
    const rows = body.split('\\\\').map(row => row.split('&').map(x => x.trim()));
    return rows.every(row => row.length === 1) ?
      ' the vector ' + rows.map(row => row[0]).join(', ') + '\u0001 ' :
      ' the matrix with rows ' + rows.map(row => row.join(', ')).join('; ') + '\u0001 ';
  });
  s = s.replace(/\\rVert\s*\\lVert/g, '\\rVert \\times \\lVert').replace(/\\cdot\s*(?=\(?\\mathbf|the vector)/g, ' dot ').replace(/\|([^|]+)\|/g, ' the absolute value of $1 ');
  s = s.replace(/\\(?:text|mathbf|mathrm|operatorname|mathbb)\s*\{([^{}]*)\}/g, ' $1 ')
    .replace(/\\(?:mathbf|mathbb)\s*(\w)/g, ' $1 ')
    .replace(/\\sqrt\{([^{}]*)\}/g, ' the square root of $1 ')
    .replace(/\\[td]?frac\{([^{}]*)\}\{([^{}]*)\}/g, ' $1 over $2 ')
    .replace(/\b(R)\s*\^\s*\{?(\w+)\}?/g, '$1 $2')
    .replace(/\^\s*(?:\{2\}|2)/g, ' squared ').replace(/\^\s*(?:\{(\w+)\}|(\w))/g, ' to the power $1$2 ')
    .replace(/_\s*(?:\{(\w+)\}|(\w))/g, ' $1$2 ');
  const words = {theta:'theta', cos:'cosine of', perp:'is perpendicular to', vec:' ', neq:'is not equal to', ne:'is not equal to', in:'in', notin:'is not in', cdot:'times', times:'times',
    dots:'and so on', cdots:'and so on', ldots:'and so on', vdots:'and so on', subseteq:'is contained in',
    iff:'if and only if', implies:'implies', quad:', ', qquad:', ', le:'is at most', ge:'is at least', mid:'such that',
    lVert:'the length of', rVert:', ', to:'to'};
  s = s.replace(/\\(left|right|big|Big|bigl|bigr)\b/g, ' ')
    .replace(/\\([A-Za-z]+)/g, (_, name) => ' ' + (words[name] ?? name) + ' ')
    .replace(/\\\\/g, ', ').replace(/&/g, ' ').replace(/\\[{}]/g, ' ').replace(/\\[,;:! ]/g, ' ').replace(/[{}]/g, ' ')
    .replace(/=/g, ' equals ').replace(/\+/g, ' plus ')
    .replace(/(^|[,(;]|equals|plus|times|vector|over)\s*[-−]\s*/g, '$1 negative ').replace(/[-−]/g, ' minus ')
    .replace(/(\d)\s*\//g, '$1 over ');
  return s.replace(/([\w)])\s+(?=the vector|the matrix)/g, (all, last, at) => /(equals|plus|minus|negative|times|dot)$/.test(s.slice(0, at + 1)) ? all : last + ' times ')
    .replace(/\u0001/g, ',').replace(/\s+/g, ' ').replace(/ ([,.;])/g, '$1').replace(/,\s*(?=[,.])/g, '').trim().replace(/,$/, '');
}
function say(text) {
  return text.replace(/^- .*[^.:?!\n]$/gm, '$&.').replace(/\$\$([\s\S]+?)\$\$/g, (_, tex, at) => ' ' + sayMath(tex) + (/^\s*[a-z]/.test(text.slice(at + _.length)) ? ', ' : '. '))
    .replace(/\$((?:\\.|[^$\\])+)\$/g, (_, tex) => sayMath(tex))
    .replace(/\*\*?|^- /gm, '').replace(/\\\$/g, '$').replace(/\s+/g, ' ').replace(/ ([,.;?!])/g, '$1').trim();
}

const fmt = x => String(Math.round(x * 100) / 100);
const vec = ([x, y]) => '\\begin{bmatrix}' + fmt(x) + '\\\\' + fmt(y) + '\\end{bmatrix}';

// One experiment for the plane. See AGENTS.md for the options.
let serial = 0;
function lab(config) {
  const range = 6, size = 480, unit = size / (2 * range);
  const X = x => size / 2 + x * unit, Y = y => size / 2 - y * unit;
  const start = () => ({v:[...config.v], w:config.w ? [...config.w] : null, a:config.a ?? 1, b:config.b ?? 1});
  let now = start();
  const mode = config.mode || 'combine', names = {v:'v', w:'w', a:'a', b:'b', sum:'sum', ...config.names};
  const uid = 'lab' + (++serial);
  const root = el('section', null, 'lab');
  root.setAttribute('aria-label', 'Experiment. ' + config.title);
  const prompt = rich(el('div', null, 'labprompt'), config.prompt);
  root.append(el('div', 'Experiment', 'eyebrow'), el('h3', config.title), prompt);

  const make = (name, attributes = {}, parent) => {
    const node = document.createElementNS(svgNS, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent?.append(node);
    return node;
  };
  const svg = make('svg', {viewBox:`0 0 ${size} ${size}`, class:'plane', role:'group', 'aria-label':'Coordinate plane'});
  const defs = make('defs', {}, svg);
  for (const kind of ['v', 'w', 'sum']) {
    const marker = make('marker', {id:uid + kind, viewBox:'0 0 10 10', refX:8.5, refY:5, markerWidth:14, markerHeight:14,
      markerUnits:'userSpaceOnUse', orient:'auto'}, defs);
    make('path', {d:'M0 0L10 5L0 10Z', class:'head ' + kind}, marker);
  }
  const spanLayer = make('g', {}, svg);
  const grid = make('g', {'aria-hidden':'true'}, svg);
  for (let i = -range; i <= range; i++) {
    const kind = i === 0 ? 'axis' : 'grid';
    make('line', {x1:X(i), x2:X(i), y1:0, y2:size, class:kind}, grid);
    make('line', {y1:Y(i), y2:Y(i), x1:0, x2:size, class:kind}, grid);
    if (i && i % 2 === 0 && Math.abs(i) < range) {
      make('text', {x:X(i), y:Y(0) + 17, 'text-anchor':'middle', class:'tick'}, grid).textContent = i;
      make('text', {x:X(0) - 8, y:Y(i) + 4, 'text-anchor':'end', class:'tick'}, grid).textContent = i;
    }
  }
  const drawing = make('g', {'aria-hidden':'true'}, svg);
  if (config.target) {
    const [x, y] = config.target;
    make('circle', {cx:X(x), cy:Y(y), r:11, class:'target'}, svg);
    make('text', {x:X(x) + 15, y:Y(y) + 22, class:'tag'}, svg).textContent = 'target';
  }

  const handles = {};
  for (const name of config.lock ? [] : ['v', 'w']) {
    if (!now[name]) continue;
    const handle = handles[name] = make('circle', {r:15, class:'handle ' + name, tabindex:0, role:'slider', 'aria-label':'Tip of ' + names[name]}, svg);
    const move = point => {
      now[name] = point.map(x => Math.max(-range + 1, Math.min(range - 1, Math.round(x * 2) / 2)));
      update();
    };
    handle.addEventListener('pointerdown', event => { handle.setPointerCapture(event.pointerId); event.preventDefault(); handle.focus({preventScroll:true}); });
    handle.addEventListener('pointermove', event => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      const box = svg.getBoundingClientRect();
      move([(event.clientX - box.left) / box.width * 2 * range - range, range - (event.clientY - box.top) / box.height * 2 * range]);
    });
    handle.addEventListener('keydown', event => {
      const step = {ArrowLeft:[-.5,0], ArrowRight:[.5,0], ArrowUp:[0,.5], ArrowDown:[0,-.5]}[event.key];
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      move(now[name].map((x, i) => x + step[i]));
    });
  }

  const side = el('div', null, 'labside'), readout = el('div', null, 'readout');
  const message = el('p', null, 'labmessage');
  message.setAttribute('role', 'status');
  const sliders = {};
  for (const name of ['a', 'b']) {
    if (config[name] == null) continue;
    const label = el('label', null, 'coefficient'), input = el('input'), value = el('output');
    Object.assign(input, {type:'range', min:-(config.max ?? 3), max:config.max ?? 3, step:config.step ?? .5});
    input.setAttribute('aria-label', names[name] === name ? 'Coefficient ' + name : names[name]);
    input.oninput = () => { now[name] = Number(input.value); update(); };
    label.append(math(names[name]), input, value);
    side.append(label);
    sliders[name] = {input, value};
  }
  const reset = el('button', 'Reset');
  reset.type = 'button';
  reset.onclick = () => { now = start(); update(); };
  side.append(readout, message, reset);
  const body = el('div', null, 'labbody');
  body.append(svg, side);
  root.append(body);

  function arrow(from, to, kind, extra = '') {
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 1e-9) {
      make('circle', {cx:X(to[0]), cy:Y(to[1]), r:4, class:'dot ' + kind}, drawing);
      return;
    }
    make('line', {x1:X(from[0]), y1:Y(from[1]), x2:X(to[0]), y2:Y(to[1]), class:'arrow ' + kind + ' ' + extra,
      'marker-end':`url(#${uid + kind})`}, drawing);
  }
  function tag(at, text, kind) {
    const length = Math.hypot(...at) || 1;
    make('text', {x:X(at[0]) + 27 * at[0] / length, y:Y(at[1]) - 27 * at[1] / length + 5, 'text-anchor':'middle',
      class:'tag ' + kind}, drawing).textContent = text;
  }
  function syncControls() {
    for (const [name, handle] of Object.entries(handles)) {
      handle.setAttribute('cx', X(now[name][0]));
      handle.setAttribute('cy', Y(now[name][1]));
      handle.setAttribute('aria-valuenow', now[name][0]);
      handle.setAttribute('aria-valuetext', now[name].map(fmt).join(', '));
    }
    for (const [name, {input, value}] of Object.entries(sliders)) {
      input.value = now[name];
      value.textContent = fmt(now[name]);
    }
  }
  function through(point, direction) {
    const length = Math.hypot(...direction);
    if (!length) return;
    const end = k => point.map((x, i) => x + k * direction[i] / length);
    const [p, q] = [end(-25), end(25)];
    make('line', {x1:X(p[0]), y1:Y(p[1]), x2:X(q[0]), y2:Y(q[1]), class:'spanline'}, spanLayer);
  }
  const signed = x => x < 0 ? '(' + fmt(x) + ')' : fmt(x);
  // Compare the angle of two vectors and drop w onto the line through v.
  function updateDot(v, w) {
    const dot = v[0] * w[0] + v[1] * w[1], square = v[0] ** 2 + v[1] ** 2, zero = !square || !Math.hypot(...w);
    if (square) {
      const foot = v.map(x => x * dot / square);
      through([0, 0], v);
      make('line', {x1:X(w[0]), y1:Y(w[1]), x2:X(foot[0]), y2:Y(foot[1]), class:'legs'}, drawing);
      arrow([0, 0], v, 'v');
      arrow([0, 0], foot, 'sum');
    } else arrow([0, 0], v, 'v');
    arrow([0, 0], w, 'w');
    tag(v, names.v, 'v');
    tag(w, names.w, 'w');
    syncControls();
    readout.replaceChildren(math(`\\mathbf v \\cdot \\mathbf w = ${signed(v[0])}\\cdot${signed(w[0])} + ${signed(v[1])}\\cdot${signed(w[1])} = ${fmt(dot)}`, true));
    // Compute the angle from both products, so that right angles come out exact.
    const angle = Math.atan2(Math.abs(v[0] * w[1] - v[1] * w[0]), dot) * 180 / Math.PI;
    message.textContent = zero ? 'A zero vector has no direction, so there is no angle.' :
      'Angle ' + (Math.round(angle * 10) / 10) + '°. ' + (dot > 0 ? 'Less than a right angle.' : dot < 0 ? 'More than a right angle.' : 'The vectors are perpendicular.');
  }
  // Draw every point x with n · x = c.
  function updateNormal(n, c) {
    const square = n[0] ** 2 + n[1] ** 2;
    if (square) through(n.map(x => x * c / square), [-n[1], n[0]]);
    arrow([0, 0], n, 'v');
    tag(n, names.v, 'v');
    syncControls();
    const term = (x, name) => (x === 1 ? '' : x === -1 ? '-' : fmt(x)) + name;
    const left = !n[0] && !n[1] ? '0' : !n[0] ? term(n[1], 'y') : !n[1] ? term(n[0], 'x') :
      term(n[0], 'x') + (n[1] < 0 ? ' - ' : ' + ') + term(Math.abs(n[1]), 'y');
    readout.replaceChildren(math(left + ' = ' + fmt(c), true));
    message.textContent = square ? (c === 0 ? 'The line passes through the origin.' : '') :
      c === 0 ? 'Every point satisfies 0 = 0, so this is not a line.' : 'No point satisfies this equation.';
  }
  function update() {
    const {v, w, a, b} = now, origin = [0, 0];
    const av = v.map(x => a * x), bw = w && w.map(x => b * x), sum = w ? av.map((x, i) => x + bw[i]) : av;
    const scaled = !!sliders.a || !!sliders.b;
    drawing.replaceChildren();
    spanLayer.replaceChildren();
    if (mode === 'dot') return updateDot(v, w);
    if (mode === 'normal') return updateNormal(v, a);
    if (mode === 'line') through(v, w);
    if (config.span && w) {
      const parallel = Math.abs(v[0] * w[1] - v[1] * w[0]) < 1e-9, along = Math.hypot(...v) ? v : w;
      if (!parallel) make('rect', {width:size, height:size, class:'spanplane'}, spanLayer);
      else if (Math.hypot(...along)) {
        const k = 20 / Math.hypot(...along);
        make('line', {x1:X(-k * along[0]), y1:Y(-k * along[1]), x2:X(k * along[0]), y2:Y(k * along[1]), class:'spanline'}, spanLayer);
      }
      message.textContent = !parallel ? 'The span is the whole plane.' :
        Math.hypot(...along) ? 'Both arrows lie on one line, so the span is only that line.' : 'Both vectors are zero, so the span is one point.';
    }
    if (!w && !scaled) {
      make('path', {d:`M${X(0)} ${Y(0)}H${X(v[0])}V${Y(v[1])}`, class:'legs'}, drawing);
    }
    if (w) {
      arrow(av, sum, 'w', 'moved');
      if (scaled) arrow(origin, av, 'v', 'moved');
      else arrow(bw, sum, 'v', 'moved');
      arrow(origin, sum, 'sum');
    } else if (scaled) arrow(origin, av, 'sum');
    arrow(origin, v, 'v');
    if (w) arrow(origin, w, 'w');
    tag(v, names.v, 'v');
    if (w) tag(w, names.w, 'w');
    if (w || scaled) {
      const same = other => other && Math.hypot(sum[0] - other[0], sum[1] - other[1]) < .3;
      if (!same(v) && !same(w)) tag(sum, w ? names.sum : 'result', 'sum');
    }
    syncControls();
    const coefficient = (name, x) => sliders[name] ? signed(x) : '';
    const tex = !w && !scaled ? '\\mathbf v = ' + vec(v) :
      coefficient('a', a) + vec(v) + (w ? ' + ' + coefficient('b', b) + vec(w) : '') + ' = ' + vec(sum);
    readout.replaceChildren(math(tex, true));
    const outside = sum.some(x => Math.abs(x) > range);
    if (config.target) {
      const hit = sum.every((x, i) => Math.abs(x - config.target[i]) < 1e-9);
      root.classList.toggle('hit', hit);
      message.textContent = hit ? 'You reached the target.' : outside ? 'The sum has left the grid.' : 'Not at the target yet.';
    } else if (!config.span) message.textContent = outside ? 'The result has left the grid. The numbers still hold.' : '';
  }
  update();
  return root;
}

function number(text) {
  const match = text.trim().replace(/[−–]/g, '-').replace(',', '.').match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:\s*\/\s*(\d+\.?\d*))?$/);
  if (!match) return NaN;
  return Number(match[1]) / (match[2] == null ? 1 : Number(match[2]));
}
function problem(item, index) {
  const box = el('article', null, 'problem');
  box.append(el('div', 'Problem ' + (index + 1) + ' · ' + item.kind, 'eyebrow'), rich(el('div', null, 'problemtext'), item.prompt));
  if (item.check) {
    const form = el('form', null, 'check'), feedback = el('p', null, 'checkresult');
    feedback.setAttribute('role', 'status');
    const inputs = item.check.labels.map(name => {
      const label = el('label'), input = el('input');
      Object.assign(input, {type:'text', autocomplete:'off'});
      label.append(rich(el('span'), name, false), input);
      form.append(label);
      return input;
    });
    const button = el('button', 'Check', 'pill light');
    form.append(button);
    form.onsubmit = event => {
      event.preventDefault();
      const values = inputs.map(input => number(input.value));
      const bad = values.some(x => !Number.isFinite(x));
      const right = !bad && values.every((x, i) => Math.abs(x - item.check.values[i]) < 1e-6);
      feedback.className = 'checkresult ' + (right ? 'right' : 'wrong');
      feedback.textContent = bad ? 'Enter a number in each box. Fractions such as -5/2 work too.' :
        right ? 'Correct.' : 'Not yet. Check each entry again, or open the hint.';
    };
    box.append(form, feedback);
  }
  for (const [title, text] of [['Hint', item.hint], ['Worked solution', item.solution]]) {
    if (!text) continue;
    const details = el('details');
    details.append(el('summary', title), rich(el('div'), text));
    box.append(details);
  }
  return box;
}

return {rich, say, lab, problem};
})();
