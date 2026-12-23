import { useEffect, useRef } from 'react';

interface FogPoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
  ink: number;
  variation: number;
}

interface PixelFogBackgroundProps {
  theme: 'light' | 'dark';
  paused?: boolean;
}

// Port of Toonflow's signature interactive pixel-fog background (apps/web/src/pages/home/bg.vue)
export function PixelFogBackground({ theme, paused = false }: PixelFogBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let points: FogPoint[] = [];
    const pointer = { x: -1000, y: -1000, strength: 0, targetStrength: 0 };

    const logoImg = new Image();
    logoImg.src = '/logo.png';
    let logoMask: Uint8ClampedArray | null = null;
    const maskSize = 180;

    const buildGrid = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;

      const step = 14;
      const nextPoints: FogPoint[] = [];
      const centerX = width * 0.52;
      const centerY = height * 0.34;
      const scale = Math.min(width, height) * 0.42;

      for (let y = 12; y < height; y += step) {
        for (let x = 12; x < width; x += step) {
          const nx = (x - centerX) / scale;
          const ny = (y - centerY) / scale;
          let ink = 0.08;

          if (logoMask && Math.abs(nx) < 0.5 && Math.abs(ny) < 0.5) {
            const mx = Math.floor((nx + 0.5) * maskSize);
            const my = Math.floor((ny + 0.5) * maskSize);
            const idx = (my * maskSize + mx) * 4;
            const alpha = logoMask[idx + 3] ?? 0;
            const lum = ((logoMask[idx] ?? 255) + (logoMask[idx + 1] ?? 255) + (logoMask[idx + 2] ?? 255)) / 3;
            if (alpha > 80 && lum < 210) {
              ink = 0.32;
            }
          }

          const dist = Math.hypot(nx, ny);
          const radialFade = Math.max(0, 1 - dist * 0.55);
          if (radialFade <= 0.02 && ink < 0.1) continue;

          nextPoints.push({
            x,
            y,
            nx,
            ny,
            ink: ink * (0.45 + radialFade * 0.8),
            variation: Math.sin(x * 0.043) * Math.cos(y * 0.037),
          });
        }
      }
      points = nextPoints;
    };

    logoImg.onload = () => {
      try {
        const off = document.createElement('canvas');
        off.width = maskSize;
        off.height = maskSize;
        const offCtx = off.getContext('2d');
        if (offCtx) {
          offCtx.drawImage(logoImg, 0, 0, maskSize, maskSize);
          logoMask = offCtx.getImageData(0, 0, maskSize, maskSize).data;
          buildGrid();
        }
      } catch {
        // Ignore cross-origin or decode error
      }
    };

    buildGrid();
    const ro = new ResizeObserver(buildGrid);
    ro.observe(canvas);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.targetStrength = 1;
    };
    const onPointerLeave = () => {
      pointer.targetStrength = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let t = 0;
    const render = () => {
      if (!paused) {
        t += 0.016;
      }
      pointer.strength += (pointer.targetStrength - pointer.strength) * 0.08;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const dotColor = theme === 'dark' ? '148, 163, 184' : '37, 99, 235';
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const wave = reducedMotion ? 0 : Math.sin(t * 1.1 + p.nx * 3.1 + p.ny * 2.4 + p.variation) * 2.5;
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        let pushX = 0;
        let pushY = 0;
        let boost = 0;

        if (dist < 140 && pointer.strength > 0.01) {
          const factor = (1 - dist / 140) * pointer.strength;
          const angle = Math.atan2(dy, dx);
          pushX = Math.cos(angle) * factor * 10;
          pushY = Math.sin(angle) * factor * 10;
          boost = factor * 0.25;
        }

        const alpha = Math.min(0.45, p.ink + boost);
        const size = p.ink > 0.2 ? 2.4 : 1.7;
        ctx.fillStyle = `rgba(${dotColor}, ${alpha.toFixed(3)})`;
        ctx.fillRect(p.x + pushX + wave * 0.4, p.y + pushY + wave, size, size);
      }
      ctx.restore();

      if (!reducedMotion && !paused) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [theme, paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-70"
    />
  );
}
