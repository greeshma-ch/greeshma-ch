import * as si from 'simple-icons';

const SI_BY_LOWER = Object.fromEntries(
  Object.keys(si).map((key) => [key.toLowerCase(), si[key]])
);

const STACK_ALIASES = {
  python: 'siPython',
  javascript: 'siJavascript',
  typescript: 'siTypescript',
  'c++': 'siCplusplus',
  cplusplus: 'siCplusplus',
  react: 'siReact',
  'node.js': 'siNodedotjs',
  nodejs: 'siNodedotjs',
  fastapi: 'siFastapi',
  aws: 'siAmazonwebservices',
  gcp: 'siGooglecloud',
  dynamodb: 'siAmazondynamodb',
  mongodb: 'siMongodb',
  docker: 'siDocker',
  redis: 'siRedis',
  github: 'siGithub'
};

/**
 * Simple 24x24 line icons (stroke-based) for items not present in simple-icons.
 */
const LINE_ICONS = {
  playwright: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 5.5C4 4.4 5 3.6 6.1 3.9l4.4 1.2c.9.2 1.5 1 1.5 2v5.4c0 2.5-1.8 4.6-4.2 5-2.2.4-3.8-1.3-3.8-3.5V5.5z"/>
    <path d="M20 7.5c0-1.1-1-1.9-2.1-1.6l-4.4 1.2c-.9.2-1.5 1-1.5 2v5.4c0 2.5 1.8 4.6 4.2 5 2.2.4 3.8-1.3 3.8-3.5V7.5z"/>
    <path d="M6.8 9.2h1.4M15.8 11.2h1.4M6.8 12.6c.7.6 1.7.6 2.4 0M15.4 14.6c.7.6 1.7.6 2.4 0"/>
  </g>`,
  rag: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="4" width="7" height="7" rx="1.2"/>
    <rect x="14" y="4" width="7" height="7" rx="1.2"/>
    <rect x="8.5" y="14" width="7" height="7" rx="1.2"/>
    <path d="M6.5 11v2.5c0 .8.7 1.5 1.5 1.5h.5M17.5 11v2.5c0 .8-.7 1.5-1.5 1.5h-.5"/>
  </g>`,
  'vertex ai': `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/>
    <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>
  </g>`,
  linkedin: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="3"/>
    <path d="M8 11v5M8 8v.01M12 16v-5M12 13a2 2 0 0 1 4 0v3"/>
  </g>`,
  mail: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="5" width="18" height="14" rx="2"/>
    <path d="M3 7l9 6 9-6"/>
  </g>`,
  code: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>
  </g>`,
  repo: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5z"/>
    <path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/>
  </g>`,
  pin: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 21s-6-5.4-6-10.5a6 6 0 1 1 12 0C18 15.6 12 21 12 21z"/>
    <circle cx="12" cy="10.5" r="2"/>
  </g>`
};

/**
 * Return an SVG <g> fragment scaled to `size` at (x, y) using `color`.
 */
export function renderIcon(name, x, y, size, color) {
  const key = name.toLowerCase().trim();
  const siKey = STACK_ALIASES[key] || `si${key.replace(/[^a-z0-9]/g, '')}`;
  const icon = SI_BY_LOWER[siKey.toLowerCase()];
  const scale = (size / 24).toFixed(4);

  if (icon?.path) {
    return `<g transform="translate(${x}, ${y}) scale(${scale})"><path d="${icon.path}" fill="${color}"/></g>`;
  }

  const lineSvg = LINE_ICONS[key] || LINE_ICONS.code;
  return `<g transform="translate(${x}, ${y}) scale(${scale})" color="${color}">${lineSvg}</g>`;
}
