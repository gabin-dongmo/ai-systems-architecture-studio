'use strict';

// Code samples, request traces, load experiments and practice problems.
// Lesson text stays data. Everything here builds DOM nodes and never parses HTML from a lesson.
window.StudioKit = (() => {
function el(name, text, className) {
  const node = document.createElement(name);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function inline(node, text) {
  // `code`, **bold** and *italic*.
  const pattern = /`([^`\n]+)`|\*\*(.+?)\*\*|\*(\S(?:.*?\S)?)\*/g;
  let from = 0, match;
  while ((match = pattern.exec(text))) {
    if (match.index > from) node.append(text.slice(from, match.index));
    if (match[1] != null) node.append(el('code', match[1]));
    else node.append(inline(el(match[2] != null ? 'strong' : 'em'), match[2] ?? match[3]));
    from = pattern.lastIndex;
  }
  if (from < text.length) node.append(text.slice(from));
  return node;
}

function code(text, language) {
  const pre = el('pre', null, 'codeblock');
  pre.tabIndex = 0;
  pre.setAttribute('role', 'region');
  pre.setAttribute('aria-label', language === 'sh' ? 'Command' : 'Code sample');
  pre.append(el('code', text));
  return pre;
}

// Fill a node with paragraphs, lists and fenced code. Set block to false inside buttons and headings.
const fence = /^```(\w*)\n([\s\S]*?)\n```[ \t]*$/gm;
function rich(node, text, block = true) {
  node.replaceChildren();
  node.classList.add('rich');
  if (!block) return inline(node, text.replace(fence, '(The code is in the lesson.)'));
  const prose = value => {
    for (const part of value.trim().split(/\n\s*\n/)) {
      if (!part.trim()) continue;
      const lines = part.trim().split('\n');
      const bullet = lines.every(line => /^- /.test(line));
      const number = lines.every(line => /^\d+\. /.test(line));
      if (bullet || number) {
        const list = el(bullet ? 'ul' : 'ol');
        list.append(...lines.map(line => inline(el('li'), line.replace(/^(- |\d+\. )/, ''))));
        node.append(list);
      } else node.append(inline(el('div', null, 'para'), lines.join(' ')));
    }
  };
  let from = 0;
  for (const match of text.matchAll(fence)) {
    prose(text.slice(from, match.index));
    node.append(code(match[2], match[1]));
    from = match.index + match[0].length;
  }
  prose(text.slice(from));
  return node;
}

// The words a device voice reads aloud.
function say(text) {
  return text.replace(fence, (_, language) => language === 'sh' ? 'Run the command on screen.' : 'See the code on screen.')
    .replace(/`([^`\n]+)`/g, (_, x) => x.replace(/[_/]/g, ' ').replace(/\.(?=\w)/g, ' dot '))
    .replace(/\*\*?|^(?:- |\d+\. )/gm, '').replace(/\s+/g, ' ').trim();
}

function frame(config) {
  const root = el('section', null, 'lab');
  root.setAttribute('aria-label', 'Experiment. ' + config.title);
  root.append(el('div', 'Experiment', 'eyebrow'), el('h3', config.title), rich(el('div', null, 'labprompt'), config.prompt));
  return root;
}
const button = (text, onclick, className = '') => {
  const node = el('button', text, className);
  node.type = 'button';
  node.onclick = onclick;
  return node;
};
const count = n => n.toLocaleString('en-US');

// Follow a request. Some steps ask for a prediction first.
let serial = 0;
const places = {user:'Browser', edge:'Edge', app:'Application', data:'Database'};
const time = ms => ms < 1000 ? count(Math.round(ms)) + ' ms' : (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + ' s';
function trace(config) {
  const root = frame(config), id = 'trace' + (++serial);
  const bar = el('div', null, 'tracebar'), pick = el('select');
  const label = el('label', 'Request');
  label.htmlFor = pick.id = id;
  pick.append(...config.scenarios.map((x, i) => { const o = el('option', x.name); o.value = i; return o; }));
  bar.append(label, pick);
  const list = el('ol', null, 'trace'), question = el('div', null, 'predict'), total = el('p', null, 'tracetotal');
  list.setAttribute('aria-live', 'polite');
  let run, at, elapsed, answered;
  const next = button('Next step', step, 'pill'), reset = button('Start over', start);
  const actions = el('div', null, 'traceactions');
  actions.append(next, reset);
  root.append(bar, list, question, total, actions);

  function start() {
    run = config.scenarios[pick.value || 0];
    at = elapsed = 0;
    answered = false;
    list.replaceChildren();
    show();
  }
  function show() {
    const upcoming = run.events[at];
    question.replaceChildren();
    next.disabled = !upcoming;
    next.textContent = upcoming ? 'Next step' : 'Page received';
    if (upcoming?.ask && !answered) {
      next.disabled = true;
      const heading = inline(el('p'), upcoming.ask.question), feedback = el('p', null, 'labmessage');
      feedback.setAttribute('role', 'status');
      heading.id = id + 'q' + at;
      const group = el('div', null, 'choices');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', heading.id);
      for (const choice of upcoming.ask.choices) {
        const option = button('', () => {
          for (const other of group.children) other.setAttribute('aria-pressed', other === option);
          feedback.replaceChildren();
          inline(feedback, choice.feedback);
          answered = true;
          next.disabled = false;
        });
        inline(option, choice.label);
        option.setAttribute('aria-pressed', 'false');
        group.append(option);
      }
      question.append(heading, group, feedback);
    }
    total.textContent = `Elapsed: ${time(elapsed)}.`;
  }
  function step() {
    const event = run.events[at++];
    answered = false;
    const item = el('li', null, 'event ' + event.who), head = el('div', null, 'eventhead');
    head.append(el('b', places[event.who]), inline(el('span'), event.title));
    if (event.ms) {
      elapsed += event.ms;
      head.append(el('small', '+' + time(event.ms)));
    }
    item.append(head);
    if (event.body) item.append(el('pre', event.body));
    list.append(item);
    show();
    if (next.disabled) question.querySelector('button')?.focus({preventScroll:true});
  }
  pick.onchange = start;
  start();
  return root;
}

// Labelled sliders and a Reset button. draw() runs after every change.
function sliders(side, now, rows, draw) {
  const start = {...now}, show = [];
  const update = () => { show.forEach(f => f()); draw(); };
  for (const [key, name, min, max, step, unit] of rows) {
    const label = el('label', null, 'slider'), input = el('input'), value = el('output');
    Object.assign(input, {type:'range', min, max, step});
    input.oninput = () => { now[key] = Number(input.value); update(); };
    label.append(el('span', name), value, input);
    side.append(label);
    show.push(() => {
      input.value = now[key];
      value.textContent = count(now[key]) + unit;
      input.setAttribute('aria-valuetext', value.textContent);
    });
  }
  side.append(button('Reset', () => { Object.assign(now, start); update(); }));
  return update;
}

// From visits per day to requests per second, servers and data.
function estimate(config) {
  const root = frame(config), now = {};
  for (const key of ['visits', 'requests', 'peak', 'size', 'capacity']) now[key] = config[key];
  const body = el('div', null, 'labbody'), side = el('div', null, 'labside'), facts = el('dl', null, 'facts');
  const value = {};
  for (const [key, name] of [['average', 'Average load'], ['top', 'Peak load'], ['servers', 'Servers at the peak, 60% busy'], ['data', 'Data sent per month']]) {
    const row = el('div');
    row.append(el('dt', name), value[key] = el('dd'));
    facts.append(row);
  }
  facts.setAttribute('aria-live', 'polite');
  const round = n => count(n < 10 ? Math.round(n * 10) / 10 : Math.round(n));
  sliders(side, now, [
    ['visits', 'Visits per day', 10000, 2000000, 10000, ''],
    ['requests', 'Requests per visit', 1, 50, 1, ''],
    ['peak', 'Peak compared with average', 1, 60, 1, '×'],
    ['size', 'Data per visit', 50, 5000, 50, ' KB'],
    ['capacity', 'One server handles, per second', 50, 1000, 50, ''],
  ], () => {
    const average = now.visits * now.requests / 86400, top = average * now.peak;
    const gigabytes = now.visits * now.size * 30 / 1e6;
    value.average.textContent = round(average) + ' requests/s';
    value.top.textContent = round(top) + ' requests/s';
    value.servers.textContent = count(Math.ceil(top / (now.capacity * .6)));
    value.data.textContent = gigabytes < 1000 ? round(gigabytes) + ' GB' : round(gigabytes / 1000) + ' TB';
  })();
  body.append(facts, side);
  root.append(body);
  return root;
}

// Response time in an M/M/c queue: random arrivals, random service times, one shared queue.
function queue(rate, workers, service) {
  const offered = rate * service / 1000, busy = offered / workers;
  if (busy >= 1) return null;
  let block = 1;
  for (let k = 1; k <= workers; k++) block = offered * block / (k + offered * block);
  const waits = block / (1 - busy * (1 - block)), gap = workers - 1 - offered;
  const slower = t => { const x = t / service; return Math.exp(-x) * (1 + waits * (Math.abs(gap) < 1e-9 ? x : (1 - Math.exp(-x * gap)) / gap)); };
  const percentile = share => {
    let low = 0, high = service;
    while (slower(high) > 1 - share) high *= 2;
    for (let i = 0; i < 40; i++) { const middle = (low + high) / 2; if (slower(middle) > 1 - share) low = middle; else high = middle; }
    return high;
  };
  return {busy, typical:percentile(.5), slow:percentile(.95)};
}

// Response time as load approaches capacity.
function load(config) {
  const root = frame(config), now = {rate:config.rate, workers:config.workers, service:config.service};
  const body = el('div', null, 'labbody'), side = el('div', null, 'labside'), main = el('div');
  const plot = svg('svg', {viewBox:'0 0 420 270', class:'plot', role:'img'});
  const status = el('p', null, 'big'), detail = el('p'), table = el('details'), rows = el('tbody');
  status.setAttribute('role', 'status');
  const grid = el('table', null, 'loadtable'), head = el('tr');
  head.append(...['Busy', 'Requests/s', 'Half are faster than', '95% are faster than'].map(x => { const th = el('th', x); th.scope = 'col'; return th; }));
  const thead = el('thead');
  thead.append(head);
  grid.append(thead, rows);
  table.append(el('summary', 'Show the curve as a table'), grid);
  const left = 52, right = 408, top = 30, bottom = 226;
  let capacity, tall;
  const x = rate => left + (right - left) * rate / capacity, y = ms => bottom - (bottom - top) * ms / tall;
  let hover, tip;
  plot.onpointermove = event => {
    const box = plot.getBoundingClientRect(), at = (event.clientX - box.left) * 420 / box.width;
    const rate = Math.round((at - left) / (right - left) * capacity), q = rate > 0 && queue(rate, now.workers, now.service);
    hover.style.display = tip.style.display = q ? '' : 'none';
    if (!q) return;
    hover.setAttribute('x1', x(rate)); hover.setAttribute('x2', x(rate));
    tip.setAttribute('x', Math.min(x(rate) + 6, right - 130));
    tip.textContent = `${count(rate)} requests/s: ${time(q.slow)}`;
  };
  plot.onpointerleave = () => { hover.style.display = tip.style.display = 'none'; };
  sliders(side, now, [
    ['rate', 'Requests arriving per second', 5, 600, 5, ''],
    ['workers', 'Workers', 1, 32, 1, ''],
    ['service', 'Average work per request', 10, 200, 10, ' ms'],
  ], () => {
    capacity = now.workers * 1000 / now.service;
    tall = now.service * 16;
    const q = queue(now.rate, now.workers, now.service);
    const points = [];
    for (let share = .01; share < .9995; share += share < .9 ? .01 : .0025) {
      const ms = queue(capacity * share, now.workers, now.service).slow;
      points.push(x(capacity * share).toFixed(1) + ',' + y(Math.min(ms, tall)).toFixed(1));
      if (ms > tall) break;
    }
    plot.replaceChildren(
      svg('text', {x:left - 44, y:14}, '95% of requests are faster than'),
      ...[0, .5, 1].flatMap(share => [
        svg('line', {x1:left, x2:right, y1:y(tall * share), y2:y(tall * share), class:'gridline'}),
        svg('text', {x:left - 8, y:y(tall * share) + 4, 'text-anchor':'end'}, time(tall * share))]),
      ...[0, .5].map(share => svg('text', {x:x(capacity * share), y:bottom + 18, 'text-anchor':share ? 'middle' : 'start'}, count(Math.round(capacity * share)))),
      svg('line', {x1:right, x2:right, y1:top, y2:bottom, class:'limit'}),
      svg('text', {x:right, y:bottom + 18, 'text-anchor':'end'}, 'capacity ' + count(Math.round(capacity))),
      svg('text', {x:(left + right) / 2, y:bottom + 38, 'text-anchor':'middle'}, 'Requests arriving per second'),
      svg('polyline', {points:points.join(' '), class:'curve'}),
      hover = svg('line', {y1:top, y2:bottom, class:'hover'}), tip = svg('text', {y:top + 16, class:'tip'}));
    hover.style.display = tip.style.display = 'none';
    if (q) plot.append(svg('circle', {cx:x(now.rate), cy:y(Math.min(q.slow, tall)), r:6, class:'here'}));
    const busy = Math.round(100 * now.rate / capacity);
    status.textContent = q ? `Workers are ${busy}% busy. 95% of requests finish within ${time(q.slow)}.` : `Overloaded. ${count(Math.round(now.rate))} arrive each second, and ${count(Math.round(capacity))} can be finished.`;
    detail.textContent = q ? `Half finish within ${time(q.typical)}. The work itself takes ${now.service} ms on average. The rest is waiting.` :
      now.rate - capacity < .5 ? 'Arrivals equal capacity, so there is no time to catch up after a burst. Waiting keeps growing.' :
      `The queue grows by ${count(Math.round(now.rate - capacity))} requests every second. After one minute, a new request waits about ${time(60000 * (now.rate - capacity) / capacity)}.`;
    plot.setAttribute('aria-label', `Response time rises slowly, then steeply, as load approaches ${count(Math.round(capacity))} requests per second. ` + status.textContent);
    rows.replaceChildren(...[.3, .5, .7, .8, .9, .95].map(share => {
      const row = el('tr'), item = queue(capacity * share, now.workers, now.service);
      row.append(...[Math.round(share * 100) + '%', count(Math.round(capacity * share)), time(item.typical), time(item.slow)].map(text => el('td', text)));
      return row;
    }));
  })();
  main.append(plot, status, detail);
  body.append(main, side);
  root.append(body, table);
  return root;
}
const svg = (name, attributes = {}, text) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, x] of Object.entries(attributes)) node.setAttribute(key, x);
  if (text != null) node.textContent = text;
  return node;
};

// Minutes of downtime in a 30-day month, in words.
function downtime(share) {
  const minutes = share * 43200;
  if (minutes >= 90) return (minutes / 60).toFixed(1) + ' hours';
  if (minutes >= 1) return (minutes < 10 ? minutes.toFixed(1) : Math.round(minutes)) + ' minutes';
  return Math.max(1, Math.round(minutes * 60)) + ' seconds';
}

// A request that needs every part in turn. Each part can have copies.
function chain(config) {
  const root = frame(config), body = el('div', null, 'chain'), result = el('p', null, 'big'), note = el('p');
  result.setAttribute('role', 'status');
  const now = config.parts.map(part => ({...part, copies:1, needed:true}));
  const draws = now.map(part => {
    const row = el('div', null, 'chainrow'), controls = el('div', null, 'chaincontrols');
    const need = el('input'), name = el('label', null, 'flex'), share = el('select'), copies = el('select');
    need.type = 'checkbox';
    name.append(need, el('b', part.name));
    share.setAttribute('aria-label', part.name + ', availability of one copy');
    copies.setAttribute('aria-label', part.name + ', copies');
    share.append(...[99, 99.5, 99.9, 99.95, 99.99].map(x => { const o = el('option', x + '%'); o.value = x; return o; }));
    copies.append(...[1, 2, 3].map(x => { const o = el('option', x + (x > 1 ? ' copies' : ' copy')); o.value = x; return o; }));
    need.onchange = () => { part.needed = need.checked; update(); };
    share.onchange = () => { part.percent = Number(share.value); update(); };
    copies.onchange = () => { part.copies = Number(copies.value); update(); };
    controls.append(name, share, copies);
    const track = el('div', null, 'downbar'), bar = el('i'), text = el('span');
    track.append(bar, text);
    row.append(controls, track);
    body.append(row);
    return worst => {
      need.checked = part.needed;
      share.value = part.percent;
      copies.value = part.copies;
      share.disabled = copies.disabled = !part.needed;
      const down = (1 - part.percent / 100) ** part.copies;
      bar.style.width = part.needed ? Math.max(.4, 62 * down / worst) + '%' : '0';
      text.textContent = part.needed ? downtime(down) : 'not needed for this action';
    };
  });
  function update() {
    const used = now.filter(part => part.needed);
    const downs = used.map(part => (1 - part.percent / 100) ** part.copies);
    const worst = Math.max(...downs, 1e-9), total = 1 - downs.reduce((all, x) => all * (1 - x), 1);
    draws.forEach(draw => draw(worst));
    if (!used.length) { result.textContent = 'This action needs nothing, so nothing can stop it.'; note.textContent = ''; return; }
    result.textContent = `Together: ${(100 * (1 - total)).toFixed(total < .0001 ? 4 : 2)}% available, or ${downtime(total)} of downtime in 30 days.`;
    note.textContent = `Largest cause: ${used.filter((part, i) => downs[i] > worst * .999).map(part => part.name).join(' and ')}.`;
  }
  const start = config.parts.map(part => ({...part, copies:1, needed:true}));
  const reset = button('Reset', () => { now.forEach((part, i) => Object.assign(part, start[i])); update(); });
  root.append(body, result, note, reset);
  update();
  return root;
}

// Boxes and labeled arrows on a grid. Every view is plain data from the lesson.
const boxKinds = {person:'Person', ours:'The system we build', part:'Part of our system', store:'Stores data', outside:'Belongs to someone else', plain:''};
function wrap(text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    if (lines.at(-1) && (lines.at(-1) + ' ' + word).length > width) lines.push(word);
    else lines[lines.length - 1] += (lines.at(-1) ? ' ' : '') + word;
  }
  return lines;
}
function diagram(config) {
  const root = frame(config), id = 'diagram' + (++serial), bar = el('div', null, 'tracebar'), pick = el('select'), label = el('label', 'Diagram');
  label.htmlFor = pick.id = id;
  pick.append(...config.views.map((x, i) => { const o = el('option', x.name); o.value = i; return o; }));
  bar.append(label, pick);
  const title = el('h4'), scroller = el('div', null, 'diagramscroll'), key = el('p', null, 'small diagramkey'), note = el('div');
  scroller.tabIndex = 0;
  scroller.setAttribute('role', 'region');
  scroller.setAttribute('aria-label', 'Diagram. Scroll sideways if it does not fit.');
  root.append(bar, title, scroller, key, note);
  const W = 182, H = 104, DX = 274, DY = 174;
  function show() {
    const view = config.views[pick.value || 0], at = new Map(view.boxes.map(box => [box.id, box]));
    const center = box => [14 + W / 2 + box.col * DX, 8 + H / 2 + box.row * DY];
    const width = 28 + W + DX * Math.max(...view.boxes.map(b => b.col)), height = 16 + H + DY * Math.max(...view.boxes.map(b => b.row));
    const plot = svg('svg', {viewBox:`0 0 ${width} ${height}`, class:'diagram', role:'img'});
    plot.style.minWidth = Math.round(width * .8) + 'px';
    plot.style.maxWidth = width + 'px';
    plot.setAttribute('aria-label', (view.title || view.name) + '. ' + view.boxes.map(b => b.name + (b.does ? ': ' + b.does : '')).join('. ') + '. ' +
      view.lines.map(l => `${at.get(l.from).name} to ${at.get(l.to).name}${l.label ? ': ' + l.label : ''}`).join('. '));
    const defs = svg('defs'), arrow = svg('marker', {id:id + 'arrow', viewBox:'0 0 10 10', refX:9, refY:5, markerWidth:8, markerHeight:8, orient:'auto'});
    arrow.append(svg('path', {d:'M0 0 10 5 0 10z', class:'arrowhead'}));
    defs.append(arrow);
    plot.append(defs);
    const texts = [];
    for (const line of view.lines) {
      const [ax, ay] = center(at.get(line.from)), [bx, by] = center(at.get(line.to)), dx = bx - ax, dy = by - ay;
      // Cut the line where it meets each box.
      const cut = Math.min(Math.abs(W / 2 / (dx || 1e-9)), Math.abs(H / 2 / (dy || 1e-9)));
      const x1 = ax + dx * cut, y1 = ay + dy * cut, x2 = bx - dx * cut, y2 = by - dy * cut;
      plot.append(svg('line', {x1, y1, x2, y2, class:'arrow', ...(line.label || view.arrows ? {'marker-end':`url(#${id}arrow)`} : {})}));
      if (line.label) {
        const words = wrap(line.label, dy ? 22 : 14), text = svg('text', {class:'linelabel', 'text-anchor':'middle'});
        words.forEach((part, i) => text.append(svg('tspan', {x:(x1 + x2) / 2, y:(y1 + y2) / 2 + (dy ? 4 - (words.length - 1) * 7 : 8 - words.length * 14) + i * 14}, part)));
        texts.push(text);
      }
    }
    for (const box of view.boxes) {
      const [x, y] = center(box), group = svg('g', {class:'box ' + box.kind});
      group.append(svg('rect', {x:x - W / 2, y:y - H / 2, width:W, height:H, rx:box.kind === 'person' ? 26 : 7}));
      const does = box.does ? wrap(box.does, 27) : [], lines = [[box.name, 'boxname'], ...(box.type ? [[box.type, 'boxtype']] : []), ...does.map(x => [x, 'boxdoes'])];
      lines.forEach(([text, style], i) => group.append(svg('text', {x, y:y + 5 + (i - (lines.length - 1) / 2) * 17, class:style, 'text-anchor':'middle'}, text)));
      plot.append(group);
    }
    plot.append(...texts);
    title.textContent = view.title || '';
    title.hidden = !view.title;
    scroller.replaceChildren(plot);
    const kinds = [...new Set(view.boxes.map(b => b.kind))].filter(kind => boxKinds[kind]);
    key.replaceChildren(...kinds.map(kind => { const item = el('span'); item.append(el('i', null, 'swatch ' + kind), boxKinds[kind]); return item; }));
    rich(note, view.note);
  }
  pick.onchange = show;
  show();
  return root;
}
// Sort statements. Every answer explains itself at once.
function match(config) {
  const root = frame(config), list = el('ol', null, 'match'), score = el('p', null, 'labmessage');
  score.setAttribute('role', 'status');
  let right, done;
  function start() {
    right = done = 0;
    score.textContent = '';
    list.replaceChildren(...config.items.map(item => {
      const row = el('li'), id = 'match' + (++serial), text = inline(el('p'), item.text), group = el('div', null, 'matchchoices'), why = el('p', null, 'matchwhy');
      text.id = id;
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', id);
      why.setAttribute('role', 'status');
      for (const name of config.options) {
        const option = button(name, () => {
          const ok = name === item.answer;
          for (const other of group.children) {
            other.disabled = true;
            other.setAttribute('aria-pressed', other === option);
            if (other.textContent === item.answer) other.classList.add('answer');
          }
          inline(why, (ok ? '**Yes.** ' : `**No, ${item.answer[0].toLowerCase() + item.answer.slice(1)}.** `) + item.why);
          right += ok;
          if (++done === config.items.length) score.textContent = `${right} of ${done} right.`;
        });
        option.setAttribute('aria-pressed', 'false');
        group.append(option);
      }
      row.append(text, group, why);
      return row;
    }));
  }
  root.append(list, score, button('Start over', start));
  start();
  return root;
}
const lab = config => ({trace, estimate, load, chain, diagram, match})[config.kind](config);

function number(text) {
  const value = text.trim().replace(/[−–]/g, '-').replace(/%$/, '').replace(/(\d)[ ,](?=\d{3}\b)/g, '$1').replace(',', '.');
  return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value.trim()) ? Number(value) : NaN;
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
    form.append(el('button', 'Check', 'pill light'));
    form.onsubmit = event => {
      event.preventDefault();
      const values = inputs.map(input => number(input.value)), bad = values.some(Number.isNaN);
      const right = !bad && values.every((x, i) => Math.abs(x - item.check.values[i]) <= (item.check.tolerance ?? 1e-6));
      feedback.className = 'checkresult ' + (right ? 'right' : 'wrong');
      feedback.textContent = bad ? 'Enter a number in each box.' : right ? 'Correct.' : 'Not yet. Check your working, or open the hint.';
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
