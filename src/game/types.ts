export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type ZoneId =
  | 'tropical'
  | 'waterfall'
  | 'temple'
  | 'mystery'
  | 'river';

export interface ZoneConfig {
  id: ZoneId;
  name: string;
  minDistance: number;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  groundTint: number;
  foliageTint: number;
}

export const ZONES: ZoneConfig[] = [
  {
    id: 'tropical',
    name: 'Tropical Green Jungle',
    minDistance: 0,
    skyHex: 0x7bc49e,
    fogHex: 0x7bc49e,
    fogDensity: 0.0115,
    sunHex: 0xfff1c9,
    sunIntensity: 2.3,
    hemiSkyHex: 0xa4e6d2,
    hemiGroundHex: 0x264023,
    groundTint: 0xffffff,
    foliageTint: 0x2d8c42,
  },
  {
    id: 'waterfall',
    name: 'Waterfall Forest',
    minDistance: 250,
    skyHex: 0x6ab8b5,
    fogHex: 0x6ab8b5,
    fogDensity: 0.013,
    sunHex: 0xfff6dc,
    sunIntensity: 2.1,
    hemiSkyHex: 0x99e8e5,
    hemiGroundHex: 0x1d3f3c,
    groundTint: 0xdff5f0,
    foliageTint: 0x1d7d5e,
  },
  {
    id: 'temple',
    name: 'Ancient Temple Ruins',
    minDistance: 550,
    skyHex: 0xb89b6b,
    fogHex: 0xb89b6b,
    fogDensity: 0.0125,
    sunHex: 0xffd591,
    sunIntensity: 2.4,
    hemiSkyHex: 0xf4d8a8,
    hemiGroundHex: 0x453927,
    groundTint: 0xf5e8cf,
    foliageTint: 0x5c7f33,
  },
  {
    id: 'mystery',
    name: 'Dark Mystery Jungle',
    minDistance: 900,
    skyHex: 0x182b3a,
    fogHex: 0x182b3a,
    fogDensity: 0.0155,
    sunHex: 0x8cc8ff,
    sunIntensity: 1.5,
    hemiSkyHex: 0x427099,
    hemiGroundHex: 0x0d1b22,
    groundTint: 0x9eb8cc,
    foliageTint: 0x144d47,
  },
  {
    id: 'river',
    name: 'River Adventure Zone',
    minDistance: 1300,
    skyHex: 0x68b6c7,
    fogHex: 0x68b6c7,
    fogDensity: 0.011,
    sunHex: 0xfff2cc,
    sunIntensity: 2.35,
    hemiSkyHex: 0xaee9f5,
    hemiGroundHex: 0x22434a,
    groundTint: 0xeaf7f7,
    foliageTint: 0x2a884d,
  },
];

export type PowerUpType =
  | 'magnet'
  | 'shield'
  | 'speed'
  | 'multiplier'
  | 'superjump';

export interface ActivePowerUp {
  type: PowerUpType;
  label: string;
  remaining: number;
  duration: number;
}

export type CharacterId = 'ranger' | 'archaeologist' | 'shadow';

export interface ExplorerProfile {
  id: CharacterId;
  name: string;
  title: string;
  cost: number;
  jacketHex: number;
  pantsHex: number;
  hatHex: number;
  accentHex: number;
  skinHex: number;
}

export const EXPLORER_PROFILES: ExplorerProfile[] = [
  {
    id: 'ranger',
    name: 'Kael Vance',
    title: 'Jungle Pathfinder',
    cost: 0,
    jacketHex: 0xb8763e,
    pantsHex: 0x3b4d36,
    hatHex: 0x9e7446,
    accentHex: 0xe6a139,
    skinHex: 0xd99e77,
  },
  {
    id: 'archaeologist',
    name: 'Maya Lin',
    title: 'Relic Hunter',
    cost: 150,
    jacketHex: 0x2f6a5a,
    pantsHex: 0x4f4338,
    hatHex: 0xd4b483,
    accentHex: 0x38bdf8,
    skinHex: 0xe4b58f,
  },
  {
    id: 'shadow',
    name: 'Zara Kade',
    title: 'Night Canopy Scout',
    cost: 400,
    jacketHex: 0x2b3142,
    pantsHex: 0x1c202b,
    hatHex: 0x8f2d38,
    accentHex: 0xf43f5e,
    skinHex: 0x8c5b3e,
  },
];

export type GraphicsQuality = 'auto' | 'high' | 'medium';

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  touchControls: boolean;
  graphicsQuality: GraphicsQuality;
}

export interface SaveData {
  bestScore: number;
  bestDistance: number;
  totalCoins: number;
  selectedCharacter: CharacterId;
  unlockedCharacters: CharacterId[];
  settings: GameSettings;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  runCoins: number;
  diamonds: number;
  speedKmh: number;
  zoneName: string;
  zoneId: ZoneId;
  activePowerUps: ActivePowerUp[];
  shieldActive: boolean;
  bestScore: number;
  totalCoins: number;
  isNewRecord: boolean;
  deathReason: string;
}

export type PlayerAction = 'left' | 'right' | 'jump' | 'slide';

export type ObstacleKind =
  | 'fallen_tree'
  | 'large_rock'
  | 'wooden_barrier'
  | 'river_gap'
  | 'broken_bridge'
  | 'rolling_log'
  | 'snake'
  | 'crocodile'
  | 'tiger'
  | 'eagle';

export type CollectibleKind =
  | 'coin'
  | 'diamond'
  | 'powerup_magnet'
  | 'powerup_shield'
  | 'powerup_speed'
  | 'powerup_multiplier'
  | 'powerup_superjump';
