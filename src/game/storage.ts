import { generateDailyChallenges } from './tracks';
import type {
  GameMode,
  GameSettings,
  LeaderboardEntry,
  PlayerProfile,
  TrackId,
  VehicleCustomization,
  VehicleUpgrades,
} from './types';
import { DEFAULT_UPGRADES, getDefaultCustomization, getVehicleById, VEHICLES } from './vehicles';

const STORAGE_KEY = 'ar_race_x_profile_v2';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'ar',
  graphicsQuality: 'high',
  difficulty: 'medium',
  engineVolume: 0.72,
  sfxVolume: 0.85,
  muted: false,
  touchSensitivity: 1.0,
  cameraShake: true,
  tiltSteering: false,
};

export function createInitialProfile(): PlayerProfile {
  const today = todayKey();
  const starter = VEHICLES[0];
  return {
    version: 2,
    playerName: 'السائق 01',
    credits: 3500,
    xp: 0,
    level: 1,
    selectedCarId: starter.id,
    ownedCars: [starter.id],
    upgrades: {
      [starter.id]: { ...DEFAULT_UPGRADES },
    },
    customizations: {
      [starter.id]: getDefaultCustomization(starter),
    },
    careerStars: {},
    unlockedAchievements: [],
    dailyDate: today,
    dailyChallenges: generateDailyChallenges(today),
    stats: {
      racesCompleted: 0,
      wins: 0,
      totalDriftScore: 0,
      pursuitsEscaped: 0,
      distanceKm: 0,
      maxSpeedKmh: 0,
      carsBought: 0,
    },
    bestTimesMs: {},
    leaderboards: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const base = createInitialProfile();
    const merged: PlayerProfile = {
      ...base,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      upgrades: parsed.upgrades ?? base.upgrades,
      customizations: parsed.customizations ?? base.customizations,
      careerStars: parsed.careerStars ?? {},
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      bestTimesMs: parsed.bestTimesMs ?? {},
      leaderboards: Array.isArray(parsed.leaderboards) ? parsed.leaderboards : [],
      ownedCars: Array.isArray(parsed.ownedCars) && parsed.ownedCars.length > 0 ? parsed.ownedCars : base.ownedCars,
    };
    const today = todayKey();
    if (merged.dailyDate !== today || !Array.isArray(merged.dailyChallenges) || merged.dailyChallenges.length === 0) {
      merged.dailyDate = today;
      merged.dailyChallenges = generateDailyChallenges(today);
    }
    return merged;
  } catch {
    return createInitialProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function getCarUpgrades(profile: PlayerProfile, carId: string): VehicleUpgrades {
  return profile.upgrades[carId] ?? { ...DEFAULT_UPGRADES };
}

export function getCarCustomization(profile: PlayerProfile, carId: string): VehicleCustomization {
  return profile.customizations[carId] ?? getDefaultCustomization(getVehicleById(carId));
}

export function getTotalCareerStars(profile: PlayerProfile): number {
  return Object.values(profile.careerStars).reduce((sum, s) => sum + s, 0);
}

export function recordLeaderboard(
  profile: PlayerProfile,
  trackId: TrackId,
  mode: GameMode,
  vehicleName: string,
  score: number,
): LeaderboardEntry[] {
  const entry: LeaderboardEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playerName: profile.playerName,
    vehicleName,
    trackId,
    mode,
    score,
    date: todayKey(),
  };
  const next = [...profile.leaderboards, entry];
  const higherIsBetter = mode === 'drift' || mode === 'pursuit';
  const sameBucket = next
    .filter((e) => e.trackId === trackId && e.mode === mode)
    .sort((a, b) => (higherIsBetter ? b.score - a.score : a.score - b.score))
    .slice(0, 8);
  const others = next.filter((e) => !(e.trackId === trackId && e.mode === mode));
  return [...others, ...sameBucket];
}

export function xpForNextLevel(level: number): number {
  return 600 + (level - 1) * 450;
}
