export type ThemeMode = 'dark' | 'light';
export type Language = 'en' | 'ur';
export type ScreenId =
  | 'home'
  | 'missions'
  | 'play'
  | 'shop'
  | 'settings'
  | 'profile'
  | 'howToPlay';

export type SkinId = 'cobalt' | 'crimson' | 'emerald' | 'solar' | 'mystic';

export interface PlayerSkin {
  id: SkinId;
  nameKey: string;
  descKey: string;
  price: number;
  cloakColor: string;
  trimColor: string;
  scarfColor: string;
  bodyColor: string;
  glowColor: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  createdAt: number;
  avatarDataUrl?: string | null;
}

export interface GameSettings {
  theme: ThemeMode;
  musicEnabled: boolean;
  musicVolume: number; // 0 to 1
  sfxEnabled: boolean;
  sfxVolume: number; // 0 to 1
  language: Language;
}

export interface GameStats {
  totalAttempts: number;
  totalCoinsCollected: number;
  totalDeaths: number;
  bestTimes: Record<number, number>; // missionId -> seconds
  missionStars?: Record<number, number>; // missionId -> 1..3 stars
  perfectRuns: number;
  totalPlayTimeSeconds: number;
}

export interface ActivePowerUps {
  shields: number; // 0..3 one-use shields
  swiftBootsCharges: number; // next-mission speed boost charges
  coinMagnetCharges: number; // next-mission coin magnet charges
}

export interface MissionCheckpointSave {
  stageIndex: number;
  completedSubTargets: string[];
  raceIndex: number;
  px: number;
  pz: number;
  savedAt: number;
}

export interface SaveState {
  profile: PlayerProfile | null;
  goldCoins: number;
  entryCoins: number;
  bonusLives: number; // 0..2 extra lives above base 3, capped at max 5 total
  unlockedMission: number; // 1..12
  completedMissions: number[]; // mission numbers permanently green
  ownedSkins: SkinId[];
  selectedSkin: SkinId;
  powerUps: ActivePowerUps;
  settings: GameSettings;
  nextDailyRewardAt: number; // timestamp ms
  achievements: string[];
  stats: GameStats;
  challengedContacts: string[];
  missionCheckpoints?: Record<number, MissionCheckpointSave>;
  optionalActivities?: string[];
}

export type DifficultyLevel =
  | 'veryEasy'
  | 'easy'
  | 'easyMedium'
  | 'medium'
  | 'mediumHard'
  | 'hard'
  | 'veryHard'
  | 'extremelyHard'
  | 'ultimate';

export type VehicleType =
  | 'sedan'
  | 'sports'
  | 'suv'
  | 'taxi'
  | 'van'
  | 'bus'
  | 'sportbike'
  | 'streetbike';

export type WeatherMode = 'clear' | 'sunset' | 'night' | 'rain';

export type CityDistrict =
  | 'downtown'
  | 'residential'
  | 'shopping'
  | 'park'
  | 'industrial'
  | 'harbor'
  | 'speedway';

export type ObjectiveKind =
  | 'talk'
  | 'pickup'
  | 'deliver'
  | 'reach'
  | 'drive_vehicle'
  | 'puzzle'
  | 'checkpoint_race'
  | 'rescue'
  | 'explore_nodes'
  | 'enter_building';

export type PuzzleKind = 'circuit' | 'passcode' | 'frequency' | 'symbols';

export interface StageTargetPoint {
  id: string;
  x: number;
  z: number;
  y?: number;
  labelKey?: string;
}

export interface MissionStageDef {
  id: string;
  titleKey: string;
  hintKey: string;
  kind: ObjectiveKind;
  x: number;
  z: number;
  y?: number;
  radius?: number;
  npcName?: string;
  npcRole?: string;
  npcColor?: string;
  npcDialogueKey?: string;
  requiredVehicle?: VehicleType;
  puzzleType?: PuzzleKind;
  puzzleCode?: string;
  buildingId?: string;
  targets?: StageTargetPoint[];
  spawnCompanion?: 'dog' | 'citizen';
}

export interface MissionDef {
  id: number;
  nameKey: string;
  descKey: string;
  mechanicSummaryKey: string;
  introKey: string;
  startNameKey: string;
  destinationNameKey: string;
  difficulty: DifficultyLevel;
  district: CityDistrict;
  startPos: { x: number; y: number; z: number };
  finalDestination: { x: number; z: number };
  startYaw: number;
  recommendedVehicle?: VehicleType;
  weather: WeatherMode;
  timeLimitSeconds?: number;
  completionGoldReward: number;
  stages: MissionStageDef[];
}

export interface GoogleContactItem {
  resourceName: string;
  name: string;
  email: string | null;
  photoUrl: string | null;
}

export interface MissionRunResult {
  missionId: number;
  won: boolean;
  coinsEarned: number;
  completionBonusGold: number;
  entryCoinsAwarded: number;
  isFirstCompletion: boolean;
  timeTakenSeconds: number;
  livesRemaining: number;
  livesLost: number;
  newlyUnlockedAchievements: string[];
  failReason?: string;
}
