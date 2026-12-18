import { GameSettings, PlayerSkin, SaveState, SkinId } from '../types/game';

export const SAVE_STORAGE_KEY = 'the_12_trials_save_v1';
export const BASE_LIVES = 3;
export const MAX_LIFE_LIMIT = 5;
export const DAILY_REWARD_MS = 24 * 60 * 60 * 1000;

export const SKINS: PlayerSkin[] = [
  {
    id: 'cobalt',
    nameKey: 'skin_cobalt_name',
    descKey: 'skin_cobalt_desc',
    price: 0,
    cloakColor: '#2563eb',
    trimColor: '#d97706',
    scarfColor: '#10b981',
    bodyColor: '#1e293b',
    glowColor: '#60a5fa',
  },
  {
    id: 'crimson',
    nameKey: 'skin_crimson_name',
    descKey: 'skin_crimson_desc',
    price: 60,
    cloakColor: '#dc2626',
    trimColor: '#fbbf24',
    scarfColor: '#fef08a',
    bodyColor: '#292524',
    glowColor: '#f87171',
  },
  {
    id: 'emerald',
    nameKey: 'skin_emerald_name',
    descKey: 'skin_emerald_desc',
    price: 80,
    cloakColor: '#059669',
    trimColor: '#cbd5e1',
    scarfColor: '#a7f3d0',
    bodyColor: '#1e293b',
    glowColor: '#34d399',
  },
  {
    id: 'solar',
    nameKey: 'skin_solar_name',
    descKey: 'skin_solar_desc',
    price: 120,
    cloakColor: '#d97706',
    trimColor: '#fef3c7',
    scarfColor: '#f59e0b',
    bodyColor: '#27272a',
    glowColor: '#fbbf24',
  },
  {
    id: 'mystic',
    nameKey: 'skin_mystic_name',
    descKey: 'skin_mystic_desc',
    price: 160,
    cloakColor: '#4f46e5',
    trimColor: '#e2e8f0',
    scarfColor: '#818cf8',
    bodyColor: '#0f172a',
    glowColor: '#a5b4fc',
  },
];

export const ACHIEVEMENT_DEFS = [
  { id: 'first_clear', titleKey: 'ach_first_clear_title', descKey: 'ach_first_clear_desc' },
  { id: 'five_clears', titleKey: 'ach_five_clears_title', descKey: 'ach_five_clears_desc' },
  { id: 'ten_clears', titleKey: 'ach_ten_clears_title', descKey: 'ach_ten_clears_desc' },
  { id: 'all_twelve', titleKey: 'ach_all_twelve_title', descKey: 'ach_all_twelve_desc' },
  { id: 'coin_collector', titleKey: 'ach_coin_collector_title', descKey: 'ach_coin_collector_desc' },
  { id: 'perfect_run', titleKey: 'ach_perfect_run_title', descKey: 'ach_perfect_run_desc' },
];

export const DEFAULT_SETTINGS: GameSettings = {
  theme: 'dark',
  musicEnabled: true,
  musicVolume: 0.45,
  sfxEnabled: true,
  sfxVolume: 0.65,
  language: 'en',
};

export function createInitialSaveState(): SaveState {
  return {
    profile: null,
    goldCoins: 0,
    entryCoins: 0,
    bonusLives: 0,
    unlockedMission: 1,
    completedMissions: [],
    ownedSkins: ['cobalt'],
    selectedSkin: 'cobalt',
    powerUps: {
      shields: 0,
      swiftBootsCharges: 0,
      coinMagnetCharges: 0,
    },
    settings: { ...DEFAULT_SETTINGS },
    nextDailyRewardAt: Date.now() + DAILY_REWARD_MS,
    achievements: [],
    stats: {
      totalAttempts: 0,
      totalCoinsCollected: 0,
      totalDeaths: 0,
      bestTimes: {},
      missionStars: {},
      perfectRuns: 0,
      totalPlayTimeSeconds: 0,
    },
    challengedContacts: [],
    missionCheckpoints: {},
    optionalActivities: [],
  };
}

export const MISSION_PAR_TIMES: Record<number, number> = {
  1: 75,
  2: 95,
  3: 110,
  4: 115,
  5: 100,
  6: 120,
  7: 135,
  8: 130,
  9: 110,
  10: 145,
  11: 165,
  12: 210,
};

export function calculateMissionStars(
  missionId: number,
  timeTakenSeconds: number,
  livesLost: number
): number {
  let stars = 1; // 1 star for clearing the mission
  const par = MISSION_PAR_TIMES[missionId] ?? 45;
  if (livesLost === 0) stars += 1;
  if (timeTakenSeconds <= par) stars += 1;
  return Math.min(3, stars);
}

export function getMissionStars(state: SaveState, missionId: number): number {
  const isCompleted = state.completedMissions.includes(missionId);
  if (!isCompleted) return 0;
  const stored = state.stats.missionStars?.[missionId];
  if (typeof stored === 'number' && stored >= 1) {
    return Math.min(3, stored);
  }
  const best = state.stats.bestTimes[missionId];
  const par = MISSION_PAR_TIMES[missionId] ?? 45;
  if (best !== undefined && best <= par) return 2;
  return 1;
}

export async function resizeAvatarImage(file: File): Promise<string> {
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!validTypes.includes(file.type.toLowerCase())) {
    throw new Error('INVALID_FORMAT');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_UNAVAILABLE'));
          return;
        }
        // Center-crop square avatar
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        try {
          const webp = canvas.toDataURL('image/webp', 0.85);
          if (webp.startsWith('data:image/webp')) {
            resolve(webp);
          } else {
            resolve(canvas.toDataURL('image/jpeg', 0.85));
          }
        } catch {
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function generatePlayerId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += chars[Math.floor(Math.random() * chars.length)];
    part2 += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TRL-${part1}-${part2}`;
}

export function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialSaveState();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const base = createInitialSaveState();
    return {
      ...base,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      powerUps: { ...base.powerUps, ...(parsed.powerUps ?? {}) },
      stats: {
        ...base.stats,
        ...(parsed.stats ?? {}),
        missionStars: { ...(parsed.stats?.missionStars ?? {}) },
      },
      ownedSkins: Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length > 0
        ? (parsed.ownedSkins as SkinId[])
        : ['cobalt'],
      completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      challengedContacts: Array.isArray(parsed.challengedContacts) ? parsed.challengedContacts : [],
      missionCheckpoints: parsed.missionCheckpoints ?? {},
      optionalActivities: Array.isArray(parsed.optionalActivities) ? parsed.optionalActivities : [],
      bonusLives: Math.max(0, Math.min(MAX_LIFE_LIMIT - BASE_LIVES, Number(parsed.bonusLives ?? 0))),
    };
  } catch {
    return createInitialSaveState();
  }
}

export function persistSaveState(state: SaveState): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function getStartingLives(state: SaveState): number {
  return Math.min(MAX_LIFE_LIMIT, BASE_LIVES + Math.max(0, state.bonusLives));
}

export function evaluateAchievements(state: SaveState): string[] {
  const newlyUnlocked: string[] = [];
  const has = (id: string) => state.achievements.includes(id) || newlyUnlocked.includes(id);

  if (state.completedMissions.length >= 1 && !has('first_clear')) {
    newlyUnlocked.push('first_clear');
  }
  if (state.completedMissions.length >= 5 && !has('five_clears')) {
    newlyUnlocked.push('five_clears');
  }
  if (state.completedMissions.length >= 10 && !has('ten_clears')) {
    newlyUnlocked.push('ten_clears');
  }
  if (state.completedMissions.length >= 12 && !has('all_twelve')) {
    newlyUnlocked.push('all_twelve');
  }
  if (state.stats.totalCoinsCollected >= 100 && !has('coin_collector')) {
    newlyUnlocked.push('coin_collector');
  }
  if (state.stats.perfectRuns >= 1 && !has('perfect_run')) {
    newlyUnlocked.push('perfect_run');
  }
  return newlyUnlocked;
}

export function formatCountdown(msRemaining: number): string {
  const totalSeconds = Math.max(0, Math.floor(msRemaining / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return mins > 0
    ? `${mins}:${String(secs).padStart(2, '0')}.${tenths}s`
    : `${secs}.${tenths}s`;
}
