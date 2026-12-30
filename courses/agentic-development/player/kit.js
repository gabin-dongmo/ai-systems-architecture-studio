'use strict';

// Code samples, agent traces, sliders and practice problems.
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

// Step through a run. Some steps ask for a prediction first.
let serial = 0;
const people = {user:'You', model:'Model', code:'Your code'};
function trace(config) {
  const root = frame(config), id = 'trace' + (++serial);
  const bar = el('div', null, 'tracebar'), pick = el('select');
  const label = el('label', 'Run');
  label.htmlFor = pick.id = id;
  pick.append(...config.scenarios.map((x, i) => { const o = el('option', x.name); o.value = i; return o; }));
  bar.append(label, pick);
  const list = el('ol', null, 'trace'), question = el('div', null, 'predict'), total = el('p', null, 'tracetotal');
  list.setAttribute('aria-live', 'polite');
  let run, at, sent, calls, answered;
  const next = button('Next step', step, 'pill'), reset = button('Start over', start);
  const actions = el('div', null, 'traceactions');
  actions.append(next, reset);
  root.append(bar, list, question, total, actions);

  function start() {
    run = config.scenarios[pick.value || 0];
    at = sent = calls = 0;
    answered = false;
    list.replaceChildren();
    show();
  }
  function show() {
    const upcoming = run.events[at];
    question.replaceChildren();
    next.disabled = !upcoming;
    next.textContent = upcoming ? 'Next step' : 'End of run';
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
    total.textContent = calls ? `${calls} model call${calls > 1 ? 's' : ''}. ${count(sent)} input tokens sent in total.` : 'No model calls yet.';
  }
  function step() {
    const event = run.events[at++];
    answered = false;
    const item = el('li', null, 'event ' + event.who), head = el('div', null, 'eventhead');
    head.append(el('b', people[event.who]), inline(el('span'), event.title));
    if (event.sent) {
      calls++;
      sent += event.sent;
      head.append(el('small', count(event.sent) + ' tokens in'));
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

// How reliability and input tokens change with the number of steps.
function steps(config) {
  const root = frame(config), start = {rate:config.rate, count:config.count, base:config.base, added:config.added};
  let now = {...start};
  const body = el('div', null, 'labbody'), side = el('div', null, 'labside'), main = el('div');
  const grid = el('div', null, 'runs'), chance = el('p', null, 'big'), tokens = el('p');
  grid.setAttribute('aria-hidden', 'true');
  grid.append(...Array.from({length:100}, () => el('i')));
  chance.setAttribute('role', 'status');
  const inputs = [];
  for (const [key, name, min, max, step, unit] of [
    ['rate', 'Each step goes right', 80, 100, .5, '%'], ['count', 'Steps in the run', 1, 30, 1, ''],
    ['base', 'Tokens in the first call', 500, 10000, 500, ''], ['added', 'Tokens each step adds', 100, 3000, 100, '']]) {
    const label = el('label', null, 'slider'), input = el('input'), value = el('output');
    Object.assign(input, {type:'range', min, max, step});
    input.oninput = () => { now[key] = Number(input.value); update(); };
    label.append(el('span', name), value, input);
    side.append(label);
    inputs.push(() => { input.value = now[key]; value.textContent = count(now[key]) + unit; });
  }
  side.append(button('Reset', () => { now = {...start}; update(); }));
  main.append(grid, chance, tokens);
  body.append(main, side);
  root.append(body);
  function update() {
    inputs.forEach(f => f());
    const right = 100 * (now.rate / 100) ** now.count, whole = Math.round(right);
    [...grid.children].forEach((dot, i) => dot.classList.toggle('good', i < whole));
    chance.textContent = `About ${whole} of 100 runs get every step right.`;
    const total = now.count * now.base + now.added * now.count * (now.count - 1) / 2;
    tokens.textContent = `One run sends ${count(total)} input tokens over ${now.count} call${now.count > 1 ? 's' : ''}. The last call alone sends ${count(now.base + now.added * (now.count - 1))}.`;
  }
  update();
  return root;
}
const lab = config => (config.kind === 'steps' ? steps : trace)(config);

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
