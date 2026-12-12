import { useEffect, useRef, useState } from 'react';
import {
  getCountdownToIso,
  type ActiveSeasonalState,
  type CountdownParts,
} from '../../utils/seasonalEngine';

interface SeasonalOverlayProps {
  seasonalState: ActiveSeasonalState;
  onClearPreview?: () => void;
  isPreviewMode?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  alpha: number;
}

const PARTICLE_COLORS: Record<string, string[]> = {
  snow: ['#FFFFFF', '#E2E8F0', '#F8FAFC'],
  confetti: ['#D4AF37', '#E2E8F0', '#93C5FD', '#FDE68A'],
  petals: ['#F59E0B', '#D97706', '#FCD34D', '#FEF3C7'],
  leaves: ['#4ADE80', '#16A34A', '#86EFAC'],
  tricolor: ['#EA580C', '#FFFFFF', '#16A34A'],
};

export function SeasonalOverlay({
  seasonalState,
  onClearPreview,
  isPreviewMode = false,
}: SeasonalOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [countdown, setCountdown] = useState<CountdownParts | null>(() =>
    seasonalState.targetEventDateIso
      ? getCountdownToIso(seasonalState.targetEventDateIso)
      : null
  );

  useEffect(() => {
    if (!seasonalState.targetEventDateIso || !seasonalState.activeEvent?.showCountdown) {
      setCountdown(null);
      return;
    }
    const update = () => {
      setCountdown(getCountdownToIso(seasonalState.targetEventDateIso!));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [seasonalState.targetEventDateIso, seasonalState.activeEvent?.showCountdown]);

  useEffect(() => {
    const particleType = seasonalState.activeEvent?.particleType ?? 'none';
    if (particleType === 'none') return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = PARTICLE_COLORS[particleType] ?? PARTICLE_COLORS.snow;
    const count = particleType === 'snow' ? 38 : 28;
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * (particleType === 'snow' ? 0.55 : 0.8),
      vy: 0.45 + Math.random() * (particleType === 'snow' ? 0.95 : 1.15),
      size: particleType === 'snow' ? 2 + Math.random() * 3.5 : 4 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.04,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 0.35 + Math.random() * 0.45,
    }));

    let lastTime = performance.now();
    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.67, 2);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += (p.vx + Math.sin(now * 0.0008 + p.rot) * 0.25) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        if (p.y > height + 16) {
          p.y = -12;
          p.x = Math.random() * width;
        }
        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (particleType === 'snow') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (particleType === 'petals' || particleType === 'leaves') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.55);
        }
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [seasonalState.activeEvent?.particleType]);

  if (!seasonalState.activeEvent) return null;

  const { activeEvent, isTransitionBlend, secondaryEvent } = seasonalState;

  return (
    <>
      {activeEvent.particleType !== 'none' && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 h-full w-full"
        />
      )}

      <div
        role="region"
        aria-label={`${activeEvent.name} seasonal announcement`}
        style={{
          backgroundColor: activeEvent.palette.bannerBg,
          color: activeEvent.palette.bannerText,
        }}
        className="relative z-20 border-b border-white/10"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold tracking-wide">{activeEvent.bannerTitle}</span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span className="opacity-90">{activeEvent.admissionCallout}</span>
            {isTransitionBlend && secondaryEvent && (
              <>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span className="opacity-85">
                  Transitioning into {secondaryEvent.name}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4">
            {countdown && (
              <div className="font-mono text-[11px] tabular-nums opacity-95">
                {countdown.isEventDay ? (
                  <span>Today in Calicut (IST)</span>
                ) : (
                  <span>
                    {countdown.days}d {String(countdown.hours).padStart(2, '0')}h{' '}
                    {String(countdown.minutes).padStart(2, '0')}m{' '}
                    {String(countdown.seconds).padStart(2, '0')}s until {countdown.targetLabel}
                  </span>
                )}
              </div>
            )}

            {isPreviewMode && onClearPreview && (
              <button
                type="button"
                onClick={onClearPreview}
                className="rounded border border-white/30 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-white/15"
              >
                Exit Preview
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
