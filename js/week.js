// Sunday-start weeks in the America/Los_Angeles calendar.
// 1969-12-28 is the Sunday on or before the Unix epoch.

const FIRST_SUNDAY_DAYS = -4;

export function isRealISODate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function losAngelesISO(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = (type) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function resolveISO(search, now = new Date()) {
  const params = new URLSearchParams(search);
  const on = params.get('on');
  if (on && isRealISODate(on)) return on;
  return losAngelesISO(now);
}

export function hasTestDate(search) {
  const on = new URLSearchParams(search).get('on');
  return Boolean(on && isRealISODate(on));
}

export function weekStartSunday(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - date.getUTCDay());
  return date.toISOString().slice(0, 10);
}

export function storyIndex(iso, count) {
  if (!count) return 0;
  const start = weekStartSunday(iso);
  const [year, month, day] = start.split('-').map(Number);
  const days = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  const index = Math.round((days - FIRST_SUNDAY_DAYS) / 7);
  return ((index % count) + count) % count;
}

export function storyForDate(stories, iso) {
  const sorted = [...stories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const weekStart = weekStartSunday(iso);
  if (!sorted.length) return { story: null, weekStart, index: 0 };
  const index = storyIndex(iso, sorted.length);
  return { story: sorted[index], weekStart, index };
}

export function formatLongDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}
