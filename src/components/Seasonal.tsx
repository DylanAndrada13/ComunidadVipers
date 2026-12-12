import { useEffect, useMemo, useRef, useState } from 'react';
import { Snowflake } from 'lucide-react';
import { SEASONAL_THEME } from '../lib/constants';
import { cn } from '../lib/format';

/* -------------------------------------------------------------------------- */
/* Temporada                                                                  */
/* -------------------------------------------------------------------------- */

/** Navidad activa del 1 de diciembre al 6 de enero (Reyes), salvo que se fuerce. */
export function isChristmasSeason(date = new Date()): boolean {
  if (SEASONAL_THEME === 'on') return true;
  if (SEASONAL_THEME === 'off') return false;
  const month = date.getMonth();
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
}

const SNOW_KEY = 'vipers:snow';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Preferencia de nieve guardada (por defecto encendida si no hay movimiento reducido). */
export function useSnowPreference() {
  const [enabled, setEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    const saved = window.localStorage.getItem(SNOW_KEY);
    if (saved !== null) return saved === '1';
    return !prefersReducedMotion();
  });

  useEffect(() => {
    window.localStorage.setItem(SNOW_KEY, enabled ? '1' : '0');
    window.dispatchEvent(new CustomEvent('vipers:snow', { detail: enabled }));
  }, [enabled]);

  useEffect(() => {
    const sync = (event: Event) => setEnabled(Boolean((event as CustomEvent<boolean>).detail));
    window.addEventListener('vipers:snow', sync);
    return () => window.removeEventListener('vipers:snow', sync);
  }, []);

  return [enabled, setEnabled] as const;
}

/* -------------------------------------------------------------------------- */
/* Nieve                                                                      */
/* -------------------------------------------------------------------------- */

interface Flake {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  phase: number;
  alpha: number;
}

export function Snowfall() {
  const [enabled] = useSnowPreference();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled || !isChristmasSeason()) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = performance.now();

    const makeFlake = (initial: boolean): Flake => ({
      x: Math.random() * width,
      y: initial ? Math.random() * height : -8,
      r: 0.8 + Math.random() * 2.2,
      speed: 18 + Math.random() * 38,
      drift: 8 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5,
    });

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const target = Math.round(Math.min(110, (width * height) / 16000));
      flakes = Array.from({ length: target }, () => makeFlake(true));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#ffffff';
      for (const flake of flakes) {
        flake.y += flake.speed * dt;
        flake.phase += dt * 0.9;
        const x = flake.x + Math.sin(flake.phase) * flake.drift;
        if (flake.y > height + 8) Object.assign(flake, makeFlake(false));
        context.globalAlpha = flake.alpha;
        context.beginPath();
        context.arc(x, flake.y, flake.r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
      } else {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    resize();
    frame = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);

  if (!enabled || !isChristmasSeason()) return null;
  return <canvas ref={canvasRef} className="snowfall" aria-hidden />;
}

export function SnowToggle() {
  const [enabled, setEnabled] = useSnowPreference();
  if (!isChristmasSeason()) return null;
  return (
    <button
      type="button"
      className={cn('snow-toggle', enabled && 'is-on')}
      onClick={() => setEnabled((value) => !value)}
      aria-pressed={enabled}
      aria-label={enabled ? 'Apagar la nieve' : 'Encender la nieve'}
      title={enabled ? 'Apagar la nieve' : 'Encender la nieve'}
    >
      <Snowflake size={19} aria-hidden />
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Guirnalda de luces                                                         */
/* -------------------------------------------------------------------------- */

const BULB_COLORS = ['berry', 'gold', 'green', 'ice'] as const;

/** Tira de luces que cuelga del borde inferior del header. */
export function Garland() {
  const bulbs = useMemo(() => {
    const count = 34;
    return Array.from({ length: count }, (_, index) => {
      const x = (index + 0.5) * (1000 / count);
      // Catenaria simple: el cable cae entre cada "anclaje" cada 6 focos.
      const t = (index % 6) / 5;
      const sag = Math.sin(t * Math.PI) * 9;
      return { x, y: 6 + sag, color: BULB_COLORS[index % BULB_COLORS.length], delay: (index * 0.37) % 2.4 };
    });
  }, []);

  const wire = useMemo(() => {
    const anchors = 1000 / (34 / 6);
    let d = 'M0 6';
    for (let x = 0; x < 1000; x += anchors) {
      d += ` Q${x + anchors / 2} 24 ${x + anchors} 6`;
    }
    return d;
  }, []);

  if (!isChristmasSeason()) return null;

  return (
    <div className="garland" aria-hidden>
      <svg viewBox="0 0 1000 34" preserveAspectRatio="none" className="garland__wire">
        <path d={wire} />
      </svg>
      <div className="garland__bulbs">
        {bulbs.map((bulb, index) => (
          <span
            key={index}
            className={`garland__bulb garland__bulb--${bulb.color}`}
            style={{ left: `${bulb.x / 10}%`, top: `${bulb.y}px`, animationDelay: `${bulb.delay}s` }}
          />
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Cuenta regresiva                                                           */
/* -------------------------------------------------------------------------- */

function nextChristmasEve(now: Date) {
  const target = new Date(now.getFullYear(), 11, 24, 21, 0, 0);
  if (now.getTime() > new Date(now.getFullYear(), 11, 26).getTime()) {
    target.setFullYear(now.getFullYear() + 1);
  }
  return target;
}

export function useCountdown(target: Date | string | null) {
  const targetTime = target ? new Date(target).getTime() : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!targetTime) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [targetTime]);
  if (!targetTime) return null;
  const diff = Math.max(0, targetTime - now);
  return {
    done: diff === 0,
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    minutes: Math.floor((diff / 60_000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

export function Countdown({
  target,
  label,
  doneLabel,
  className,
}: {
  target?: Date | string | null;
  label?: string;
  /** Texto que reemplaza a los ceros cuando la fecha ya pasó. */
  doneLabel?: string;
  className?: string;
}) {
  const resolved = useMemo(() => target ?? nextChristmasEve(new Date()), [target]);
  const time = useCountdown(resolved);
  if (!time) return null;
  if (time.done && doneLabel) {
    return <p className={cn('countdown countdown--done', className)}>{doneLabel}</p>;
  }
  const units = [
    { value: time.days, label: time.days === 1 ? 'día' : 'días' },
    { value: time.hours, label: 'horas' },
    { value: time.minutes, label: 'min' },
    { value: time.seconds, label: 'seg' },
  ];
  return (
    <div className={cn('countdown', className)} role="timer" aria-label={label}>
      {units.map((unit) => (
        <div key={unit.label} className="countdown__unit">
          <strong>{String(unit.value).padStart(2, '0')}</strong>
          <span>{unit.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Saludo corto de temporada para el footer. */
export function SeasonGreeting() {
  if (!isChristmasSeason()) return null;
  const now = new Date();
  const newYear = now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1;
  return (
    <p className="season-greeting">
      Felices fiestas y un {newYear} lleno de victorias para toda la comunidad.
    </p>
  );
}
