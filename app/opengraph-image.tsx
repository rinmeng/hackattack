import { ImageResponse } from 'next/og';

import { SITE_NAME, SITE_TAGLINE } from '@/config/site';

export const alt = `${SITE_NAME}: ${SITE_TAGLINE} Camera-free home sensors from old phones.`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const RINGS = [180, 280, 380, 480];

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        background: '#09090b',
        color: '#fafafa',
        fontFamily: 'sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Sonar rings around a phone, on the right */}
      {RINGS.map((d, i) => (
        <div
          key={d}
          style={{
            position: 'absolute',
            left: 900 - d / 2,
            top: 315 - d / 2,
            width: d,
            height: d,
            borderRadius: 9999,
            border: `2px solid rgba(250,250,250,${0.5 - i * 0.1})`,
          }}
        />
      ))}
      <div
        style={{
          position: 'absolute',
          left: 860,
          top: 245,
          width: 80,
          height: 140,
          borderRadius: 22,
          border: '4px solid #fafafa',
          background: '#18181b',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 8px 10px',
        }}
      >
        <div
          style={{
            width: 22,
            height: 6,
            borderRadius: 999,
            background: 'rgba(250,250,250,0.5)',
            display: 'flex',
          }}
        />
        <div
          style={{
            width: 60,
            height: 88,
            borderRadius: 12,
            background: 'rgba(250,250,250,0.08)',
            display: 'flex',
          }}
        />
        <div
          style={{
            width: 18,
            height: 4,
            borderRadius: 999,
            background: 'rgba(250,250,250,0.35)',
            display: 'flex',
          }}
        />
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 80px',
          width: 680,
          gap: 24,
        }}
      >
        <div style={{ display: 'flex', fontSize: 28, color: '#a1a1aa' }}>{SITE_NAME}</div>
        <div
          style={{
            display: 'flex',
            fontSize: 72,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: -2,
          }}
        >
          {SITE_TAGLINE}
        </div>
        <div style={{ display: 'flex', fontSize: 28, color: '#a1a1aa', lineHeight: 1.4 }}>
          Camera-free home sensors for nights and trips away. Near-ultrasonic sonar,
          Doppler motion, no audio recorded.
        </div>
      </div>
    </div>,
    size
  );
}
