'use strict';

(() => {
const {rich, say, lab, problem} = window.StudioMath;
const $ = id => document.getElementById(id);
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const two = value => String(Math.floor(value)).padStart(2, '0');
const clock = seconds => Math.floor(seconds / 60) + ':' + two(seconds % 60);
const count = (n, term) => n + ' ' + term + (n === 1 ? '' : 's');
const validID = id => typeof id === 'string' && /^[a-z0-9][a-z0-9._-]*$/i.test(id);

function element(name, text, className) {
  const node = document.createElement(name);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function control(id, text, className) {
  const button = element('button', text, className);
  button.id = id;
  return button;
}

function options(select, labels) {
  select.replaceChildren(...labels.map((label, i) => new Option(label, String(i))));
}

function linkFor(name, value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    const link = element('a', name + ' ↗');
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  } catch {
    return null;
  }
}

function mediaFor(lesson) {
  const path = lesson.media ?? (lesson.simple ? null : 'media/' + lesson.id + '.mp4');
  if (path == null) return null;
  // Restrict playback and downloads to relative files in this library.
  if (!/^media\/(?:[a-z0-9_][a-z0-9 ._-]*\/)*[a-z0-9_][a-z0-9 ._-]*$/i.test(path)) {
    throw Error('Check the local media path for chapter ' + lesson.id + '.');
  }
  return path;
}

const data = window.STUDIO;
const db = new Map();
try {
  if (!data || !data.id || !data.title || !Array.isArray(data.lessons) || !data.lessons.length) {
    throw Error('Check that player/library.js contains a title, a library ID and at least one chapter.');
  }
  for (const chapter of data.lessons) {
    if (!validID(chapter.id) || db.has(chapter.id) || !chapter.title ||
        !Array.isArray(chapter.text) || !chapter.text.length ||
        chapter.text.some(t => typeof t !== 'string' || !t.trim())) {
      throw Error('Check that each chapter has a unique ID, a title and at least one passage.');
    }
    const media = mediaFor(chapter);
    const text = chapter.text;
    const heads = text.map((_, i) => [chapter.heads?.[i]?.[0] || 'Passage ' + (i + 1), chapter.heads?.[i]?.[1] || '']);
    const s = media ? chapter.s : text.map((_, i) => i);
    if (!Array.isArray(s) || s.length !== text.length || s.some((t, i) =>
        !Number.isFinite(t) || t < 0 || (i > 0 && t <= s[i - 1]))) {
      throw Error('Check the passage start times in chapter ' + chapter.id + '.');
    }
    const sources = (chapter.sources || []).filter(([label, url]) => linkFor(label, url));
    const audio = !!media && (chapter.audio || /\.(mp3|m4a|wav|aac|ogg|opus|flac|weba)$/i.test(media));
    db.set(chapter.id, {...chapter, media, audio, heads, s, sources});
  }
} catch (error) {
  $('loadReason').textContent = error.message;
  return;
}

const lessons = Array.from(db.values());
const playlist = Array.from(db.keys());
const views = data.views || [];
const video = $('video');
const stateKey = 'study-studio:' + data.id + ':1';
const rates = Array.from($('speed').options, opt => Number(opt.value));
const blank = () => Object.create(null);
let current, queue, group, beat = -1, frame = -1, view = 'diagram';
let targetTime = null, previousTime = null, token = 0, lastSave = -1;
let storageIssue = '', blocked = false, pendingRestore = null, undo = null;
let modalPlaying = false;
const emptyState = () => ({
  progress:blank(), notes:blank(), finished:blank(), last:playlist[0],
  auto:true, rate:1, waitForMe:false, queue:null, voice:'', muted:false
});

// Pull only recognized fields out of storage and backups. Never merge objects from a file.
function validatedState(input, restoring) {
  const state = emptyState();
  const record = x => x && typeof x === 'object' && !Array.isArray(x);
  const check = valid => {
    if (!valid) throw Error('This backup contains invalid settings or chapter data.');
  };
  check(record(input));
  for (const [field, valid] of [
    ['progress', v => Number.isFinite(v) && v >= 0],
    ['notes', v => typeof v === 'string'],
    ['finished', v => typeof v === 'boolean']
  ]) {
    check(record(input[field]));
    for (const [id, value] of Object.entries(input[field])) {
      check(validID(id) && valid(value));
      // A smaller selection from a library can still carry notes for the other chapters.
      const lesson = db.get(id);
      if (lesson && field === 'progress') {
        const inRange = lesson.media ? !lesson.duration || value <= lesson.duration :
          Number.isInteger(value) && value < lesson.text.length;
        if (!inRange) {
          // Editing a lesson can invalidate its bookmark. Keep the other local data.
          check(!restoring);
          state.progress[id] = 0;
          continue;
        }
      } else if (!lesson && restoring) {
        throw Error('This backup includes chapters outside this library. Open the matching library to restore it.');
      }
      state[field][id] = value;
    }
  }
  for (const key of ['auto','waitForMe','muted']) {
    check(typeof input[key] === 'boolean');
    state[key] = input[key];
  }
  check(rates.includes(input.rate) && typeof input.voice === 'string');
  state.rate = input.rate;
  state.voice = input.voice;
  check(validID(input.last) && (!restoring || db.has(input.last)));
  if (db.has(input.last)) state.last = input.last;
  const q = input.queue;
  if (q !== null) {
    check(record(q) && typeof q.name === 'string' && Array.isArray(q.ids) && q.ids.length &&
          q.ids.every(validID) && new Set(q.ids).size === q.ids.length && q.ids.includes(input.last));
    if (q.ids.every(id => db.has(id))) state.queue = {name:q.name, ids:q.ids.slice()};
    else if (restoring) throw Error('This playlist includes a chapter that’s missing from your library.');
  }
  return state;
}

let state = emptyState();
try {
  const saved = localStorage.getItem(stateKey);
  if (saved) state = validatedState(JSON.parse(saved), false);
} catch {
  blocked = true;
  storageIssue = 'The browser couldn’t read your saved progress. Back up your work before you leave.';
}

const chapterFields = ['progress', 'notes', 'finished'];
const unlistedNotes = Object.keys(state.notes).filter(id => !db.has(id) && state.notes[id].trim());
const backupNotice = unlistedNotes.length ?
  'JSON backups skip unlisted chapters. Their notes stay in this browser. Choose Export notes to save all your notes.' : '';
if (backupNotice) one('footer').append(element('p', backupNotice, 'small'));

function save() {
  if (!blocked) {
    try {
      localStorage.setItem(stateKey, JSON.stringify(state));
      storageIssue = '';
    } catch {
      storageIssue = 'The browser couldn’t save your progress. Back up your work before you leave.';
    }
  }
  $('local').textContent = storageIssue || 'Saved in this browser';
  $('saveStatus').textContent = storageIssue || 'Your notes and progress stay in this browser.';
  $('settings').textContent = storageIssue ? 'Back up now' : 'My progress';
}

function position(force = false) {
  if (!current?.media || video.error || video.readyState < 1 || targetTime !== null ||
      video.ended || !Number.isFinite(video.currentTime)) return;
  const sec = Math.floor(video.currentTime);
  if (!force && sec === lastSave) return;
  lastSave = sec;
  state.progress[current.id] = video.currentTime;
  save();
}

function download(name, content, type = 'text/markdown;charset=utf-8') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], {type}));
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

function summary(st) {
  return count(playlist.filter(id => st.finished[id]).length, 'chapter') + ' finished · ' +
         count(playlist.filter(id => st.notes[id]?.trim()).length, 'note');
}

function showProgress() {
  $('progressSummary').textContent = [summary(state), backupNotice].filter(Boolean).join(' · ');
  if (!$('progress').open) showModal('progress');
}

let restoreRequest = 0;
function cancelRestore() {
  restoreRequest++;
  pendingRestore = null;
  $('restoreReview').hidden = true;
  $('restoreStatus').textContent = '';
}

$('settings').onclick = showProgress;
$('cancelRestore').onclick = cancelRestore;
$('progress').addEventListener('close', () => {
  if ($('progress').open) return;
  cancelRestore();
  undo = null;
  $('undoRestore').hidden = true;
});
$('backup').onclick = () => {
  position(true);
  const active = {...state};
  for (const field of chapterFields) {
    active[field] = Object.fromEntries(Object.entries(state[field]).filter(([id]) => db.has(id)));
  }
  const payload = {version:1, studioId:data.id, savedAt:new Date().toISOString(), state:active};
  download('study-progress.json', JSON.stringify(payload, null, 2), 'application/json');
};
$('restore').onclick = () => {
  cancelRestore();
  $('restoreFile').value = '';
  $('restoreFile').click();
};
$('restoreFile').onchange = async () => {
  const file = $('restoreFile').files[0];
  if (!file) return;
  showProgress();
  cancelRestore();
  const request = restoreRequest;
  try {
    if (file.size > 32 * 1024 * 1024) throw Error('Choose a JSON backup smaller than 32 MB.');
    const payload = JSON.parse(await file.text());
    if (!payload || payload.version !== 1) throw Error('Choose a supported Study Studio backup.');
    if (payload.studioId !== data.id) throw Error('This backup belongs to another library.');
    const next = validatedState(payload.state, true);
    if (request !== restoreRequest || !$('progress').open) return;
    pendingRestore = next;
    $('backupDetails').textContent = summary(next) + ' · Resume ' + db.get(next.last).title;
    $('restoreReview').hidden = false;
  } catch (error) {
    if (request !== restoreRequest || !$('progress').open) return;
    $('restoreStatus').textContent = (error instanceof SyntaxError ? 'Choose a valid JSON backup.' : error.message) +
      ' Your current progress hasn’t changed.';
  }
};

function replaceProgress(next) {
  position(true);
  const previous = state;
  // A backup only replaces chapters that belong to the current playlist.
  for (const field of chapterFields) {
    for (const [id, value] of Object.entries(previous[field])) {
      if (!db.has(id)) next[field][id] = value;
    }
  }
  // Discard the outgoing player's timestamp before installing a restored position.
  current = null;
  modalPlaying = false;
  state = next;
  blocked = false;
  applyQueue();
  loadChapter(state.last);
  cancelRestore();
  showProgress();
  return previous;
}
$('confirmRestore').onclick = () => {
  if (!pendingRestore) return;
  undo = replaceProgress(pendingRestore);
  $('undoRestore').hidden = false;
  $('restoreStatus').textContent = storageIssue || 'Backup restored. Close this window to resume.';
};
$('undoRestore').onclick = () => {
  if (!undo) return;
  replaceProgress(undo);
  undo = null;
  $('undoRestore').hidden = true;
  $('restoreStatus').textContent = storageIssue || 'Your previous progress is back.';
};
all('[data-action]').forEach(button => button.onclick = () => $(button.dataset.action).click());

function applyQueue() {
  queue = state.queue?.ids || playlist;
  group = state.queue?.name || '';
}
function fullQueue() {
  state.queue = null;
  applyQueue();
}
function updateNext() {
  const index = queue.indexOf(current.id);
  const next = db.get(queue[index + 1]);
  $('place').textContent = (group ? 'Playlist ' : 'Chapter ') + (index + 1) + ' of ' + queue.length;
  $('prev').disabled = index <= 0;
  $('next').disabled = !next;
  $('nextTitle').textContent = next ? next.id + ' · ' + next.title :
    group ? 'Return to all chapters' : queue.length === 1 ? 'Replay this chapter' : 'Return to the first chapter';
  $('upLabel').textContent = next ? (group ? 'Up next in this playlist' : 'Up next') : 'End of playlist';
  const n = playlist.filter(id => state.finished[id]).length;
  $('complete').textContent = n + ' of ' + playlist.length + ' finished';
  $('bar').style.width = 100 * n / playlist.length + '%';
}

function notice(message = '', retry = false) {
  $('notice').hidden = !message;
  one('#notice span').textContent = message;
  $('retry').hidden = !retry;
}

// A text-only chapter stores a passage number. A recording stores seconds.
const synth = window.speechSynthesis;
let voices = [], spoken = null, chunks = [], chunk = 0, speechDone = false;
function playing() {
  return current?.media ? !video.paused : !!spoken;
}
function label() {
  if (!current) return;
  const done = current.media ? video.ended : speechDone;
  const started = current.media ? (targetTime ?? video.currentTime) > 1 : beat > 0 || chunk > 0;
  $('start').textContent = done ? 'Replay' : playing() ? 'Pause' : started ? 'Resume' : current.media ? 'Play' : 'Listen';
}
function loadVoices() {
  if (!current || current.media) return;
  voices = synth && window.SpeechSynthesisUtterance ?
    synth.getVoices().filter(voice => voice.localService === true) : [];
  options($('voice'), voices.map(voice => voice.name + ' · ' + voice.lang));
  const match = voices.findIndex(voice => voice.voiceURI === state.voice);
  const preferred = voices.findIndex(voice => voice.lang?.split('-')[0] === (current.lang || data.lang || 'en').split('-')[0]);
  $('voice').selectedIndex = match >= 0 ? match : Math.max(0, preferred);
  $('voice').hidden = one('label[for=voice]').hidden = !voices.length;
  $('start').disabled = $('speed').disabled = !voices.length;
  $('voiceStatus').textContent = voices.length ? '' :
    'No local voice is available. Use the arrows to read each passage, or install a voice on your device and reopen this page.';
}
synth?.addEventListener?.('voiceschanged', loadVoices);
function stopSpeech() {
  if (!spoken) return;
  spoken = null;
  synth.cancel();
}
function pause() {
  if (current?.media) video.pause();
  else stopSpeech();
  label();
}
function speakPassage() {
  if (spoken) return;
  if (speechDone) seek(0, false);
  const voice = voices[$('voice').selectedIndex];
  if (!voice?.localService) {
    loadVoices();
    label();
    return;
  }
  if (!chunks.length) {
    // Short utterances make pause and retry resume near the last sentence.
    let text = say(current.text[beat]);
    while (text.length > 210) {
      const end = text.slice(0,210);
      const split = Math.max(end.lastIndexOf('. '), end.lastIndexOf('? '), end.lastIndexOf('! '));
      const space = end.lastIndexOf(' ');
      const n = split >= 50 ? split + 1 : space > 0 ? space : end.length;
      chunks.push(text.slice(0,n).trim());
      text = text.slice(n).trimStart();
    }
    if (text) chunks.push(text);
  }
  const utterance = spoken = new SpeechSynthesisUtterance(chunks[chunk]);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = state.rate;
  utterance.onend = () => {
    if (spoken !== utterance) return;
    spoken = null;
    if (++chunk < chunks.length) speakPassage();
    else if (beat + 1 < current.text.length) seek(beat + 1, true);
    else finish();
  };
  utterance.onerror = () => {
    if (spoken !== utterance) return;
    spoken = null;
    notice('The local voice stopped. Try another voice or continue reading.', true);
    label();
  };
  try {
    synth.speak(utterance);
    label();
  } catch {
    utterance.onerror();
  }
}
$('voice').onchange = () => {
  const resume = playing();
  stopSpeech();
  state.voice = voices[$('voice').selectedIndex]?.voiceURI || '';
  save();
  if (resume) startPlaying();
};

function startPlaying() {
  notice();
  if (!current.media) {
    speakPassage();
    return;
  }
  if (video.error) {
    mediaError();
    return;
  }
  const stamp = token;
  if (video.ended) video.currentTime = 0;
  video.play().catch(error => {
    if (stamp !== token || error.name === 'AbortError' || video.error) return;
    notice(error.name === 'NotAllowedError' ? 'The browser paused playback. Select Play to continue.' :
      'Playback stopped. Try again or open the transcript.', true);
    label();
  });
}
function seek(time, play = true) {
  let to = Math.max(0, time);
  if (current.media) {
    const duration = Number.isFinite(video.duration) ? video.duration : current.duration;
    if (duration) to = Math.max(0, Math.min(to, duration - .05));
    if (video.readyState >= 1) {
      targetTime = null;
      video.currentTime = to;
    } else targetTime = to;
  } else {
    to = Math.min(Math.floor(to), current.text.length - 1);
    stopSpeech();
    chunks = [];
    chunk = 0;
    speechDone = false;
    notice();
  }
  state.progress[current.id] = to;
  save();
  syncStep(to, true);
  if (play) startPlaying();
  label();
}

const phases = ['Outcome','Scope','Execution','Execution','Execution','Execution','Recovery','Evidence',
                'Implementation','Alternatives','Your decision','Worked answer'];
function sectionName(i) {
  if (current.simple) return current.heads[i][0];
  const n = i < 16 ? Math.floor(i / 2) : i - 8;
  return n >= 2 && n <= 5 ? 'Execution · ' + current.steps[n - 2][0] : phases[n];
}
function hook(button, rect, height) {
  const [x, y, w, h] = rect;
  Object.assign(button.style, {
    left:Number(x) / 16 + '%', top:Number(y) / height * 100 + '%',
    width:Number(w) / 16 + '%', height:Number(h) / height * 100 + '%'
  });
  return button;
}
function showFrame(time, force) {
  let f = 0;
  current.nav.forEach(([start], i) => { if (time + .005 >= start) f = i; });
  if (!force && frame === f) return;
  frame = f;
  $('framepick').value = String(f);
  $('frameCount').textContent = (f + 1) + ' / ' + current.nav.length;
  $('framePrev').disabled = f === 0;
  $('frameNext').disabled = f + 1 === current.nav.length;
  $('hitareas').replaceChildren(...current.nav[f][3].map(area => {
    const button = hook(element('button'), area, 1114);
    button.dataset.hit = area[4];
    button.title = 'Hear ' + area[5];
    button.setAttribute('aria-label', button.title);
    button.onclick = () => seek(current.s[area[4]]);
    return button;
  }));
}
function drawAt(i) {
  const drawing = current.nav[i];
  if (drawing) seek(drawing[0] + .075, playing());
}
$('framePrev').onclick = () => drawAt(frame - 1);
$('frameNext').onclick = () => drawAt(frame + 1);
$('framepick').onchange = () => drawAt(Number($('framepick').value));
$('questionPlay').onclick = () => seek(current.s[18]);
$('solutionPlay').onclick = () => seek(current.s[19]);

function syncStep(time, force = false) {
  if (!current.simple) showFrame(time, force);
  if (current.media) {
    $('elapsed').textContent = clock(time);
    $('seek').value = time;
    $('seek').setAttribute('aria-valuetext', clock(time) + ' of ' + $('total').textContent);
  }
  let at = 0;
  current.s.forEach((t, i) => { if (time + .025 >= t) at = i; });
  if (beat === at && !force) return;
  beat = at;
  all('[data-beat]').forEach(button => {
    const index = current.simple || button.classList.contains('cue') || beat >= 16 ? beat : beat - beat % 2;
    const active = Number(button.dataset.beat) === index;
    button.classList.toggle('selected', active);
    if (active) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  });
  if (current.simple) {
    $('readerCount').textContent = 'Passage ' + (at + 1) + ' of ' + current.text.length;
    $('readerTitle').textContent = current.heads[at][0];
    $('readerDescription').textContent = current.heads[at][1];
    rich($('readerText'), current.text[at]);
    $('readerLabs').replaceChildren(...(current.labs || []).filter(x => x.section === at + 1).map(lab));
    $('readerPrev').disabled = !at;
    $('readerNext').textContent = at + 1 === current.text.length ? 'Finish chapter ✓' : 'Continue →';
  } else {
    const head = element('div', null, 'spread');
    const replay = element('button', 'Replay ' + clock(current.s[at]) + ' ↺');
    replay.dataset.play = at;
    head.append(element('b', current.heads[at][0]), replay);
    $('detail').replaceChildren(head, element('p', current.text[at]));
  }
  if (view === 'transcript' && innerWidth > 890 && playing()) {
    const chosen = one('.cue.selected'), pane = chosen.parentElement;
    if (!pane.matches(':hover')) {
      const rect = chosen.getBoundingClientRect(), area = pane.getBoundingClientRect();
      if (rect.top < area.top || rect.bottom > area.bottom) pane.scrollTop += rect.top - area.top - 7;
    }
  }
}
function passage(i, className = '') {
  const button = element('button', null, className);
  button.dataset.beat = i;
  return button;
}
function stage(i, className) {
  const button = passage(i, className);
  button.append(sectionName(i), element('span', clock(current.s[i])));
  return button;
}
function step([name, input], index) {
  const i = current.simple ? index : index * 2 + 4;
  const button = passage(i, 'node');
  const summary = element('span', name, 'summary');
  if (input) summary.append(element('small', input));
  button.append(element('span', two(index + 1), 'number'), summary);
  if (current.media) button.append(element('time', clock(current.s[i])));
  return button;
}
function showActivity(activity) {
  $('activity').hidden = !activity;
  $('activityFeedback').textContent = '';
  $('activityChoices').replaceChildren();
  if (!activity) return;
  rich($('activityPrompt'), activity.prompt, false);
  activity.choices.forEach(({label, feedback}, index) => {
    const button = rich(element('button'), label, false);
    button.dataset.choice = index;
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => {
      for (const item of $('activityChoices').children) {
        item.setAttribute('aria-pressed', String(item === button));
      }
      rich($('activityFeedback'), feedback, false);
    };
    $('activityChoices').append(button);
  });
}
function study() {
  const c = current;
  frame = -1;
  $('player').hidden = !c.media || !!c.audio;
  $('player').classList.toggle('simple', !!c.simple);
  $('reader').hidden = !c.simple || (!!c.media && !c.audio);
  $('readerMode').textContent = c.audio ? 'Recorded audio' : 'Reading';
  one('.timeline').hidden = !c.media;
  $('screen').hidden = !!c.audio;
  $('voiceBar').hidden = !!c.media;
  $('start').disabled = $('speed').disabled = false;
  if (!c.media) loadVoices();
  $('framebar').hidden = $('design').hidden = $('drawing').hidden = $('flowDiagram').hidden = !!c.simple;
  $('readerSections').hidden = !c.simple;
  one('[data-view=diagram]').textContent = c.simple ? 'Passages' : 'Diagram';
  $('hitareas').replaceChildren();
  $('framepick').replaceChildren();
  for (const id of ['readerSections','outcome','flow','phase','exercise','detail']) $(id).replaceChildren();
  if (c.simple) {
    $('readerSections').replaceChildren(...c.heads.map(step));
  } else {
    options($('framepick'), c.nav.map(([start,, title]) => clock(start) + ' · ' + title));
    $('boardfile').textContent = 'Excalidraw ↓';
    $('promptHead').textContent = c.heads[18][0];
    $('promptAnswer').textContent = c.text[18];
    $('outcome').append(stage(0),stage(2));
    $('flow').append(...c.steps.map(step));
    $('phase').append(stage(12, 'recovery'), stage(14));
    $('exercise').append(...[16,17,18,19].map(i => stage(i)));
  }
  $('experimentButton').hidden = $('tryLab').hidden = !c.experiment;
  $('tryLab').textContent = c.experiment ? 'Experiment · ' + c.experiment.title + ' →' : '';
  $('total').textContent = c.duration ? clock(c.duration) : '–';
  $('seek').max = c.duration || 0;
  const cues = one('.cues');
  cues.replaceChildren(...c.text.map((text, i) => {
    const cue = passage(i, 'cue');
    const row = element('span', null, 'spread');
    row.append(element('b', sectionName(i)));
    if (c.media) row.append(element('time', clock(c.s[i])));
    cue.append(row, rich(element('span'), text, false));
    return cue;
  }));
  cues.scrollTop = 0;
  showActivity(c.simple ? c.activity : null);
  $('reflection').hidden = !c.question;
  rich($('question'), c.question || '', false);
  $('problems').hidden = !c.problems?.length;
  $('problemList').replaceChildren(...(c.problems || []).map(problem));
  $('solution').hidden = !c.answer;
  $('solution').open = false;
  rich($('sample'), c.answer || '');
  $('note').value = state.notes[c.id] || '';
  $('copied').textContent = '';
  $('refs').replaceChildren(...c.sources.map(([title, url]) => {
    const box = element('div', null, 'box');
    const link = linkFor(title, url);
    box.append(link, element('div', link.hostname, 'url'));
    return box;
  }));
  if (!c.sources.length) $('refs').append(element('p','This chapter has no external references.', 'box small'));
  $('download').hidden = !c.media;
  if (c.media) $('download').href = c.media;
  else $('download').removeAttribute('href');
  $('download').textContent = c.audio ? 'Open audio ↗' : 'Open video ↗';
  $('vtt').hidden = !c.vtt;
  $('vtt').onclick = () => download(c.id + '.vtt', c.vtt, 'text/vtt;charset=utf-8');
}

function loadChapter(id, play = false, resume = true) {
  const chapter = db.get(id);
  if (!chapter) return;
  position(true);
  video.pause();
  stopSpeech();
  token++;
  lastSave = -1;
  beat = -1;
  previousTime = null;
  chunks = [];
  chunk = 0;
  speechDone = false;
  notice();
  current = chapter;
  if (!queue.includes(id)) fullQueue();
  const remembered = state.progress[id] || 0;
  const pos = resume && (!chapter.media || !chapter.duration || remembered < chapter.duration - .2) ? remembered : 0;
  targetTime = chapter.media ? pos : null;
  state.last = id;
  state.progress[id] = pos;
  $('section').textContent = [id, chapter.subject].filter(Boolean).join('   /   ');
  $('title').textContent = chapter.title;
  document.title = id + ' · ' + chapter.title + ' | ' + data.title;
  if (location.hash !== '#' + id) {
    try { history.replaceState(null, '', '#' + id); }
    catch { location.hash = id; }
  }
  study();
  updateNext();
  video.setAttribute('aria-label', chapter.title + ' · Narrated lesson');
  if (chapter.media) video.src = chapter.media;
  else video.removeAttribute('src');
  video.load();
  video.playbackRate = state.rate;
  video.muted = state.muted;
  $('speed').value = String(state.rate);
  $('auto').checked = state.auto;
  $('waitForMe').checked = state.waitForMe;
  save();
  syncStep(pos, true);
  label();
  if (play) startPlaying();
}

function go(direction) {
  const id = queue[queue.indexOf(current.id) + direction];
  if (id) loadChapter(id, true, false);
}
function finish() {
  if (!current.media) {
    stopSpeech();
    speechDone = true;
  }
  state.finished[current.id] = true;
  state.progress[current.id] = 0;
  save();
  updateNext();
  label();
  if (current.problems?.length) switchView('practice');
  if (current.problems?.length) {
    // Practice comes before the next lesson.
    const last = queue.indexOf(current.id) === queue.length - 1;
    notice('Lesson read. Work through the problems in Practice' + (last ? '. This is the last lesson for now.' : ', then select Next.'));
    if (innerWidth <= 890) $('right').scrollIntoView();
  } else if (queue.indexOf(current.id) === queue.length - 1) {
    notice(group ? 'You’ve finished this playlist.' : 'You’ve reached the last chapter.');
  } else if (state.auto) go(1);
  else notice('Chapter complete. Select Next when you’re ready.');
}
function mediaError() {
  if (!current?.media || !video.error) return;
  notice('This recording couldn’t load. Check the media folder or use Transcript to continue reading.', true);
  label();
}
$('seek').oninput = e => seek(Number(e.target.value), false);
$('mute').onclick = () => { video.muted = !video.muted; };
video.onvolumechange = () => {
  state.muted = video.muted;
  save();
  $('waves').setAttribute('d', video.muted ? 'M15 9L21 15M15 15L21 9' : 'M15 9Q18 12 15 15M18 6Q24 12 18 18');
  const title = video.muted ? 'Unmute' : 'Mute';
  $('mute').title = title;
  $('mute').setAttribute('aria-label', title);
};
video.addEventListener('click', () => { if (!video.controls) $('start').click(); });
$('screen').onclick = async () => {
  try {
    video.controls = true;
    if (video.requestFullscreen) await video.requestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    else throw Error();
  } catch {
    video.controls = false;
    notice('Full screen is unavailable in this browser.');
  }
};
document.addEventListener('fullscreenchange', () => { video.controls = document.fullscreenElement === video; });
video.addEventListener('webkitendfullscreen', () => { video.controls = false; });
video.addEventListener('loadedmetadata', () => {
  if (!current?.media || video.readyState < 1) return;
  if (targetTime !== null) {
    const t = targetTime;
    targetTime = null;
    if (t > 0 && t < video.duration) video.currentTime = t;
  }
  if (current.simple && !video.videoWidth && !current.audio) {
    current.audio = true;
    $('screen').hidden = $('player').hidden = true;
    $('reader').hidden = false;
    $('readerMode').textContent = 'Recorded audio';
    $('download').textContent = 'Open audio ↗';
  }
  $('seek').max = video.duration;
  $('total').textContent = clock(video.duration);
  video.playbackRate = state.rate;
  label();
});
video.addEventListener('timeupdate', () => {
  if (!current?.media || targetTime !== null) return;
  const t = video.currentTime, boundary = current.s[19] - 2;
  syncStep(t);
  position();
  if (!current.simple && state.waitForMe && previousTime != null && previousTime < boundary &&
      t >= boundary && t < current.s[19] && !video.paused && !video.seeking) {
    video.pause();
    notice('Try your answer aloud. Select Resume to hear the worked answer.');
  }
  previousTime = t;
});
video.addEventListener('seeking', () => {
  if (current?.media && targetTime === null) syncStep(video.currentTime);
  previousTime = video.currentTime;
});
video.addEventListener('seeked', () => { position(true); label(); });
video.addEventListener('play', () => { notice(); label(); });
video.addEventListener('pause', () => { position(true); label(); });
video.addEventListener('error', mediaError);
video.addEventListener('ended', () => { if (video.ended && current?.media) finish(); });
window.addEventListener('pagehide', () => { position(true); stopSpeech(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) position(true); });
window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (db.has(id) && id !== current.id) {
    stopModal();
    fullQueue();
    loadChapter(id);
  }
});
$('all').onclick = () => {
  fullQueue();
  state.auto = true;
  loadChapter(playlist[0], true, false);
};
$('start').onclick = () => playing() ? pause() : startPlaying();
$('auto').onchange = e => { state.auto = e.target.checked; save(); };
$('waitForMe').onchange = e => { state.waitForMe = e.target.checked; save(); };
$('speed').onchange = e => {
  state.rate = Number(e.target.value);
  video.playbackRate = state.rate;
  save();
  if (spoken) {
    stopSpeech();
    startPlaying();
  }
};
$('prev').onclick = () => go(-1);
$('next').onclick = () => go(1);
$('retry').onclick = () => current.media ? loadChapter(current.id, true) : startPlaying();
$('restart').onclick = () => seek(0);
$('readerPrev').onclick = () => seek(current.s[beat - 1], playing());
$('readerNext').onclick = () => {
  if (beat + 1 < current.text.length) seek(current.s[beat + 1], playing());
  else if (current.media) seek(Math.max(0, video.duration - .1), true);
  else finish();
};
$('nextTitle').onclick = () => {
  if (queue[queue.indexOf(current.id) + 1]) go(1);
  else {
    fullQueue();
    loadChapter(playlist[0], playlist.length === 1, false);
  }
};
function switchView(id) {
  view = id;
  all('[data-view]').forEach(button => {
    const on = button.dataset.view === view;
    button.setAttribute('aria-pressed', String(on));
    $(button.dataset.view).hidden = !on;
  });
  if (view === 'transcript') {
    const pane = one('.cues');
    pane.scrollTop += one('.cue.selected').getBoundingClientRect().top - pane.getBoundingClientRect().top;
  }
}
$('right').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.dataset.view) switchView(button.dataset.view);
  const index = button.dataset.beat ?? button.dataset.play;
  if (index !== undefined) {
    seek(current.s[Number(index)], current.media ? true : playing());
    if (current.simple && innerWidth <= 890 && view === 'diagram') $('title').scrollIntoView();
  }
});

$('note').oninput = () => {
  state.notes[current.id] = $('note').value;
  save();
};
function questionText(extra) {
  const trace = (current.steps || []).map(([actor, input], i) => {
    const [, action, output] = current.links[i];
    return (i + 1) + '. ' + actor + ' · ' + input + ' → ' + action + ' → ' + output;
  });
  return [
    'I’m studying ' + current.id + ' · ' + current.title + ' in ' + data.title +
      (current.media ? ' at ' + clock(video.currentTime) : '') + '.',
    sectionName(beat) + (current.simple ? '' : ' · Drawing ' + (frame + 1) + ' of ' + current.nav.length + ' · ' + current.nav[frame][2]),
    current.text[beat],
    trace.length ? 'Follow the connections' : '', ...trace, extra,
    $('note').value.trim() || current.question,
    current.simple ? '' : 'Use OSERE (Outcome, Scope, Execution, Recovery, Evidence) and ARC (Actions, Responsibilities, Connections).',
    'Ask one question at a time and let me try first.',
    ...current.sources.map(source => source.join(' · '))
  ].filter(Boolean).join('\n\n');
}
async function copyQuestion(extra, target) {
  const text = questionText(extra), key = current.id;
  try {
    await navigator.clipboard.writeText(text);
    target.textContent = 'Copied. Paste into your study chat.';
  } catch {
    download('Question-' + key + '.txt', text, 'text/plain');
    target.textContent = 'Check your downloads for the question and sources.';
  }
}
$('copy').onclick = () => { pause(); copyQuestion('', $('copied')); };
$('notes').onclick = () => {
  const logs = lessons.filter(c => state.notes[c.id]?.trim()).map(c => '## ' + c.id + ' ' + c.title + '\n\n' + state.notes[c.id]);
  for (const id of unlistedNotes) logs.push('## ' + id + ' · Unlisted chapter\n\n' + state.notes[id]);
  if (!logs.length) {
    stopModal();
    switchView('practice');
    $('note').focus();
    $('copied').textContent = 'Write a note before exporting.';
    return;
  }
  download('Studio-notes.md', '# ' + data.title + ' · Notes\n\n' + logs.join('\n\n'));
};
$('script').onclick = () => {
  const sections = current.text.map((text, i) =>
    '## ' + (current.media ? clock(current.s[i]) + ' · ' : '') + sectionName(i) + '\n\n' + text);
  if (current.question) sections.push('## Practice', current.question, current.answer || '');
  (current.problems || []).forEach((item, i) => sections.push('### Problem ' + (i + 1), item.prompt, '**Solution.** ' + item.solution));
  if (current.sources.length) {
    sections.push('## Sources', current.sources.map(([name,url]) => '- ' + name + ' · ' + url).join('\n'));
  }
  download(current.id + '.md', '# ' + current.id + ' ' + current.title + '\n\n' + sections.join('\n\n'));
};
$('drawing').onclick = () => {
  const safe = text => text.replace(/["|<>]/g, char => '#' + char.charCodeAt(0) + ';').replace(/[\r\n]/g, ' ');
  const lines = current.steps.map(([name,input],i) => '    ' +
    (i === 0 ? 'A["' + current.id + ' · ' + safe(current.title) + '"]' : 'S' + i) +
    ' -->|"' + safe(input) + '"| S' + (i + 1) + '["' + safe(name) + '"]');
  download(current.id + '.mmd', 'flowchart TD\n' + lines.join('\n'), 'text/plain');
};

function showModal(id) {
  modalPlaying = playing();
  pause();
  $(id).showModal();
  $(id).scrollTop = 0;
}
function stopModal() {
  modalPlaying = false;
  all('dialog[open]').forEach(dialog => dialog.close());
}
all('dialog').forEach(dialog => {
  dialog.addEventListener('close', () => {
    if (modalPlaying && !one('dialog[open]')) {
      modalPlaying = false;
      startPlaying();
    }
  });
  dialog.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) dialog.close();
    const choice = e.target.closest('[data-id]');
    if (choice) {
      stopModal();
      fullQueue();
      loadChapter(choice.dataset.id, true);
      window.scrollTo(0,0);
    }
  });
});

function entry(chapter) {
  const button = element('button', null, 'entry');
  button.dataset.id = chapter.id;
  if (chapter.id === current.id) button.setAttribute('aria-current', 'true');
  const duration = chapter.media ? chapter.duration ? clock(chapter.duration) : 'Recording' : 'Read';
  const text = (state.finished[chapter.id] ? '✓ ' : '') + duration;
  button.append(element('span', chapter.id, 'id'), element('span', chapter.title, 'entry-name'), element('small', text));
  return button;
}
const searchIndex = new Map(lessons.map(c => [c.id, [
  c.id, c.title, c.subject, c.topics, c.question, c.answer, ...c.text, ...c.heads.flat(),
  ...(c.links || []).flat(), ...(c.steps || []).flat(), c.experiment?.title, c.experiment?.setup, c.experiment?.label
].join(' ').toLowerCase()]));
function listChapters() {
  const raw = $('find').value.trim().toLowerCase();
  const terms = raw.split(/\s+/);
  const exact = lessons.find(c => c.id.toLowerCase() === raw);
  const groups = new Map();
  for (const chapter of lessons) {
    const title = chapter.subject || data.title;
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(chapter);
  }
  const container = one('#library .modalbody');
  container.replaceChildren();
  let shown = 0;
  for (const [title, rows] of groups) {
    const hits = rows.filter(c => exact ? c === exact : terms.every(t => searchIndex.get(c.id).includes(t)));
    if (!hits.length) continue;
    shown += hits.length;
    const details = element('details');
    details.open = !!raw || title === (current.subject || data.title);
    const summary = element('summary');
    summary.append(element('b', title), element('span', hits.length + ' / ' + rows.length, 'small'));
    details.append(summary, ...hits.map(entry));
    container.append(details);
  }
  const n = container.children.length;
  $('matches').textContent = count(shown,'chapter') + ' in ' + count(n,'subject');
  if (!shown) container.append(element('p','No matches. Try a chapter ID or a shorter phrase.', 'box'));
}
$('browse').onclick = () => {
  $('find').value = '';
  listChapters();
  showModal('library');
  $('find').focus({preventScroll:true});
  const hit = one('#library [aria-current]');
  if (hit) $('library').scrollTop = Math.max(0, hit.offsetTop - 245);
};
$('find').oninput = () => { listChapters(); $('library').scrollTop = 0; };
document.addEventListener('keydown', e => {
  if (one('dialog[open]') || e.target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space' && !e.target.matches('button,summary,a,video')) {
    e.preventDefault();
    $('start').click();
  }
  if (e.key === '/') { e.preventDefault(); $('browse').click(); }
});

let caseMode = 0;
function pickNode(graph, i) {
  const [name,, detail, id] = graph.nodes[i];
  all('[data-part]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.part) === i)));
  const box = one('.diagramport');
  const focus = box.querySelector('[data-part="' + i + '"]');
  $('nodepick').value = String(i);
  $('nodepick').onchange = e => pickNode(graph, Number(e.target.value));
  $('lastpart').disabled = i === 0;
  $('lastpart').onclick = () => pickNode(graph, i - 1);
  $('nextpart').disabled = i === graph.nodes.length - 1;
  $('nextpart').onclick = () => pickNode(graph, i + 1);
  box.scrollLeft = focus.offsetLeft - (box.clientWidth - focus.clientWidth) / 2;
  const connections = element('div', null, 'flowinfo');
  for (const [a,b,via] of graph.routes) {
    if (a !== i && b !== i) continue;
    const row = element('span');
    row.append(graph.nodes[a][0], element('span',' → ' + via + ' → ', 'via'), graph.nodes[b][0]);
    connections.append(row);
  }
  const info = one('.mapdetail');
  info.replaceChildren(element('b', name), element('p',detail), connections);
  if (db.has(id)) {
    const button = element('button','Play ' + id + ' · ' + db.get(id).title + ' →');
    button.dataset.id = id;
    info.append(button);
  }
}
function showMap(graph) {
  if (!validID(graph.nameFile)) return;
  const actions = element('div', null, 'spread caseactions');
  const file = control('casefile', 'Excalidraw maps ↓');
  file.onclick = () => saveDrawing('Cases', file);
  actions.append(element('h3','Explore the architecture'), file);
  const hint = element('div', null, 'spread hintrow');
  const zoom = control('casezoom', 'Zoom in');
  hint.append(element('p','Select a component to trace its inputs and outputs.', 'small'), zoom);
  const box = element('div', null, 'diagramport');
  const map = element('div', null, 'mapdraw');
  const image = element('img');
  image.alt = graph.name + '. ' + graph.routes.map(([a,b,t]) =>
    graph.nodes[a][0] + ' → ' + graph.nodes[b][0] + ' (' + t + ')').join('. ');
  image.onerror = () => {
    box.hidden = zoom.hidden = true;
    hint.firstElementChild.textContent = 'The map image couldn’t load. Choose a component below to trace the connections.';
  };
  image.src = 'media/' + graph.nameFile + '.webp';
  map.append(image);
  graph.nodes.forEach(([name,role], i) => {
    const area = hook(element('button'), graph.areas[i], 900);
    area.dataset.part = i;
    area.title = name + ' · ' + role;
    area.setAttribute('aria-label', area.title);
    area.onclick = () => pickNode(graph, i);
    map.append(area);
  });
  box.append(map);
  const nav = element('div', null, 'spread chooseNode');
  const prev = control('lastpart','←'), next = control('nextpart','→');
  prev.setAttribute('aria-label','Previous component');
  next.setAttribute('aria-label','Next component');
  const select = element('select');
  select.id = 'nodepick';
  select.setAttribute('aria-label','Selected component');
  options(select, graph.nodes.map(([name,role],i) => (i+1) + ' · ' + name + ' · ' + role));
  nav.append(prev,select,next);
  const info = element('div', null, 'mapdetail');
  info.setAttribute('aria-live','polite');
  $('casebody').append(actions,hint,box,nav,info);
  zoom.onclick = () => {
    zoom.textContent = box.classList.toggle('large') ? 'Full map' : 'Zoom in';
    pickNode(graph, Number(select.value));
  };
  pickNode(graph,0);
}
function fillCase() {
  const index = Number($('casepick').value);
  const sections = views[caseMode].sections;
  const section = sections[index];
  const rows = [...new Set((section.refs || []).filter(id => db.has(id)))];
  const body = $('casebody');
  body.replaceChildren(rich(element('div', null, 'lead'), section.text));
  $('cases').scrollTop = 0;
  if (section.graph) showMap(section.graph);
  if (section.choices?.length) {
    const [challenge, a, ra, b, rb] = section.choices;
    const branch = element('div', null, 'branch');
    const decision = element('div', null, 'decision');
    const impact = element('p');
    impact.id = 'impact';
    impact.setAttribute('aria-live','polite');
    [a,b].forEach((label, i) => {
      const button = element('button',label);
      button.dataset.option = i;
      button.setAttribute('aria-pressed','false');
      button.onclick = () => {
        for (const other of decision.children) other.setAttribute('aria-pressed',String(other === button));
        impact.textContent = [ra,rb][i];
      };
      decision.append(button);
    });
    branch.append(element('div','Change one condition','eyebrow'),element('p',challenge),decision,impact);
    body.append(branch);
  }
  if (rows.length) {
    const related = element('div',null,'spread');
    const sequence = control('sequence','Play ' + count(rows.length,'chapter'),'pill');
    sequence.onclick = () => {
      stopModal();
      state.queue = {ids:rows,name:section.title};
      applyQueue();
      state.auto = true;
      loadChapter(rows[0], true, false);
      window.scrollTo(0,0);
    };
    related.append(element('h3','Related chapters'),sequence);
    body.append(related,...rows.map(id => entry(db.get(id))));
  }
  const nav = element('div',null,'spread nextline');
  for (const [id, label, dir] of [['earlier','← Previous',-1], ['later','Next →',1]]) {
    const button = control(id, label);
    button.disabled = !sections[index + dir];
    button.onclick = () => {
      $('casepick').value = String(index + dir);
      fillCase();
    };
    nav.append(button);
  }
  body.append(nav);
}
$('casepick').onchange = fillCase;
['life','walk'].forEach((id, i) => {
  const view = views[i];
  $(id).hidden = !view?.sections?.length;
  if ($(id).hidden) return;
  $(id).textContent = view.title;
  $(id).onclick = () => {
    caseMode = i;
    $('caseTitle').textContent = view.title;
    options($('casepick'), view.sections.map(s => s.title));
    showModal('cases');
    fillCase();
  };
});
$('guide').onclick = () => {
  const guide = one('#info .modalbody');
  guide.replaceChildren();
  function add(title, description) {
    guide.append(element('h3',title),element('p',description));
  }
  add('Choose where to begin',
    'Select Chapters or press / to search titles and passages. Play all starts at the first chapter. Turn on Autoplay to continue after each chapter. Your browser saves your place when you pause.');
  if (lessons.some(c => c.simple)) {
    add('Read at your own pace',
      'Select a passage to jump to that part of the lesson. In a chapter without a recording, Listen uses a voice installed on your device. If your browser can’t find one, use Continue to read the next passage.');
  }
  if (lessons.some(c => !c.simple)) {
    add('Follow the diagram',
      'Select a step to hear its explanation. Pause and use the drawing menu to move between frames. Inspect lets you zoom in on a component and read its action, responsibility and connections. Excalidraw saves the editable drawing.');
    if (lessons.some(c => c.experiment)) {
      add('Change a condition',
        'Open Experiment and predict what a different input will change. Choose a value, compare the four observations, then open Explain the result to check your reasoning.');
    }
  }
  add('Practice and take notes',
    'Use Practice to try the question aloud. Write your own question, then select Copy study prompt to take it into a chat. Only share notes you’re comfortable sharing.');
  add('Keep your place',
    'My progress lets you back up your notes and playback settings. Save a backup before switching browsers, moving the folder or clearing browser data. Restore it in the same library on another device.');
  for (const section of views[2]?.sections || []) add(section.title, section.text);
  showModal('info');
};

async function expandData(encoded, digest) {
  const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const content = await new Response(stream).arrayBuffer();
  if (window.crypto?.subtle) {
    const hash = await crypto.subtle.digest('SHA-256',content);
    const actual = Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2,'0')).join('');
    if (actual !== digest) throw Error('Invalid drawing');
  }
  return content;
}

const pendingDrawings = new Map();
window.studioDrawing = (id, encoded, hash) => pendingDrawings.get(id)?.({encoded, hash});
async function saveDrawing(id, button) {
  if (pendingDrawings.has(id)) return;
  const script = document.createElement('script');
  const original = id === 'Cases' ? 'Excalidraw maps ↓' : 'Excalidraw ↓';
  button.textContent = 'Preparing drawing…';
  let timeout;
  try {
    const {encoded, hash} = await new Promise((resolve,reject) => {
      pendingDrawings.set(id,resolve);
      timeout = setTimeout(reject,30000);
      script.onerror = () => reject();
      script.src = 'media/' + id + '.board.js';
      document.body.append(script);
    });
    const bytes = await expandData(encoded,hash);
    download(id + '.excalidraw', bytes, 'application/octet-stream');
    if (id === 'Cases' || current.id === id) button.textContent = original;
  } catch {
    if (id === 'Cases' || current.id === id) button.textContent = 'Retry drawing ↓';
    notice('The editable drawing couldn’t load. Check that the media folder contains the drawing files.');
  } finally {
    clearTimeout(timeout);
    pendingDrawings.delete(id);
    script.remove();
  }
}
$('boardfile').onclick = () => { pause(); saveDrawing(current.id, $('boardfile')); };

const viewer = $('viewer'), sheet = $('sheet'), viewport = $('viewport');
function focusText(i) {
  const [,action,output] = current.links[i], [name,input] = current.steps[i];
  const fields = [['Action',action],['Responsibility',name],['Connection',input + ' → ' + output]];
  $('inspection').replaceChildren(...fields.map(([title,body]) => {
    const field = element('div');
    field.append(element('b',title),element('span',body));
    return field;
  }));
  all('#marks button').forEach(button => button.setAttribute('aria-pressed',String(Number(button.dataset.index) === i)));
  $('explain').textContent = 'Hear ' + name + ' →';
  $('explain').onclick = () => { stopModal(); seek(current.s[i*2+4]); };
}
function focusRender() {
  if (!viewer.open || video.seeking || video.readyState < 2 || current.simple) return;
  sheet.width = 1600;
  sheet.height = 900;
  sheet.getContext('2d',{alpha:false}).drawImage(video,0,0,1600,900,0,0,1600,900);
  const row = current.nav[frame];
  $('viewTitle').textContent = current.id + ' · ' + (frame+1) + ' / ' + current.nav.length;
  $('viewStep').textContent = sectionName(row[1]) + ' · ' + row[2];
  sheet.setAttribute('aria-label',current.title + '. ' + row[2]);
  $('backward').disabled = frame === 0;
  $('forward').disabled = frame + 1 === current.nav.length;
  const nodes = row[3].filter(rect => rect[4] >= 4 && rect[4] < 12);
  $('marks').replaceChildren(...nodes.map(area => {
    const button = hook(element('button'),area,900);
    button.dataset.index = Math.floor((area[4]-4)/2);
    button.setAttribute('aria-label','Inspect ' + area[5]);
    button.onclick = () => focusText(Number(button.dataset.index));
    return button;
  }));
  if (nodes.length) focusText(row[1] >= 4 && row[1] < 12 ? Math.floor((row[1]-4)/2) : 0);
  else {
    const description = element('div', null, 'wide');
    description.append(element('b',current.heads[row[1]][0]),element('span',current.heads[row[1]][1]));
    $('inspection').replaceChildren(description);
    $('explain').textContent = 'Hear this passage →';
    $('explain').onclick = () => { stopModal(); seek(current.s[row[1]]); };
  }
}
function zoomDrawing(on) {
  viewport.classList.toggle('large',on);
  $('magnify').textContent = on ? 'Fit drawing' : 'Zoom in';
  const focus = one('#marks button[aria-pressed=true]');
  viewport.scrollLeft = focus ? focus.offsetLeft - (viewport.clientWidth - focus.clientWidth)/2 : 0;
  viewport.scrollTop = focus ? focus.offsetTop - (viewport.clientHeight - focus.clientHeight)/2 : 0;
}
$('inspect').onclick = () => {
  if (video.error || video.readyState < 2) {
    notice('Wait for the video to load or use Excalidraw ↓ to save the drawing.',true);
    return;
  }
  pause();
  showModal('viewer');
  zoomDrawing(false);
  focusRender();
};
$('magnify').onclick = () => zoomDrawing(!viewport.classList.contains('large'));
viewer.addEventListener('close', () => {
  sheet.width = sheet.height = 0;
  $('marks').replaceChildren();
});
$('backward').onclick = () => drawAt(frame - 1);
$('forward').onclick = () => drawAt(frame + 1);
viewer.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    drawAt(frame + (e.key === 'ArrowRight' ? 1 : -1));
  }
});
video.addEventListener('seeked',focusRender);
video.addEventListener('loadeddata',focusRender);

// Rebuild only the static geometry and text used by the experiment diagrams.
const svgNS = 'http://www.w3.org/2000/svg';
const vectorTags = new Set(['svg','g','rect','path','ellipse','circle','line','text','tspan','title']);
const vectorAttributes = new Set([
  'viewBox','role','width','height','x','y','x1','y1','x2','y2','cx','cy','rx','ry','r',
  'd','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','transform','opacity',
  'font-size','text-anchor','dominant-baseline','direction'
]);
function experimentImage(xml) {
  const root = new DOMParser().parseFromString(xml,'image/svg+xml').documentElement;
  if (root.localName !== 'svg' || root.namespaceURI !== svgNS) throw Error('Invalid drawing');
  function copy(source) {
    const node = document.createElementNS(svgNS,source.localName);
    for (const {name,value} of source.attributes) {
      if (vectorAttributes.has(name) ||
          (['fill','stroke'].includes(name) && /^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(value))) {
        node.setAttribute(name,value);
      }
    }
    for (const child of source.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) node.append(child.textContent);
      else if (child.namespaceURI === svgNS && vectorTags.has(child.localName)) node.append(copy(child));
    }
    return node;
  }
  const image = copy(root);
  image.setAttribute('aria-label',activeLab.info.title);
  return image;
}
const labView = $('experiment');
let activeLab = null;
function runTrial() {
  if (!activeLab) return;
  const obj = activeLab.info, choice = Number($('variable').value);
  const prev = obj.result[obj.initial], now = obj.result[choice];
  $('resetVar').disabled = choice === obj.initial;
  $('compare').replaceChildren(element('div',choice === obj.initial ?
    'Starting condition' : 'Changes from the starting condition','small'));
  now.forEach((value,i) => {
    const changed = choice !== obj.initial && value !== prev[i];
    const row = element('div',null,changed ? 'observation changed' : 'observation');
    const values = element('span');
    if (changed) values.append(element('span',prev[i] + ' → ','prior'));
    values.append(value);
    row.append(element('b',current.steps[i][0]), values);
    $('compare').append(row);
  });
  if (activeLab.images) {
    try {
      $('trialStatus').textContent = '';
      $('sketch').replaceChildren(experimentImage(activeLab.images[choice]));
    } catch { labFailure(); }
  }
}
function labFailure() {
  $('trialStatus').textContent = 'The drawing couldn’t load. You can still change the inputs and follow the results below. Reopen the experiment to retry.';
  $('resultArea').hidden = true;
  $('labfile').disabled = $('trialZoom').disabled = true;
  if (activeLab) {
    activeLab.images = null;
    activeLab.script.remove();
    clearTimeout(activeLab.timer);
  }
}
window.studioExperiment = async (id, sig, compressed, digest, scene, sceneHash) => {
  const lab = activeLab;
  if (!lab || lab.id !== id || !labView.open) return;
  try {
    if (lab.info.signature !== sig) throw Error('Updated exercise');
    const content = await expandData(compressed,digest);
    if (lab !== activeLab) return;
    lab.images = JSON.parse(new TextDecoder().decode(content));
    lab.drawing = scene;
    lab.hash = sceneHash;
    $('resultArea').hidden = false;
    $('labfile').disabled = $('trialZoom').disabled = false;
    runTrial();
  } catch {
    if (lab === activeLab) labFailure();
  } finally {
    lab.script.remove();
    clearTimeout(lab.timer);
  }
};
$('trialZoom').onclick = () => {
  const zoomed = $('sketch').classList.toggle('zoomed');
  $('trialZoom').textContent = zoomed ? 'Fit drawing' : 'Zoom in';
};
$('labfile').onclick = async () => {
  const lab = activeLab;
  if (!lab?.drawing) return;
  try {
    const bytes = await expandData(lab.drawing,lab.hash);
    if (lab === activeLab) download(lab.id + '-experiment.excalidraw',bytes,'application/octet-stream');
  } catch {
    if (lab === activeLab) labFailure();
  }
};
$('trialQuestion').onclick = () => {
  if (!activeLab) return;
  const i = Number($('variable').value), q = activeLab.info;
  const extra = ['Experiment · ' + q.title,q.setup,q.label + ' · ' + q.values[i],
    ...q.result[i].map((value,j) => current.steps[j][0] + ' → ' + value),
    'Help me reason about how this input changes the outcome.'].join('\n');
  copyQuestion(extra,$('trialStatus'));
};
$('variable').onchange = runTrial;
$('resetVar').onclick = () => { $('variable').value = activeLab.info.initial; runTrial(); };
labView.addEventListener('close', () => {
  if (activeLab) { activeLab.script.remove(); clearTimeout(activeLab.timer); }
  activeLab = null;
  $('sketch').replaceChildren();
});
function newTrial() {
  const obj = current.experiment;
  if (!obj) return;
  const script = element('script'), id = current.id;
  const lab = activeLab = {id,info:obj,script};
  $('trialTag').textContent = id + ' · Experiment';
  $('trialTitle').textContent = obj.title;
  $('hypothesis').textContent = obj.setup;
  $('quantity').textContent = obj.label;
  options($('variable'),obj.values.map(x => typeof x === 'number' ? x.toLocaleString('en-US') : x));
  $('variable').value = obj.initial;
  $('resultArea').hidden = true;
  $('trialStatus').textContent = 'Preparing the drawing…';
  $('sketch').classList.remove('zoomed');
  $('trialZoom').textContent = 'Zoom in';
  $('labfile').disabled = $('trialZoom').disabled = true;
  $('explanation').open = false;
  one('#explanation p').textContent = obj.explain;
  runTrial();
  showModal('experiment');
  script.onerror = () => { if (activeLab === lab) labFailure(); };
  lab.timer = setTimeout(() => { if (activeLab === lab) labFailure(); }, 16000);
  script.src = 'media/' + id + '.lab.js';
  document.body.append(script);
}
$('experimentButton').onclick = $('tryLab').onclick = newTrial;

const brand = String(data.title);
if (brand.endsWith(' Studio')) $('brand').append(brand.slice(0,-6),element('i','Studio'));
else $('brand').textContent = brand;
$('tagline').textContent = data.tagline || data.title;
const seconds = lessons.reduce((sum,c) => sum + (c.media ? c.duration || 0 : 0),0);
const length = seconds >= 3600 ? Math.floor(seconds / 3600) + 'h ' + Math.floor(seconds % 3600 / 60) + 'm' : clock(seconds);
$('duration').textContent = count(playlist.length,'chapter') + (seconds ? ' · ' + length : '');
const key = location.hash.slice(1);
applyQueue();
if (db.has(key) && key !== state.last) fullQueue();
loadChapter(db.has(key) ? key : state.last);
$('loadError').hidden = true;
$('studio').hidden = false;
})();
