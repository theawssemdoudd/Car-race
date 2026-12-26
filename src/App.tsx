import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Award,
  Camera,
  ChevronLeft,
  ChevronRight,
  Flag,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  Star,
  Trophy,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { CareerPanel } from './components/CareerPanel';
import { GaragePanel } from './components/GaragePanel';
import { Minimap } from './components/Minimap';
import { SettingsModal } from './components/SettingsModal';
import { SpeedGauge } from './components/SpeedGauge';
import { RacingEngine, type RaceFinishedPayload } from './game/engine';
import { I18N } from './game/i18n';
import {
  getCarCustomization,
  getCarUpgrades,
  getTotalCareerStars,
  loadProfile,
  recordLeaderboard,
  saveProfile,
  xpForNextLevel,
} from './game/storage';
import { ACHIEVEMENTS, CAREER_EVENTS, TRACK_CONFIGS, TRACK_LIST } from './game/tracks';
import type {
  ActiveRaceConfig,
  CareerEvent,
  GameMode,
  GameSettings,
  HudSnapshot,
  MinimapPoint,
  PlayerProfile,
  RewardSummary,
  TimeOfDay,
  TrackId,
  UpgradeKey,
  VehicleCustomization,
  WeatherType,
} from './game/types';
import { getDefaultCustomization, getVehicleById, UPGRADE_COSTS } from './game/vehicles';

function formatTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((totalSec - Math.floor(totalSec)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

const ALL_MODES: GameMode[] = ['circuit', 'timetrial', 'drift', 'pursuit', 'freedrive'];
const ALL_TIMES: TimeOfDay[] = ['sunset', 'day', 'night', 'auto'];
const ALL_WEATHERS: WeatherType[] = ['clear', 'rain', 'fog', 'dust'];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const profileRef = useRef<PlayerProfile>(profile);
  profileRef.current = profile;

  const [activeConfig, setActiveConfig] = useState<ActiveRaceConfig>(() => ({
    trackId: 'desert',
    mode: 'circuit',
    timeOfDay: 'sunset',
    weather: 'clear',
    difficulty: profile.settings.difficulty,
    laps: TRACK_CONFIGS.desert.laps,
    careerEventId: null,
  }));

  const [careerOpen, setCareerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    phase: 'menu',
    mode: 'circuit',
    trackId: 'desert',
    timeOfDay: 'sunset',
    weather: 'clear',
    countdownValue: 3,
    speedKmh: 0,
    rpmRatio: 0,
    gear: 1,
    nitro: 0.7,
    isNitroActive: false,
    isDrifting: false,
    driftScore: 0,
    driftCombo: 1,
    currentDriftChain: 0,
    damage: 0,
    lap: 1,
    totalLaps: 3,
    position: 1,
    totalRacers: 4,
    raceTimeMs: 0,
    timeRemainingMs: 90000,
    currentLapMs: 0,
    bestLapMs: null,
    lastLapMs: null,
    wrongWay: false,
    cameraMode: 'chase',
    muted: profile.settings.muted,
    heatLevel: 0,
    bustProgress: 0,
    escapeProgress: 0,
    pursuitScore: 0,
    busted: false,
    escaped: false,
    policeCount: 0,
    hasReplay: false,
    replayProgress: 0,
    minimapRacers: [],
    results: [],
    newRecord: false,
    rewards: null,
    careerEventId: null,
    webglError: null,
  }));

  const [minimapData, setMinimapData] = useState<{
    path: MinimapPoint[];
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  }>({ path: [], bounds: null });

  const lang = profile.settings.language;
  const t = I18N[lang];

  // Sync HTML direction & language
  useEffect(() => {
    document.documentElement.dir = t.dir;
    document.documentElement.lang = lang;
  }, [lang, t.dir]);

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      profileRef.current = next;
      saveProfile(next);
      return next;
    });
  }, []);

  // Process rewards, stars, achievements, daily challenges, and leaderboards
  const handleRaceComplete = useCallback(
    (payload: RaceFinishedPayload): RewardSummary => {
      const cur = profileRef.current;
      const track = TRACK_CONFIGS[payload.trackId];

      let baseCr = 450;
      let bonusCr = 0;
      let xpEarned = 140;
      let starsEarned = 0;
      let isNewRecord = false;

      if (payload.mode === 'circuit') {
        const posReward = [1400, 950, 650, 420];
        baseCr = posReward[Math.min(3, Math.max(0, payload.position - 1))];
        xpEarned = payload.position === 1 ? 360 : payload.position === 2 ? 250 : 180;
        starsEarned = payload.position === 1 ? 3 : payload.position === 2 ? 2 : 1;
      } else if (payload.mode === 'timetrial') {
        const beaten = payload.raceTimeMs > 0 && payload.raceTimeMs <= track.targetGoldMs;
        baseCr = beaten ? 1500 : 750;
        xpEarned = beaten ? 320 : 200;
        starsEarned = beaten ? 3 : payload.raceTimeMs <= track.targetGoldMs * 1.18 ? 2 : 1;
      } else if (payload.mode === 'drift') {
        baseCr = 500 + Math.round(payload.driftScore * 0.45);
        xpEarned = 160 + Math.round(payload.driftScore * 0.08);
        starsEarned =
          payload.driftScore >= track.targetDriftScore
            ? 3
            : payload.driftScore >= track.targetDriftScore * 0.65
              ? 2
              : payload.driftScore >= 600
                ? 1
                : 0;
      } else if (payload.mode === 'pursuit') {
        if (payload.escaped) {
          baseCr = 1250 + Math.round(payload.pursuitScore * 0.35);
          xpEarned = 340;
          starsEarned = 3;
        } else {
          baseCr = 300 + Math.round(payload.pursuitScore * 0.15);
          xpEarned = 110;
          starsEarned = 0;
        }
      } else {
        baseCr = 250 + Math.round(payload.distanceKm * 120);
        xpEarned = 100 + Math.round(payload.distanceKm * 30);
      }

      const careerEv = payload.careerEventId
        ? CAREER_EVENTS.find((e) => e.id === payload.careerEventId)
        : undefined;
      if (careerEv && starsEarned >= 1) {
        bonusCr += Math.round(careerEv.rewardCr * (starsEarned / 3));
      }

      // Compute stats
      const nextStats = {
        racesCompleted: cur.stats.racesCompleted + 1,
        wins: cur.stats.wins + (payload.mode === 'circuit' && payload.position === 1 ? 1 : 0),
        totalDriftScore: cur.stats.totalDriftScore + payload.driftScore,
        pursuitsEscaped: cur.stats.pursuitsEscaped + (payload.mode === 'pursuit' && payload.escaped ? 1 : 0),
        distanceKm: Number((cur.stats.distanceKm + payload.distanceKm).toFixed(2)),
        maxSpeedKmh: Math.max(cur.stats.maxSpeedKmh, payload.maxSpeedKmh),
        carsBought: cur.stats.carsBought,
      };

      // Best times & Leaderboard
      const recordKey = `${payload.trackId}_${payload.mode}`;
      const nextBestTimes = { ...cur.bestTimesMs };
      let nextLeaderboards = cur.leaderboards;

      if (payload.mode === 'circuit' || payload.mode === 'timetrial') {
        const prevBest = nextBestTimes[recordKey];
        if (payload.raceTimeMs > 0 && (prevBest === undefined || payload.raceTimeMs < prevBest)) {
          nextBestTimes[recordKey] = payload.raceTimeMs;
          isNewRecord = true;
        }
        if (payload.raceTimeMs > 0) {
          nextLeaderboards = recordLeaderboard(
            cur,
            payload.trackId,
            payload.mode,
            payload.vehicleName,
            payload.raceTimeMs,
          );
        }
      } else if (payload.mode === 'drift' && payload.driftScore > 0) {
        const prevBest = nextBestTimes[recordKey];
        if (prevBest === undefined || payload.driftScore > prevBest) {
          nextBestTimes[recordKey] = payload.driftScore;
          isNewRecord = true;
        }
        nextLeaderboards = recordLeaderboard(
          cur,
          payload.trackId,
          payload.mode,
          payload.vehicleName,
          payload.driftScore,
        );
      } else if (payload.mode === 'pursuit' && payload.pursuitScore > 0) {
        const prevBest = nextBestTimes[recordKey];
        if (prevBest === undefined || payload.pursuitScore > prevBest) {
          nextBestTimes[recordKey] = payload.pursuitScore;
          isNewRecord = true;
        }
        nextLeaderboards = recordLeaderboard(
          cur,
          payload.trackId,
          payload.mode,
          payload.vehicleName,
          payload.pursuitScore,
        );
      }

      // Career Stars
      const nextCareerStars = { ...cur.careerStars };
      if (careerEv) {
        nextCareerStars[careerEv.id] = Math.max(nextCareerStars[careerEv.id] ?? 0, starsEarned);
      }
      const totalStars = Object.values(nextCareerStars).reduce((a, b) => a + b, 0);

      // Daily challenges
      const dailyCompleted: string[] = [];
      const nextDaily = cur.dailyChallenges.map((dc) => {
        if (dc.completed) return dc;
        let prog = dc.progress;
        if (dc.mode === 'circuit' && payload.mode === 'circuit' && payload.trackId === dc.trackId && payload.position === 1) {
          prog = dc.target;
        } else if (dc.mode === 'drift' && payload.mode === 'drift' && payload.trackId === dc.trackId) {
          prog = Math.max(prog, payload.driftScore);
        } else if (dc.mode === 'pursuit' && payload.mode === 'pursuit' && payload.trackId === dc.trackId && payload.escaped) {
          prog = dc.target;
        }
        const done = prog >= dc.target;
        if (done) {
          bonusCr += dc.rewardCr;
          dailyCompleted.push(dc.title[cur.settings.language]);
        }
        return { ...dc, progress: prog, completed: done };
      });

      // Achievements check
      const unlocked = new Set(cur.unlockedAchievements);
      const newAchievements: string[] = [];
      const tryUnlock = (id: string, condition: boolean) => {
        if (!condition || unlocked.has(id)) return;
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def) return;
        unlocked.add(id);
        bonusCr += def.rewardCr;
        newAchievements.push(def.title[cur.settings.language]);
      };

      tryUnlock('first-race', nextStats.racesCompleted >= 1);
      tryUnlock('first-win', nextStats.wins >= 1);
      tryUnlock('speed-280', nextStats.maxSpeedKmh >= 280);
      tryUnlock('drift-1500', payload.driftScore >= 1500);
      tryUnlock('drift-3000', payload.driftScore >= 3000);
      tryUnlock('pursuit-escape', nextStats.pursuitsEscaped >= 1);
      tryUnlock('collector-3', cur.ownedCars.length >= 3);
      tryUnlock('collector-6', cur.ownedCars.length >= 6);
      tryUnlock('wins-5', nextStats.wins >= 5);
      tryUnlock('stars-10', totalStars >= 10);
      tryUnlock('rain-winner', payload.weather === 'rain');
      tryUnlock('distance-25', nextStats.distanceKm >= 25);

      const totalCr = baseCr + bonusCr;

      // XP & Level-up
      let nextXp = cur.xp + xpEarned;
      let nextLevel = cur.level;
      while (nextXp >= xpForNextLevel(nextLevel)) {
        nextXp -= xpForNextLevel(nextLevel);
        nextLevel += 1;
      }

      const nextProfile: PlayerProfile = {
        ...cur,
        credits: cur.credits + totalCr,
        xp: nextXp,
        level: nextLevel,
        careerStars: nextCareerStars,
        unlockedAchievements: Array.from(unlocked),
        dailyChallenges: nextDaily,
        stats: nextStats,
        bestTimesMs: nextBestTimes,
        leaderboards: nextLeaderboards,
      };
      profileRef.current = nextProfile;
      setProfile(nextProfile);
      saveProfile(nextProfile);

      return {
        baseCr,
        bonusCr,
        totalCr,
        xpEarned,
        starsEarned,
        newAchievements,
        dailyCompleted,
        isNewRecord,
      };
    },
    [],
  );

  // Initialize Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initProfile = profileRef.current;
    try {
      const engine = new RacingEngine(
        container,
        initProfile.settings,
        initProfile.selectedCarId,
        getCarUpgrades(initProfile, initProfile.selectedCarId),
        getCarCustomization(initProfile, initProfile.selectedCarId),
        {
          trackId: 'desert',
          mode: 'circuit',
          timeOfDay: 'sunset',
          weather: 'clear',
          difficulty: initProfile.settings.difficulty,
          laps: TRACK_CONFIGS.desert.laps,
          careerEventId: null,
        },
        (snapshot) => setHud(snapshot),
        (path, bounds) => setMinimapData({ path, bounds }),
        handleRaceComplete,
      );
      engineRef.current = engine;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'WebGL initialization failed';
      setHud((prev) => ({ ...prev, webglError: message }));
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [handleRaceComplete]);

  // Optional Tilt Steering (DeviceOrientation)
  useEffect(() => {
    if (!profile.settings.tiltSteering) {
      engineRef.current?.setTouchInput({ left: false, right: false });
      return;
    }
    const onOrientation = (ev: DeviceOrientationEvent) => {
      const gamma = ev.gamma ?? 0;
      const threshold = 9 / profile.settings.touchSensitivity;
      engineRef.current?.setTouchInput({
        left: gamma < -threshold,
        right: gamma > threshold,
      });
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [profile.settings.tiltSteering, profile.settings.touchSensitivity]);

  // Sync engine config preview when changing menu selectors
  const handlePreviewPatch = (patch: Partial<ActiveRaceConfig>) => {
    setActiveConfig((prev) => {
      const next = { ...prev, ...patch, careerEventId: null };
      if (patch.trackId) {
        next.laps = TRACK_CONFIGS[patch.trackId].laps;
      }
      engineRef.current?.previewConfig(next);
      return next;
    });
  };

  const handleStartRace = (overrideCfg?: ActiveRaceConfig) => {
    const cfg = overrideCfg ?? {
      ...activeConfig,
      difficulty: profile.settings.difficulty,
    };
    setActiveConfig(cfg);
    setCareerOpen(false);
    setSettingsOpen(false);
    engineRef.current?.startRace(cfg);
  };

  const handleLaunchCareerEvent = (ev: CareerEvent) => {
    handleStartRace({
      trackId: ev.trackId,
      mode: ev.mode,
      timeOfDay: ev.timeOfDay,
      weather: ev.weather,
      difficulty: ev.difficulty,
      laps: ev.laps,
      careerEventId: ev.id,
    });
  };

  const handleSettingsChange = (patch: Partial<GameSettings>) => {
    updateProfile((prev) => {
      const nextSettings = { ...prev.settings, ...patch };
      engineRef.current?.updateSettings(nextSettings);
      return { ...prev, settings: nextSettings };
    });
  };

  const handleSelectCar = (carId: string) => {
    updateProfile((prev) => {
      const upg = getCarUpgrades(prev, carId);
      const cust = getCarCustomization(prev, carId);
      engineRef.current?.updateVehicleSelection(carId, upg, cust);
      return { ...prev, selectedCarId: carId };
    });
  };

  const handleBuyCar = (carId: string) => {
    const spec = getVehicleById(carId);
    updateProfile((prev) => {
      if (prev.ownedCars.includes(carId) || prev.credits < spec.price) return prev;
      const ownedCars = [...prev.ownedCars, carId];
      const cust = getDefaultCustomization(spec);
      const upg = getCarUpgrades(prev, carId);
      engineRef.current?.updateVehicleSelection(carId, upg, cust);
      const unlocked = new Set(prev.unlockedAchievements);
      let bonus = 0;
      if (ownedCars.length >= 3 && !unlocked.has('collector-3')) {
        unlocked.add('collector-3');
        bonus += 1500;
      }
      if (ownedCars.length >= 6 && !unlocked.has('collector-6')) {
        unlocked.add('collector-6');
        bonus += 3000;
      }
      return {
        ...prev,
        credits: prev.credits - spec.price + bonus,
        selectedCarId: carId,
        ownedCars,
        customizations: { ...prev.customizations, [carId]: cust },
        unlockedAchievements: Array.from(unlocked),
        stats: { ...prev.stats, carsBought: prev.stats.carsBought + 1 },
      };
    });
  };

  const handleUpgrade = (carId: string, key: UpgradeKey) => {
    updateProfile((prev) => {
      const curUpg = getCarUpgrades(prev, carId);
      const lvl = curUpg[key] ?? 0;
      if (lvl >= 3) return prev;
      const cost = UPGRADE_COSTS[lvl];
      if (prev.credits < cost) return prev;
      const nextUpg = { ...curUpg, [key]: lvl + 1 };
      const cust = getCarCustomization(prev, carId);
      engineRef.current?.updateVehicleSelection(carId, nextUpg, cust);
      return {
        ...prev,
        credits: prev.credits - cost,
        upgrades: { ...prev.upgrades, [carId]: nextUpg },
      };
    });
  };

  const handleCustomize = (carId: string, patch: Partial<VehicleCustomization>) => {
    updateProfile((prev) => {
      const curCust = getCarCustomization(prev, carId);
      const nextCust = { ...curCust, ...patch };
      const upg = getCarUpgrades(prev, carId);
      engineRef.current?.updateVehicleSelection(carId, upg, nextCust);
      return {
        ...prev,
        customizations: { ...prev.customizations, [carId]: nextCust },
      };
    });
  };

  // Garage drag-to-rotate handlers
  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (hud.phase !== 'garage') return;
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || hud.phase !== 'garage') return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    engineRef.current?.orbitGarage(dx, dy);
  };
  const handleStagePointerUp = () => {
    dragRef.current.active = false;
  };

  const touchBind = (field: 'throttle' | 'brake' | 'left' | 'right' | 'drift' | 'nitro') => ({
    onPointerDown: (e: ReactPointerEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchInput({ [field]: true });
    },
    onPointerUp: () => engineRef.current?.setTouchInput({ [field]: false }),
    onPointerLeave: () => engineRef.current?.setTouchInput({ [field]: false }),
    onPointerCancel: () => engineRef.current?.setTouchInput({ [field]: false }),
  });

  const isRaceActive = hud.phase === 'countdown' || hud.phase === 'racing';
  const totalStars = getTotalCareerStars(profile);
  const selectedCar = getVehicleById(profile.selectedCarId);

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#0b0d12] text-white select-none"
      dir={t.dir}
    >
      {/* 3D WebGL Canvas Mount */}
      <div
        ref={mountRef}
        className={`absolute inset-0 w-full h-full ${hud.phase === 'garage' ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
      />

      {/* WebGL Error Fallback */}
      {hud.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0d12] p-6">
          <div className="hud-surface-strong rounded-2xl max-w-md w-full p-6 text-center flex flex-col gap-3 border border-rose-500/40">
            <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
            <h2 className="text-lg font-bold text-white">WebGL Error</h2>
            <p className="text-xs text-slate-300">{hud.webglError}</p>
          </div>
        </div>
      )}

      {/* MAIN MENU */}
      {hud.phase === 'menu' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-6">
          {/* Top Brand + Profile + Quick Actions */}
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="hud-surface px-4 py-3 rounded-2xl border-s-4 border-amber-500">
              <div className="flex items-center gap-2.5">
                <h1 className="font-speed text-2xl sm:text-4xl font-bold tracking-wider text-white leading-none">
                  {t.brand}
                </h1>
              </div>
              <p className="text-xs text-slate-300 mt-1">{t.tagline}</p>
            </div>

            <div className="pointer-events-auto flex items-center gap-2 flex-wrap">
              <div className="hud-surface min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-xs font-speed tabular-nums">
                <span className="text-amber-400 font-bold">
                  {profile.credits.toLocaleString()} {t.credits}
                </span>
                <span className="w-px h-4 bg-white/15" />
                <span className="text-cyan-300 font-bold">
                  {t.level} {profile.level}
                </span>
                <span className="w-px h-4 bg-white/15" />
                <span className="text-amber-300 flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {totalStars}
                </span>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.enterGarage()}
                className="hud-surface min-h-[44px] px-3.5 rounded-xl hover:bg-white/14 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Wrench className="w-4 h-4 text-amber-400" />
                <span>{t.garage}</span>
              </button>

              <button
                type="button"
                onClick={() => setCareerOpen(true)}
                className="hud-surface min-h-[44px] px-3.5 rounded-xl hover:bg-white/14 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>{t.career}</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="hud-surface min-h-[44px] min-w-[44px] rounded-xl hover:bg-white/14 text-white flex items-center justify-center cursor-pointer"
                aria-label={t.settings}
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Bottom Unified Launch Dock */}
          <div className="pointer-events-auto hud-surface-strong rounded-2xl p-3 sm:p-4 max-w-5xl w-full mx-auto flex flex-col gap-3 border border-white/12">
            {/* Tracks */}
            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {TRACK_LIST.map((tr) => {
                const active = activeConfig.trackId === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => handlePreviewPatch({ trackId: tr.id })}
                    className={`min-h-[46px] px-3.5 rounded-xl border text-start shrink-0 transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-bold leading-tight">
                      {tr.name[lang]}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 hidden sm:block">
                      {tr.subtitle[lang]}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Modes + Environment + Start CTA */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {ALL_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handlePreviewPatch({ mode: m })}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                      activeConfig.mode === m
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-white/7 text-slate-200 hover:bg-white/14'
                    }`}
                  >
                    {t.modes[m]}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
                  {ALL_TIMES.map((tm) => (
                    <button
                      key={tm}
                      type="button"
                      onClick={() => handlePreviewPatch({ timeOfDay: tm })}
                      className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        activeConfig.timeOfDay === tm
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {t.times[tm]}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
                  {ALL_WEATHERS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => handlePreviewPatch({ weather: w })}
                      className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        activeConfig.weather === w
                          ? 'bg-sky-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {t.weathers[w]}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleStartRace()}
                  className="min-h-[48px] px-7 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 cursor-pointer shrink-0"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{t.startRace}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/8">
              <span className="truncate">{t.modeDesc[activeConfig.mode]}</span>
              <span className="hidden md:inline font-medium text-slate-300">
                {selectedCar.name[lang]} · {t.controlsHint}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* GARAGE */}
      {hud.phase === 'garage' && (
        <GaragePanel
          profile={profile}
          language={lang}
          t={t}
          onSelectCar={handleSelectCar}
          onBuyCar={handleBuyCar}
          onUpgrade={handleUpgrade}
          onCustomize={handleCustomize}
          onBack={() => engineRef.current?.returnToMenu()}
          onStartRace={() => handleStartRace()}
        />
      )}

      {/* ACTIVE RACE / COUNTDOWN HUD */}
      {isRaceActive && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4">
          {/* Top HUD */}
          <div className="flex items-start justify-between gap-2">
            {/* Telemetry block */}
            <div className="hud-surface rounded-2xl px-3.5 py-2 flex items-center gap-3 sm:gap-5">
              {hud.mode === 'circuit' && (
                <>
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] text-slate-400">{t.position}</span>
                    <span className="font-speed text-xl sm:text-2xl font-bold text-amber-400 tabular-nums">
                      {hud.position}
                      <span className="text-xs text-slate-400">/{hud.totalRacers}</span>
                    </span>
                  </div>
                  <div className="w-px h-7 bg-white/15" />
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] text-slate-400">{t.lap}</span>
                    <span className="font-speed text-xl sm:text-2xl font-bold text-white tabular-nums">
                      {hud.lap}
                      <span className="text-xs text-slate-400">/{hud.totalLaps}</span>
                    </span>
                  </div>
                  <div className="w-px h-7 bg-white/15" />
                </>
              )}

              {hud.mode === 'timetrial' && (
                <>
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] text-slate-400">{t.lap}</span>
                    <span className="font-speed text-xl sm:text-2xl font-bold text-white tabular-nums">
                      {hud.lap}
                      <span className="text-xs text-slate-400">/{hud.totalLaps}</span>
                    </span>
                  </div>
                  <div className="w-px h-7 bg-white/15" />
                </>
              )}

              {hud.mode === 'drift' && (
                <>
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] text-amber-300">{t.driftPoints}</span>
                    <span className="font-speed text-xl sm:text-2xl font-bold text-amber-400 tabular-nums">
                      {hud.driftScore.toLocaleString()}
                    </span>
                  </div>
                  <div className="w-px h-7 bg-white/15" />
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] text-slate-400">{t.remaining}</span>
                    <span className="font-speed text-lg sm:text-xl font-bold text-white tabular-nums">
                      {formatTime(hud.timeRemainingMs)}
                    </span>
                  </div>
                </>
              )}

              {hud.mode === 'pursuit' && (
                <>
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] text-rose-400">{t.heat}</span>
                    <div className="flex items-center gap-0.5 mt-1">
                      {[1, 2, 3].map((lvl) => (
                        <Flame
                          key={lvl}
                          className={`w-4 h-4 ${
                            hud.heatLevel >= lvl
                              ? 'text-rose-500 fill-rose-500'
                              : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="w-px h-7 bg-white/15" />
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] text-slate-400">{t.score}</span>
                    <span className="font-speed text-lg sm:text-xl font-bold text-amber-400 tabular-nums">
                      {hud.pursuitScore.toLocaleString()}
                    </span>
                  </div>
                </>
              )}

              {(hud.mode === 'circuit' || hud.mode === 'timetrial' || hud.mode === 'freedrive') && (
                <div className="flex flex-col leading-none">
                  <span className="text-[10px] text-slate-400">{t.time}</span>
                  <span className="font-speed text-lg sm:text-xl font-bold text-white tabular-nums">
                    {formatTime(hud.raceTimeMs)}
                  </span>
                </div>
              )}
            </div>

            {/* Action icons */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {hud.mode === 'freedrive' && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.finishCurrentDrive()}
                  className="hud-surface min-h-[42px] px-3 rounded-xl text-xs font-bold text-amber-300 hover:bg-white/14 flex items-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-4 h-4" />
                  <span className="hidden sm:inline">{t.finishDrive}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.recoverPlayer()}
                className="hud-surface min-h-[42px] min-w-[42px] rounded-xl text-slate-200 hover:bg-white/14 flex items-center justify-center cursor-pointer"
                title={t.recover}
                aria-label={t.recover}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.cycleCamera()}
                className="hud-surface min-h-[42px] min-w-[42px] rounded-xl text-slate-200 hover:bg-white/14 flex items-center justify-center cursor-pointer"
                title={t.camera}
                aria-label={t.camera}
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="hud-surface min-h-[42px] min-w-[42px] rounded-xl text-slate-200 hover:bg-white/14 flex items-center justify-center cursor-pointer"
                aria-label="Audio"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setPaused(true)}
                className="hud-surface min-h-[42px] min-w-[42px] rounded-xl text-slate-200 hover:bg-white/14 flex items-center justify-center cursor-pointer"
                aria-label={t.paused}
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Alerts: Countdown / Wrong Way / Active Drift Chain / Pursuit Bars */}
          <div className="flex flex-col items-center justify-center gap-2 my-auto pointer-events-none">
            {hud.phase === 'countdown' && (
              <div className="hud-surface-strong px-8 py-4 rounded-3xl border border-amber-400/50">
                <span className="font-speed text-6xl sm:text-7xl font-bold text-amber-400 tabular-nums">
                  {hud.countdownValue > 0 ? hud.countdownValue : t.go}
                </span>
              </div>
            )}

            {hud.wrongWay && hud.phase === 'racing' && (
              <div className="hud-surface-strong px-5 py-2 rounded-xl border border-rose-500/70 text-rose-400 font-bold text-sm sm:text-base">
                {t.wrongWay}
              </div>
            )}

            {hud.currentDriftChain > 15 && hud.phase === 'racing' && (
              <div className="hud-surface px-4 py-1.5 rounded-xl text-amber-300 font-speed text-lg font-bold tabular-nums">
                +{Math.round(hud.currentDriftChain)} ×{hud.driftCombo}
              </div>
            )}

            {hud.mode === 'pursuit' && hud.phase === 'racing' && (hud.bustProgress > 0.04 || hud.escapeProgress > 0.08) && (
              <div className="hud-surface-strong px-4 py-2.5 rounded-xl w-[230px] flex flex-col gap-1.5 border border-white/15">
                {hud.bustProgress > 0.04 ? (
                  <>
                    <div className="flex justify-between text-[11px] font-bold text-rose-400">
                      <span>{t.busting}</span>
                      <span className="font-speed tabular-nums">
                        {Math.round(hud.bustProgress * 100)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/12 overflow-hidden">
                      <div
                        className="h-full bg-rose-500"
                        style={{ width: `${Math.min(100, hud.bustProgress * 100)}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-[11px] font-bold text-emerald-400">
                      <span>{t.escaping}</span>
                      <span className="font-speed tabular-nums">
                        {Math.round(hud.escapeProgress * 100)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/12 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400"
                        style={{ width: `${Math.min(100, hud.escapeProgress * 100)}%` }}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Bottom HUD: Minimap + Mobile Touch Controls + SpeedGauge */}
          <div className="flex items-end justify-between gap-2">
            {/* Minimap (desktop) + Left Touch Steer (mobile) */}
            <div className="flex flex-col items-start gap-2">
              <div className="hidden sm:block">
                <Minimap
                  path={minimapData.path}
                  bounds={minimapData.bounds}
                  racers={hud.minimapRacers}
                  label={TRACK_CONFIGS[hud.trackId].name[lang]}
                />
              </div>

              {/* Mobile steering pad */}
              <div className="pointer-events-auto flex sm:hidden items-center gap-2" dir="ltr">
                <button
                  type="button"
                  {...touchBind('left')}
                  className="hud-surface w-[58px] h-[58px] rounded-2xl active:bg-amber-500/40 flex items-center justify-center touch-none"
                  aria-label="Left"
                >
                  <ChevronLeft className="w-7 h-7" />
                </button>
                <button
                  type="button"
                  {...touchBind('right')}
                  className="hud-surface w-[58px] h-[58px] rounded-2xl active:bg-amber-500/40 flex items-center justify-center touch-none"
                  aria-label="Right"
                >
                  <ChevronRight className="w-7 h-7" />
                </button>
              </div>
            </div>

            {/* Compact mobile speed readout + minimap */}
            <div className="flex sm:hidden items-end gap-2">
              <div className="hud-surface rounded-xl px-3 py-1.5 text-center leading-tight" dir="ltr">
                <div className="font-speed text-xl font-bold text-white tabular-nums">
                  {String(hud.speedKmh).padStart(3, '0')}
                </div>
                <div className="text-[9px] text-slate-400">KM/H · G{hud.gear}</div>
              </div>
            </div>

            {/* Mobile right pedals */}
            <div className="pointer-events-auto flex sm:hidden flex-col items-end gap-1.5" dir="ltr">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  {...touchBind('drift')}
                  className="hud-surface min-w-[58px] h-[42px] px-2 rounded-xl text-[10px] font-bold text-amber-300 active:bg-amber-500/40 touch-none"
                >
                  {t.drift}
                </button>
                <button
                  type="button"
                  {...touchBind('nitro')}
                  className="hud-surface min-w-[58px] h-[42px] px-2 rounded-xl text-[10px] font-bold text-cyan-300 active:bg-cyan-400/40 flex items-center justify-center gap-1 touch-none"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>N</span>
                </button>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  {...touchBind('brake')}
                  className="hud-surface w-[58px] h-[58px] rounded-2xl text-[11px] font-bold text-rose-300 active:bg-rose-500/40 touch-none"
                >
                  {t.brake}
                </button>
                <button
                  type="button"
                  {...touchBind('throttle')}
                  className="hud-surface w-[66px] h-[58px] rounded-2xl bg-emerald-500/25 border border-emerald-400/50 text-xs font-bold text-emerald-200 active:bg-emerald-500/50 touch-none"
                >
                  {t.gas}
                </button>
              </div>
            </div>

            {/* Desktop SpeedGauge */}
            <div className="hidden sm:block">
              <SpeedGauge
                speedKmh={hud.speedKmh}
                rpmRatio={hud.rpmRatio}
                gear={hud.gear}
                nitro={hud.nitro}
                isNitroActive={hud.isNitroActive}
                isDrifting={hud.isDrifting}
                driftCombo={hud.driftCombo}
                damage={hud.damage}
                t={t}
              />
            </div>
          </div>
        </div>
      )}

      {/* REPLAY HUD */}
      {hud.phase === 'replay' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
          <div className="flex items-center justify-between">
            <div className="hud-surface px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-bold text-amber-300">
              <Video className="w-4 h-4" />
              <span>{t.watchReplay}</span>
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.cycleCamera()}
                className="hud-surface min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{t.cameras[hud.cameraMode]}</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.exitReplay()}
                className="min-h-[42px] px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                {t.exitReplay}
              </button>
            </div>
          </div>

          <div className="hud-surface rounded-xl p-3 max-w-md w-full mx-auto">
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.min(100, Math.round(hud.replayProgress * 100))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
          <div className="hud-surface-strong rounded-2xl p-6 max-w-xs w-full flex flex-col gap-3 text-center border border-white/15">
            <h2 className="text-xl font-bold text-white mb-1">{t.paused}</h2>
            <button
              type="button"
              onClick={() => engineRef.current?.setPaused(false)}
              className="min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
            >
              {t.resume}
            </button>
            <button
              type="button"
              onClick={() => handleStartRace()}
              className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/18 text-white font-semibold cursor-pointer"
            >
              {t.restart}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[44px] rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 font-semibold cursor-pointer"
            >
              {t.settings}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.returnToMenu()}
              className="min-h-[44px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold cursor-pointer"
            >
              {t.backToMenu}
            </button>
          </div>
        </div>
      )}

      {/* RACE FINISHED / RESULTS */}
      {hud.phase === 'finished' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-6 overflow-y-auto">
          <div className="hud-surface-strong rounded-2xl w-full max-w-2xl p-5 sm:p-6 flex flex-col gap-4 border border-white/15">
            <div className="text-center flex flex-col gap-1">
              <div className="text-xs text-amber-300 font-semibold">
                {TRACK_CONFIGS[hud.trackId].name[lang]} · {t.modes[hud.mode]}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                {hud.mode === 'pursuit'
                  ? hud.escaped
                    ? t.escapedTitle
                    : t.bustedTitle
                  : hud.mode === 'drift'
                    ? t.driftDone
                    : hud.mode === 'timetrial'
                      ? t.timeTrialDone
                      : hud.mode === 'freedrive'
                        ? t.freeDriveDone
                        : hud.position === 1
                          ? t.winner
                          : `${t.finishedPos} #${hud.position}`}
              </h2>
              {hud.newRecord && (
                <div className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-400 mt-1">
                  <Star className="w-4 h-4 fill-emerald-400" />
                  <span>{t.newRecord}</span>
                </div>
              )}
            </div>

            {/* Reward summary */}
            {hud.rewards && (
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-white/6 p-3 text-center">
                  <div className="text-[10px] text-slate-400">{t.reward}</div>
                  <div className="font-speed text-xl font-bold text-amber-400 tabular-nums">
                    +{hud.rewards.totalCr.toLocaleString()} {t.credits}
                  </div>
                </div>
                <div className="rounded-xl bg-white/6 p-3 text-center">
                  <div className="text-[10px] text-slate-400">XP</div>
                  <div className="font-speed text-xl font-bold text-cyan-300 tabular-nums">
                    +{hud.rewards.xpEarned}
                  </div>
                </div>
                <div className="rounded-xl bg-white/6 p-3 text-center">
                  <div className="text-[10px] text-slate-400">
                    {hud.mode === 'drift'
                      ? t.driftPoints
                      : hud.mode === 'pursuit'
                        ? t.score
                        : t.totalTime}
                  </div>
                  <div className="font-speed text-lg sm:text-xl font-bold text-white tabular-nums">
                    {hud.mode === 'drift'
                      ? hud.driftScore.toLocaleString()
                      : hud.mode === 'pursuit'
                        ? hud.pursuitScore.toLocaleString()
                        : formatTime(hud.raceTimeMs)}
                  </div>
                </div>
              </div>
            )}

            {/* Stars / Achievements / Daily */}
            {hud.rewards && (hud.rewards.newAchievements.length > 0 || hud.rewards.dailyCompleted.length > 0) && (
              <div className="rounded-xl bg-amber-500/12 border border-amber-400/30 p-3 flex flex-col gap-1 text-xs">
                {hud.rewards.newAchievements.map((name) => (
                  <div key={name} className="flex items-center gap-2 text-amber-200 font-semibold">
                    <Award className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      {t.achievements}: {name}
                    </span>
                  </div>
                ))}
                {hud.rewards.dailyCompleted.map((name) => (
                  <div key={name} className="flex items-center gap-2 text-emerald-300 font-semibold">
                    <Star className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {t.dailyChallenges}: {name}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Podium table for Circuit */}
            {hud.mode === 'circuit' && hud.results.length > 0 && (
              <div className="overflow-x-auto rounded-xl bg-white/4 border border-white/10">
                <table className="w-full text-xs sm:text-sm">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10">
                      <th className="py-2 px-3 text-start">{t.position}</th>
                      <th className="py-2 px-3 text-start">{t.racer}</th>
                      <th className="py-2 px-3 text-end">{t.bestLap}</th>
                      <th className="py-2 px-3 text-end">{t.totalTime}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hud.results.map((r) => (
                      <tr
                        key={r.id}
                        className={`border-b border-white/6 last:border-b-0 ${
                          r.isPlayer ? 'bg-amber-500/14 font-bold text-white' : 'text-slate-300'
                        }`}
                      >
                        <td className="py-2 px-3 font-speed tabular-nums">#{r.position}</td>
                        <td className="py-2 px-3 flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: r.color }}
                          />
                          <span>{r.name}</span>
                        </td>
                        <td className="py-2 px-3 text-end font-speed tabular-nums">
                          {r.bestLap > 0 ? formatTime(r.bestLap) : '--:--'}
                        </td>
                        <td className="py-2 px-3 text-end font-speed tabular-nums">
                          {r.finished ? formatTime(r.totalTime) : '--:--'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {hud.hasReplay && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.startReplay()}
                  className="min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/18 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Video className="w-4 h-4 text-cyan-300" />
                  <span>{t.watchReplay}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleStartRace()}
                className="min-h-[46px] px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.playAgain}</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="min-h-[46px] px-5 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 font-bold text-sm cursor-pointer"
              >
                {t.backToMenu}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAREER PANEL */}
      {careerOpen && (
        <CareerPanel
          profile={profile}
          language={lang}
          t={t}
          onLaunchEvent={handleLaunchCareerEvent}
          onClose={() => setCareerOpen(false)}
        />
      )}

      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <SettingsModal
          settings={profile.settings}
          t={t}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
