import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(__dirname, '..', 'data', 'github.json');

/**
 * Deterministic pseudo-random generator for sample data.
 */
function mulberry32(seed) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSampleData(username) {
  const rand = mulberry32(202501);
  const weeks = [];
  const end = new Date('2026-12-26T00:00:00Z');
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - end.getUTCDay());

  let totalContributions = 0;
  const cursor = new Date(start);

  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      if (cursor > end) {
        break;
      }
      const dateStr = cursor.toISOString().slice(0, 10);
      // Create a realistic-looking streak around weeks 30-35
      const inStreakWindow = w >= 30 && w <= 34;
      const r = rand();
      let count = 0;
      if (inStreakWindow) {
        count = 2 + Math.floor(r * 7);
      } else if (r > 0.35) {
        count = 1 + Math.floor(r * r * 9);
      }
      totalContributions += count;
      const contributionLevel =
        count === 0 ? 'NONE' :
        count <= 2 ? 'FIRST_QUARTILE' :
        count <= 4 ? 'SECOND_QUARTILE' :
        count <= 7 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE';

      contributionDays.push({ date: dateStr, contributionCount: count, contributionLevel });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    if (contributionDays.length > 0) {
      weeks.push({ contributionDays });
    }
  }

  return {
    username,
    isSample: true,
    commits: 412,
    pullRequests: 38,
    issues: 19,
    stars: 64,
    repos: 18,
    followers: 42,
    languages: [
      { name: 'Python', size: 420000, color: '#3572A5' },
      { name: 'TypeScript', size: 280000, color: '#3178C6' },
      { name: 'JavaScript', size: 140000, color: '#F1E05A' },
      { name: 'C++', size: 90000, color: '#F34B7D' },
      { name: 'Other', size: 70000, color: '#8E8E93' }
    ],
    contributionCalendar: {
      totalContributions,
      weeks
    }
  };
}

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays || []);
  let longest = { count: 0, startDate: null, endDate: null, dates: new Set() };
  let run = { count: 0, startDate: null, endDate: null, dates: [] };

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (run.count === 0) run.startDate = day.date;
      run.count += 1;
      run.endDate = day.date;
      run.dates.push(day.date);
      if (run.count > longest.count) {
        longest = {
          count: run.count,
          startDate: run.startDate,
          endDate: run.endDate,
          dates: new Set(run.dates)
        };
      }
    } else {
      run = { count: 0, startDate: null, endDate: null, dates: [] };
    }
  }

  // Current streak: count backwards from the last day (allowing today=0 if yesterday>0)
  let current = { count: 0, startDate: null, endDate: null };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx -= 1;
  }
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (current.count === 0) current.endDate = days[idx].date;
    current.startDate = days[idx].date;
    current.count += 1;
    idx -= 1;
  }

  return {
    totalContributions: days.reduce((s, d) => s + d.contributionCount, 0),
    calendarStart: days[0]?.date || '',
    calendarEnd: days[days.length - 1]?.date || '',
    longestStreak: longest,
    currentStreak: current
  };
}

function computeLanguagePercentages(languages) {
  const total = languages.reduce((s, l) => s + l.size, 0);
  if (total <= 0) {
    return [{ name: 'No data', pct: 100 }];
  }
  const top = languages.slice(0, 5);
  const restSize = languages.slice(5).reduce((s, l) => s + l.size, 0);
  const items = restSize > 0 ? [...top, { name: 'Other', size: restSize }] : top;

  // Largest-remainder method so percentages sum to exactly 100
  const raw = items.map((item) => ({
    name: item.name,
    exact: (item.size / total) * 100,
    pct: Math.floor((item.size / total) * 100)
  }));
  let remainder = 100 - raw.reduce((s, r) => s + r.pct, 0);
  const byFrac = [...raw].sort((a, b) => (b.exact - b.pct) - (a.exact - a.pct));
  for (let i = 0; i < remainder; i++) {
    byFrac[i % byFrac.length].pct += 1;
  }
  return raw.filter((r) => r.pct > 0);
}

export function loadProfileData(username) {
  let raw;
  let isSample = false;

  if (existsSync(dataPath)) {
    raw = JSON.parse(readFileSync(dataPath, 'utf8'));
    isSample = Boolean(raw.isSample);
  } else {
    raw = buildSampleData(username);
    isSample = true;
  }

  const weeks = raw.contributionCalendar?.weeks || [];
  const streaks = computeStreaks(weeks);
  const languagePercentages = computeLanguagePercentages(raw.languages || []);

  return {
    ...raw,
    isSample,
    weeks,
    ...streaks,
    languagePercentages
  };
}
