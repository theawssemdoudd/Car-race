export type Language = 'ar' | 'en' | 'fr';

export type GamePhase =
  | 'menu'
  | 'garage'
  | 'countdown'
  | 'racing'
  | 'paused'
  | 'finished'
  | 'replay';

export type GameMode = 'circuit' | 'timetrial' | 'drift' | 'pursuit' | 'freedrive';

export type TrackId = 'desert' | 'city' | 'coast' | 'mountain' | 'circuit';

export type TimeOfDay = 'sunset' | 'day' | 'night' | 'auto';

export type WeatherType = 'clear' | 'rain' | 'fog' | 'dust';

export type CameraMode = 'chase' | 'hood' | 'overview';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type VehicleClass = 'street' | 'sport' | 'muscle' | 'supercar';

export type ChassisStyle = 'coupe' | 'muscle' | 'gt' | 'hyper' | 'suv' | 'rally';

export type RimStyle = 'sport' | 'classic' | 'aero' | 'turbine';

export type SpoilerStyle = 'none' | 'lip' | 'gt' | 'aero';

export type BodyKitStyle = 'stock' | 'street' | 'wide' | 'track';

export type DecalStyle = 'none' | 'center' | 'dual' | 'side';

export type UpgradeKey = 'engine' | 'turbo' | 'brakes' | 'suspension' | 'tires' | 'transmission';

export interface VehicleUpgrades {
  engine: number; // 0..3
  turbo: number; // 0..3
  brakes: number; // 0..3
  suspension: number; // 0..3
  tires: number; // 0..3
  transmission: number; // 0..3
}

export interface VehicleCustomization {
  paint: string;
  accent: string;
  stripe: string;
  rimStyle: RimStyle;
  rimColor: string;
  spoiler: SpoilerStyle;
  bodyKit: BodyKitStyle;
  decal: DecalStyle;
}

export interface VehicleSpec {
  id: string;
  name: { ar: string; en: string; fr: string };
  vehicleClass: VehicleClass;
  chassis: ChassisStyle;
  price: number;
  defaultColors: { body: string; accent: string; stripe: string };
  defaultSpoiler: SpoilerStyle;
  base: {
    topSpeedKmh: number;
    acceleration: number;
    handling: number;
    braking: number;
    grip: number;
    drift: number;
    weight: number;
  };
  displayStats: {
    speed: number;
    accel: number;
    handling: number;
    braking: number;
  };
}

export interface TrackConfig {
  id: TrackId;
  name: { ar: string; en: string; fr: string };
  subtitle: { ar: string; en: string; fr: string };
  roadWidth: number;
  laps: number;
  defaultTime: TimeOfDay;
  defaultWeather: WeatherType;
  targetGoldMs: number;
  targetDriftScore: number;
  points: Array<[number, number, number]>;
  boostIndices: number[];
}

export interface CareerEvent {
  id: string;
  index: number;
  title: { ar: string; en: string; fr: string };
  trackId: TrackId;
  mode: GameMode;
  difficulty: Difficulty;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  laps: number;
  rewardCr: number;
  targetValue?: number; // time ms or drift score or pursuit sec
  unlockStarsRequired: number;
}

export interface AchievementDef {
  id: string;
  title: { ar: string; en: string; fr: string };
  desc: { ar: string; en: string; fr: string };
  rewardCr: number;
}

export interface DailyChallenge {
  id: string;
  title: { ar: string; en: string; fr: string };
  mode: GameMode;
  trackId: TrackId;
  target: number;
  progress: number;
  rewardCr: number;
  completed: boolean;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  vehicleName: string;
  trackId: TrackId;
  mode: GameMode;
  score: number; // ms (lower is better for circuit/timetrial) or points (higher for drift/pursuit)
  date: string;
}

export interface GameSettings {
  language: Language;
  graphicsQuality: GraphicsQuality;
  difficulty: Difficulty;
  engineVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  touchSensitivity: number; // 0.6..1.5
  cameraShake: boolean;
  tiltSteering: boolean;
}

export interface PlayerProfile {
  version: number;
  playerName: string;
  credits: number;
  xp: number;
  level: number;
  selectedCarId: string;
  ownedCars: string[];
  upgrades: Record<string, VehicleUpgrades>;
  customizations: Record<string, VehicleCustomization>;
  careerStars: Record<string, number>; // eventId -> 0..3
  unlockedAchievements: string[];
  dailyDate: string;
  dailyChallenges: DailyChallenge[];
  stats: {
    racesCompleted: number;
    wins: number;
    totalDriftScore: number;
    pursuitsEscaped: number;
    distanceKm: number;
    maxSpeedKmh: number;
    carsBought: number;
  };
  bestTimesMs: Record<string, number>;
  leaderboards: LeaderboardEntry[];
  settings: GameSettings;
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
  role: 'player' | 'ai' | 'police' | 'traffic';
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

export interface ReplayFrame {
  t: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  steerAngle: number;
  isNitro: boolean;
  isDrifting: boolean;
}

export interface RewardSummary {
  baseCr: number;
  bonusCr: number;
  totalCr: number;
  xpEarned: number;
  starsEarned: number;
  newAchievements: string[];
  dailyCompleted: string[];
  isNewRecord?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  trackId: TrackId;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  countdownValue: number; // 3, 2, 1, 0
  speedKmh: number;
  rpmRatio: number; // 0..1
  gear: number; // 1..6
  nitro: number; // 0..1
  isNitroActive: boolean;
  isDrifting: boolean;
  driftScore: number;
  driftCombo: number;
  currentDriftChain: number;
  damage: number; // 0..100 (0 = pristine, 100 = wrecked)
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  raceTimeMs: number;
  timeRemainingMs: number; // for drift/pursuit
  currentLapMs: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  wrongWay: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  // Police Pursuit state
  heatLevel: number; // 0..3
  bustProgress: number; // 0..1
  escapeProgress: number; // 0..1
  pursuitScore: number;
  busted: boolean;
  escaped: boolean;
  policeCount: number;
  // Replay state
  hasReplay: boolean;
  replayProgress: number;
  // Results
  minimapRacers: MinimapRacer[];
  results: RaceResultEntry[];
  newRecord: boolean;
  rewards: RewardSummary | null;
  careerEventId: string | null;
  webglError: string | null;
}

export interface ActiveRaceConfig {
  trackId: TrackId;
  mode: GameMode;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  difficulty: Difficulty;
  laps?: number;
  careerEventId?: string | null;
}
