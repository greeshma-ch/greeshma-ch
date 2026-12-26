import { createHash } from 'node:crypto';
import { buildFontFace } from './font.mjs';
import { renderIcon } from './icons.mjs';
import { deriveSevenShades, textToPixelGrid } from './pixel.mjs';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shortHash(text) {
  return createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (line.length + 1 + word.length <= maxChars) {
      line += ' ' + word;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function seededRand(seed) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE_ANIM_CSS = `
  .sq {
    opacity: 1;
    transform: scale(1);
    transform-box: fill-box;
    transform-origin: center;
    animation: popCycle 12s ease-out var(--d, 0s) infinite both;
  }
  @keyframes popCycle {
    0%   { opacity: 0; transform: scale(0.2); }
    3%   { opacity: 1; transform: scale(1.12); }
    5%   { opacity: 1; transform: scale(1); }
    86%  { opacity: 1; transform: scale(1); }
    92%  { opacity: 0; transform: scale(0.2); }
    100% { opacity: 0; transform: scale(0.2); }
  }
  .fade-item {
    opacity: 1;
    animation: fadeCycle 12s ease-out var(--d, 0s) infinite both;
  }
  @keyframes fadeCycle {
    0%   { opacity: 0; transform: translateY(4px); }
    4%   { opacity: 1; transform: translateY(0); }
    86%  { opacity: 1; transform: translateY(0); }
    92%  { opacity: 0; transform: translateY(4px); }
    100% { opacity: 0; transform: translateY(4px); }
  }
  @media (prefers-reduced-motion: reduce) {
    * { animation: none !important; transition: none !important; }
  }
`;

async function wrapSvg({ width, height, theme, fontText, extraCss = '', body, title }) {
  const fontFace = await buildFontFace(fontText);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fontFace}
    text {
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    ${BASE_ANIM_CSS}
    ${extraCss}
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="1"/>
  ${body}
</svg>
`;
}

function sampleBadge(theme, x, y) {
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="92" height="22" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
    <rect x="8" y="7" width="8" height="8" rx="2" fill="${theme.squares[3]}"/>
    <text x="21" y="15" font-size="10.5" fill="${theme.secondaryText}">Sample data</text>
  </g>`;
}

/**
 * 1. Header Card (1280x420)
 */
export async function renderHeaderCard(config, avatarGrid, theme, mode) {
  const width = 1280;
  const height = 420;
  const shades = deriveSevenShades(theme, mode);
  const parts = [];

  // Left: 40x40 portrait grid
  const sq = 7.5;
  const step = 9;
  const startX = 32;
  const startY = 30;
  for (let y = 0; y < avatarGrid.length; y++) {
    for (let x = 0; x < avatarGrid[y].length; x++) {
      const level = avatarGrid[y][x];
      let fill = theme.squares[0];
      if (level > 0) {
        // Light mode: level 1 (skin) -> lightest shade[0], level 7 (hair) -> darkest shade[6]
        // Dark mode: flip shades so skin -> brightest shade[6], hair -> darkest shade[0]
        const idx = mode === 'dark' ? 7 - level : level - 1;
        fill = shades[idx];
      }
      const delay = ((x + y) * 0.015).toFixed(3);
      parts.push(
        `<rect class="sq" style="--d:${delay}s" x="${(startX + x * step).toFixed(1)}" y="${(startY + y * step).toFixed(1)}" width="${sq}" height="${sq}" rx="2" fill="${fill}"/>`
      );
    }
  }

  // Right: 5x7 pixel font name on a contribution-style grid
  const nameGrid = textToPixelGrid(config.name);
  const nameRows = nameGrid.length; // 7
  const nameCols = nameGrid[0]?.length || 0;
  const padCols = 2;
  const padRows = 2;
  const gridCols = nameCols + padCols * 2;
  const gridRows = nameRows + padRows * 2; // 11
  const nStep = Math.min(16, Math.floor(810 / gridCols));
  const nSq = nStep - 3;
  const gStartX = 430;
  const gStartY = 44;
  const rand = seededRand(9911);

  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const nr = r - padRows;
      const nc = c - padCols;
      const isName =
        nr >= 0 && nr < nameRows && nc >= 0 && nc < nameCols && nameGrid[nr][nc];
      const x = gStartX + c * nStep;
      const y = gStartY + r * nStep;

      if (isName) {
        const delay = (0.35 + c * 0.024).toFixed(3);
        const sweepDelay = (1.6 + c * 0.022).toFixed(3);
        parts.push(
          `<rect class="name-sq" style="--d:${delay}s;--sd:${sweepDelay}s" x="${x}" y="${y}" width="${nSq}" height="${nSq}" rx="2.5" fill="${theme.squares[4]}"/>`
        );
      } else {
        const bgLvl = rand() > 0.65 ? (rand() > 0.5 ? 1 : 0) : 0;
        const fill = theme.squares[bgLvl];
        const delay = ((c + r) * 0.012).toFixed(3);
        parts.push(
          `<rect class="sq" style="--d:${delay}s" x="${x}" y="${y}" width="${nSq}" height="${nSq}" rx="2.5" fill="${fill}"/>`
        );
      }
    }
  }

  // Role and location underneath
  const roleLines = wrapText(config.role, 56);
  const textX = 430;
  const roleY = 264;
  roleLines.forEach((line, i) => {
    parts.push(
      `<text class="fade-item" style="--d:${(0.9 + i * 0.12).toFixed(2)}s" x="${textX}" y="${roleY + i * 32}" font-size="21" font-weight="600" fill="${theme.text}">${esc(line)}</text>`
    );
  });

  const locY = roleY + roleLines.length * 32 + 24;
  parts.push(
    `<g class="fade-item" style="--d:1.2s">
      ${renderIcon('pin', textX, locY - 16, 18, theme.squares[3])}
      <text x="${textX + 26}" y="${locY - 2}" font-size="16" fill="${theme.secondaryText}">${esc(config.location)}</text>
    </g>`
  );

  // Subtle pixel accent bar at bottom-right
  for (let i = 0; i < 12; i++) {
    const bx = textX + i * 16;
    const by = 376;
    const shade = theme.squares[Math.min(4, Math.floor((i / 12) * 4) + 1)];
    parts.push(
      `<rect class="sq" style="--d:${(1.1 + i * 0.04).toFixed(2)}s" x="${bx}" y="${by}" width="11" height="11" rx="2.5" fill="${shade}"/>`
    );
  }

  const extraCss = `
    .name-sq {
      opacity: 1;
      transform: scale(1);
      transform-box: fill-box;
      transform-origin: center;
      animation:
        nameBuild 12s ease-out var(--d, 0s) infinite both,
        nameSweep 12s ease-in-out var(--sd, 0s) infinite;
    }
    @keyframes nameBuild {
      0%   { opacity: 0.15; fill: ${theme.squares[1]}; transform: scale(0.85); }
      4%   { opacity: 1; fill: ${theme.squares[4]}; transform: scale(1.1); }
      7%   { opacity: 1; fill: ${theme.squares[4]}; transform: scale(1); }
      86%  { opacity: 1; fill: ${theme.squares[4]}; transform: scale(1); }
      92%  { opacity: 0.15; fill: ${theme.squares[1]}; transform: scale(0.85); }
      100% { opacity: 0.15; fill: ${theme.squares[1]}; transform: scale(0.85); }
    }
    @keyframes nameSweep {
      0%, 10% { filter: brightness(1); }
      16%     { filter: brightness(1.45); }
      24%, 100% { filter: brightness(1); }
    }
  `;

  return wrapSvg({
    width,
    height,
    theme,
    fontText: config.role + config.location,
    extraCss,
    body: parts.join('\n  '),
    title: `${config.name} - ${config.role}`
  });
}

/**
 * 2. About Card (1280x260) - git log --graph panel
 */
export async function renderAboutCard(config, theme) {
  const width = 1280;
  const height = 260;
  const commits = config.about || [];
  const parts = [];
  let fontChars = 'git log --graph --oneline(HEAD -> main)About';

  parts.push(
    `<text class="fade-item" style="--d:0.05s" x="32" y="40" font-size="14" font-weight="700" fill="${theme.secondaryText}">$ git log --graph --oneline</text>`
  );

  const lineX = 48;
  const firstY = 80;
  const rowGap = 44;
  const lineHeight = Math.max(0, (commits.length - 1) * rowGap);

  if (lineHeight > 0) {
    parts.push(
      `<line class="branch-line" x1="${lineX}" y1="${firstY}" x2="${lineX}" y2="${firstY + lineHeight}" stroke="${theme.squares[3]}" stroke-width="3" stroke-linecap="square"/>`
    );
  }

  commits.forEach((c, idx) => {
    const y = firstY + idx * rowGap;
    const hash = c.hash || shortHash(c.message);
    const delay = (0.15 + idx * 0.22).toFixed(2);
    const isHead = idx === 0;
    const dateStr = c.date || '';

    fontChars += hash + c.message + dateStr;

    parts.push(
      `<rect class="sq" style="--d:${delay}s" x="${lineX - 6}" y="${y - 6}" width="12" height="12" rx="2.5" fill="${isHead ? theme.squares[4] : theme.squares[2]}" stroke="${theme.card}" stroke-width="2"/>`
    );

    parts.push(
      `<text class="fade-item" style="--d:${delay}s" x="76" y="${y + 5}" font-size="15" font-weight="700" fill="${theme.squares[3]}">${esc(hash)}</text>`
    );

    let msgX = 158;
    if (isHead) {
      parts.push(
        `<g class="fade-item" style="--d:${delay}s">
          <rect x="${msgX}" y="${y - 13}" width="132" height="22" rx="5" fill="${theme.squares[1]}" stroke="${theme.squares[3]}" stroke-width="1"/>
          <text x="${msgX + 8}" y="${y + 2}" font-size="12.5" font-weight="700" fill="${theme.squares[4]}">(HEAD -&gt; main)</text>
        </g>`
      );
      msgX += 144;
    }

    parts.push(
      `<text class="fade-item" style="--d:${delay}s" x="${msgX}" y="${y + 5}" font-size="15" fill="${theme.text}">${esc(c.message)}</text>`
    );

    if (dateStr) {
      parts.push(
        `<text class="fade-item" style="--d:${delay}s" x="1248" y="${y + 5}" font-size="13.5" text-anchor="end" fill="${theme.secondaryText}">${esc(dateStr)}</text>`
      );
    }
  });

  const extraCss = `
    .branch-line {
      stroke-dasharray: ${lineHeight || 1};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-out infinite;
    }
    @keyframes drawBranch {
      0%   { stroke-dashoffset: ${lineHeight || 1}; opacity: 0; }
      3%   { opacity: 1; }
      12%  { stroke-dashoffset: 0; opacity: 1; }
      86%  { stroke-dashoffset: 0; opacity: 1; }
      92%  { stroke-dashoffset: ${lineHeight || 1}; opacity: 0; }
      100% { stroke-dashoffset: ${lineHeight || 1}; opacity: 0; }
    }
  `;

  return wrapSvg({
    width,
    height,
    theme,
    fontText: fontChars,
    extraCss,
    body: parts.join('\n  '),
    title: 'About - git log'
  });
}

/**
 * 3. Stack Card (1280x280) - 8 square tiles per row, flipping in one by one
 */
export async function renderStackCard(config, theme) {
  const width = 1280;
  const items = config.stack || [];
  const cols = 8;
  const rows = Math.ceil(items.length / cols);
  const tileW = 140;
  const tileH = 92;
  const gapX = 14;
  const gapY = 14;
  const startX = 32;
  const startY = 62;
  const height = startY + rows * tileH + (rows - 1) * gapY + 26;

  const parts = [];
  let fontChars = 'Tech Stack';

  parts.push(
    `<text class="fade-item" style="--d:0.05s" x="32" y="40" font-size="16" font-weight="700" fill="${theme.text}">Tech Stack</text>`
  );

  items.forEach((name, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (0.1 + idx * 0.065).toFixed(3);
    fontChars += name;

    parts.push(
      `<g class="tile" style="--d:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        ${renderIcon(name, x + tileW / 2 - 15, y + 18, 30, theme.squares[4])}
        <text x="${x + tileW / 2}" y="${y + 72}" font-size="13" font-weight="600" text-anchor="middle" fill="${theme.text}">${esc(name)}</text>
      </g>`
    );
  });

  const extraCss = `
    .tile {
      opacity: 1;
      transform: scaleX(1);
      transform-box: fill-box;
      transform-origin: center;
      animation: flipCycle 12s ease-out var(--d, 0s) infinite both;
    }
    @keyframes flipCycle {
      0%   { opacity: 0; transform: scaleX(0); }
      4%   { opacity: 1; transform: scaleX(1.06); }
      6%   { opacity: 1; transform: scaleX(1); }
      86%  { opacity: 1; transform: scaleX(1); }
      92%  { opacity: 0; transform: scaleX(0); }
      100% { opacity: 0; transform: scaleX(0); }
    }
  `;

  return wrapSvg({
    width,
    height,
    theme,
    fontText: fontChars,
    extraCss,
    body: parts.join('\n  '),
    title: 'Tech Stack'
  });
}

/**
 * 4. Stats Card (630x320) - towers of stacked blocks on log scale
 */
export async function renderStatsCard(data, theme) {
  const width = 630;
  const height = 320;
  const metrics = [
    { label: 'Commits', value: data.commits ?? 0 },
    { label: 'PRs', value: data.pullRequests ?? 0 },
    { label: 'Issues', value: data.issues ?? 0 },
    { label: 'Stars', value: data.stars ?? 0 },
    { label: 'Repos', value: data.repos ?? 0 }
  ];

  const parts = [];
  let fontChars = 'GitHub StatsSample data0123456789';
  parts.push(
    `<text class="fade-item" style="--d:0.05s" x="28" y="38" font-size="16" font-weight="700" fill="${theme.text}">GitHub Stats</text>`
  );
  if (data.isSample) {
    parts.push(sampleBadge(theme, width - 116, 18));
  }

  const maxBlocks = 10;
  const colW = 106;
  const startX = 50;
  const baseY = 266;
  const blockW = 36;
  const blockH = 14;
  const blockGap = 4;

  metrics.forEach((m, colIdx) => {
    fontChars += m.label + String(m.value);
    const cx = startX + colIdx * colW + colW / 2 - blockW / 2;
    const count = m.value <= 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 3.5)));

    // Empty guide slots
    for (let b = 0; b < maxBlocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      parts.push(
        `<rect x="${cx}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[0]}" opacity="0.5"/>`
      );
    }

    // Active dropping blocks
    for (let b = 0; b < count; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / maxBlocks) * 4)));
      const delay = (0.1 + colIdx * 0.1 + b * 0.045).toFixed(3);
      parts.push(
        `<rect class="drop-sq" style="--d:${delay}s" x="${cx}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[shadeIdx]}"/>`
      );
    }

    // Value on top of tower
    const topY = baseY - count * (blockH + blockGap) - 10;
    const valDelay = (0.1 + colIdx * 0.1 + count * 0.045 + 0.05).toFixed(3);
    parts.push(
      `<text class="fade-item" style="--d:${valDelay}s" x="${cx + blockW / 2}" y="${topY}" font-size="14" font-weight="700" text-anchor="middle" fill="${theme.text}">${m.value}</text>`
    );

    // Label at bottom
    parts.push(
      `<text x="${cx + blockW / 2}" y="${baseY + 22}" font-size="13" text-anchor="middle" fill="${theme.secondaryText}">${esc(m.label)}</text>`
    );
  });

  const extraCss = `
    .drop-sq {
      opacity: 1;
      transform: translateY(0);
      animation: dropCycle 12s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0s) infinite both;
    }
    @keyframes dropCycle {
      0%   { opacity: 0; transform: translateY(-22px); }
      4%   { opacity: 1; transform: translateY(0); }
      86%  { opacity: 1; transform: translateY(0); }
      92%  { opacity: 0; transform: translateY(-10px); }
      100% { opacity: 0; transform: translateY(-10px); }
    }
  `;

  return wrapSvg({
    width,
    height,
    theme,
    fontText: fontChars,
    extraCss,
    body: parts.join('\n  '),
    title: 'GitHub Stats'
  });
}

/**
 * 5. Languages Card (630x320) - 10x10 grid where each square is 1%, with legend
 */
export async function renderLanguagesCard(data, theme, mode) {
  const width = 630;
  const height = 320;
  const langs = data.languagePercentages || [];
  const paletteLight = ['#1E40AF', '#2563EB', '#38BDF8', '#0284C7', '#6366F1', '#64748B'];
  const paletteDark = ['#38BDF8', '#2563EB', '#60A5FA', '#818CF8', '#1D4ED8', '#94A3B8'];
  const palette = mode === 'dark' ? paletteDark : paletteLight;

  const parts = [];
  let fontChars = 'LanguagesSample data0123456789%';
  parts.push(
    `<text class="fade-item" style="--d:0.05s" x="28" y="38" font-size="16" font-weight="700" fill="${theme.text}">Languages</text>`
  );
  if (data.isSample) {
    parts.push(sampleBadge(theme, width - 116, 18));
  }

  // Build 100 cells
  const cells = [];
  langs.forEach((l, idx) => {
    const color = palette[idx % palette.length];
    for (let k = 0; k < l.pct; k++) {
      cells.push(color);
    }
  });
  while (cells.length < 100) cells.push(theme.squares[0]);

  const gX = 32;
  const gY = 64;
  const sq = 18;
  const step = 22;

  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = gX + col * step;
    const y = gY + row * step;
    const delay = (0.08 + i * 0.015).toFixed(3);
    parts.push(
      `<rect class="sq" style="--d:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${cells[i]}"/>`
    );
  }

  // Legend on the right
  const legX = 286;
  const legY = 82;
  langs.forEach((l, idx) => {
    const color = palette[idx % palette.length];
    const y = legY + idx * 36;
    const delay = (0.2 + idx * 0.12).toFixed(2);
    fontChars += l.name;
    parts.push(
      `<g class="fade-item" style="--d:${delay}s">
        <rect x="${legX}" y="${y - 12}" width="14" height="14" rx="3" fill="${color}"/>
        <text x="${legX + 24}" y="${y}" font-size="14.5" font-weight="600" fill="${theme.text}">${esc(l.name)}</text>
        <text x="594" y="${y}" font-size="14.5" font-weight="700" text-anchor="end" fill="${theme.secondaryText}">${l.pct}%</text>
      </g>`
    );
  });

  return wrapSvg({
    width,
    height,
    theme,
    fontText: fontChars,
    body: parts.join('\n  '),
    title: 'Languages'
  });
}

/**
 * 6. Streak Card (1280x290) - Full year graph + longest streak highlight + stats beside it
 */
export async function renderStreakCard(data, theme) {
  const width = 1280;
  const height = 290;
  const weeks = data.weeks || [];
  const streakDates = data.longestStreak?.dates || new Set();
  const streakOrder = [...streakDates];

  const parts = [];
  let fontChars = 'Contribution StreakTotal ContributionsCurrent StreakLongest StreakdaysSample data0123456789-';

  parts.push(
    `<text class="fade-item" style="--d:0.05s" x="32" y="40" font-size="16" font-weight="700" fill="${theme.text}">Contribution Streak</text>`
  );
  if (data.isSample) {
    parts.push(sampleBadge(theme, 232, 20));
  }

  const gX = 32;
  const gY = 72;
  const sq = 12.5;
  const step = 15.5;

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  weeks.slice(-53).forEach((week, wIdx) => {
    (week.contributionDays || []).forEach((day, dIdx) => {
      const x = gX + wIdx * step;
      const y = gY + dIdx * step;
      const lvl = levelMap[day.contributionLevel] ?? (day.contributionCount > 0 ? 2 : 0);
      const fill = theme.squares[lvl];
      const inStreak = streakDates.has(day.date);

      if (inStreak) {
        const sIdx = streakOrder.indexOf(day.date);
        const buildDelay = (wIdx * 0.014 + dIdx * 0.01).toFixed(3);
        const pulseDelay = (1.3 + sIdx * 0.045).toFixed(3);
        parts.push(
          `<rect class="streak-sq" style="--d:${buildDelay}s;--pd:${pulseDelay}s" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${sq}" height="${sq}" rx="2.5" fill="${theme.squares[4]}"/>`
        );
      } else {
        const delay = (wIdx * 0.014 + dIdx * 0.01).toFixed(3);
        parts.push(
          `<rect class="sq" style="--d:${delay}s" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${sq}" height="${sq}" rx="2.5" fill="${fill}"/>`
        );
      }
    });
  });

  // Right side: Total, Current Streak, Longest Streak
  const statX = 892;
  const statW = 356;
  const rows = [
    {
      label: 'Total Contributions',
      value: `${data.totalContributions}`,
      dates: `${data.calendarStart} — ${data.calendarEnd}`
    },
    {
      label: 'Current Streak',
      value: `${data.currentStreak.count} days`,
      dates: data.currentStreak.startDate
        ? `${data.currentStreak.startDate} — ${data.currentStreak.endDate}`
        : 'No active streak'
    },
    {
      label: 'Longest Streak',
      value: `${data.longestStreak.count} days`,
      dates: data.longestStreak.startDate
        ? `${data.longestStreak.startDate} — ${data.longestStreak.endDate}`
        : '—'
    }
  ];

  rows.forEach((r, idx) => {
    const ry = 66 + idx * 68;
    const delay = (0.4 + idx * 0.16).toFixed(2);
    fontChars += r.label + r.value + r.dates;
    parts.push(
      `<g class="fade-item" style="--d:${delay}s">
        <rect x="${statX}" y="${ry}" width="${statW}" height="56" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <rect x="${statX + 14}" y="${ry + 18}" width="12" height="12" rx="3" fill="${theme.squares[idx === 2 ? 4 : 3]}"/>
        <text x="${statX + 36}" y="${ry + 24}" font-size="13" font-weight="600" fill="${theme.text}">${esc(r.label)}</text>
        <text x="${statX + 36}" y="${ry + 43}" font-size="11.5" fill="${theme.secondaryText}">${esc(r.dates)}</text>
        <text x="${statX + statW - 14}" y="${ry + 33}" font-size="17" font-weight="700" text-anchor="end" fill="${theme.squares[4]}">${esc(r.value)}</text>
      </g>`
    );
  });

  const extraCss = `
    .streak-sq {
      opacity: 1;
      transform: scale(1);
      transform-box: fill-box;
      transform-origin: center;
      animation:
        popCycle 13s ease-out var(--d, 0s) infinite both,
        streakLight 13s ease-out var(--pd, 1.2s) infinite;
    }
    @keyframes streakLight {
      0%, 10% { fill: ${theme.squares[3]}; transform: scale(1); }
      14%     { fill: ${theme.squares[4]}; transform: scale(1.25); }
      20%, 100% { fill: ${theme.squares[4]}; transform: scale(1); }
    }
  `;

  return wrapSvg({
    width,
    height,
    theme,
    fontText: fontChars,
    extraCss,
    body: parts.join('\n  '),
    title: 'Contribution Streak'
  });
}

/**
 * 7a. Projects Heading Card (1280x68)
 */
export async function renderProjectsHeadingCard(theme) {
  const width = 1280;
  const height = 68;
  const parts = [];
  parts.push(
    `<text class="fade-item" style="--d:0.05s" x="32" y="40" font-size="18" font-weight="700" fill="${theme.text}">Featured Projects</text>`
  );
  for (let i = 0; i < 8; i++) {
    const shade = theme.squares[1 + (i % 4)];
    parts.push(
      `<rect class="sq" style="--d:${(0.1 + i * 0.05).toFixed(2)}s" x="${1120 + i * 16}" y="28" width="11" height="11" rx="2.5" fill="${shade}"/>`
    );
  }

  return wrapSvg({
    width,
    height,
    theme,
    fontText: 'Featured Projects',
    body: parts.join('\n  '),
    title: 'Featured Projects'
  });
}

/**
 * 7b. Individual Project Card (630x228)
 */
export async function renderProjectCard(project, index, theme) {
  const width = 630;
  const height = 228;
  const parts = [];
  let fontChars = project.name + project.description + project.language + project.tags.join('');

  // Top row: repo icon + name + accent squares
  parts.push(
    `<g class="fade-item" style="--d:0.08s">
      ${renderIcon('repo', 26, 26, 20, theme.squares[4])}
      <text x="54" y="42" font-size="18" font-weight="700" fill="${theme.text}">${esc(project.name)}</text>
    </g>`
  );

  for (let i = 0; i < 4; i++) {
    parts.push(
      `<rect class="sq" style="--d:${(0.15 + i * 0.06).toFixed(2)}s" x="${544 + i * 15}" y="30" width="10" height="10" rx="2" fill="${theme.squares[1 + i]}"/>`
    );
  }

  // Description (up to 3 lines)
  const lines = wrapText(project.description, 58).slice(0, 3);
  lines.forEach((line, i) => {
    parts.push(
      `<text class="fade-item" style="--d:${(0.18 + i * 0.08).toFixed(2)}s" x="28" y="${80 + i * 24}" font-size="13.5" fill="${theme.secondaryText}">${esc(line)}</text>`
    );
  });

  // Bottom row: language square dot + tags
  const bottomY = 186;
  parts.push(
    `<g class="fade-item" style="--d:0.42s">
      <rect x="28" y="${bottomY - 11}" width="11" height="11" rx="2.5" fill="${theme.squares[4]}"/>
      <text x="46" y="${bottomY - 1}" font-size="13" font-weight="600" fill="${theme.text}">${esc(project.language)}</text>
    </g>`
  );

  let tagX = 160;
  project.tags.forEach((tag, tIdx) => {
    const pillW = tag.length * 7.8 + 24;
    const delay = (0.48 + tIdx * 0.08).toFixed(2);
    parts.push(
      `<g class="fade-item" style="--d:${delay}s">
        <rect x="${tagX}" y="${bottomY - 17}" width="${pillW.toFixed(0)}" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${(tagX + pillW / 2).toFixed(1)}" y="${bottomY - 1}" font-size="12" text-anchor="middle" fill="${theme.secondaryText}">${esc(tag)}</text>
      </g>`
    );
    tagX += pillW + 10;
  });

  return wrapSvg({
    width,
    height,
    theme,
    fontText: fontChars,
    body: parts.join('\n  '),
    title: `${project.name} - ${project.description}`
  });
}

/**
 * 8. Link Button Card (305x86)
 */
export async function renderLinkCard(link, index, theme) {
  const width = 305;
  const height = 86;
  const parts = [];
  const delay = (0.1 + index * 0.08).toFixed(2);

  parts.push(
    `<g class="fade-item" style="--d:${delay}s">
      <rect x="18" y="19" width="48" height="48" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
      ${renderIcon(link.icon || link.label, 29, 30, 26, theme.squares[4])}
      <text x="80" y="39" font-size="15.5" font-weight="700" fill="${theme.text}">${esc(link.label)}</text>
      <text x="80" y="59" font-size="12" fill="${theme.secondaryText}">${esc(link.sublabel || '')}</text>
    </g>`
  );

  // Corner pixel squares
  for (let i = 0; i < 3; i++) {
    parts.push(
      `<rect class="sq" style="--d:${(0.2 + index * 0.08 + i * 0.05).toFixed(2)}s" x="${252 + i * 12}" y="14" width="8" height="8" rx="2" fill="${theme.squares[2 + (i % 3)]}"/>`
    );
  }

  return wrapSvg({
    width,
    height,
    theme,
    fontText: link.label + (link.sublabel || ''),
    body: parts.join('\n  '),
    title: `${link.label}: ${link.sublabel || link.url}`
  });
}

/**
 * 9. Footer Card (1280x104) - "git push origin main", bar of squares filling up, "Everything up-to-date"
 */
export async function renderFooterCard(theme) {
  const width = 1280;
  const height = 104;
  const parts = [];
  const promptText = '$ git push origin main';
  const doneText = 'Everything up-to-date';

  parts.push(
    `<text class="fade-item" style="--d:0.05s" x="32" y="42" font-size="15" font-weight="700" fill="${theme.text}">${esc(promptText)}</text>`
  );

  const barCount = 30;
  const barX = 32;
  const barY = 60;
  for (let i = 0; i < barCount; i++) {
    const shade = theme.squares[Math.min(4, 1 + Math.floor((i / barCount) * 4))];
    const delay = (0.2 + i * 0.035).toFixed(3);
    parts.push(
      `<rect x="${barX + i * 18}" y="${barY}" width="13" height="13" rx="2.5" fill="${theme.squares[0]}"/>`
    );
    parts.push(
      `<rect class="sq" style="--d:${delay}s" x="${barX + i * 18}" y="${barY}" width="13" height="13" rx="2.5" fill="${shade}"/>`
    );
  }

  parts.push(
    `<text class="fade-item" style="--d:1.35s" x="${barX + barCount * 18 + 18}" y="${barY + 12}" font-size="14" font-weight="600" fill="${theme.squares[4]}">${esc(doneText)}</text>`
  );

  return wrapSvg({
    width,
    height,
    theme,
    fontText: promptText + doneText,
    body: parts.join('\n  '),
    title: 'git push origin main - Everything up-to-date'
  });
}
