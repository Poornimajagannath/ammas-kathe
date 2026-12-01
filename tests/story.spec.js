import { readFileSync, statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { losAngelesISO, resolveISO, storyIndex, weekStartSunday } from '../js/week.js';

const viewports = [
  { width: 320, height: 568, name: '320' },
  { width: 390, height: 844, name: '390' },
];

async function installSpies(page) {
  await page.addInitScript(() => {
    window.__speechCalls = 0;
    window.__tones = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function patchedStart(...args) {
      window.__tones += 1;
      return start.apply(this, args);
    };
    const synth = {
      speak() { window.__speechCalls += 1; },
      cancel() { window.__speechCalls += 1; },
      pause() { window.__speechCalls += 1; },
      resume() { window.__speechCalls += 1; },
      getVoices() { window.__speechCalls += 1; return []; },
      addEventListener() {},
      removeEventListener() {},
    };
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      get() { return synth; },
    });
  });
}

async function openStory(page) {
  await page.locator('#stage').click({ position: { x: 40, y: 80 } });
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'pebbles');
}

test('weeks start on Sunday in Los Angeles', () => {
  expect(weekStartSunday('2026-01-04')).toBe('2026-01-04');
  expect(weekStartSunday('2026-11-30')).toBe('2026-11-29');
  expect(weekStartSunday('2026-12-05')).toBe('2026-11-29');
  expect(weekStartSunday('2026-12-06')).toBe('2026-12-06');
  expect(storyIndex('2026-11-29', 2)).toBe(storyIndex('2026-11-30', 2));
  expect(storyIndex('2026-01-04', 2)).not.toBe(storyIndex('2026-01-11', 2));
  expect(losAngelesISO(new Date('2026-12-01T07:30:00.000Z'))).toBe('2026-11-30');
  expect(losAngelesISO(new Date('2026-12-01T08:30:00.000Z'))).toBe('2026-12-01');
  expect(resolveISO('?on=2026-02-31', new Date('2026-11-30T20:00:00.000Z'))).toBe('2026-11-30');
  expect(resolveISO('?on=2026-11-01', new Date())).toBe('2026-11-01');

  const source = ['index.html', 'css/styles.css', 'js/app.js', 'js/sound.js', 'js/week.js']
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  expect(source).not.toMatch(/speechSynthesis/);
  const urls = source.match(/https?:\/\/[^\s"'\\)]+/g) || [];
  expect(urls.filter((url) => !url.includes('www.w3.org/2000/svg'))).toEqual([]);
});

test('the home picture follows the Los Angeles week', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/data/stories.json', async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.stories.push({
      id: 'river-stone',
      order: 2,
      title: 'River Stone',
      intro: { image: 'img/missing.webp', audio: 'audio/missing-intro.m4a' },
      ending: { image: 'img/missing-drink.webp', audio: 'audio/missing-end.m4a' },
      experiment: { image: 'img/missing-try.webp', audio: 'audio/missing-try.m4a' },
    });
    await route.fulfill({ json: data });
  });

  await page.goto('/?on=2026-01-04');
  await expect(page.locator('#app')).toHaveAttribute('data-week-start', '2026-01-04');
  const sunday = await page.locator('#app').getAttribute('data-story-id');

  await page.goto('/?on=2026-01-05');
  expect(await page.locator('#app').getAttribute('data-story-id')).toBe(sunday);
  expect(await page.locator('#app').getAttribute('data-week-start')).toBe('2026-01-04');

  await page.goto('/?on=2026-01-11');
  expect(await page.locator('#app').getAttribute('data-week-start')).toBe('2026-01-11');
  expect(await page.locator('#app').getAttribute('data-story-id')).not.toBe(sunday);
});

test('every story has three pictures, three clips, an experiment, and stays under 400 KB', () => {
  const data = JSON.parse(readFileSync('data/stories.json', 'utf8'));
  expect(data.weekStartsOn).toBe('sunday');
  expect(data.stories).toHaveLength(12);
  const seen = new Set();
  for (const story of data.stories) {
    const beats = [story.intro, story.ending, story.experiment];
    expect(beats).toHaveLength(3);
    let bytes = Buffer.byteLength(JSON.stringify(story));
    for (const beat of beats) {
      expect(beat.image).toMatch(/^img\/.+\.webp$/);
      expect(beat.audio).toMatch(/^audio\/.+\.m4a$/);
      expect(beat.kn).toMatch(/[\u0C80-\u0CFF]/);
      expect(beat.en.trim().length).toBeGreaterThan(8);
      expect(seen.has(beat.audio)).toBe(false);
      expect(seen.has(beat.image)).toBe(false);
      seen.add(beat.audio);
      seen.add(beat.image);
      bytes += statSync(beat.image).size;
    }
    expect(bytes).toBeLessThan(400 * 1024);
  }
  expect(seen.size).toBe(72);
});

for (const viewport of viewports) {
  test.describe(`${viewport.name}px`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('home shows only the painting', async ({ page }) => {
      const seen = [];
      page.on('request', (request) => seen.push(request.url()));
      await page.goto('/?on=2026-02-08');
      await expect(page.locator('#pic-intro')).toBeVisible();
      await page.waitForLoadState('networkidle');
      const storyFiles = seen.filter((url) => /crow-drinking|crow-experiment|\/audio\//.test(url));
      expect(storyFiles).toEqual([]);
      expect(seen.some((url) => url.includes('crow-intro.webp'))).toBe(true);

      const writing = (await page.locator('#stage').innerText()).trim();
      expect(writing).toBe('');
      expect(await page.locator('body').innerText()).not.toContain('A little story for Samaya');
      expect(await page.locator('body').innerText()).not.toContain("Amma hasn't recorded");
      expect(await page.locator('#stage').innerText()).not.toMatch(/[\u0C80-\u0CFF]/);
      await expect(page.locator('#back')).toBeHidden();
      if (viewport.width === 390) {
        await page.screenshot({ path: '/opt/cursor/artifacts/home-390.png' });
      }
    });

    test('pebbles drop into the pot and the pot only wobbles', async ({ page }) => {
      await installSpies(page);
      await page.goto('/?on=2026-02-08');
      await openStory(page);
      const pebbles = page.getByRole('button', { name: 'Drop a pebble' });
      await expect(pebbles).toHaveCount(3);
      for (const pebble of await pebbles.all()) {
        const box = await pebble.boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(88);
        expect(box.height).toBeGreaterThanOrEqual(88);
        expect(box.x).toBeGreaterThanOrEqual(-1);
        expect(box.y).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
      }
      if (viewport.width === 390) {
        await page.screenshot({ path: '/opt/cursor/artifacts/pebbles-390.png' });
      }

      const before = await page.evaluate(() => window.__tones);
      await page.getByRole('button', { name: 'The pot' }).click();
      await expect(page.locator('#app')).toHaveAttribute('data-screen', 'pebbles');
      await expect(page.locator('#app')).toHaveAttribute('data-pot-taps', '1');
      expect(await page.evaluate(() => window.__tones)).toBeGreaterThan(before);

      for (let i = 0; i < 3; i += 1) {
        await page.getByRole('button', { name: 'Drop a pebble' }).first().click();
      }
      await expect(page.locator('#app')).toHaveAttribute('data-screen', 'drinking');
      await expect(page.locator('#pic-drink')).toHaveCSS('opacity', '1');
      if (viewport.width === 390) {
        await page.locator('#pic-drink').evaluate(async (img) => { if (img.decode) await img.decode(); });
        await page.screenshot({ path: '/opt/cursor/artifacts/drinking-390.png' });
      }
      await expect(page.locator('#app')).toHaveAttribute('data-screen', 'experiment');
      await expect(page.locator('#pic-try')).toHaveCSS('opacity', '1');
      if (viewport.width === 390) {
        await page.locator('#pic-try').evaluate(async (img) => { if (img.decode) await img.decode(); });
        await page.screenshot({ path: '/opt/cursor/artifacts/experiment-390.png' });
      }
      expect(await page.evaluate(() => window.__speechCalls)).toBe(0);
      expect(await page.locator('body').innerText()).not.toContain("Amma hasn't recorded");
    });

    test('the last page stays quiet', async ({ page }) => {
      test.setTimeout(40000);
      await installSpies(page);
      await page.goto('/?on=2026-02-08');
      await openStory(page);
      for (let i = 0; i < 3; i += 1) {
        await page.getByRole('button', { name: 'Drop a pebble' }).first().click();
      }
      await expect(page.locator('#app')).toHaveAttribute('data-screen', 'experiment');
      await page.waitForTimeout(600);
      const tones = await page.evaluate(() => window.__tones);
      await page.waitForTimeout(10000);
      expect(await page.evaluate(() => window.__tones)).toBe(tones);
      await expect(page.getByRole('button', { name: /next story/i })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Back home' })).toBeVisible();
      await page.getByRole('button', { name: 'Back home' }).click();
      await expect(page.locator('#app')).toHaveAttribute('data-screen', 'home');
      expect(await page.evaluate(() => window.__speechCalls)).toBe(0);
    });

    test('parent corner needs a hold and saves a word', async ({ page }) => {
      await page.goto('/?on=2026-02-08');
      await expect(page.locator('#pic-intro')).toBeVisible();
      const ring = page.getByRole('button', { name: /Parent corner/i });
      const panel = page.getByRole('dialog', { name: 'Parent corner' });

      await ring.click();
      await page.waitForTimeout(1800);
      await expect(panel).toBeHidden();

      const box = await ring.boundingBox();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.waitForTimeout(250);
      await page.mouse.up();
      await page.waitForTimeout(1800);
      await expect(panel).toBeHidden();

      await page.mouse.down();
      await page.waitForTimeout(1700);
      await page.mouse.up();
      await expect(panel).toBeVisible();
      await expect(page.getByText('Waiting for Amma').first()).toBeVisible();
      await expect(page.getByText('audio/crow-intro.m4a')).toBeVisible();
      await expect(page.locator('.clip')).toHaveCount(36);
      await expect(page.locator('#parent [lang="kn"]')).toHaveCount(36);
      await expect(page.getByText('A crow was very thirsty.')).toBeVisible();
      expect(await page.locator('#parent').innerText()).toMatch(/[\u0C80-\u0CFF]/);
      expect(await page.locator('#stage').innerText()).not.toMatch(/[\u0C80-\u0CFF]/);
      if (viewport.width === 390) {
        await page.screenshot({ path: '/opt/cursor/artifacts/parent-390.png' });
      }

      await page.getByLabel('Words she said').fill('water');
      await page.getByRole('button', { name: 'Add word' }).click();
      await expect(page.getByText('water', { exact: true })).toBeVisible();
      const stored = await page.evaluate(() => localStorage.getItem('ammas-kathe.words'));
      expect(JSON.parse(stored).some((item) => item.text === 'water')).toBe(true);
    });
  });
}
