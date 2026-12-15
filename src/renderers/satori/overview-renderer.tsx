import React from 'react';
import satori from 'satori';
import { ThemeTokens } from '../../types/theme.js';
import { AggregatedProfileData } from '../../types/github.js';
import { ProfileAuraConfig } from '../../types/config.js';
import { loadFont } from './fonts.js';
import { sanitizeSvgString } from '../../utils/svg.js';

export interface SatoriOverviewEngineOptions {
  config: ProfileAuraConfig;
  data: AggregatedProfileData;
  theme: ThemeTokens;
}

export async function renderSatoriOverviewSvg({ config, data, theme }: SatoriOverviewEngineOptions): Promise<string> {
  const fontData = await loadFont();
  const fonts = fontData.byteLength > 0 ? [
    { name: 'Inter', data: fontData, weight: 400 as const, style: 'normal' as const }
  ] : [];
  const bio = config.profile.bio || data.bio || 'Building useful things and sharing the work along the way.';
  const location = config.profile.location || data.location;
  const username = data.username || config.github.username;
  const orgCount = data.organizationContributions?.length || data.contributingOrgs?.length || 0;
  const statValue = orgCount || data.publicRepos;

  const element = (
    <div style={{
      display: 'flex', flexDirection: 'row', alignItems: 'center',
      width: '100%', height: '100%', padding: '28px 34px', boxSizing: 'border-box',
      position: 'relative', overflow: 'hidden', borderRadius: theme.borders.radiusLg,
      border: `1px solid ${theme.colors.border}`,
      backgroundColor: theme.colors.backgroundSecondary,
      color: theme.colors.textPrimary,
      fontFamily: theme.typography.fontFamilyHeading
    }}>
      <div style={{ position: 'absolute', left: '0', top: '0', width: '5px', height: '100%', backgroundImage: `linear-gradient(180deg, ${theme.colors.accentSecondary}, ${theme.colors.accentPrimary})` }} />
      <div style={{ display: 'flex', flexDirection: 'column', width: '540px', paddingRight: '24px', boxSizing: 'border-box', position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ display: 'flex', width: '25px', height: '2px', marginRight: '10px', backgroundColor: theme.colors.accentSecondary }} />
          <span style={{ display: 'flex', color: theme.colors.accentSecondary, fontSize: '10px', letterSpacing: '2px', fontWeight: 700 }}>THE PERSON BEHIND THE CODE</span>
        </div>
        <div style={{ display: 'flex', fontSize: '27px', fontWeight: 800, letterSpacing: '-0.8px', marginBottom: '8px' }}>A little about me.</div>
        <div style={{ display: 'flex', color: theme.colors.textSecondary, fontSize: '15px', lineHeight: 1.5, maxWidth: '510px' }}>{bio}</div>
        <div style={{ display: 'flex', flexDirection: 'row', gap: '16px', marginTop: '19px', paddingTop: '11px', borderTop: `1px solid ${theme.colors.border}`, color: theme.colors.textMuted, fontSize: '11px' }}>
          <span>{location || 'Open to the world'}</span>
          <span style={{ color: theme.colors.accentPrimary }}>@{username}</span>
        </div>
      </div>
      <div style={{
        display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start',
        width: '183px', height: '160px', padding: '20px', boxSizing: 'border-box',
        position: 'relative', borderRadius: '16px',
        backgroundColor: theme.colors.cardBackground,
        border: `1px solid ${theme.colors.accentPrimary}55`
      }}>
        <span style={{ color: theme.colors.accentSecondary, fontSize: '9px', fontWeight: 700, letterSpacing: '1.4px' }}>OPEN SOURCE</span>
        <span style={{ color: theme.colors.textPrimary, fontSize: '53px', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-2px' }}>{statValue}</span>
        <span style={{ color: theme.colors.textSecondary, fontSize: '11px' }}>{orgCount ? 'organizations' : 'public repositories'}</span>
        <span style={{ width: '44px', height: '3px', marginTop: '14px', borderRadius: '3px', backgroundColor: theme.colors.accentPrimary }} />
      </div>
    </div>
  );

  const rawSvg = await satori(element, { width: 800, height: 220, fonts });
  return sanitizeSvgString(rawSvg, theme);
}
