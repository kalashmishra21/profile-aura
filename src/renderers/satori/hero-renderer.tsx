import React from 'react';
import satori from 'satori';
import { ThemeTokens } from '../../types/theme.js';
import { AggregatedProfileData } from '../../types/github.js';
import { ProfileAuraConfig } from '../../types/config.js';
import { HeroDataResolver } from '../../hero/resolver.js';
import { AccentBar, GlowAura, TechFrame, GridPatternOverlay } from '../../hero/decorations.js';
import { loadFont } from './fonts.js';
import { sanitizeSvgString } from '../../utils/svg.js';
import { fetchAvatarAsBase64 } from '../../utils/avatar.js';

export interface SatoriHeroEngineOptions {
  config: ProfileAuraConfig;
  data: AggregatedProfileData;
  theme: ThemeTokens;
  seed?: string;
}

export async function renderSatoriHeroSvg(options: SatoriHeroEngineOptions): Promise<string> {
  const { config, data, theme } = options;
  const heroData = HeroDataResolver.resolve(config, data);
  const fontData = await loadFont();

  const avatarBase64 = await fetchAvatarAsBase64(heroData.avatarUrl);

  const fontConfig = fontData.byteLength > 0 ? [
    {
      name: 'Inter',
      data: fontData,
      weight: 400 as const,
      style: 'normal' as const
    }
  ] : [];

  const element = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        width: '100%',
        height: '100%',
        backgroundColor: theme.colors.backgroundSecondary,
        color: '#ffffff',
        padding: '30px 38px',
        borderRadius: theme.borders.radiusLg,
        border: `1px solid ${theme.colors.accentPrimary}66`,
        boxShadow: `0 18px 50px ${theme.colors.background}99`,
        fontFamily: theme.typography.fontFamilyHeading,
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'relative',
        boxSizing: 'border-box',
        overflow: 'hidden'
      }}
    >
      {/* Background glowing orb */}
      <div style={{ position: 'absolute', top: '0', left: '0', width: '5px', height: '100%', background: `linear-gradient(180deg, ${theme.colors.accentSecondary}, ${theme.colors.accentPrimary}, #F472B6)` }} />
      <div style={{ position: 'absolute', right: '28px', top: '24px', display: 'flex', gap: '6px' }}>
        {[theme.colors.accentSecondary, theme.colors.accentPrimary, '#F472B6'].map((color, i) => <div key={i} style={{ width: '6px', height: '6px', borderRadius: '999px', backgroundColor: color }} />)}
      </div>


      {/* Left Column: Character Card / Avatar Showcase */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          width: '172px',
          marginRight: '34px',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: '126px',
            height: '126px',
            borderRadius: '28px',
            padding: '4px',
            backgroundImage: `linear-gradient(145deg, ${theme.colors.accentSecondary}, ${theme.colors.accentPrimary} 58%, #F472B6)`,
            boxShadow: `0 12px 36px ${theme.colors.accentPrimary}55`
          }}
        >
          {avatarBase64 ? (
            <img
              src={avatarBase64}
              style={{
                width: '118px',
                height: '118px',
                borderRadius: '24px',
                objectFit: 'cover'
              }}
            />
          ) : (
            <div
              style={{
                width: '118px',
                height: '118px',
                borderRadius: '24px',
                backgroundColor: theme.colors.surface,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '64px',
                fontWeight: 800,
                color: 'white',
                textTransform: 'uppercase'
              }}
            >
              {(heroData.name || heroData.username || 'A')[0]}
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: '6px',
            marginTop: '12px',
            backgroundColor: '#0B0D16',
            color: '#E2E8F0',
            padding: '7px 14px',
            borderRadius: '10px',
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.5px',
            border: `1px solid ${theme.colors.accentPrimary}66`
          }}
        >
          <span>@{heroData.username}</span>
        </div>
      </div>

      {/* Right Column: Editorial Showcase & Key Performance Indicators */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: '11px',
            letterSpacing: '1.4px',
            textTransform: 'uppercase',
            color: theme.colors.accentPrimary,
            fontWeight: 800,
            marginBottom: '8px'
          }}
        >
          {heroData.role}
        </div>

        <div
          style={{
            display: 'flex',
            fontSize: '36px',
            fontWeight: 800,
            color: theme.colors.textPrimary,
            marginBottom: '8px',
            lineHeight: 1.1,
            letterSpacing: '-1px'
          }}
        >
          {heroData.name}
        </div>

        <div
          style={{
            display: 'flex',
            fontSize: '14px',
            color: '#CBD5E1',
            lineHeight: 1.5,
            marginBottom: '16px',
            maxHeight: '42px',
            overflow: 'hidden'
          }}
        >
          {heroData.about}
        </div>

        <div
          id="glass-card"
          style={{
            display: 'flex',
            flexDirection: 'row',
            gap: '28px',
            padding: '12px 18px',
            borderRadius: '14px',
            border: `1px solid ${theme.colors.accentPrimary}55`,
            backgroundColor: '#0B0D16CC',
            alignSelf: 'flex-start'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '9px', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '1px' }}>Followers</span>
            <span style={{ fontSize: '16px', fontWeight: 800, color: theme.colors.accentSecondary }}>{heroData.followers}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '9px', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '1px' }}>Following</span>
            <span style={{ fontSize: '16px', fontWeight: 800, color: theme.colors.accentPrimary }}>{heroData.following}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '9px', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Stars</span>
            <span style={{ fontSize: '16px', fontWeight: 800, color: theme.colors.textPrimary }}>{heroData.stars}</span>
          </div>
        </div>
      </div>
    </div>
  );

  const rawSvg = await satori(element, {
    width: 800,
    height: 280,
    fonts: fontConfig
  });

  return sanitizeSvgString(rawSvg, theme);
}
