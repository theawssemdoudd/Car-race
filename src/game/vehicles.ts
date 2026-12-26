import type {
  BodyKitStyle,
  DecalStyle,
  RimStyle,
  SpoilerStyle,
  UpgradeKey,
  VehicleCustomization,
  VehicleSpec,
  VehicleUpgrades,
} from './types';

export const PAINT_SWATCHES = [
  '#d93829', // Rosso Corsa
  '#0e9ab8', // Oasis Cyan
  '#d99118', // Solar Gold
  '#2563eb', // Cobalt Blue
  '#159665', // British Emerald
  '#e8ecf2', // Pearl White
  '#1f242c', // Obsidian Matte
  '#7c3aed', // Royal Violet
  '#ea580c', // Desert Tangerine
  '#64748b', // Titanium Silver
];

export const RIM_SWATCHES = ['#d0d6e0', '#1e222a', '#d9a441', '#c92f26', '#38bdf8'];

export const RIM_STYLES: RimStyle[] = ['sport', 'classic', 'aero', 'turbine'];
export const SPOILER_STYLES: SpoilerStyle[] = ['none', 'lip', 'gt', 'aero'];
export const BODY_KIT_STYLES: BodyKitStyle[] = ['stock', 'street', 'wide', 'track'];
export const DECAL_STYLES: DecalStyle[] = ['none', 'center', 'dual', 'side'];

export const UPGRADE_KEYS: UpgradeKey[] = [
  'engine',
  'turbo',
  'brakes',
  'suspension',
  'tires',
  'transmission',
];

export const UPGRADE_COSTS = [900, 1900, 3400];

export const VEHICLES: VehicleSpec[] = [
  // Street Class (4)
  {
    id: 'falcon-s1',
    name: { ar: 'صقر الغروب S1', en: 'Falcon S1', fr: 'Faucon S1' },
    vehicleClass: 'street',
    chassis: 'coupe',
    price: 0,
    defaultColors: { body: '#d93829', accent: '#181b22', stripe: '#f5b041' },
    defaultSpoiler: 'lip',
    base: { topSpeedKmh: 242, acceleration: 26.5, handling: 2.38, braking: 40, grip: 1.0, drift: 1.0, weight: 1.0 },
    displayStats: { speed: 62, accel: 60, handling: 68, braking: 64 },
  },
  {
    id: 'oasis-r2',
    name: { ar: 'نجم الواحة R2', en: 'Oasis R2', fr: 'Oasis R2' },
    vehicleClass: 'street',
    chassis: 'rally',
    price: 2200,
    defaultColors: { body: '#0e9ab8', accent: '#121820', stripe: '#e8f7fa' },
    defaultSpoiler: 'gt',
    base: { topSpeedKmh: 246, acceleration: 28.0, handling: 2.52, braking: 42, grip: 1.08, drift: 1.05, weight: 0.96 },
    displayStats: { speed: 65, accel: 66, handling: 76, braking: 68 },
  },
  {
    id: 'dune-runner',
    name: { ar: 'عابر الكثبان', en: 'Dune Runner', fr: 'Dune Runner' },
    vehicleClass: 'street',
    chassis: 'suv',
    price: 3100,
    defaultColors: { body: '#159665', accent: '#141916', stripe: '#d9f5e6' },
    defaultSpoiler: 'none',
    base: { topSpeedKmh: 238, acceleration: 27.2, handling: 2.28, braking: 41, grip: 1.12, drift: 0.92, weight: 1.24 },
    displayStats: { speed: 60, accel: 64, handling: 62, braking: 66 },
  },
  {
    id: 'horizon-coupe',
    name: { ar: 'أفق 240', en: 'Horizon 240', fr: 'Horizon 240' },
    vehicleClass: 'street',
    chassis: 'coupe',
    price: 3800,
    defaultColors: { body: '#e8ecf2', accent: '#181c24', stripe: '#d93829' },
    defaultSpoiler: 'lip',
    base: { topSpeedKmh: 254, acceleration: 28.4, handling: 2.46, braking: 43, grip: 1.04, drift: 1.12, weight: 0.98 },
    displayStats: { speed: 69, accel: 68, handling: 73, braking: 70 },
  },
  // Muscle Class (3)
  {
    id: 'sahara-v8',
    name: { ar: 'صحارى V8', en: 'Sahara V8', fr: 'Sahara V8' },
    vehicleClass: 'muscle',
    chassis: 'muscle',
    price: 4900,
    defaultColors: { body: '#d99118', accent: '#171513', stripe: '#1a1816' },
    defaultSpoiler: 'lip',
    base: { topSpeedKmh: 266, acceleration: 30.2, handling: 2.24, braking: 41, grip: 0.98, drift: 1.22, weight: 1.15 },
    displayStats: { speed: 75, accel: 76, handling: 64, braking: 66 },
  },
  {
    id: 'iron-stallion',
    name: { ar: 'الجواد الحديدي', en: 'Iron Stallion', fr: 'Étalon Noir' },
    vehicleClass: 'muscle',
    chassis: 'muscle',
    price: 6400,
    defaultColors: { body: '#1f242c', accent: '#111318', stripe: '#d93829' },
    defaultSpoiler: 'gt',
    base: { topSpeedKmh: 272, acceleration: 31.4, handling: 2.32, braking: 43, grip: 1.02, drift: 1.25, weight: 1.12 },
    displayStats: { speed: 79, accel: 80, handling: 68, braking: 72 },
  },
  {
    id: 'thunder-gt',
    name: { ar: 'رعد GT', en: 'Thunder GT', fr: 'Tonnerre GT' },
    vehicleClass: 'muscle',
    chassis: 'muscle',
    price: 8200,
    defaultColors: { body: '#ea580c', accent: '#1a1410', stripe: '#fff4d6' },
    defaultSpoiler: 'gt',
    base: { topSpeedKmh: 279, acceleration: 32.5, handling: 2.38, braking: 45, grip: 1.05, drift: 1.2, weight: 1.1 },
    displayStats: { speed: 83, accel: 84, handling: 72, braking: 76 },
  },
  // Sport Class (4)
  {
    id: 'apex-gt3',
    name: { ar: 'أبيكس GT3', en: 'Apex GT3', fr: 'Apex GT3' },
    vehicleClass: 'sport',
    chassis: 'gt',
    price: 9800,
    defaultColors: { body: '#2563eb', accent: '#121620', stripe: '#dce8ff' },
    defaultSpoiler: 'gt',
    base: { topSpeedKmh: 282, acceleration: 32.8, handling: 2.64, braking: 48, grip: 1.14, drift: 1.08, weight: 0.94 },
    displayStats: { speed: 85, accel: 85, handling: 88, braking: 84 },
  },
  {
    id: 'viper-rs',
    name: { ar: 'أفعى RS', en: 'Viper RS', fr: 'Vipère RS' },
    vehicleClass: 'sport',
    chassis: 'gt',
    price: 11800,
    defaultColors: { body: '#159665', accent: '#101815', stripe: '#f5b041' },
    defaultSpoiler: 'aero',
    base: { topSpeedKmh: 288, acceleration: 33.6, handling: 2.68, braking: 49, grip: 1.16, drift: 1.14, weight: 0.92 },
    displayStats: { speed: 88, accel: 88, handling: 90, braking: 86 },
  },
  {
    id: 'mirage-zr',
    name: { ar: 'سراب ZR', en: 'Mirage ZR', fr: 'Mirage ZR' },
    vehicleClass: 'sport',
    chassis: 'rally',
    price: 13500,
    defaultColors: { body: '#7c3aed', accent: '#14111d', stripe: '#e9d5ff' },
    defaultSpoiler: 'gt',
    base: { topSpeedKmh: 290, acceleration: 34.4, handling: 2.74, braking: 50, grip: 1.2, drift: 1.18, weight: 0.9 },
    displayStats: { speed: 89, accel: 91, handling: 92, braking: 88 },
  },
  {
    id: 'coastal-s8',
    name: { ar: 'الساحل S8', en: 'Coastal S8', fr: 'Côte S8' },
    vehicleClass: 'sport',
    chassis: 'coupe',
    price: 15600,
    defaultColors: { body: '#64748b', accent: '#151920', stripe: '#38bdf8' },
    defaultSpoiler: 'lip',
    base: { topSpeedKmh: 295, acceleration: 34.8, handling: 2.7, braking: 51, grip: 1.18, drift: 1.15, weight: 0.92 },
    displayStats: { speed: 91, accel: 92, handling: 90, braking: 90 },
  },
  // Supercar Class (3)
  {
    id: 'solar-x9',
    name: { ar: 'شعاع X9', en: 'Solar X9', fr: 'Solaire X9' },
    vehicleClass: 'supercar',
    chassis: 'hyper',
    price: 21000,
    defaultColors: { body: '#d99118', accent: '#151412', stripe: '#fff4d6' },
    defaultSpoiler: 'aero',
    base: { topSpeedKmh: 308, acceleration: 36.8, handling: 2.8, braking: 53, grip: 1.22, drift: 1.12, weight: 0.88 },
    displayStats: { speed: 95, accel: 95, handling: 94, braking: 93 },
  },
  {
    id: 'valkyrie-r',
    name: { ar: 'العنقاء R', en: 'Phoenix R', fr: 'Phénix R' },
    vehicleClass: 'supercar',
    chassis: 'hyper',
    price: 27500,
    defaultColors: { body: '#d93829', accent: '#111318', stripe: '#ffffff' },
    defaultSpoiler: 'aero',
    base: { topSpeedKmh: 318, acceleration: 38.2, handling: 2.86, braking: 55, grip: 1.25, drift: 1.14, weight: 0.85 },
    displayStats: { speed: 98, accel: 97, handling: 96, braking: 96 },
  },
  {
    id: 'zenith-arx',
    name: { ar: 'زينيث AR-X', en: 'Zenith AR-X', fr: 'Zénith AR-X' },
    vehicleClass: 'supercar',
    chassis: 'hyper',
    price: 36000,
    defaultColors: { body: '#0e9ab8', accent: '#0b0f14', stripe: '#facc15' },
    defaultSpoiler: 'aero',
    base: { topSpeedKmh: 328, acceleration: 40.0, handling: 2.94, braking: 58, grip: 1.28, drift: 1.16, weight: 0.83 },
    displayStats: { speed: 100, accel: 100, handling: 100, braking: 100 },
  },
];

export const DEFAULT_UPGRADES: VehicleUpgrades = {
  engine: 0,
  turbo: 0,
  brakes: 0,
  suspension: 0,
  tires: 0,
  transmission: 0,
};

export function getDefaultCustomization(spec: VehicleSpec): VehicleCustomization {
  return {
    paint: spec.defaultColors.body,
    accent: spec.defaultColors.accent,
    stripe: spec.defaultColors.stripe,
    rimStyle: 'sport',
    rimColor: '#d0d6e0',
    spoiler: spec.defaultSpoiler,
    bodyKit: 'stock',
    decal: 'center',
  };
}

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

export function computeEffectiveStats(spec: VehicleSpec, upg: VehicleUpgrades) {
  const topSpeedKmh = spec.base.topSpeedKmh + upg.engine * 6 + upg.transmission * 4 + upg.turbo * 3;
  const acceleration = spec.base.acceleration + upg.engine * 1.4 + upg.turbo * 1.9 + upg.transmission * 0.9;
  const handling = spec.base.handling + upg.suspension * 0.09 + upg.tires * 0.07;
  const braking = spec.base.braking + upg.brakes * 4.5 + upg.tires * 1.8;
  const grip = spec.base.grip + upg.tires * 0.05 + upg.suspension * 0.03;

  return {
    topSpeedKmh,
    acceleration,
    handling,
    braking,
    grip,
    drift: spec.base.drift,
    weight: spec.base.weight,
    display: {
      speed: Math.min(100, Math.round(spec.displayStats.speed + (upg.engine + upg.transmission) * 2.5 + upg.turbo * 1.5)),
      accel: Math.min(100, Math.round(spec.displayStats.accel + (upg.turbo + upg.engine) * 2.8 + upg.transmission)),
      handling: Math.min(100, Math.round(spec.displayStats.handling + (upg.suspension + upg.tires) * 3)),
      braking: Math.min(100, Math.round(spec.displayStats.braking + upg.brakes * 4 + upg.tires * 1.5)),
    },
  };
}

export const AI_RIVAL_PROFILES = [
  { id: 'ai-1', name: 'طارق المنصور', color: '#2e6de6', accent: '#121620', stripe: '#dce8ff', chassis: 'gt' as const },
  { id: 'ai-2', name: 'ليلى الحربي', color: '#1f9e6b', accent: '#101a16', stripe: '#d7f5e8', chassis: 'coupe' as const },
  { id: 'ai-3', name: 'خالد العتيبي', color: '#e3e7ed', accent: '#181c24', stripe: '#d93829', chassis: 'muscle' as const },
];
