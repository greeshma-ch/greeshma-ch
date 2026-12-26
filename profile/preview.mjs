import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const config = JSON.parse(readFileSync(resolve(__dirname, 'config.json'), 'utf8'));
const port = Number(process.env.PORT || 4173);

function cardBlock(mode) {
  const projectPairs = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const pair = config.projects
      .slice(i, i + 2)
      .map((p, o) => `<a href="${p.repo}" target="_blank" rel="noreferrer"><img src="/profile/cards/project-${i + o + 1}-${mode}.svg" alt="${p.name}" style="width:49%" /></a>`)
      .join('\n');
    projectPairs.push(`<div class="row">${pair}</div>`);
  }

  const links = config.links
    .map((l, i) => `<a href="${l.url}" target="_blank" rel="noreferrer"><img src="/profile/cards/link-${i + 1}-${mode}.svg" alt="${l.label}" style="width:23%" /></a>`)
    .join('\n');

  return `
    <div class="readme-sheet ${mode}">
      <div class="badge-bar">${mode.toUpperCase()} MODE · GitHub README Width (896px)</div>
      <div class="row"><img src="/profile/cards/header-${mode}.svg" alt="Header" style="width:100%" /></div>
      <div class="row"><img src="/profile/cards/about-${mode}.svg" alt="About" style="width:100%" /></div>
      <div class="row"><img src="/profile/cards/stack-${mode}.svg" alt="Stack" style="width:100%" /></div>
      <div class="row">
        <img src="/profile/cards/stats-${mode}.svg" alt="Stats" style="width:49%" />
        <img src="/profile/cards/languages-${mode}.svg" alt="Languages" style="width:49%" />
      </div>
      <div class="row"><img src="/profile/cards/streak-${mode}.svg" alt="Streak" style="width:100%" /></div>
      <div class="row"><img src="/profile/cards/projects-heading-${mode}.svg" alt="Projects" style="width:100%" /></div>
      ${projectPairs.join('\n')}
      <div class="row links">${links}</div>
      <div class="row"><img src="/profile/cards/footer-${mode}.svg" alt="Footer" style="width:100%" /></div>
    </div>
  `;
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${config.name} — GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      background: #0d1117;
      color: #e6edf3;
    }
    .toolbar {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      gap: 10px;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
    }
    .toolbar button {
      background: #21262d;
      color: #e6edf3;
      border: 1px solid #30363d;
      border-radius: 8px;
      padding: 8px 14px;
      cursor: pointer;
      font-family: inherit;
      font-size: 13px;
    }
    .toolbar button.active {
      background: #2563eb;
      border-color: #38bdf8;
      color: #fff;
    }
    .grid {
      display: flex;
      gap: 28px;
      justify-content: center;
      flex-wrap: wrap;
    }
    .readme-sheet {
      width: 100%;
      max-width: 896px;
      padding: 24px;
      border-radius: 12px;
      border: 1px solid #30363d;
    }
    .readme-sheet.light {
      background: #ffffff;
      color: #1f2328;
      border-color: #d0d7de;
    }
    .readme-sheet.dark {
      background: #0d1117;
      color: #e6edf3;
      border-color: #30363d;
    }
    .badge-bar {
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 14px;
      opacity: 0.75;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1.5%;
      margin-bottom: 14px;
    }
    .row a {
      display: contents;
    }
    .row img {
      display: block;
      height: auto;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="toolbar">
    <button id="btn-both" class="active" onclick="setView('both')">Side-by-Side (Light + Dark)</button>
    <button id="btn-light" onclick="setView('light')">Light Only</button>
    <button id="btn-dark" onclick="setView('dark')">Dark Only</button>
  </div>
  <div class="grid">
    ${cardBlock('light')}
    ${cardBlock('dark')}
  </div>
  <script>
    function setView(mode) {
      const light = document.querySelector('.readme-sheet.light');
      const dark = document.querySelector('.readme-sheet.dark');
      document.querySelectorAll('.toolbar button').forEach(b => b.classList.remove('active'));
      document.getElementById('btn-' + mode).classList.add('active');
      light.classList.toggle('hidden', mode === 'dark');
      dark.classList.toggle('hidden', mode === 'light');
    }
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  const safePath = resolve(rootDir, '.' + urlPath);
  if (!safePath.startsWith(resolve(rootDir, 'profile', 'cards')) || !existsSync(safePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = extname(safePath);
  const contentType = ext === '.svg' ? 'image/svg+xml' : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  res.end(readFileSync(safePath));
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Preview server running at http://localhost:${port}`);
});
