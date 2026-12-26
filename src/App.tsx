import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Flame,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Minimap } from './components/Minimap';
import { SpeedGauge } from './components/SpeedGauge';
import { RacingEngine, type InputState } from './game/engine';
import {
  CAMERA_LABELS,
  CAR_PRESETS,
  TIME_LABELS,
  TRACK_CONFIGS,
  type HudSnapshot,
  type MinimapPoint,
  type TimeOfDay,
  type TrackId,
} from './game/types';

function formatTime(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const centis = Math.floor((totalSec * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  countdownValue: 3,
  speedKmh: 0,
  rpmRatio: 0.16,
  gear: 1,
  nitro: 0.65,
  isNitroActive: false,
  isDrifting: false,
  driftScore: 0,
  lap: 1,
  totalLaps: 3,
  position: 4,
  totalRacers: 4,
  raceTimeMs: 0,
  currentLapMs: 0,
  bestLapMs: null,
  lastLapMs: null,
  wrongWay: false,
  cameraMode: 'chase',
  muted: false,
  minimapRacers: [],
  results: [],
  newRecord: false,
  savedBestRaceMs: null,
  savedBestLapMs: null,
  webglError: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [trackId, setTrackId] = useState<TrackId>('desert');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunset');
  const [carId, setCarId] = useState<string>(CAR_PRESETS[0].id);
  const [minimapPath, setMinimapPath] = useState<MinimapPoint[]>([]);
  const [minimapBounds, setMinimapBounds] = useState<{
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  } | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let engine: RacingEngine | null = null;
    try {
      engine = new RacingEngine(
        el,
        (snapshot) => setHud(snapshot),
        (path, bounds) => {
          setMinimapPath(path);
          setMinimapBounds(bounds);
        },
      );
      engineRef.current = engine;
    } catch {
      setHud((prev) => ({
        ...prev,
        webglError: 'تعذر تشغيل محرك الرسوميات ثلاثية الأبعاد (WebGL) على هذا المتصفح.',
      }));
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectTrack = useCallback((id: TrackId) => {
    setTrackId(id);
    engineRef.current?.selectTrack(id);
  }, []);

  const handleSelectTime = useCallback((t: TimeOfDay) => {
    setTimeOfDay(t);
    engineRef.current?.selectTimeOfDay(t);
  }, []);

  const handleSelectCar = useCallback((id: string) => {
    setCarId(id);
    engineRef.current?.selectCar(id);
  }, []);

  const bindTouch = useCallback(
    (key: keyof InputState) => ({
      onPointerDown: (e: React.PointerEvent) => {
        e.preventDefault();
        engineRef.current?.setTouchInput({ [key]: true });
      },
      onPointerUp: () => engineRef.current?.setTouchInput({ [key]: false }),
      onPointerLeave: () => engineRef.current?.setTouchInput({ [key]: false }),
      onPointerCancel: () => engineRef.current?.setTouchInput({ [key]: false }),
    }),
    [],
  );

  const selectedCar = CAR_PRESETS.find((c) => c.id === carId) ?? CAR_PRESETS[0];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0d11]" dir="rtl">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle WebGL Fallback Notice */}
      {hud.webglError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0b0d11]/95 p-6">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-sm text-center">
            <p className="text-lg font-bold text-white mb-2">{hud.webglError}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-3 px-6 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold hover:bg-amber-400 transition-colors"
            >
              إعادة التحميل
            </button>
          </div>
        </div>
      )}

      {/* START MENU OVERLAY — Compact bottom-anchored & top-brand so the live 3D car showcase shines */}
      {hud.phase === 'menu' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-5 md:p-8">
          {/* Top bar: Brand Title & Audio Toggle */}
          <div className="flex items-start justify-between gap-4">
            <div className="pointer-events-auto">
              <h1
                className="text-3xl md:text-5xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]"
                style={{ textWrap: 'balance' }}
              >
                حلبة الغروب
              </h1>
              <div className="mt-1 flex items-center gap-2 text-sm text-white/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                <span>{TRACK_CONFIGS[trackId].name}</span>
                <span aria-hidden="true">·</span>
                <span>{TRACK_CONFIGS[trackId].laps} لفات</span>
                {hud.savedBestRaceMs !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-speed text-amber-300" dir="ltr">
                      {formatTime(hud.savedBestRaceMs)}
                    </span>
                  </>
                )}
              </div>
            </div>

            <button
              onClick={() => engineRef.current?.toggleMute()}
              className="pointer-events-auto hud-surface h-11 w-11 rounded-xl flex items-center justify-center text-white hover:bg-white/15 transition-colors"
              aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            >
              {hud.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>

          {/* Bottom Unified Garage & Launch Dock (leaves central 3D car completely unobstructed) */}
          <div className="pointer-events-auto mx-auto w-full max-w-[920px] hud-surface-strong rounded-2xl p-4 md:p-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* Track & Lighting Selector */}
              <div className="md:col-span-4 flex flex-col gap-2.5">
                <div className="flex items-center gap-1 bg-white/6 p-1 rounded-xl">
                  {(['desert', 'mountain'] as TrackId[]).map((id) => (
                    <button
                      key={id}
                      onClick={() => handleSelectTrack(id)}
                      className={`flex-1 py-2 px-2.5 rounded-lg text-xs md:text-sm font-bold whitespace-nowrap transition-colors ${
                        trackId === id
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {TRACK_CONFIGS[id].name}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 bg-white/6 p-1 rounded-xl">
                  {(['sunset', 'night', 'day'] as TimeOfDay[]).map((t) => (
                    <button
                      key={t}
                      onClick={() => handleSelectTime(t)}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                        timeOfDay === t
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {TIME_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Car Preset Selector */}
              <div className="md:col-span-5 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  {CAR_PRESETS.map((car) => (
                    <button
                      key={car.id}
                      onClick={() => handleSelectCar(car.id)}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 px-2.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors ${
                        carId === car.id
                          ? 'border-amber-400 bg-white/12 text-white'
                          : 'border-white/10 bg-white/4 text-slate-300 hover:text-white'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                        style={{ backgroundColor: car.color }}
                      />
                      <span className="truncate">{car.name}</span>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-3 text-[11px] text-slate-300 px-1">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>السرعة</span>
                      <span className="font-speed text-white">{selectedCar.stats.speed}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-amber-400 rounded-full" style={{ width: `${selectedCar.stats.speed}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>التسارع</span>
                      <span className="font-speed text-white">{selectedCar.stats.accel}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${selectedCar.stats.accel}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>التماسك</span>
                      <span className="font-speed text-white">{selectedCar.stats.grip}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${selectedCar.stats.grip}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Start Button */}
              <div className="md:col-span-3 flex flex-col gap-2">
                <button
                  onClick={() => engineRef.current?.startRace()}
                  className="w-full h-13 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>ابدأ السباق</span>
                </button>
                <div className="text-[11px] text-center text-slate-400">
                  الأسهم أو WASD · مسافة للانجراف · Shift للنيترو
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE RACING / COUNTDOWN HUD */}
      {(hud.phase === 'racing' || hud.phase === 'countdown') && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3.5 md:p-5">
          {/* Top Row: Position/Lap/Timer on Right (RTL start) & Minimap/Utility on Left */}
          <div className="flex items-start justify-between gap-3">
            <div className="hud-surface rounded-2xl px-4 py-2.5 flex items-center gap-4 md:gap-5">
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[11px] text-slate-400">الترتيب</span>
                <div className="font-speed text-2xl md:text-3xl font-bold text-amber-400" dir="ltr">
                  {hud.position}
                  <span className="text-sm text-slate-400">/{hud.totalRacers}</span>
                </div>
              </div>
              <div className="w-px h-8 bg-white/12" />
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[11px] text-slate-400">اللفة</span>
                <div className="font-speed text-2xl md:text-3xl font-bold text-white" dir="ltr">
                  {hud.lap}
                  <span className="text-sm text-slate-400">/{hud.totalLaps}</span>
                </div>
              </div>
              <div className="w-px h-8 bg-white/12 hidden sm:block" />
              <div className="hidden sm:flex flex-col items-start leading-tight">
                <span className="text-[11px] text-slate-400">الزمن</span>
                <span className="font-speed text-lg md:text-xl font-bold text-white" dir="ltr">
                  {formatTime(hud.raceTimeMs)}
                </span>
              </div>
              {hud.driftScore > 0 && (
                <>
                  <div className="w-px h-8 bg-white/12 hidden md:block" />
                  <div className="hidden md:flex flex-col items-start leading-tight">
                    <span className="text-[11px] text-slate-400">نقاط الانجراف</span>
                    <span className="font-speed text-lg font-bold text-cyan-300" dir="ltr">
                      {hud.driftScore}
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-start gap-2.5">
              <div className="pointer-events-auto flex flex-col gap-2">
                <button
                  onClick={() => engineRef.current?.setPaused(true)}
                  className="hud-surface h-10 w-10 rounded-xl flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer"
                  aria-label="إيقاف مؤقت"
                >
                  <Pause className="w-4 h-4" />
                </button>
                <button
                  onClick={() => engineRef.current?.cycleCamera()}
                  className="hud-surface h-10 w-10 rounded-xl flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer"
                  title={`الكاميرا: ${CAMERA_LABELS[hud.cameraMode]}`}
                  aria-label="تغيير زاوية الكاميرا"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  onClick={() => engineRef.current?.toggleMute()}
                  className="hud-surface h-10 w-10 rounded-xl flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer"
                  aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>
              <div className="hidden sm:block">
                <Minimap path={minimapPath} bounds={minimapBounds} racers={hud.minimapRacers} />
              </div>
            </div>
          </div>

          {/* Center Alerts: Countdown / Wrong Way */}
          <div className="flex flex-col items-center justify-center gap-2">
            {hud.phase === 'countdown' && (
              <div className="hud-surface-strong rounded-3xl px-10 py-5 text-center">
                <span className="font-speed text-6xl md:text-8xl font-bold text-amber-400">
                  {hud.countdownValue > 0 ? hud.countdownValue : 'انطلق!'}
                </span>
              </div>
            )}
            {hud.wrongWay && hud.phase === 'racing' && (
              <div className="rounded-xl bg-red-600/90 border border-red-300/60 px-6 py-2 text-white font-extrabold text-lg">
                اتجاه خاطئ — استدر
              </div>
            )}
          </div>

          {/* Bottom Row: Speedometer (Left) + Subtle Touch Controls (Mobile / Tablet) */}
          <div className="flex items-end justify-between gap-3">
            {/* Touch steering buttons (only on touch/small screens) */}
            <div className="pointer-events-auto flex items-center gap-2 md:hidden" dir="ltr">
              <button
                {...bindTouch('left')}
                className="hud-surface h-14 w-14 rounded-2xl flex items-center justify-center text-xl font-bold text-white active:bg-white/25"
                aria-label="يسار"
              >
                ◀
              </button>
              <button
                {...bindTouch('right')}
                className="hud-surface h-14 w-14 rounded-2xl flex items-center justify-center text-xl font-bold text-white active:bg-white/25"
                aria-label="يمين"
              >
                ▶
              </button>
            </div>

            <div className="hidden md:flex items-center gap-2 hud-surface rounded-xl px-3.5 py-2 text-xs text-slate-300">
              <Gauge className="w-3.5 h-3.5 text-amber-400" />
              <span>الكاميرا: {CAMERA_LABELS[hud.cameraMode]} (C)</span>
              <span aria-hidden="true">·</span>
              <span>إعادة (R)</span>
              <span aria-hidden="true">·</span>
              <span>إيقاف (P)</span>
            </div>

            <div className="flex items-end gap-2.5">
              {/* Mobile Gas/Brake/Nitro Pedals */}
              <div className="pointer-events-auto flex items-end gap-2 md:hidden">
                <button
                  {...bindTouch('nitro')}
                  className="hud-surface h-12 w-12 rounded-xl flex items-center justify-center text-cyan-300 active:bg-cyan-500/30"
                  aria-label="نيترو"
                >
                  <Flame className="w-5 h-5" />
                </button>
                <button
                  {...bindTouch('brake')}
                  className="hud-surface h-14 w-14 rounded-2xl flex items-center justify-center text-xs font-bold text-red-300 active:bg-red-500/30"
                  aria-label="فرامل"
                >
                  فرامل
                </button>
                <button
                  {...bindTouch('throttle')}
                  className="h-16 w-16 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center text-sm font-extrabold active:bg-amber-400"
                  aria-label="بنزين"
                >
                  انطلق
                </button>
              </div>

              <div className="hidden sm:block">
                <SpeedGauge
                  speedKmh={hud.speedKmh}
                  rpmRatio={hud.rpmRatio}
                  gear={hud.gear}
                  nitro={hud.nitro}
                  isNitroActive={hud.isNitroActive}
                  isDrifting={hud.isDrifting}
                />
              </div>
              <div className="sm:hidden hud-surface rounded-xl px-2.5 py-1.5 flex flex-col items-center leading-tight min-w-[58px]">
                <span className="font-speed text-lg font-bold text-white" dir="ltr">{hud.speedKmh}</span>
                <span className="text-[9px] text-slate-300" dir="ltr">KM/H</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.phase === 'paused' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="hud-surface-strong rounded-2xl p-6 w-full max-w-xs flex flex-col gap-3 text-center">
            <h2 className="text-2xl font-extrabold text-white">إيقاف مؤقت</h2>
            <p className="text-sm text-slate-300">
              اللفة {hud.lap} / {hud.totalLaps} · المركز {hud.position}
            </p>
            <button
              onClick={() => engineRef.current?.setPaused(false)}
              className="mt-2 h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
            >
              متابعة السباق
            </button>
            <button
              onClick={() => engineRef.current?.startRace()}
              className="h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold cursor-pointer"
            >
              إعادة السباق
            </button>
            <button
              onClick={() => engineRef.current?.returnToMenu()}
              className="h-11 rounded-xl bg-white/6 hover:bg-white/14 text-slate-200 font-semibold cursor-pointer"
            >
              العودة للقائمة
            </button>
          </div>
        </div>
      )}

      {/* FINISH / PODIUM OVERLAY */}
      {hud.phase === 'finished' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
          <div className="hud-surface-strong rounded-2xl p-6 w-full max-w-lg flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-white flex items-center gap-2">
                  <Trophy className="w-7 h-7 text-amber-400" />
                  <span>
                    {hud.position === 1
                      ? 'المركز الأول — فوز رائع!'
                      : `أنهيت السباق في المركز ${hud.position}`}
                  </span>
                </h2>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-300">
                  <span>{TRACK_CONFIGS[trackId].name}</span>
                  <span aria-hidden="true">·</span>
                  <span>نقاط الانجراف: {hud.driftScore}</span>
                  {hud.newRecord && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300 font-bold">رقم قياسي جديد</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-white/6 text-slate-300 text-xs">
                  <tr>
                    <th className="py-2 px-3 text-right font-semibold">#</th>
                    <th className="py-2 px-3 text-right font-semibold">المتسابق</th>
                    <th className="py-2 px-3 text-left font-semibold">الزمن الإجمالي</th>
                    <th className="py-2 px-3 text-left font-semibold hidden sm:table-cell">أفضل لفة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {hud.results.map((row) => (
                    <tr
                      key={row.id}
                      className={row.isPlayer ? 'bg-amber-500/15 font-bold text-white' : 'text-slate-200'}
                    >
                      <td className="py-2.5 px-3 font-speed">{row.position}</td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: row.color }}
                          />
                          <span>{row.isPlayer ? `${row.name} (أنت)` : row.name}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-left font-speed" dir="ltr">
                        {formatTime(row.totalTime)}
                      </td>
                      <td className="py-2.5 px-3 text-left font-speed text-slate-300 hidden sm:table-cell" dir="ltr">
                        {formatTime(row.bestLap)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={() => engineRef.current?.startRace()}
                className="flex-1 h-12 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>سباق جديد</span>
              </button>
              <button
                onClick={() => engineRef.current?.returnToMenu()}
                className="flex-1 h-12 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold cursor-pointer"
              >
                القائمة الرئيسية
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
