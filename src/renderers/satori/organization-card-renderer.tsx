import React from 'react';
import satori from 'satori';
import { OrganizationContribution } from '../../types/github.js';
import { ThemeTokens } from '../../types/theme.js';
import { loadFont } from './fonts.js';
import { sanitizeSvgString } from '../../utils/svg.js';

export const organizationCardFilename = (login: string): string =>
  `organization-${login.toLowerCase()}.svg`;

export const validOrganizationLogin = (login: string): boolean =>
  /^[a-z0-9](?:[a-z0-9-]{0,38})$/i.test(login);

export async function renderOrganizationCardSvg(
  organization: OrganizationContribution, theme: ThemeTokens, index: number
): Promise<string> {
  const fontData = await loadFont();
  const fonts = fontData.byteLength > 0 ? [
    { name: 'Inter', data: fontData, weight: 400 as const, style: 'normal' as const }
  ] : [];
  const accent = index % 2 === 0 ? theme.colors.accentSecondary : theme.colors.accentPrimary;
  const latest = organization.recentPullRequests[0];
  const element = (
    <div style={{
      display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      width: '100%', height: '100%', position: 'relative', overflow: 'hidden',
      padding: '19px 21px', boxSizing: 'border-box', borderRadius: '15px',
      backgroundColor: theme.colors.backgroundSecondary,
      border: `1px solid ${theme.colors.border}`,
      color: theme.colors.textPrimary, fontFamily: theme.typography.fontFamilyHeading
    }}>
      <div style={{ position: 'absolute', top: '0', left: '0', width: '4px', height: '100%', backgroundColor: accent }} />
      <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative' }}>
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '250px' }}>
          <span style={{ color: accent, fontSize: '9px', letterSpacing: '1.6px', fontWeight: 700, marginBottom: '8px' }}>OPEN SOURCE / ORGANIZATION</span>
          <span style={{ fontSize: organization.login.length > 22 ? '16px' : '21px', fontWeight: 800, letterSpacing: '-0.5px' }}>{organization.login}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: '61px' }}>
          <span style={{ fontSize: '33px', fontWeight: 800, lineHeight: 1, color: theme.colors.textPrimary }}>{organization.pullRequestCount}</span>
          <span style={{ fontSize: '9px', letterSpacing: '0.7px', color: theme.colors.textMuted }}>PUBLIC PRS</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', position: 'relative', borderTop: `1px solid ${theme.colors.border}`, paddingTop: '10px' }}>
        <span style={{ fontSize: '10px', color: theme.colors.textSecondary }}>{latest ? `Recent: ${latest.repository} #${latest.number}` : 'Public contributions'}</span>
        <span style={{ fontSize: '10px', color: accent, fontWeight: 700, letterSpacing: '0.5px' }}>VIEW PRS</span>
      </div>
    </div>
  );

  const rawSvg = await satori(element, { width: 390, height: 140, fonts });
  return sanitizeSvgString(rawSvg, theme);
}
