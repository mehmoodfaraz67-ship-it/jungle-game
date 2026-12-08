import { CharacterId, GameSettings, SaveData } from './types';

const STORAGE_KEY = 'wild_jungle_lost_adventure_save_v1';

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export const DEFAULT_SAVE_DATA: SaveData = {
  bestScore: 0,
  bestDistance: 0,
  totalCoins: 0,
  selectedCharacter: 'ranger',
  unlockedCharacters: ['ranger'],
  settings: {
    soundEnabled: true,
    musicEnabled: true,
    touchControls: isTouchDevice(),
    graphicsQuality: 'auto',
  },
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE_DATA, settings: { ...DEFAULT_SAVE_DATA.settings } };
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const unlocked: CharacterId[] = Array.isArray(parsed.unlockedCharacters)
      ? parsed.unlockedCharacters.filter(
          (id): id is CharacterId =>
            id === 'ranger' || id === 'archaeologist' || id === 'shadow',
        )
      : ['ranger'];
    if (!unlocked.includes('ranger')) unlocked.unshift('ranger');

    const selected: CharacterId =
      parsed.selectedCharacter && unlocked.includes(parsed.selectedCharacter)
        ? parsed.selectedCharacter
        : 'ranger';

    const settings: GameSettings = {
      soundEnabled:
        typeof parsed.settings?.soundEnabled === 'boolean'
          ? parsed.settings.soundEnabled
          : true,
      musicEnabled:
        typeof parsed.settings?.musicEnabled === 'boolean'
          ? parsed.settings.musicEnabled
          : true,
      touchControls:
        typeof parsed.settings?.touchControls === 'boolean'
          ? parsed.settings.touchControls
          : isTouchDevice(),
      graphicsQuality:
        parsed.settings?.graphicsQuality === 'high' ||
        parsed.settings?.graphicsQuality === 'medium' ||
        parsed.settings?.graphicsQuality === 'auto'
          ? parsed.settings.graphicsQuality
          : 'auto',
    };

    return {
      bestScore: typeof parsed.bestScore === 'number' && parsed.bestScore >= 0 ? Math.floor(parsed.bestScore) : 0,
      bestDistance:
        typeof parsed.bestDistance === 'number' && parsed.bestDistance >= 0
          ? Math.floor(parsed.bestDistance)
          : 0,
      totalCoins:
        typeof parsed.totalCoins === 'number' && parsed.totalCoins >= 0
          ? Math.floor(parsed.totalCoins)
          : 0,
      selectedCharacter: selected,
      unlockedCharacters: unlocked,
      settings,
    };
  } catch {
    return { ...DEFAULT_SAVE_DATA, settings: { ...DEFAULT_SAVE_DATA.settings } };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota or storage restriction errors gracefully
  }
}
