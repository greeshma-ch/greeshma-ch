import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avatarToGrid } from './lib/pixel.mjs';
import { loadProfileData } from './lib/data.mjs';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard
} from './lib/cards.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const config = JSON.parse(readFileSync(resolve(__dirname, 'config.json'), 'utf8'));
const cardsDir = resolve(__dirname, 'cards');
mkdirSync(cardsDir, { recursive: true });

const avatarPath = resolve(rootDir, config.avatar || 'profile/avatar.png');
const avatarGrid = await avatarToGrid(avatarPath, 40);
const data = loadProfileData(config.username);

async function writePair(slug, renderer) {
  for (const mode of ['light', 'dark']) {
    const theme = config.theme[mode];
    const svg = await renderer(theme, mode);
    writeFileSync(resolve(cardsDir, `${slug}-${mode}.svg`), svg, 'utf8');
  }
}

await writePair('header', (theme, mode) => renderHeaderCard(config, avatarGrid, theme, mode));
await writePair('about', (theme) => renderAboutCard(config, theme));
await writePair('stack', (theme) => renderStackCard(config, theme));
await writePair('stats', (theme) => renderStatsCard(data, theme));
await writePair('languages', (theme, mode) => renderLanguagesCard(data, theme, mode));
await writePair('streak', (theme) => renderStreakCard(data, theme));
await writePair('projects-heading', (theme) => renderProjectsHeadingCard(theme));

for (let i = 0; i < config.projects.length; i++) {
  const project = config.projects[i];
  await writePair(`project-${i + 1}`, (theme) => renderProjectCard(project, i, theme));
}

for (let i = 0; i < config.links.length; i++) {
  const link = config.links[i];
  await writePair(`link-${i + 1}`, (theme) => renderLinkCard(link, i, theme));
}

await writePair('footer', (theme) => renderFooterCard(theme));

function pictureTag(slug, width, alt) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${slug}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${slug}-light.svg" />
  <img alt="${alt}" src="profile/cards/${slug}-light.svg" width="${width}" />
</picture>`;
}

function linkedPictureTag(slug, href, width, alt) {
  return `<a href="${href}">${pictureTag(slug, width, alt)}</a>`;
}

const projectPairs = [];
for (let i = 0; i < config.projects.length; i += 2) {
  const pair = config.projects
    .slice(i, i + 2)
    .map((p, offset) =>
      linkedPictureTag(
        `project-${i + offset + 1}`,
        p.repo,
        '49%',
        `${p.name}: ${p.description}`
      )
    )
    .join('\n');
  projectPairs.push(`<p align="center">\n${pair}\n</p>`);
}

const linkButtons = config.links
  .map((l, idx) =>
    linkedPictureTag(
      `link-${idx + 1}`,
      l.url,
      '23%',
      `${l.label} (${l.sublabel || l.url})`
    )
  )
  .join('\n');

const readme = `<p align="center">
${pictureTag('header', '100%', `${config.name} - ${config.role}`)}
</p>

<p align="center">
${pictureTag('about', '100%', 'About me git log')}
</p>

<p align="center">
${pictureTag('stack', '100%', `Tech stack: ${config.stack.join(', ')}`)}
</p>

<p align="center">
${pictureTag('stats', '49%', `GitHub stats for ${config.username}`)}
${pictureTag('languages', '49%', `Top programming languages for ${config.username}`)}
</p>

<p align="center">
${pictureTag('streak', '100%', `Contribution streak and yearly activity graph for ${config.username}`)}
</p>

<p align="center">
${pictureTag('projects-heading', '100%', 'Featured Projects')}
</p>

${projectPairs.join('\n\n')}

<p align="center">
${linkButtons}
</p>

<p align="center">
${pictureTag('footer', '100%', 'git push origin main - Everything up-to-date')}
</p>
`;

writeFileSync(resolve(rootDir, 'README.md'), readme, 'utf8');
console.log(`Rendered all SVG cards to ${cardsDir} and updated README.md`);
