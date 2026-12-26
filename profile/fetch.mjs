import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const configPath = resolve(__dirname, 'config.json');
const outPath = resolve(__dirname, 'data', 'github.json');

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN found; skipping GitHub GraphQL fetch.');
  process.exit(0);
}

const config = JSON.parse(readFileSync(configPath, 'utf8'));
const username = config.username;

const query = `
  query($login: String!) {
    user(login: $login) {
      followers {
        totalCount
      }
      repositories(
        first: 100
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': `${username}-profile-cards`
  },
  body: JSON.stringify({ query, variables: { login: username } })
});

if (!response.ok) {
  const text = await response.text();
  console.error(`GitHub GraphQL API error (${response.status}): ${text}`);
  process.exit(1);
}

const payload = await response.json();
if (payload.errors?.length) {
  console.error('GitHub GraphQL errors:', JSON.stringify(payload.errors, null, 2));
  process.exit(1);
}

const user = payload.data?.user;
if (!user) {
  console.error(`GitHub user "${username}" not found.`);
  process.exit(1);
}

const repos = user.repositories.nodes || [];
const stars = repos.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

const langMap = new Map();
for (const repo of repos) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node?.name;
    if (!name) continue;
    const prev = langMap.get(name) || { name, size: 0, color: edge.node.color || '#E1141A' };
    prev.size += edge.size || 0;
    langMap.set(name, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size);
const contrib = user.contributionsCollection;

const output = {
  username,
  fetchedAt: new Date().toISOString(),
  followers: user.followers?.totalCount ?? 0,
  repos: user.repositories?.totalCount ?? repos.length,
  stars,
  commits: (contrib.totalCommitContributions ?? 0) + (contrib.restrictedContributionsCount ?? 0),
  pullRequests: contrib.totalPullRequestContributions ?? 0,
  issues: contrib.totalIssueContributions ?? 0,
  languages,
  contributionCalendar: contrib.contributionCalendar
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(`Saved GitHub data for ${username} to ${outPath}`);
