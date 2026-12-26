export type GamePhase = 'menu' | 'countdown' | 'racing' | 'paused' | 'finished';

export type TrackId = 'desert' | 'mountain';

export type TimeOfDay = 'sunset' | 'night' | 'day';

export type CameraMode = 'chase' | 'hood' | 'overview';

export interface CarPreset {
  id: string;
  name: string;
  color: string;
  accent: string;
  stripe: string;
  topSpeedKmh: number;
  acceleration: number;
  handling: number;
  stats: {
    speed: number;
    accel: number;
    grip: number;
  };
}

export interface TrackConfig {
  id: TrackId;
  name: string;
  subtitle: string;
  roadWidth: number;
  laps: number;
  /** Control points in XZ plane (Y=elevation) for closed CatmullRom spline */
  points: Array<[number, number, number]>;
  boostIndices: number[];
}

export interface MinimapPoint {
  x: number;
  z: number;
}

export interface MinimapRacer {
  id: string;
  x: number;
  z: number;
  angle: number;
  color: string;
  isPlayer: boolean;
}

export interface RaceResultEntry {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  position: number;
  totalTime: number;
  bestLap: number;
  finished: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  speedKmh: number;
  rpmRatio: number; // 0..1
  gear: number; // 1..6
  nitro: number; // 0..1
  isNitroActive: boolean;
  isDrifting: boolean;
  driftScore: number;
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  raceTimeMs: number;
  currentLapMs: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  wrongWay: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  minimapRacers: MinimapRacer[];
  results: RaceResultEntry[];
  newRecord: boolean;
  savedBestRaceMs: number | null;
  savedBestLapMs: number | null;
  webglError: string | null;
}

export interface SavedRecord {
  bestRaceMs: number | null;
  bestLapMs: number | null;
}

export const CAR_PRESETS: CarPreset[] = [
  {
    id: 'falcon-red',
    name: 'صقر الغروب',
    color: '#d93829',
    accent: '#181b22',
    stripe: '#f5b041',
    topSpeedKmh: 268,
    acceleration: 29.5,
    handling: 2.38,
    stats: { speed: 90, accel: 86, grip: 84 },
  },
  {
    id: 'oasis-cyan',
    name: 'نجم الواحة',
    color: '#0e9ab8',
    accent: '#121820',
    stripe: '#e8f7fa',
    topSpeedKmh: 256,
    acceleration: 31.8,
    handling: 2.62,
    stats: { speed: 84, accel: 94, grip: 94 },
  },
  {
    id: 'solar-gold',
    name: 'شعاع الرمال',
    color: '#d99118',
    accent: '#171513',
    stripe: '#fff4d6',
    topSpeedKmh: 278,
    acceleration: 28.0,
    handling: 2.28,
    stats: { speed: 96, accel: 82, grip: 80 },
  },
];

export const AI_DRIVERS = [
  { id: 'ai-1', name: 'طارق المنصور', color: '#2e6de6', accent: '#121620', stripe: '#dce8ff', skill: 0.945 },
  { id: 'ai-2', name: 'ليلى الحربي', color: '#1f9e6b', accent: '#101a16', stripe: '#d7f5e8', skill: 0.91 },
  { id: 'ai-3', name: 'خالد العتيبي', color: '#e3e7ed', accent: '#181c24', stripe: '#d93829', skill: 0.875 },
];

export const TRACK_CONFIGS: Record<TrackId, TrackConfig> = {
  desert: {
    id: 'desert',
    name: 'حلبة الصحراء',
    subtitle: 'منعطفات سريعة ومستقيمات مفتوحة',
    roadWidth: 16.5,
    laps: 3,
    points: [
      [0, 0, 0],
      [0, 0, -95],
      [18, 0.5, -175],
      [95, 1.2, -215],
      [185, 0.6, -185],
      [225, 0, -105],
      [180, 0, -32],
      [115, 0.4, 22],
      [148, 0.8, 108],
      [98, 0.3, 178],
      [14, 0, 160],
      [-28, 0, 92],
      [-10, 0, 42],
    ],
    boostIndices: [14, 48, 92, 134, 172],
  },
  mountain: {
    id: 'mountain',
    name: 'منعطفات الجبل',
    subtitle: 'مسار تقني بتموّجات ومرتفعات',
    roadWidth: 15.0,
    laps: 3,
    points: [
      [0, 0, 0],
      [0, 0, -86],
      [22, 2.5, -155],
      [-15, 6.0, -215],
      [48, 7.5, -268],
      [135, 4.5, -252],
      [188, 1.5, -188],
      [145, 0.5, -122],
      [212, 3.0, -52],
      [196, 5.2, 42],
      [126, 3.5, 118],
      [62, 1.2, 92],
      [18, 0.4, 148],
      [-55, 0, 128],
      [-42, 0, 58],
    ],
    boostIndices: [18, 56, 104, 148, 184],
  },
};

export const TIME_LABELS: Record<TimeOfDay, string> = {
  sunset: 'غروب',
  night: 'ليل',
  day: 'نهار',
};

export const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'خلفية',
  hood: 'أمامية',
  overview: 'علوية',
};
