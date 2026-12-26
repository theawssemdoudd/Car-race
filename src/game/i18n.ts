import type {
  BodyKitStyle,
  CameraMode,
  DecalStyle,
  Difficulty,
  GameMode,
  GraphicsQuality,
  Language,
  RimStyle,
  SpoilerStyle,
  TimeOfDay,
  UpgradeKey,
  VehicleClass,
  WeatherType,
} from './types';

export interface Translations {
  dir: 'rtl' | 'ltr';
  brand: string;
  tagline: string;
  startRace: string;
  garage: string;
  career: string;
  settings: string;
  leaderboards: string;
  achievements: string;
  dailyChallenges: string;
  backToMenu: string;
  playAgain: string;
  watchReplay: string;
  exitReplay: string;
  resume: string;
  restart: string;
  paused: string;
  position: string;
  lap: string;
  time: string;
  remaining: string;
  score: string;
  driftPoints: string;
  combo: string;
  nitro: string;
  gear: string;
  damage: string;
  heat: string;
  busting: string;
  escaping: string;
  bustedTitle: string;
  escapedTitle: string;
  wrongWay: string;
  go: string;
  recover: string;
  camera: string;
  credits: string;
  level: string;
  owned: string;
  selected: string;
  select: string;
  buy: string;
  upgrade: string;
  maxed: string;
  insufficientCredits: string;
  upgradesTab: string;
  customizeTab: string;
  vehiclesTab: string;
  paint: string;
  rims: string;
  spoiler: string;
  bodyKit: string;
  decal: string;
  statsSpeed: string;
  statsAccel: string;
  statsHandling: string;
  statsBraking: string;
  dragToRotate: string;
  events: string;
  locked: string;
  starsRequired: string;
  reward: string;
  totalTime: string;
  bestLap: string;
  racer: string;
  newRecord: string;
  winner: string;
  finishedPos: string;
  freeDriveDone: string;
  driftDone: string;
  timeTrialDone: string;
  finishDrive: string;
  languageLabel: string;
  graphicsLabel: string;
  difficultyLabel: string;
  engineVol: string;
  sfxVol: string;
  touchSens: string;
  cameraShake: string;
  tiltSteering: string;
  on: string;
  off: string;
  controlsHint: string;
  creditsTitle: string;
  creditsBody: string;
  close: string;
  noRecords: string;
  gas: string;
  brake: string;
  drift: string;
  modes: Record<GameMode, string>;
  modeDesc: Record<GameMode, string>;
  times: Record<TimeOfDay, string>;
  weathers: Record<WeatherType, string>;
  cameras: Record<CameraMode, string>;
  difficulties: Record<Difficulty, string>;
  graphics: Record<GraphicsQuality, string>;
  classes: Record<VehicleClass, string>;
  upgradeNames: Record<UpgradeKey, string>;
  rimNames: Record<RimStyle, string>;
  spoilerNames: Record<SpoilerStyle, string>;
  kitNames: Record<BodyKitStyle, string>;
  decalNames: Record<DecalStyle, string>;
}

const AR: Translations = {
  dir: 'rtl',
  brand: 'AR-RACE-X',
  tagline: 'بطولة السباق ثلاثي الأبعاد',
  startRace: 'ابدأ السباق',
  garage: 'المرآب',
  career: 'المسيرة',
  settings: 'الإعدادات',
  leaderboards: 'المتصدرون',
  achievements: 'الإنجازات',
  dailyChallenges: 'تحديات اليوم',
  backToMenu: 'القائمة الرئيسية',
  playAgain: 'سباق جديد',
  watchReplay: 'إعادة المشاهدة',
  exitReplay: 'إنهاء الإعادة',
  resume: 'متابعة',
  restart: 'إعادة السباق',
  paused: 'إيقاف مؤقت',
  position: 'الترتيب',
  lap: 'اللفة',
  time: 'الزمن',
  remaining: 'المتبقي',
  score: 'النقاط',
  driftPoints: 'انجراف',
  combo: 'مضاعف',
  nitro: 'نيترو',
  gear: 'غيار',
  damage: 'الهيكل',
  heat: 'المطاردة',
  busting: 'خطر القبض',
  escaping: 'جاري الهروب',
  bustedTitle: 'تم إيقافك!',
  escapedTitle: 'هروب ناجح!',
  wrongWay: 'اتجاه خاطئ — استدر',
  go: 'انطلق!',
  recover: 'استعادة',
  camera: 'الكاميرا',
  credits: 'CR',
  level: 'المستوى',
  owned: 'مملوكة',
  selected: 'محددة',
  select: 'اختيار',
  buy: 'شراء',
  upgrade: 'ترقية',
  maxed: 'الحد الأقصى',
  insufficientCredits: 'رصيد غير كافٍ',
  upgradesTab: 'الترقيات',
  customizeTab: 'التخصيص',
  vehiclesTab: 'السيارات',
  paint: 'الطلاء',
  rims: 'الجنوط',
  spoiler: 'الجناح الخلفي',
  bodyKit: 'الطقم الخارجي',
  decal: 'الخطوط والملصقات',
  statsSpeed: 'السرعة',
  statsAccel: 'التسارع',
  statsHandling: 'التحكم',
  statsBraking: 'الكبح',
  dragToRotate: 'اسحب لتدوير السيارة 360°',
  events: 'بطولات المسيرة',
  locked: 'مغلق',
  starsRequired: 'نجوم مطلوبة',
  reward: 'المكافأة',
  totalTime: 'الزمن الإجمالي',
  bestLap: 'أفضل لفة',
  racer: 'المتسابق',
  newRecord: 'رقم قياسي جديد',
  winner: 'المركز الأول — فوز مستحق!',
  finishedPos: 'أنهيت السباق في المركز',
  freeDriveDone: 'انتهت جولة القيادة الحرة',
  driftDone: 'انتهى تحدي الانجراف',
  timeTrialDone: 'اكتمل سباق الزمن',
  finishDrive: 'إنهاء الجولة',
  languageLabel: 'اللغة',
  graphicsLabel: 'جودة الرسوميات',
  difficultyLabel: 'صعوبة المنافسين',
  engineVol: 'صوت المحرك',
  sfxVol: 'المؤثرات الصوتية',
  touchSens: 'حساسية اللمس',
  cameraShake: 'اهتزاز الكاميرا',
  tiltSteering: 'التوجيه بإمالة الجهاز',
  on: 'تشغيل',
  off: 'إيقاف',
  controlsHint: 'WASD / الأسهم · مسافة للانجراف · Shift نيترو · V استعادة · C كاميرا',
  creditsTitle: 'عن المشروع',
  creditsBody: 'AR-RACE-X — محرك سباق ثلاثي الأبعاد إجرائي مبني بـ Three.js و React و Web Audio مع دعم كامل للعربية والإنجليزية والفرنسية.',
  close: 'إغلاق',
  noRecords: 'لا توجد أرقام مسجلة بعد',
  gas: 'انطلق',
  brake: 'فرامل',
  drift: 'انجراف',
  modes: {
    circuit: 'سباق الحلبة',
    timetrial: 'ضد الزمن',
    drift: 'تحدي الانجراف',
    pursuit: 'مطاردة الشرطة',
    freedrive: 'قيادة حرة',
  },
  modeDesc: {
    circuit: 'منافسة مباشرة مع 3 سائقين عبر عدة لفات',
    timetrial: 'حطم الزمن القياسي بمفردك على المسار',
    drift: 'اجمع أعلى نقاط انجراف خلال 90 ثانية',
    pursuit: 'اهرب من سيارات الشرطة المتصاعدة',
    freedrive: 'تجول بحرية وسط حركة المرور والطقس',
  },
  times: { sunset: 'غروب', day: 'نهار', night: 'ليل', auto: 'تلقائي' },
  weathers: { clear: 'صافٍ', rain: 'مطر', fog: 'ضباب', dust: 'عاصفة رملية' },
  cameras: { chase: 'خلفية', hood: 'أمامية', overview: 'علوية' },
  difficulties: { easy: 'سهل', medium: 'متوسط', hard: 'صعب' },
  graphics: { low: 'منخفضة', medium: 'متوسطة', high: 'عالية' },
  classes: { street: 'شارع', sport: 'رياضية', muscle: 'قوة', supercar: 'خارقة' },
  upgradeNames: {
    engine: 'المحرك',
    turbo: 'التيربو',
    brakes: 'المكابح',
    suspension: 'نظام التعليق',
    tires: 'الإطارات',
    transmission: 'ناقل الحركة',
  },
  rimNames: { sport: 'رياضي', classic: 'كلاسيكي', aero: 'هوائي', turbine: 'توربين' },
  spoilerNames: { none: 'بدون', lip: 'صغير', gt: 'GT', aero: 'هوائي عريض' },
  kitNames: { stock: 'قياسي', street: 'شارع', wide: 'عريض', track: 'حلبة' },
  decalNames: { none: 'بدون', center: 'خط وسط', dual: 'خطان', side: 'جانبي' },
};

const EN: Translations = {
  dir: 'ltr',
  brand: 'AR-RACE-X',
  tagline: '3D Racing Championship',
  startRace: 'Start Race',
  garage: 'Garage',
  career: 'Career',
  settings: 'Settings',
  leaderboards: 'Leaderboards',
  achievements: 'Achievements',
  dailyChallenges: 'Daily Challenges',
  backToMenu: 'Main Menu',
  playAgain: 'Race Again',
  watchReplay: 'Watch Replay',
  exitReplay: 'Exit Replay',
  resume: 'Resume',
  restart: 'Restart',
  paused: 'Paused',
  position: 'POS',
  lap: 'LAP',
  time: 'TIME',
  remaining: 'LEFT',
  score: 'SCORE',
  driftPoints: 'DRIFT',
  combo: 'COMBO',
  nitro: 'NITRO',
  gear: 'GEAR',
  damage: 'BODY',
  heat: 'HEAT',
  busting: 'BUSTING',
  escaping: 'ESCAPING',
  bustedTitle: 'Busted!',
  escapedTitle: 'Pursuit Escaped!',
  wrongWay: 'Wrong Way — Turn Around',
  go: 'GO!',
  recover: 'Recover',
  camera: 'Camera',
  credits: 'CR',
  level: 'LVL',
  owned: 'Owned',
  selected: 'Selected',
  select: 'Select',
  buy: 'Buy',
  upgrade: 'Upgrade',
  maxed: 'MAX',
  insufficientCredits: 'Not enough CR',
  upgradesTab: 'Upgrades',
  customizeTab: 'Customize',
  vehiclesTab: 'Vehicles',
  paint: 'Paint',
  rims: 'Rims',
  spoiler: 'Spoiler',
  bodyKit: 'Body Kit',
  decal: 'Decals',
  statsSpeed: 'Top Speed',
  statsAccel: 'Acceleration',
  statsHandling: 'Handling',
  statsBraking: 'Braking',
  dragToRotate: 'Drag to orbit 360°',
  events: 'Career Events',
  locked: 'Locked',
  starsRequired: 'stars needed',
  reward: 'Reward',
  totalTime: 'Total Time',
  bestLap: 'Best Lap',
  racer: 'Driver',
  newRecord: 'New Record',
  winner: '1st Place — Victory!',
  finishedPos: 'Finished in position',
  freeDriveDone: 'Free Drive Ended',
  driftDone: 'Drift Session Complete',
  timeTrialDone: 'Time Trial Complete',
  finishDrive: 'End Drive',
  languageLabel: 'Language',
  graphicsLabel: 'Graphics Quality',
  difficultyLabel: 'AI Difficulty',
  engineVol: 'Engine Volume',
  sfxVol: 'SFX Volume',
  touchSens: 'Touch Sensitivity',
  cameraShake: 'Camera Shake',
  tiltSteering: 'Tilt Steering',
  on: 'On',
  off: 'Off',
  controlsHint: 'WASD / Arrows · Space Drift · Shift Nitro · V Recover · C Camera',
  creditsTitle: 'About',
  creditsBody: 'AR-RACE-X — Procedural 3D racing engine built with Three.js, React, and Web Audio featuring Arabic, English, and French localization.',
  close: 'Close',
  noRecords: 'No records saved yet',
  gas: 'GAS',
  brake: 'BRAKE',
  drift: 'DRIFT',
  modes: {
    circuit: 'Circuit Race',
    timetrial: 'Time Trial',
    drift: 'Drift Challenge',
    pursuit: 'Police Pursuit',
    freedrive: 'Free Drive',
  },
  modeDesc: {
    circuit: 'Battle 3 smart AI rivals across laps',
    timetrial: 'Beat gold target times solo',
    drift: 'Chain high drift combos in 90 seconds',
    pursuit: 'Evade escalating police interceptors',
    freedrive: 'Cruise openly with traffic & weather',
  },
  times: { sunset: 'Sunset', day: 'Day', night: 'Night', auto: 'Auto' },
  weathers: { clear: 'Clear', rain: 'Rain', fog: 'Fog', dust: 'Dust' },
  cameras: { chase: 'Chase', hood: 'Hood', overview: 'Overhead' },
  difficulties: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
  graphics: { low: 'Low', medium: 'Medium', high: 'High' },
  classes: { street: 'Street', sport: 'Sport', muscle: 'Muscle', supercar: 'Supercar' },
  upgradeNames: {
    engine: 'Engine',
    turbo: 'Turbo',
    brakes: 'Brakes',
    suspension: 'Suspension',
    tires: 'Tires',
    transmission: 'Transmission',
  },
  rimNames: { sport: 'Sport', classic: 'Classic', aero: 'Aero', turbine: 'Turbine' },
  spoilerNames: { none: 'None', lip: 'Lip', gt: 'GT Wing', aero: 'Aero Pro' },
  kitNames: { stock: 'Stock', street: 'Street', wide: 'Widebody', track: 'Track' },
  decalNames: { none: 'None', center: 'Center', dual: 'Dual', side: 'Side' },
};

const FR: Translations = {
  dir: 'ltr',
  brand: 'AR-RACE-X',
  tagline: 'Championnat 3D',
  startRace: 'Lancer la course',
  garage: 'Garage',
  career: 'Carrière',
  settings: 'Paramètres',
  leaderboards: 'Classements',
  achievements: 'Succès',
  dailyChallenges: 'Défis du jour',
  backToMenu: 'Menu principal',
  playAgain: 'Rejouer',
  watchReplay: 'Voir le replay',
  exitReplay: 'Quitter le replay',
  resume: 'Reprendre',
  restart: 'Recommencer',
  paused: 'Pause',
  position: 'POS',
  lap: 'TOUR',
  time: 'TEMPS',
  remaining: 'RESTE',
  score: 'SCORE',
  driftPoints: 'DRIFT',
  combo: 'COMBO',
  nitro: 'NITRO',
  gear: 'RAP.',
  damage: 'ÉTAT',
  heat: 'ALERTE',
  busting: 'ARRESTATION',
  escaping: 'FUITE',
  bustedTitle: 'Arrêté !',
  escapedTitle: 'Évasion réussie !',
  wrongWay: 'Mauvais sens — Demi-tour',
  go: 'PARTEZ !',
  recover: 'Replacer',
  camera: 'Caméra',
  credits: 'CR',
  level: 'NIV',
  owned: 'Possédée',
  selected: 'Active',
  select: 'Choisir',
  buy: 'Acheter',
  upgrade: 'Améliorer',
  maxed: 'MAX',
  insufficientCredits: 'CR insuffisants',
  upgradesTab: 'Moteur',
  customizeTab: 'Style',
  vehiclesTab: 'Voitures',
  paint: 'Peinture',
  rims: 'Jantes',
  spoiler: 'Aileron',
  bodyKit: 'Kit carrosserie',
  decal: 'Bandes',
  statsSpeed: 'Vitesse',
  statsAccel: 'Accélération',
  statsHandling: 'Maniabilité',
  statsBraking: 'Freinage',
  dragToRotate: 'Glisser pour pivoter 360°',
  events: 'Épreuves',
  locked: 'Verrouillé',
  starsRequired: 'étoiles requises',
  reward: 'Prime',
  totalTime: 'Temps total',
  bestLap: 'Meilleur tour',
  racer: 'Pilote',
  newRecord: 'Nouveau record',
  winner: '1re place — Victoire !',
  finishedPos: 'Classé en position',
  freeDriveDone: 'Balade terminée',
  driftDone: 'Défi drift terminé',
  timeTrialDone: 'Contre-la-montre terminé',
  finishDrive: 'Terminer',
  languageLabel: 'Langue',
  graphicsLabel: 'Qualité graphique',
  difficultyLabel: 'Difficulté IA',
  engineVol: 'Volume moteur',
  sfxVol: 'Effets sonores',
  touchSens: 'Sensibilité tactile',
  cameraShake: 'Secousses caméra',
  tiltSteering: 'Inclinaison',
  on: 'Oui',
  off: 'Non',
  controlsHint: 'WASD / Flèches · Espace Drift · Shift Nitro · V Replacer · C Caméra',
  creditsTitle: 'À propos',
  creditsBody: 'AR-RACE-X — Moteur de course 3D procédural avec Three.js, React et Web Audio, localisé en arabe, anglais et français.',
  close: 'Fermer',
  noRecords: 'Aucun record enregistré',
  gas: 'GAZ',
  brake: 'FREIN',
  drift: 'DRIFT',
  modes: {
    circuit: 'Circuit',
    timetrial: 'Contre-la-montre',
    drift: 'Défi Drift',
    pursuit: 'Poursuite',
    freedrive: 'Conduite libre',
  },
  modeDesc: {
    circuit: 'Affrontez 3 rivaux IA sur plusieurs tours',
    timetrial: 'Battez le chrono en solo',
    drift: 'Enchaînez les glissades en 90 s',
    pursuit: 'Sèmez la police en escalade',
    freedrive: 'Roulez librement avec trafic et météo',
  },
  times: { sunset: 'Coucher', day: 'Jour', night: 'Nuit', auto: 'Auto' },
  weathers: { clear: 'Clair', rain: 'Pluie', fog: 'Brouillard', dust: 'Sable' },
  cameras: { chase: 'Arrière', hood: 'Capot', overview: 'Dessus' },
  difficulties: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' },
  graphics: { low: 'Basse', medium: 'Moyenne', high: 'Haute' },
  classes: { street: 'Rue', sport: 'Sport', muscle: 'Muscle', supercar: 'Supercar' },
  upgradeNames: {
    engine: 'Moteur',
    turbo: 'Turbo',
    brakes: 'Freins',
    suspension: 'Suspension',
    tires: 'Pneus',
    transmission: 'Boîte',
  },
  rimNames: { sport: 'Sport', classic: 'Classique', aero: 'Aéro', turbine: 'Turbine' },
  spoilerNames: { none: 'Aucun', lip: 'Discret', gt: 'GT', aero: 'Aéro Pro' },
  kitNames: { stock: 'Origine', street: 'Rue', wide: 'Large', track: 'Piste' },
  decalNames: { none: 'Aucune', center: 'Centrale', dual: 'Double', side: 'Latérale' },
};

export const I18N: Record<Language, Translations> = { ar: AR, en: EN, fr: FR };
