import { Octokit } from '@octokit/rest';
import { ProfileMetrics, Repository, ContributionStats } from '../../types/domain.js';
import { ProfileAuraConfig } from '../../types/config.js';
import { CacheService } from '../../services/cache.js';
import { Logger } from '../../utils/logger.js';
import { getLanguageColor } from '../../utils/language-colors.js';
import { OrganizationContribution } from '../../types/github.js';

export interface GitHubProvider {
  fetchMetrics(config: ProfileAuraConfig): Promise<ProfileMetrics>;
}

export class BaseGitHubProvider {
  protected octokit: Octokit;

  constructor(auth?: string) {
    this.octokit = new Octokit({ ...(auth ? { auth } : {}), request: { timeout: 10000 } });
  }

  protected async fetchPublicActivity(username: string): Promise<{
    prs?: number; issues?: number; orgs: string[];
    organizations: OrganizationContribution[]; complete: boolean;
  }> {
    const search = async (type: 'pr' | 'issue', page = 1) => {
      try {
        return (await this.octokit.rest.search.issuesAndPullRequests({
          q: `author:${username} type:${type}`, per_page: type === 'pr' ? 100 : 1,
          sort: 'updated', order: 'desc', page
        })).data;
      } catch (error: any) {
        Logger.warn(`Public ${type} search unavailable: ${error.message}`);
        return null;
      }
    };
    const [prs, issues] = await Promise.all([search('pr'), search('issue')]);
    const items = [...(prs?.items || [])];
    let complete = !!prs && !prs.incomplete_results && prs.total_count <= 1000;
    const pages = Math.ceil(Math.min(prs?.total_count || 0, 1000) / 100);
    for (let page = 2; page <= pages; page++) {
      const next = await search('pr', page);
      if (!next) { complete = false; break; }
      if (next.incomplete_results) complete = false;
      items.push(...next.items);
    }
    if (prs && items.length < Math.min(prs.total_count, 1000)) complete = false;

    const groups = new Map<string, OrganizationContribution>();
    const seen = new Set<string>();
    for (const item of items) {
      const match = item.repository_url.match(/\/repos\/([^/]+)\/([^/]+)$/);
      if (!match || match[1].toLowerCase() === username.toLowerCase()) continue;
      const [owner, repo] = match.slice(1);
      const url = `https://github.com/${owner}/${repo}/pull/${item.number}`;
      if (seen.has(url.toLowerCase())) continue;
      seen.add(url.toLowerCase());
      const key = owner.toLowerCase();
      let group = groups.get(key);
      if (!group) {
        group = {
          login: owner, pullRequestCount: 0,
          searchUrl: `https://github.com/search?q=${encodeURIComponent(`is:pr author:${username} org:${owner}`)}&type=pullrequests`,
          recentPullRequests: []
        };
        groups.set(key, group);
      }
      group.pullRequestCount++;
      if (group.recentPullRequests.length < 3) {
        group.recentPullRequests.push({ number: item.number, url, repository: repo });
      }
    }

    const organizations: OrganizationContribution[] = [];
    const candidates = [...groups.values()].sort((a, b) => b.pullRequestCount - a.pullRequestCount);
    // Keep a small concurrency limit so profiles with many PRs do not exhaust the REST API.
    for (let index = 0; index < candidates.length; index += 5) {
      const verified = await Promise.all(candidates.slice(index, index + 5).map(async group => {
        try {
          await this.octokit.rest.orgs.get({ org: group.login });
          return group;
        } catch (error: any) {
          if (error.status !== 404) {
            complete = false;
            Logger.warn(`Could not verify organization ${group.login}: ${error.message}`);
          }
          return null;
        }
      }));
      organizations.push(...verified.filter((group): group is OrganizationContribution => !!group));
    }
    return { prs: prs?.total_count, issues: issues?.total_count,
      orgs: organizations.slice(0, 4).map(group => group.login), organizations, complete };
  }

  protected async fetchBaseRestUser(username: string): Promise<any> {
    try {
      const res = await this.octokit.rest.users.getByUsername({ username });
      return res.data || {};
    } catch (err: any) {
      throw new Error(`Could not fetch GitHub profile for ${username}: ${err.message}`);
    }
  }

  protected async fetchBaseRepos(username: string, type: 'all' | 'owner' = 'owner'): Promise<any[]> {
    try {
      const repos = await this.octokit.paginate(this.octokit.rest.repos.listForUser, {
        username,
        sort: 'updated',
        per_page: 100,
        type
      });
      return repos || [];
    } catch (err: any) {
      throw new Error(`Could not fetch repositories for ${username}: ${err.message}`);
    }
  }

  protected async fetchAuthenticatedRepos(): Promise<any[]> {
    try {
      const repos = await this.octokit.paginate(this.octokit.rest.repos.listForAuthenticatedUser, {
        sort: 'updated',
        per_page: 100,
        visibility: 'all',
        affiliation: 'owner'
      });
      return repos || [];
    } catch (err: any) {
      Logger.warn(`Failed to fetch authenticated repos: ${err.message}`);
      return [];
    }
  }

  // Use GraphQL to get accurate total owned repo count (public + private)
  // This works correctly with any valid token regardless of fine-grained scope
  protected async fetchGraphQLRepoCount(username: string): Promise<number | null> {
    try {
      const query = `
        query($login: String!) {
          user(login: $login) {
            repositories {
              totalCount
            }
          }
        }
      `;
      const res: any = await this.octokit.graphql(query, { login: username });
      return res.user.repositories.totalCount;
    } catch (err: any) {
      Logger.warn(`Failed to fetch repo count via GraphQL: ${err.message}`);
      return null;
    }
  }

  protected async fetchGraphQLStats(username: string): Promise<any> {
    try {
      // 1. Fetch user creation date to know starting year & exact last-year count
      const metaQuery = `
        query($login: String!) {
          user(login: $login) {
            createdAt
            contributionsCollection {
              contributionCalendar {
                totalContributions
              }
            }
          }
        }
      `;
      const metaRes: any = await this.octokit.graphql(metaQuery, { login: username });
      const startYear = new Date(metaRes.user.createdAt).getFullYear();
      const currentYear = new Date().getFullYear();
      const lastYearContributions = metaRes.user.contributionsCollection?.contributionCalendar?.totalContributions || 0;
      
      let totalContributions = 0;
      let totalCommits = 0;
      let totalPRs = 0;
      let totalIssues = 0;
      let allDays: any[] = [];
      
      // 2. Fetch contributions for each year
      for (let year = startYear; year <= currentYear; year++) {
        const from = new Date(Date.UTC(year, 0, 1)).toISOString();
        let to = new Date(Date.UTC(year, 11, 31, 23, 59, 59)).toISOString();
        if (year === currentYear) {
          to = new Date().toISOString(); // Don't exceed current time
        }
        
        const yearQuery = `
          query userInfo($login: String!, $from: DateTime!, $to: DateTime!) {
            user(login: $login) {
              contributionsCollection(from: $from, to: $to) {
                contributionCalendar {
                  totalContributions
                  weeks {
                    contributionDays {
                      contributionCount
                      date
                    }
                  }
                }
                totalCommitContributions
                totalPullRequestContributions
                totalIssueContributions
                restrictedContributionsCount
              }
            }
          }
        `;
        const response: any = await this.octokit.graphql(yearQuery, { login: username, from, to });
        const collection = response.user.contributionsCollection;
        
        // GitHub's contributionCalendar.totalContributions ALREADY includes private contributions if the token is valid.
        // We do NOT add restrictedContributionsCount to it, otherwise we double count them!
        totalContributions += collection.contributionCalendar.totalContributions;
        // However, totalCommitContributions does NOT include private commits, so we add them here.
        totalCommits += collection.totalCommitContributions + (collection.restrictedContributionsCount || 0);
        totalPRs += collection.totalPullRequestContributions;
        totalIssues += collection.totalIssueContributions;
        
        const days = collection.contributionCalendar.weeks.flatMap((w: any) => w.contributionDays);
        allDays = allDays.concat(days);
      }
      
      // 3. Sort days and calculate streaks across all years
      allDays.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      let longestStreak = 0;
      let tempStreak = 0;
      for (const day of allDays) {
        if (day.contributionCount > 0) {
          tempStreak++;
          longestStreak = Math.max(longestStreak, tempStreak);
        } else {
          tempStreak = 0;
        }
      }
      
      const todayStr = new Date().toISOString().split('T')[0];
      const todayIndex = allDays.findIndex((d: any) => d.date.startsWith(todayStr));
      let walkIndex = todayIndex >= 0 ? todayIndex : allDays.length - 1;
      
      if (walkIndex >= 0 && allDays[walkIndex].contributionCount === 0) {
        walkIndex--;
      }
      
      let currentStreak = 0;
      while (walkIndex >= 0 && allDays[walkIndex].contributionCount > 0) {
        currentStreak++;
        walkIndex--;
      }
      
      return {
        totalContributions: Math.max(totalContributions, lastYearContributions),
        totalCommits,
        totalPRs,
        totalIssues,
        currentStreak,
        longestStreak,
        contributionCalendar: allDays.map(d => ({ date: d.date, count: d.contributionCount }))
      };
    } catch (err: any) {
      Logger.warn(`Failed to fetch GraphQL stats for ${username}: ${err.message}`);
      return null;
    }
  }

  protected async fetchAuthenticatedUser(): Promise<any> {
    try {
      const res = await this.octokit.rest.users.getAuthenticated();
      return res.data || {};
    } catch (err: any) {
      Logger.warn(`Failed to fetch authenticated user: ${err.message}`);
      return {};
    }
  }

  protected async fetchGraphQLStarCount(username: string): Promise<number> {
    try {
      let totalStars = 0;
      let hasNextPage = true;
      let cursor: string | null = null;

      while (hasNextPage) {
        const query = `
          query($login: String!, $after: String) {
            user(login: $login) {
              repositories(first: 100, ownerAffiliations: OWNER, after: $after) {
                totalCount
                nodes {
                  stargazerCount
                }
                pageInfo {
                  hasNextPage
                  endCursor
                }
              }
            }
          }
        `;
        const variables: any = { login: username };
        if (cursor) variables.after = cursor;

        const response: any = await this.octokit.graphql(query, variables);
        const repos = response.user.repositories;

        for (const node of repos.nodes) {
          totalStars += node.stargazerCount || 0;
        }

        hasNextPage = repos.pageInfo.hasNextPage;
        cursor = repos.pageInfo.endCursor;
      }

      return totalStars;
    } catch (err: any) {
      Logger.warn(`Failed to fetch star count via GraphQL for ${username}: ${err.message}`);
      return 0;
    }
  }

  protected processRepositories(repos: any[], includePrivate: boolean = false): { mappedRepos: Repository[]; totalStars: number; topLanguages: any[] } {
    let totalStars = 0;
    const langMap: Record<string, { count: number; color: string }> = {};

    // Filter optionally private repos, but INCLUDE forks so the count matches GitHub Profile
    const sourceRepos = repos.filter(r => (includePrivate || !r.private));

    const mappedRepos: Repository[] = sourceRepos.map((r: any) => {
      totalStars += r.stargazers_count || 0;
      if (r.language) {
        if (!langMap[r.language]) {
          langMap[r.language] = { count: 0, color: getLanguageColor(r.language) };
        }
        langMap[r.language].count += 1;
      }
      return {
        name: r.name,
        description: r.description || '',
        url: r.html_url,
        stargazerCount: r.stargazers_count || 0,
        forkCount: r.forks_count || 0,
        primaryLanguage: r.language ? { name: r.language, color: getLanguageColor(r.language) } : null,
        isFork: r.fork || false,
        updatedAt: r.updated_at || null,
        license: r.license ? (r.license.spdx_id || r.license.name) : null
      };
    });

    const topLanguages = Object.entries(langMap)
      .map(([name, val]) => ({ name, count: val.count, color: val.color }))
      .sort((a, b) => b.count - a.count);

    return { mappedRepos, totalStars, topLanguages };
  }
  protected async scrapeTotalContributions(username: string): Promise<number | undefined> {
    try {
      const response = await fetch(`https://github.com/users/${username}/contributions`, { signal: AbortSignal.timeout(8000) });
      if (response.ok) {
        const html = await response.text();
        const match = html.match(/(\d{1,3}(?:,\d{3})*)\s+contributions/i);
        if (match && match[1]) {
          return parseInt(match[1].replace(/,/g, ''), 10);
        }
      }
    } catch (e) {
      Logger.warn(`Scraping fallback failed: ${e}`);
    }
    return undefined;
  }
}

export class AnonymousGitHubProvider extends BaseGitHubProvider implements GitHubProvider {
  constructor() {
    super(); // Unauthenticated Octokit
  }

  async fetchMetrics(config: ProfileAuraConfig): Promise<ProfileMetrics> {
    const username = config.github.username || config.profile.username || 'octocat';
    Logger.info(`[AnonymousGitHubProvider] Fetching public metrics for @${username} (Web Scraper)...`);

    const [restUser, activity] = await Promise.all([this.fetchBaseRestUser(username), this.fetchPublicActivity(username)]);
    const repos = await this.fetchBaseRepos(username, 'owner');
    const { mappedRepos, totalStars, topLanguages } = this.processRepositories(repos);

    const totalReposCount = mappedRepos.length;
    const scrapedTotal = await this.scrapeTotalContributions(username);

    const stats: ContributionStats = {
      totalStars,
      totalContributions: scrapedTotal,
      totalPRs: activity.prs,
      totalIssues: activity.issues
    };

    return {
      user: {
        name: config.profile.name || restUser.name || username,
        username,
        bio: config.profile.bio || restUser.bio || '',
        company: config.profile.company || restUser.company || '',
        location: config.profile.location || restUser.location || '',
        website: config.profile.website || restUser.blog || '',
        avatarUrl: restUser.avatar_url || `https://github.com/${username}.png`,
        followers: restUser.followers || 0,
        following: restUser.following || 0,
        publicRepos: totalReposCount
      },
      stats,
      repositories: mappedRepos.slice(0, 6),
      topLanguages: topLanguages.slice(0, 6),
      contributingOrgs: activity.orgs,
      organizationContributions: activity.organizations,
      organizationContributionsComplete: activity.complete,
      roles: config.profile.roles || ['Software Engineer', 'Open Source Developer'],
      socials: (config.profile.socials as Record<string, string | undefined>) || {}
    };
  }
}

export class AuthenticatedGitHubProvider extends BaseGitHubProvider implements GitHubProvider {
  constructor(token: string) {
    super(token);
  }

  async fetchMetrics(config: ProfileAuraConfig): Promise<ProfileMetrics> {
    const username = config.github.username || config.profile.username || 'octocat';
    Logger.info(`[AuthenticatedGitHubProvider] Fetching authenticated metrics for @${username}...`);

    const [restUser, activity] = await Promise.all([this.fetchBaseRestUser(username), this.fetchPublicActivity(username)]);
    const repos = await this.fetchBaseRepos(username, 'owner');
    const { mappedRepos, totalStars, topLanguages } = this.processRepositories(repos);
    const totalReposCount = mappedRepos.length;

    const gqlStats = await this.fetchGraphQLStats(username);
    const gqlStarCount = await this.fetchGraphQLStarCount(username);

    const stats: ContributionStats = {
      totalStars: gqlStarCount || totalStars,
      totalContributions: gqlStats?.totalContributions,
      totalCommits: gqlStats?.totalCommits,
      totalPRs: activity.prs ?? gqlStats?.totalPRs,
      totalIssues: activity.issues ?? gqlStats?.totalIssues,
      currentStreak: gqlStats?.currentStreak,
      longestStreak: gqlStats?.longestStreak,
      contributionCalendar: gqlStats?.contributionCalendar
    };

    return {
      user: {
        name: config.profile.name || restUser.name || username,
        username,
        bio: config.profile.bio || restUser.bio || '',
        company: config.profile.company || restUser.company || '',
        location: config.profile.location || restUser.location || '',
        website: config.profile.website || restUser.blog || '',
        avatarUrl: restUser.avatar_url || `https://github.com/${username}.png`,
        followers: restUser.followers || 0,
        following: restUser.following || 0,
        publicRepos: totalReposCount
      },
      stats,
      repositories: mappedRepos.slice(0, 6),
      topLanguages: topLanguages.slice(0, 6),
      contributingOrgs: activity.orgs,
      organizationContributions: activity.organizations,
      organizationContributionsComplete: activity.complete,
      roles: config.profile.roles || ['Software Engineer', 'Open Source Developer'],
      socials: (config.profile.socials as Record<string, string | undefined>) || {}
    };
  }
}

export class PrivateGitHubProvider extends BaseGitHubProvider implements GitHubProvider {
  constructor(token: string) {
    super(token);
  }

  async fetchMetrics(config: ProfileAuraConfig): Promise<ProfileMetrics> {
    const username = config.github.username || config.profile.username || 'octocat';
    Logger.info(`[PrivateGitHubProvider] Fetching private & public metrics for @${username}...`);

    const [restUser, activity] = await Promise.all([this.fetchBaseRestUser(username), this.fetchPublicActivity(username)]);
    // Fetch public repos explicitly to ensure we never drop to 0, then merge with authenticated repos
    const publicRepos = await this.fetchBaseRepos(username, 'owner');
    const authRepos = await this.fetchAuthenticatedRepos();
    
    const reposMap = new Map();
    for (const r of publicRepos) reposMap.set(r.id, r);
    for (const r of authRepos) reposMap.set(r.id, r);
    
    const repos = Array.from(reposMap.values());
    const { mappedRepos, totalStars, topLanguages } = this.processRepositories(repos, true);

    // Use GraphQL for accurate total repo count (public + private)
    // REST API with fine-grained tokens may miss repos the token doesn't have explicit access to
    const gqlRepoCount = await this.fetchGraphQLRepoCount(username);
    const totalReposCount = gqlRepoCount !== null ? gqlRepoCount : mappedRepos.length;
    Logger.info(`[PrivateGitHubProvider] Repo count: GraphQL=${gqlRepoCount}, REST merge=${mappedRepos.length}, using=${totalReposCount}`);
    
    const gqlStats = await this.fetchGraphQLStats(username);
    const gqlStarCount = await this.fetchGraphQLStarCount(username);

    // Only real data — no estimations, no fabricated arithmetic
    const stats: ContributionStats = {
      totalStars: gqlStarCount || totalStars,
      totalContributions: gqlStats?.totalContributions,
      totalCommits: gqlStats?.totalCommits,
      totalPRs: gqlStats?.totalPRs ?? activity.prs,
      totalIssues: gqlStats?.totalIssues ?? activity.issues,
      currentStreak: gqlStats?.currentStreak,
      longestStreak: gqlStats?.longestStreak,
      contributionCalendar: gqlStats?.contributionCalendar
    };

    return {
      user: {
        name: config.profile.name || restUser.name || username,
        username,
        bio: config.profile.bio || restUser.bio || '',
        company: config.profile.company || restUser.company || '',
        location: config.profile.location || restUser.location || '',
        website: config.profile.website || restUser.blog || '',
        avatarUrl: restUser.avatar_url || `https://github.com/${username}.png`,
        followers: restUser.followers || 0,
        following: restUser.following || 0,
        publicRepos: totalReposCount
      },
      stats,
      repositories: mappedRepos.slice(0, 6),
      topLanguages: topLanguages.slice(0, 6),
      contributingOrgs: activity.orgs,
      organizationContributions: activity.organizations,
      organizationContributionsComplete: activity.complete,
      roles: config.profile.roles || ['Software Engineer', 'Open Source Developer'],
      socials: (config.profile.socials as Record<string, string | undefined>) || {}
    };
  }
}

export class GitHubProviderFactory {
  static createProvider(config: ProfileAuraConfig): GitHubProvider {
    const token = config.github.token || process.env.WORKFLOW_TOKEN || process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
    const includePrivate = config.github.includePrivate === true;

    if (includePrivate) {
      if (!token) {
        throw new Error(`[PRIVATE MODE FAILURE] Private repository fetching requires authentication. Please set GITHUB_TOKEN environment variable or specify token in configuration.`);
      }
      return new PrivateGitHubProvider(token);
    }

    if (token) {
      return new AuthenticatedGitHubProvider(token);
    }

    return new AnonymousGitHubProvider();
  }
}
