import type { Translations } from '../game/i18n';

interface SpeedGaugeProps {
  speedKmh: number;
  rpmRatio: number;
  gear: number;
  nitro: number;
  isNitroActive: boolean;
  isDrifting: boolean;
  driftCombo?: number;
  damage?: number;
  t: Translations;
}

export function SpeedGauge({
  speedKmh,
  rpmRatio,
  gear,
  nitro,
  isNitroActive,
  isDrifting,
  driftCombo = 1,
  damage = 0,
  t,
}: SpeedGaugeProps) {
  const clampedRpm = Math.min(1, Math.max(0, rpmRatio));
  const arcLen = 188;
  const dashOffset = arcLen * (1 - clampedRpm);
  const rpmColor = clampedRpm > 0.85 ? '#ef4444' : clampedRpm > 0.62 ? '#f59e0b' : '#22d3ee';
  const integrityPct = Math.max(0, Math.min(100, Math.round(100 - damage)));
  const originCls = t.dir === 'rtl' ? 'origin-right' : 'origin-left';

  return (
    <div className="hud-surface rounded-2xl px-4 py-3 flex flex-col gap-2 min-w-[184px]">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col items-start leading-none">
          <div className="relative w-[96px] h-[52px]">
            <svg viewBox="0 0 120 68" className="w-full h-full overflow-visible">
              <path
                d="M 10 60 A 50 50 0 0 1 110 60"
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M 10 60 A 50 50 0 0 1 110 60"
                fill="none"
                stroke={isNitroActive ? '#38bdf8' : rpmColor}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={arcLen}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="absolute inset-x-0 bottom-0 flex items-baseline justify-center gap-1" dir="ltr">
              <span className="font-speed text-3xl font-bold tracking-tight text-white tabular-nums">
                {String(speedKmh).padStart(3, '0')}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between w-full text-[11px] text-slate-300 mt-1 gap-2" dir="ltr">
            <span>KM/H</span>
            {isDrifting && (
              <span className="text-amber-400 font-bold tabular-nums">
                {t.driftPoints}
                {driftCombo > 1 ? ` ×${driftCombo}` : ''}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl bg-white/8 px-3 py-1.5 min-w-[44px]">
          <span className="text-[10px] text-slate-400 leading-none mb-0.5">{t.gear}</span>
          <span className="font-speed text-2xl font-bold text-amber-400 leading-none tabular-nums">
            {gear}
          </span>
        </div>
      </div>

      {/* Nitro bar */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className={isNitroActive ? 'text-cyan-300 font-bold' : 'text-slate-300'}>
            {t.nitro}
          </span>
          <span className="font-speed text-slate-300 tabular-nums">{Math.round(nitro * 100)}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-transform duration-75 ${originCls}`}
            style={{
              width: '100%',
              transform: `scaleX(${Math.min(1, Math.max(0, nitro))})`,
              background: isNitroActive
                ? 'linear-gradient(90deg, #22d3ee, #facc15)'
                : 'linear-gradient(90deg, #06b6d4, #f59e0b)',
            }}
          />
        </div>
      </div>

      {/* Vehicle integrity bar (shown once scratched) */}
      {damage > 0 && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-400">{t.damage}</span>
            <span
              className={`font-speed tabular-nums ${
                integrityPct < 35 ? 'text-rose-400 font-bold' : 'text-slate-300'
              }`}
            >
              {integrityPct}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-transform duration-150 ${originCls}`}
              style={{
                width: '100%',
                transform: `scaleX(${integrityPct / 100})`,
                backgroundColor:
                  integrityPct < 35 ? '#ef4444' : integrityPct < 70 ? '#f59e0b' : '#22c55e',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
