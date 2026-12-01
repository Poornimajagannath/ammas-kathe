import { createSound } from './sound.js';
import { formatLongDate, hasTestDate, resolveISO, storyForDate } from './week.js';

const HOLD_MS = 1500;
const WORDS_KEY = 'ammas-kathe.words';

const PEBBLES = [
  { x: 0.28, y: 0.88, color: '#8d9b90' },
  { x: 0.48, y: 0.78, color: '#6f93a4' },
  { x: 0.58, y: 0.9, color: '#d2b07a' },
];
const POT = { x: 0.58, y: 0.47 };
const MOUTH = { x: 0.58, y: 0.39 };

function crowPlay() {
  return {
    items: PEBBLES.map((pebble) => ({ ...pebble, label: 'Drop a pebble' })),
    target: MOUTH,
    pot: POT,
  };
}

function storyPlay(item) {
  if (!item || item.id === 'thirsty-crow' || !item.play) return crowPlay();
  return {
    items: item.play.items.map((pebble) => ({
      x: pebble.x,
      y: pebble.y,
      color: pebble.color,
      label: item.play.label,
    })),
    target: item.play.target,
    pot: null,
  };
}

let activePlay = crowPlay();

const app = document.querySelector('#app');
const stage = document.querySelector('#stage');
const picIntro = document.querySelector('#pic-intro');
const picDrink = document.querySelector('#pic-drink');
const picTry = document.querySelector('#pic-try');
const hotspots = document.querySelector('#hotspots');
const pot = document.querySelector('#pot');
const fx = document.querySelector('#fx');
const back = document.querySelector('#back');
const hold = document.querySelector('#hold');
const parent = document.querySelector('#parent');
const parentWeek = document.querySelector('#parent-week');
const clipList = document.querySelector('#clip-list');
const wordForm = document.querySelector('#word-form');
const wordInput = document.querySelector('#word-input');
const wordList = document.querySelector('#word-list');
const backStories = document.querySelector('#back-stories');
const parentClose = document.querySelector('#parent-close');

const sound = createSound();

let catalog = [];
let story = null;
let weekInfo = null;
let session = 0;
let screen = 'home';
let dropped = 0;
let endingStarted = false;
let parentToken = 0;
const stones = [];

function setScreen(name) {
  screen = name;
  app.dataset.screen = name;
  hotspots.hidden = name !== 'pebbles';
  back.hidden = name !== 'experiment';
  if (name !== 'pebbles') hotspots.classList.remove('is-hint');
}

function coverRect(img) {
  const box = img.getBoundingClientRect();
  const width = img.naturalWidth || 720;
  const height = img.naturalHeight || 1280;
  const scale = Math.max(box.width / width, box.height / height);
  const renderedWidth = width * scale;
  const renderedHeight = height * scale;
  return {
    x: box.left + (box.width - renderedWidth) / 2,
    y: box.top + (box.height - renderedHeight) / 2,
    w: renderedWidth,
    h: renderedHeight,
  };
}

function pointInStage(nx, ny) {
  const rect = coverRect(picIntro);
  const stageBox = stage.getBoundingClientRect();
  return {
    x: rect.x + nx * rect.w - stageBox.left,
    y: rect.y + ny * rect.h - stageBox.top,
  };
}

function placeHotspots() {
  activePlay.items.forEach((pebble, index) => {
    const spot = pointInStage(pebble.x, pebble.y);
    const button = stones[index];
    if (!button) return;
    button.style.left = `${spot.x}px`;
    button.style.top = `${spot.y}px`;
  });
  if (!activePlay.pot) return;
  const potSpot = pointInStage(activePlay.pot.x, activePlay.pot.y);
  pot.style.left = `${potSpot.x}px`;
  pot.style.top = `${potSpot.y}px`;
}

function buildPebbles() {
  hotspots.querySelectorAll('.pebble').forEach((node) => node.remove());
  stones.length = 0;
  pot.hidden = !activePlay.pot;
  activePlay.items.forEach((pebble, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pebble';
    button.setAttribute('aria-label', pebble.label);
    button.dataset.index = String(index);
    button.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
      event.preventDefault();
      dropPebble(index, button);
    });
    hotspots.append(button);
    stones.push(button);
  });
  placeHotspots();
}

function flyStone(from, to, color, done) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stone = document.createElement('div');
  stone.className = 'stone';
  stone.style.background = `radial-gradient(circle at 35% 35%, #fff6, ${color} 42%, #3e4a44)`;
  stone.style.left = `${from.x}px`;
  stone.style.top = `${from.y}px`;
  fx.append(stone);
  if (reduce) {
    stone.remove();
    done();
    return;
  }
  const control = {
    x: (from.x + to.x) / 2,
    y: Math.min(from.y, to.y) - 110,
  };
  const started = performance.now();
  const duration = 680;
  function frame(now) {
    const t = Math.min(1, (now - started) / duration);
    const eased = t * t * (3 - 2 * t);
    const x = (1 - eased) ** 2 * from.x + 2 * (1 - eased) * eased * control.x + eased ** 2 * to.x;
    const y = (1 - eased) ** 2 * from.y + 2 * (1 - eased) * eased * control.y + eased ** 2 * to.y;
    stone.style.left = `${x}px`;
    stone.style.top = `${y}px`;
    stone.style.transform = `rotate(${eased * 40}deg) scale(${1 - eased * 0.25})`;
    if (t < 1) requestAnimationFrame(frame);
    else {
      stone.remove();
      done();
    }
  }
  requestAnimationFrame(frame);
}

function splash(at) {
  const ripple = document.createElement('div');
  ripple.className = 'ripple';
  ripple.style.left = `${at.x}px`;
  ripple.style.top = `${at.y}px`;
  fx.append(ripple);
  for (let i = 0; i < 3; i += 1) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    spark.style.left = `${at.x + (i - 1) * 10}px`;
    spark.style.top = `${at.y}px`;
    fx.append(spark);
    spark.addEventListener('animationend', () => spark.remove());
  }
  ripple.addEventListener('animationend', () => ripple.remove());
}

function dropPebble(index, button) {
  if (screen !== 'pebbles' || button.hidden) return;
  sound.unlock();
  button.hidden = true;
  const item = activePlay.items[index];
  const from = pointInStage(item.x, item.y);
  const to = pointInStage(activePlay.target.x, activePlay.target.y);
  sound.plop(index);
  flyStone(from, to, item.color, () => {
    splash(to);
    dropped += 1;
    if (dropped >= 3) beginEnding();
  });
}

function wobblePot() {
  if (screen !== 'pebbles') return;
  sound.unlock();
  sound.knock();
  stage.classList.remove('wobble');
  void stage.offsetWidth;
  stage.classList.add('wobble');
  hotspots.classList.add('is-hint');
  window.setTimeout(() => hotspots.classList.remove('is-hint'), 700);
  const count = Number(app.dataset.potTaps || '0') + 1;
  app.dataset.potTaps = String(count);
}

pot.addEventListener('pointerdown', (event) => {
  event.stopPropagation();
  event.preventDefault();
  wobblePot();
});

function fadeIn(img, src) {
  if (src && img.getAttribute('src') !== src) img.src = src;
  img.style.opacity = '0';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      img.style.opacity = '1';
    });
  });
}

async function beginEnding() {
  if (endingStarted) return;
  endingStarted = true;
  const my = session;
  setScreen('drinking');
  fadeIn(picDrink, story.ending.image);
  const played = sound.playFile(story.ending.audio);
  const ok = await played;
  if (my !== session) return;
  if (!ok) {
    const finished = await sound.chime();
    if (!finished || my !== session) return;
  }
  if (my !== session) return;
  beginExperiment();
}

async function beginExperiment() {
  const my = session;
  setScreen('experiment');
  fadeIn(picTry, story.experiment.image);
  const ok = await sound.playFile(story.experiment.audio);
  if (my !== session) return;
  if (!ok) await sound.glass();
}

async function beginStory() {
  if (screen !== 'home' || !story) return;
  const my = session;
  setScreen('intro');
  const ok = await sound.playFile(story.intro.audio);
  if (my !== session || screen !== 'intro') return;
  if (!ok) {
    const finished = await sound.ambient();
    if (!finished || my !== session) return;
  }
  if (my !== session || screen === 'home') return;
  dropped = 0;
  endingStarted = false;
  stones.forEach((button) => { button.hidden = false; });
  placeHotspots();
  setScreen('pebbles');
}

stage.addEventListener('pointerdown', (event) => {
  if (event.target.closest('button')) return;
  sound.unlock();
  if (screen === 'home') void beginStory();
});

function resetPictures() {
  picDrink.removeAttribute('src');
  picTry.removeAttribute('src');
  picDrink.style.opacity = '0';
  picTry.style.opacity = '0';
  fx.replaceChildren();
  stage.classList.remove('wobble');
}

function goHome() {
  session += 1;
  sound.stopAll();
  dropped = 0;
  endingStarted = false;
  app.dataset.potTaps = '0';
  resetPictures();
  closeParent();
  setScreen('home');
}

back.addEventListener('click', goHome);

function showStory(next, info) {
  story = next;
  weekInfo = info;
  app.dataset.storyId = next.id;
  app.dataset.weekStart = info.weekStart;
  activePlay = storyPlay(next);
  buildPebbles();
  picIntro.alt = next.intro.en || '';
  picDrink.alt = next.ending.en || '';
  picTry.alt = next.experiment.en || '';
  picIntro.src = next.intro.image;
  setScreen('home');
}

async function loadStories() {
  try {
    const response = await fetch(new URL('data/stories.json', document.baseURI), { cache: 'no-store' });
    if (!response.ok) throw new Error('stories');
    const data = await response.json();
    catalog = Array.isArray(data.stories) ? data.stories : [];
    const iso = resolveISO(location.search);
    const picked = storyForDate(catalog, iso);
    weekInfo = {
      iso,
      weekStart: picked.weekStart,
      override: hasTestDate(location.search),
    };
    if (!picked.story) return;
    showStory(picked.story, weekInfo);
  } catch {
    catalog = [];
    story = null;
  }
}

function readWords() {
  try {
    const raw = localStorage.getItem(WORDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.text === 'string' && item.text.trim());
  } catch {
    return [];
  }
}

function writeWords(words) {
  localStorage.setItem(WORDS_KEY, JSON.stringify(words));
}

function renderWords() {
  const words = readWords();
  wordList.replaceChildren();
  if (!words.length) {
    const empty = document.createElement('p');
    empty.className = 'text-16';
    empty.textContent = 'No words yet.';
    wordList.append(empty);
    return;
  }
  words.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'word-row';
    const span = document.createElement('span');
    span.className = 'text-20';
    span.textContent = item.text;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'text-20';
    button.textContent = 'Remove';
    button.setAttribute('aria-label', `Remove ${item.text}`);
    button.addEventListener('click', () => {
      const next = readWords();
      next.splice(index, 1);
      writeWords(next);
      renderWords();
    });
    row.append(span, button);
    wordList.append(row);
  });
}

function clipsFor(item) {
  return [
    { label: 'Intro', src: item.intro.audio, kn: item.intro.kn, en: item.intro.en },
    { label: 'Ending', src: item.ending.audio, kn: item.ending.kn, en: item.ending.en },
    { label: 'Try it together', src: item.experiment.audio, kn: item.experiment.kn, en: item.experiment.en },
  ];
}

async function fileIsThere(src) {
  try {
    const response = await fetch(new URL(src, document.baseURI), { cache: 'no-store' });
    const type = response.headers.get('content-type') || '';
    return response.ok && !type.includes('text/html');
  } catch {
    return false;
  }
}

function renderClips() {
  clipList.replaceChildren();
  if (!catalog.length) {
    const empty = document.createElement('p');
    empty.className = 'text-16';
    empty.textContent = 'Stories did not load, so the recording list is empty.';
    clipList.append(empty);
    return;
  }
  const token = parentToken;
  for (const item of [...catalog].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    const heading = document.createElement('p');
    heading.className = 'text-20';
    heading.style.fontWeight = '700';
    heading.textContent = item.title;
    clipList.append(heading);
    for (const clip of clipsFor(item)) {
      const row = document.createElement('div');
      row.className = 'clip';
      const name = document.createElement('p');
      name.className = 'text-20';
      name.textContent = clip.label;
      const file = document.createElement('p');
      file.className = 'text-16';
      file.textContent = clip.src;
      const kn = document.createElement('p');
      kn.className = 'text-20';
      kn.lang = 'kn';
      kn.textContent = clip.kn || '';
      const en = document.createElement('p');
      en.className = 'text-20';
      en.lang = 'en';
      en.textContent = clip.en || '';
      const status = document.createElement('p');
      status.className = 'text-16';
      status.textContent = 'Checking…';
      row.append(name, file, kn, en, status);
      clipList.append(row);
      void fileIsThere(clip.src).then((ready) => {
        if (token !== parentToken) return;
        status.textContent = ready ? 'Recorded' : 'Waiting for Amma';
        status.classList.add(ready ? 'is-recorded' : 'is-waiting');
      });
    }
  }
}

function renderParent() {
  if (weekInfo) {
    const when = `Week of ${formatLongDate(weekInfo.weekStart)}, Los Angeles time.`;
    parentWeek.textContent = weekInfo.override ? `${when} Test date: ${weekInfo.iso}.` : when;
  } else {
    parentWeek.textContent = 'The week shows up once the stories load.';
  }
  backStories.hidden = screen === 'home';
  renderClips();
  renderWords();
}

function setQuiet(on) {
  stage.inert = on;
  hold.inert = on;
  back.inert = on;
}

function openParent() {
  if (!parent.hidden) return;
  parentToken += 1;
  sound.stopAll();
  if (screen === 'intro') {
    stones.forEach((button) => { button.hidden = false; });
    setScreen('pebbles');
  }
  parent.hidden = false;
  hold.setAttribute('aria-expanded', 'true');
  setQuiet(true);
  renderParent();
  parentClose.focus();
}

function closeParent() {
  if (parent.hidden) return;
  parentToken += 1;
  parent.hidden = true;
  hold.setAttribute('aria-expanded', 'false');
  setQuiet(false);
  hold.focus();
}

wordForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = wordInput.value.trim();
  if (!text) return;
  const words = readWords();
  words.push({ text, at: new Date().toISOString() });
  try {
    writeWords(words.slice(-40));
    wordInput.value = '';
    renderWords();
  } catch {
    const problem = document.createElement('p');
    problem.className = 'text-16';
    problem.textContent = 'Could not save on this phone.';
  }
});

backStories.addEventListener('click', goHome);
parentClose.addEventListener('click', closeParent);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !parent.hidden) closeParent();
});

let holding = false;
let holdStart = 0;
let activePointer = null;

function beginHold(pointerId) {
  if (!parent.hidden || holding) return;
  holding = true;
  holdStart = performance.now();
  activePointer = pointerId ?? null;
  hold.classList.add('is-holding');
}

function endHold(pointerId) {
  if (!holding) return;
  if (pointerId != null && activePointer != null && pointerId !== activePointer) return;
  const elapsed = performance.now() - holdStart;
  holding = false;
  activePointer = null;
  hold.classList.remove('is-holding');
  if (elapsed >= HOLD_MS) window.setTimeout(() => openParent(), 0);
}

hold.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.stopPropagation();
  beginHold(event.pointerId);
  try { hold.setPointerCapture(event.pointerId); } catch { /* ignore */ }
});
hold.addEventListener('pointerup', (event) => endHold(event.pointerId));
hold.addEventListener('pointercancel', () => {
  holding = false;
  activePointer = null;
  hold.classList.remove('is-holding');
});
hold.addEventListener('contextmenu', (event) => event.preventDefault());
hold.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
});
hold.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  if (event.repeat) return;
  event.preventDefault();
  beginHold(null);
});
hold.addEventListener('keyup', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  endHold(null);
});

window.addEventListener('resize', placeHotspots);
picIntro.addEventListener('load', placeHotspots);

buildPebbles();
void loadStories();
