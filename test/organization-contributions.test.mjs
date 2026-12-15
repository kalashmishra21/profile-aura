import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BaseGitHubProvider } from '../dist/fetchers/providers/github-provider.js';
import { renderReadme } from '../dist/renderers/markdown/readme-renderer.js';
import { renderOrganizationCardSvg } from '../dist/renderers/satori/organization-card-renderer.js';
import { ThemeRegistry } from '../dist/themes/registry.js';

test('finds organizations beyond the first search page and links to authored PRs', async () => {
  const author = 'example';
  const pr = (owner, number) => ({
    number, repository_url: `https://api.github.com/repos/${owner}/project`,
    html_url: `https://github.com/${owner}/project/pull/${number}`
  });
  const firstPage = [
    ...Array.from({ length: 96 }, (_, i) => pr('sample-user', i + 1)),
    ...Array.from({ length: 4 }, (_, i) => pr('community-org', i + 1))
  ];
  const calls = [];
  const provider = new BaseGitHubProvider();
  provider.octokit = {
    rest: {
      search: {
        issuesAndPullRequests: async ({ q, page }) => {
          calls.push({ q, page });
          if (q.endsWith('type:issue')) return { data: { total_count: 3, items: [] } };
          return { data: { total_count: 102, incomplete_results: false,
            items: page === 1 ? firstPage : [pr('another-org', 7), pr('example', 8)] } };
        }
      },
      orgs: { get: async ({ org }) => {
        if (org === 'sample-user') throw Object.assign(new Error('Not an organization'), { status: 404 });
        return { data: { login: org } };
      } }
    }
  };

  const activity = await provider.fetchPublicActivity(author);
  assert.deepEqual(calls.filter(call => call.q.endsWith('type:pr')).map(call => call.page), [1, 2]);
  assert.equal(activity.complete, true);
  assert.deepEqual(activity.organizations.map(org => [org.login, org.pullRequestCount]),
    [['community-org', 4], ['another-org', 1]]);

  const readme = (await renderReadme({
    config: { github: { username: author }, profile: {}, sections: { hero: { enabled: false },
      overview: { enabled: false }, stats: { enabled: false }, graph: { enabled: false },
      techStack: { enabled: false }, socials: { enabled: false } }, output: {} },
    data: { username: author, organizationContributions: activity.organizations,
      organizationContributionsComplete: activity.complete }, theme: { id: 'test' }
  })).markdownContent;
  assert.match(readme, /organization-community-org\.svg/);
  assert.match(readme, /community-org: 4 public PRs/);
  assert.match(readme, /github\.com\/search\?q=is%3Apr%20author%3Aexample%20org%3Acommunity-org&amp;type=pullrequests/);
  assert.match(readme, /another-org\/project\/pull\/7/);
  assert.doesNotMatch(readme, /organization-sample-user\.svg/);
  assert.doesNotMatch(readme, /\| Organization \|/);

  const svg = await renderOrganizationCardSvg(activity.organizations[0], ThemeRegistry.getTheme('black-obsidian'), 0);
  assert.match(svg, /^<svg width="390" height="140"/);
  assert.match(svg, /<\/svg>$/);
});
