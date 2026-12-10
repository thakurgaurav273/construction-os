import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { getProductShot } from '@/features/marketing/product-shots';

/**
 * The preview shown when a SitePilot link is shared (WhatsApp, LinkedIn, Slack, X). Built at build time from
 * the captured dashboard screen (`pnpm capture:screens`), so it shows the real product and stays current;
 * without a capture it falls back to the wordmark and headline alone.
 */
export const alt = 'SitePilot: run every site from one record. The SitePilot dashboard for a construction company.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Marketing tokens from marketing.css; the image renderer can't read CSS variables.
const PAPER = '#f3f4f1';
const INK = '#18222a';
const MUTED = '#5c6872';
const RULE = '#cfd4d0';
const STEEL = '#2f5f80';
const SIGNAL = '#e2a31b';

/** Shown 920 px wide: the sidebar, the greeting and the four headline figures fit in the frame. */
const SHOT_WIDTH = 920;

async function dashboardShotDataUrl(): Promise<{ src: string; height: number } | null> {
  const shot = getProductShot('dashboard');
  if (!shot) return null;
  try {
    const png = await readFile(join(process.cwd(), 'public', shot.src));
    return { src: `data:image/png;base64,${png.toString('base64')}`, height: Math.round((SHOT_WIDTH * shot.height) / shot.width) };
  } catch {
    return null;
  }
}

function LogoMark({ size: markSize }: { size: number }) {
  return (
    <svg viewBox="0 0 32 32" width={markSize} height={markSize}>
      <path d="M2 13.2 16 5.6v4.1L2 17.3z" fill={STEEL} />
      <path d="M16 5.6 30 13.2v4.1L16 9.7z" fill={INK} />
      <rect x="3" y="23.5" width="3" height="5" rx="0.4" fill={STEEL} />
      <rect x="7.2" y="20.5" width="3" height="8" rx="0.4" fill={STEEL} />
      <rect x="11.4" y="15" width="3.6" height="13.5" rx="0.4" fill={INK} />
      <path d="M16.6 12.4 28.6 18.9v9.6H16.6z" fill={INK} />
      <rect x="19" y="20.4" width="2.8" height="2.8" rx="0.3" fill={SIGNAL} />
      <rect x="23.4" y="20.4" width="2.8" height="2.8" rx="0.3" fill={SIGNAL} />
      <rect x="19" y="24.6" width="2.8" height="2.8" rx="0.3" fill={SIGNAL} />
      <rect x="23.4" y="24.6" width="2.8" height="2.8" rx="0.3" fill={SIGNAL} />
    </svg>
  );
}

export default async function OpenGraphImage(): Promise<ImageResponse> {
  const shot = await dashboardShotDataUrl();
  const textWidth = shot ? 470 : 900;

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', position: 'relative', background: PAPER, overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: textWidth, padding: '64px 0 64px 72px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <LogoMark size={48} />
            <div style={{ display: 'flex', fontSize: 38, fontWeight: 700, color: INK, letterSpacing: '-0.02em' }}>
              Site<span style={{ color: STEEL }}>Pilot</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div style={{ display: 'flex', fontSize: 60, fontWeight: 700, lineHeight: 1.05, color: INK, letterSpacing: '-0.03em' }}>
              Run every site from one record.
            </div>
            <div style={{ display: 'flex', fontSize: 26, lineHeight: 1.35, color: MUTED }}>
              Daily reports, purchase, stores, labour and RA bills for contractors and EPC firms.
            </div>
          </div>

          <div style={{ display: 'flex', width: 96, height: 8, background: SIGNAL, borderRadius: 2 }} />
        </div>

        {shot && (
          <div
            style={{
              display: 'flex',
              position: 'absolute',
              left: 580,
              top: 96,
              width: SHOT_WIDTH,
              height: shot.height,
              borderRadius: 14,
              border: `1px solid ${RULE}`,
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(24, 34, 42, 0.18)',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not into a page */}
            <img src={shot.src} width={SHOT_WIDTH} height={shot.height} alt="" />
          </div>
        )}
      </div>
    ),
    size,
  );
}
