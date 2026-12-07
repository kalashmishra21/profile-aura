import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadFont } from '../dist/renderers/satori/fonts.js';
import { renderSatoriHeroSvg } from '../dist/renderers/satori/hero-renderer.js';
import { renderSatoriOverviewSvg } from '../dist/renderers/satori/overview-renderer.js';
import { renderSatoriMetricsSvg } from '../dist/renderers/satori/metrics-renderer.js';
import { renderSatoriTechStackSvg } from '../dist/renderers/satori/techstack-renderer.js';
import { renderReadme } from '../dist/renderers/markdown/readme-renderer.js';
import { ThemeRegistry } from '../dist/themes/registry.js';
import { WidgetRegistry } from '../dist/widgets/registry.js';

const theme = ThemeRegistry.getTheme('black-obsidian');
const config = {
  github: { username: 'example' },
  profile: { name: 'Example Student', username: 'example', bio: 'Building useful tools.', roles: ['Software Engineer Student'], location: 'India', socials: {} },
  sections: { hero: { enabled: true }, overview: { enabled: true }, stats: { enabled: true }, techStack: { enabled: true, categories: [{ category: 'Skills', skills: ['React', 'System Design'] }] }, graph: { enabled: false }, socials: { enabled: false } },
  output: { assetsDir: '.github/assets/generated', heroSvgFilename: 'cover.svg' }
};
const data = {
  name: 'Example Student', username: 'example', roles: config.profile.roles, bio: config.profile.bio,
  company: '', location: 'India', website: '', avatarUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO9f4h8AAAAASUVORK5CYII=',
  followers: 12, following: 8, publicRepos: 4,
  stats: { totalStars: 3, totalCommits: 7, totalPRs: 2, totalIssues: 1 }, repositories: [], topLanguages: [], socials: {}
};

test('bundled font and all profile cards render outside the package directory', async () => {
  const oldCwd = process.cwd();
  process.chdir('/tmp');
  try {
    assert.ok((await loadFont()).byteLength > 10_000);
    const options = { config, data, theme };
    for (const render of [renderSatoriHeroSvg, renderSatoriOverviewSvg, renderSatoriMetricsSvg, renderSatoriTechStackSvg]) {
      const svg = await render(options);
      assert.match(svg, /^<svg\b/);
      assert.match(svg, /<\/svg>$/);
      assert.doesNotMatch(svg, /<style>|@keyframes/);
    }
  } finally {
    process.chdir(oldCwd);
  }
});

test('README points to the generated hero filename without a changing timestamp', async () => {
  WidgetRegistry.initialize();
  const context = { config, data, theme };
  const first = (await renderReadme(context)).markdownContent;
  const second = (await renderReadme(context)).markdownContent;
  assert.equal(first, second);
  assert.match(first, /generated\/cover\.svg/);
  assert.doesNotMatch(first, /\?v=/);
});
