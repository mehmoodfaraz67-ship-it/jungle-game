import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { JungleAudioEngine } from './audio';
import { CollectibleSystem } from './models/collectibles';
import { CHUNK_LENGTH, JungleEnvironment, LANE_WIDTH } from './models/environment';
import { ObstaclePool } from './models/obstacles';
import { ExplorerCharacter, PlayerAnimState } from './models/player';
import { createJungleTextures, JungleTextureBundle } from './textures';
import {
  ActivePowerUp,
  CharacterId,
  EXPLORER_PROFILES,
  GamePhase,
  GraphicsQuality,
  HudSnapshot,
  PlayerAction,
  PowerUpType,
  ZONES,
  ZoneConfig,
} from './types';

const POWERUP_DURATIONS: Record<PowerUpType, number> = {
  magnet: 9,
  shield: 12,
  speed: 6,
  multiplier: 10,
  superjump: 10,
};

const POWERUP_LABELS: Record<PowerUpType, string> = {
  magnet: 'Magnet',
  shield: 'Shield',
  speed: 'Speed Boost',
  multiplier: '2x Coins',
  superjump: 'Super Jump',
};

const OBSTACLE_LABELS: Record<string, string> = {
  fallen_tree: 'Tripped over a fallen jungle tree',
  large_rock: 'Crashed into a mossy boulder',
  wooden_barrier: 'Hit a wooden jungle barrier',
  river_gap: 'Fell into a deep river crossing',
  broken_bridge: 'Fell through a broken bridge',
  rolling_log: 'Struck by a rolling timber log',
  snake: 'Bitten by a jungle viper',
  crocodile: 'Ambushed by a river crocodile',
  tiger: 'Caught by a prowling tiger',
  eagle: 'Intercepted by a swooping eagle',
};

// Scratch colors at module scope (zero GC in loop)
const _skyColor = new THREE.Color(ZONES[0].skyHex);
const _targetSkyColor = new THREE.Color();
const _sunColor = new THREE.Color(ZONES[0].sunHex);
const _targetSunColor = new THREE.Color();
const _hemiSkyColor = new THREE.Color(ZONES[0].hemiSkyHex);
const _targetHemiSky = new THREE.Color();
const _hemiGroundColor = new THREE.Color(ZONES[0].hemiGroundHex);
const _targetHemiGround = new THREE.Color();

export interface JungleEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunFinished: (result: {
    score: number;
    distance: number;
    runCoins: number;
    isNewRecord: boolean;
    deathReason: string;
  }) => void;
  onContextLost?: (lost: boolean) => void;
}

export class JungleEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: JungleEngineCallbacks;
  public readonly audio: JungleAudioEngine;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isSoftwareGl: boolean;
  private readonly textures: JungleTextureBundle;
  private readonly environment: JungleEnvironment;
  private readonly obstacles: ObstaclePool;
  private readonly collectibles: CollectibleSystem;
  private readonly player: ExplorerCharacter;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fog: THREE.FogExp2;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  // Game Loop State
  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;
  private hudSyncTimer = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;
  private deathTimer = 0;

  // Gameplay State
  private phase: GamePhase = 'menu';
  private bestScore = 0;
  private totalCoins = 0;
  private isNewRecord = false;
  private deathReason = '';

  private playerLane = 0;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVelY = 0;
  private prevPlayerX = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private slidePending = false;
  private jumpBufferTimer = 0;
  private invulnTimer = 0;
  private isFallingIntoGap = false;

  private baseSpeed = 12.5;
  private currentSpeed = 12.5;
  private distance = 0;
  private score = 0;
  private runCoins = 0;
  private runDiamonds = 0;
  private activeZone: ZoneConfig = ZONES[0];

  private nextObstacleZ = -34;
  private nextCoinClusterZ = -18;
  private powerUpTimers: Record<PowerUpType, number> = {
    magnet: 0,
    shield: 0,
    speed: 0,
    multiplier: 0,
    superjump: 0,
  };

  constructor(
    container: HTMLElement,
    initialCharacter: CharacterId,
    bestScore: number,
    totalCoins: number,
    graphicsQuality: GraphicsQuality,
    callbacks: JungleEngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.bestScore = bestScore;
    this.totalCoins = totalCoins;
    this.audio = new JungleAudioEngine();

    // Detect Software WebGL cleanly
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.applyGraphicsQuality(graphicsQuality);

    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // WebGL context safety listeners
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);

    // Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = _skyColor.clone();
    this.fog = new THREE.FogExp2(ZONES[0].fogHex, ZONES[0].fogDensity);
    this.scene.fog = this.fog;

    // Procedural Studio Environment Reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Camera
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.15, 220);
    this.camera.position.set(0, 4.4, 7.6);

    // Warm Key Sunlight + Cool Canopy Hemisphere Fill
    this.hemiLight = new THREE.HemisphereLight(
      ZONES[0].hemiSkyHex,
      ZONES[0].hemiGroundHex,
      0.85,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(ZONES[0].sunHex, ZONES[0].sunIntensity);
    this.sunLight.position.set(14, 24, 12);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 18;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Procedural Textures & World Systems
    this.textures = createJungleTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.environment = new JungleEnvironment(this.textures, this.isSoftwareGl);
    this.scene.add(this.environment.group);

    this.obstacles = new ObstaclePool(this.textures, this.isSoftwareGl);
    this.scene.add(this.obstacles.group);

    this.collectibles = new CollectibleSystem(this.isSoftwareGl);
    this.scene.add(this.collectibles.group);

    const profile =
      EXPLORER_PROFILES.find((p) => p.id === initialCharacter) ?? EXPLORER_PROFILES[0];
    this.player = new ExplorerCharacter(profile, this.textures.contactShadow, this.isSoftwareGl);
    this.scene.add(this.player.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTimestamp = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost?.(false);
  };

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const maxDpr = quality === 'medium' ? 1.25 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = quality !== 'medium';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  public setCharacter(id: CharacterId): void {
    const profile = EXPLORER_PROFILES.find((p) => p.id === id) ?? EXPLORER_PROFILES[0];
    this.player.applyProfile(profile);
  }

  public syncSavedStats(bestScore: number, totalCoins: number): void {
    this.bestScore = bestScore;
    this.totalCoins = totalCoins;
    this.emitHud();
  }

  public startNewRun(): void {
    this.audio.unlockAndStartAmbient();
    this.audio.setRunState(true);

    this.phase = 'playing';
    this.playerLane = 0;
    this.playerX = 0;
    this.prevPlayerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.playerVelY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.slidePending = false;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 0;
    this.isFallingIntoGap = false;
    this.deathTimer = 0;
    this.hitstopTimer = 0;
    this.cameraShake = 0;

    this.baseSpeed = 12.8;
    this.currentSpeed = 12.8;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.runDiamonds = 0;
    this.isNewRecord = false;
    this.deathReason = '';

    (Object.keys(this.powerUpTimers) as PowerUpType[]).forEach((k) => {
      this.powerUpTimers[k] = 0;
    });

    this.activeZone = ZONES[0];
    this.environment.reset('tropical');
    this.environment.setZoneVisuals(ZONES[0].groundTint, ZONES[0].foliageTint);
    this.obstacles.reset();
    this.collectibles.reset();
    this.player.resetPose();
    this.player.root.position.set(0, 0, 0);

    this.nextObstacleZ = -32;
    this.nextCoinClusterZ = -14;

    // Seed initial collectible trail & first obstacles
    this.collectibles.spawnCoinTrail(-14, 0, 5, 0);
    this.spawnAhead();
    this.emitHud();
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.audio.setRunState(false);
    this.playerLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.slidePending = false;
    this.isFallingIntoGap = false;
    (Object.keys(this.powerUpTimers) as PowerUpType[]).forEach((k) => {
      this.powerUpTimers[k] = 0;
    });
    this.activeZone = ZONES[0];
    this.environment.reset('tropical');
    this.environment.setZoneVisuals(ZONES[0].groundTint, ZONES[0].foliageTint);
    this.obstacles.reset();
    this.collectibles.reset();
    this.player.resetPose();
    this.player.root.position.set(0, 0, 0);
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'playing' && paused) {
      this.phase = 'paused';
      this.audio.setRunState(false);
      this.emitHud();
    } else if (this.phase === 'paused' && !paused) {
      this.phase = 'playing';
      this.audio.setRunState(true);
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  public triggerAction(action: PlayerAction): void {
    if (this.phase !== 'playing' || this.deathTimer > 0 || this.isFallingIntoGap) return;
    this.audio.unlockAndStartAmbient();

    if (action === 'left') {
      if (this.playerLane > -1) {
        this.playerLane--;
        this.audio.playLaneSwitch();
      }
    } else if (action === 'right') {
      if (this.playerLane < 1) {
        this.playerLane++;
        this.audio.playLaneSwitch();
      }
    } else if (action === 'jump') {
      this.jumpBufferTimer = 0.14;
    } else if (action === 'slide') {
      if (!this.isGrounded) {
        // Fast-fall and queue full slide immediately upon landing
        this.playerVelY = Math.min(this.playerVelY, -28);
        this.slidePending = true;
      } else {
        this.slideTimer = 0.78;
        this.audio.playSlide();
        this.collectibles.emitBurst(this.playerX, 0.15, this.playerZ, 0xa88f68, 6);
      }
    }
  }

  private getZoneForDistance(dist: number): ZoneConfig {
    // Cycle smoothly through all 5 zones every 1750m so endless runs stay varied
    const cycleDist = dist % 1750;
    let chosen = ZONES[0];
    for (const z of ZONES) {
      if (cycleDist >= z.minDistance) chosen = z;
    }
    return chosen;
  }

  private spawnAhead(): void {
    // Spawn obstacles safely ahead of player
    while (this.nextObstacleZ > this.playerZ - 125) {
      const difficulty = Math.min(1, this.distance / 1400);
      const spacing = THREE.MathUtils.lerp(24, 15.5, difficulty) + Math.random() * 5;
      this.obstacles.spawnRow(this.nextObstacleZ, this.activeZone.id, difficulty);

      // Spawn coins in an open or arc path near obstacles
      if (Math.random() < 0.72) {
        const coinLane = [-1, 0, 1][Math.floor(Math.random() * 3)];
        const arc = Math.random() < 0.4 ? 1.8 : 0;
        this.collectibles.spawnCoinTrail(this.nextObstacleZ + 5, coinLane, 4 + Math.floor(Math.random() * 3), arc);
      }

      if (Math.random() < 0.24) {
        const dLane = [-1, 0, 1][Math.floor(Math.random() * 3)];
        this.collectibles.spawnDiamond(this.nextObstacleZ - 5, dLane, 1.25);
      }

      if (Math.random() < 0.14) {
        const pLane = [-1, 0, 1][Math.floor(Math.random() * 3)];
        this.collectibles.spawnRandomPowerUp(this.nextObstacleZ - 7, pLane);
      }

      this.nextObstacleZ -= spacing;
    }

    while (this.nextCoinClusterZ > this.playerZ - 95) {
      const lane = [-1, 0, 1][Math.floor(Math.random() * 3)];
      this.collectibles.spawnCoinTrail(this.nextCoinClusterZ, lane, 5, 0);
      this.nextCoinClusterZ -= 22 + Math.random() * 12;
    }
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateScene(dt, now * 0.001);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateScene(dt: number, elapsedSec: number): void {
    // Hitstop freeze frame on heavy shield impact or crash
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.phase === 'menu') {
      // Live 3D Jungle Showcase behind Main Menu
      this.playerZ -= 6.5 * dt;
      this.player.root.position.set(0, 0, this.playerZ);
      this.player.update(dt, 'run', 6.5, 0, 0, {
        shield: false,
        magnet: false,
        speed: false,
        multiplier: false,
        superjump: false,
      });
      this.environment.update(dt, this.playerZ, 6.5, 'tropical');

      const panX = Math.sin(elapsedSec * 0.45) * 2.4;
      this.camera.position.set(panX, 3.6 + Math.sin(elapsedSec * 0.6) * 0.35, this.playerZ + 6.4);
      this.camera.lookAt(0, 1.35, this.playerZ - 5);
      this.sunLight.position.set(this.playerX + 14, 24, this.playerZ + 12);
      this.sunLight.target.position.set(this.playerX, 0, this.playerZ - 8);
      return;
    }

    if (this.phase === 'paused') {
      return;
    }

    if (this.phase === 'gameover') {
      // Gentle settle on gameover
      this.collectibles.update(dt, this.playerX, this.playerY, this.playerZ, false);
      return;
    }

    // --- ACTIVE GAMEPLAY ('playing') ---
    if (this.deathTimer > 0) {
      this.deathTimer -= dt;
      if (this.isFallingIntoGap) {
        this.playerVelY -= 26 * dt;
        this.playerY += this.playerVelY * dt;
        this.player.root.position.set(this.playerX, this.playerY, this.playerZ);
      }
      this.player.update(
        dt,
        this.isFallingIntoGap ? 'fall' : 'death',
        0,
        0,
        Math.max(0, this.playerY),
        { shield: false, magnet: false, speed: false, multiplier: false, superjump: false },
      );
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
      this.updateFollowCamera(dt);
      this.collectibles.update(dt, this.playerX, this.playerY, this.playerZ, false);

      if (this.deathTimer <= 0) {
        this.finishRun();
      }
      return;
    }

    // Power-up timers
    (Object.keys(this.powerUpTimers) as PowerUpType[]).forEach((k) => {
      if (this.powerUpTimers[k] > 0) {
        this.powerUpTimers[k] = Math.max(0, this.powerUpTimers[k] - dt);
      }
    });
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    // Progressive speed ramp
    this.baseSpeed = Math.min(28.5, 12.8 + this.distance * 0.0068);
    const speedBoost = this.powerUpTimers.speed > 0 ? 1.42 : 1.0;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, this.baseSpeed * speedBoost, 6, dt);

    // Advance forward along -Z
    const moveZ = this.currentSpeed * dt;
    this.playerZ -= moveZ;
    this.distance += moveZ;
    this.score += moveZ * (this.powerUpTimers.multiplier > 0 ? 2 : 1);

    // Zone progression & smooth atmospheric color blending
    const newZone = this.getZoneForDistance(this.distance);
    if (newZone.id !== this.activeZone.id) {
      this.activeZone = newZone;
      this.environment.setZoneVisuals(newZone.groundTint, newZone.foliageTint);
    }
    this.blendAtmosphere(dt, this.activeZone);

    // Lateral lane physics
    const targetX = this.playerLane * LANE_WIDTH;
    this.prevPlayerX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 17, dt);
    const laneVelX = (this.playerX - this.prevPlayerX) / dt;

    // Jump buffering & vertical physics
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.jumpBufferTimer > 0 && this.isGrounded) {
      const superJ = this.powerUpTimers.superjump > 0;
      this.playerVelY = superJ ? 16.2 : 12.4;
      this.isGrounded = false;
      this.slideTimer = 0;
      this.slidePending = false;
      this.jumpBufferTimer = 0;
      this.audio.playJump(superJ);
      this.collectibles.emitBurst(this.playerX, 0.15, this.playerZ, superJ ? 0x34d399 : 0x9ca3af, 6);
    }

    if (!this.isGrounded) {
      this.playerVelY -= 32.5 * dt;
      this.playerY += this.playerVelY * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVelY = 0;
        this.isGrounded = true;
        if (this.slidePending) {
          this.slidePending = false;
          this.slideTimer = 0.78;
          this.audio.playSlide();
          this.collectibles.emitBurst(this.playerX, 0.15, this.playerZ, 0xa88f68, 6);
        } else {
          this.audio.playFootstep(this.activeZone.id === 'river');
        }
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    this.player.root.position.set(this.playerX, this.playerY, this.playerZ);

    // Determine player animation state
    let animState: PlayerAnimState = 'run';
    if (!this.isGrounded) {
      animState = this.powerUpTimers.superjump > 0 ? 'superJump' : 'jump';
    } else if (this.slideTimer > 0) {
      animState = 'slide';
    }

    this.player.update(
      dt,
      animState,
      this.currentSpeed,
      laneVelX,
      this.playerY,
      {
        shield: this.powerUpTimers.shield > 0,
        magnet: this.powerUpTimers.magnet > 0,
        speed: this.powerUpTimers.speed > 0,
        multiplier: this.powerUpTimers.multiplier > 0,
        superjump: this.powerUpTimers.superjump > 0,
      },
      () => {
        if (this.isGrounded && this.slideTimer <= 0) {
          this.audio.playFootstep(this.activeZone.id === 'river');
        }
      },
    );

    // Update world chunks, obstacles, collectibles & spawns
    this.environment.update(dt, this.playerZ, this.currentSpeed, this.activeZone.id);
    this.obstacles.update(dt, this.playerZ);
    this.collectibles.update(
      dt,
      this.playerX,
      this.playerY,
      this.playerZ,
      this.powerUpTimers.magnet > 0,
    );
    this.spawnAhead();

    // Check collisions & pickups
    this.checkCollectibles();
    this.checkObstacles();

    // Camera follow + dynamic FOV on Speed Boost
    const targetFov = this.powerUpTimers.speed > 0 ? 72 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    this.updateFollowCamera(dt);

    // Sync HUD at ~15Hz
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.066) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private blendAtmosphere(dt: number, zone: ZoneConfig): void {
    const rate = 1 - Math.exp(-1.6 * dt);
    _targetSkyColor.setHex(zone.skyHex);
    _skyColor.lerp(_targetSkyColor, rate);
    (this.scene.background as THREE.Color).copy(_skyColor);
    this.fog.color.copy(_skyColor);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, zone.fogDensity, rate);

    _targetSunColor.setHex(zone.sunHex);
    _sunColor.lerp(_targetSunColor, rate);
    this.sunLight.color.copy(_sunColor);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, zone.sunIntensity, rate);

    _targetHemiSky.setHex(zone.hemiSkyHex);
    _hemiSkyColor.lerp(_targetHemiSky, rate);
    this.hemiLight.color.copy(_hemiSkyColor);

    _targetHemiGround.setHex(zone.hemiGroundHex);
    _hemiGroundColor.lerp(_targetHemiGround, rate);
    this.hemiLight.groundColor.copy(_hemiGroundColor);
  }

  private updateFollowCamera(dt: number): void {
    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.45 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.45 : 0;

    const targetCamX = this.playerX * 0.62 + shakeX;
    const targetCamY = 4.2 + Math.max(0, this.playerY * 0.45) + shakeY;
    const targetCamZ = this.playerZ + 7.2;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 11, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 10, dt);
    this.camera.position.z = targetCamZ;

    this.camera.lookAt(this.playerX * 0.45, 1.35 + this.playerY * 0.35, this.playerZ - 10);

    // Keep directional sunlight shadow box centered around the player
    this.sunLight.position.set(this.playerX + 14, 24, this.playerZ + 10);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ - 10);
  }

  private checkCollectibles(): void {
    const pMinY = this.playerY;
    const pMaxY = this.playerY + (this.slideTimer > 0 ? 1.05 : 1.85);

    for (const item of this.collectibles.items) {
      if (!item.active) continue;
      if (Math.abs(item.z - this.playerZ) > 1.25) continue;
      if (Math.abs(item.x - this.playerX) > 1.25) continue;
      if (item.y < pMinY - 0.5 || item.y > pMaxY + 0.6) continue;

      item.active = false;
      item.mesh.visible = false;

      const mult = this.powerUpTimers.multiplier > 0 ? 2 : 1;

      if (item.kind === 'coin') {
        this.runCoins += 1 * mult;
        this.score += 10 * mult;
        this.audio.playCoin();
        this.collectibles.emitBurst(item.x, item.y, item.z, 0xfbbf24, 8);
      } else if (item.kind === 'diamond') {
        this.runDiamonds += 1;
        this.runCoins += 5 * mult;
        this.score += 75 * mult;
        this.audio.playDiamond();
        this.collectibles.emitBurst(item.x, item.y, item.z, 0x38bdf8, 14);
      } else {
        const pType = item.kind.replace('powerup_', '') as PowerUpType;
        this.powerUpTimers[pType] = POWERUP_DURATIONS[pType];
        this.score += 50;
        this.audio.playPowerUp(pType);
        const burstHex =
          pType === 'shield'
            ? 0x38bdf8
            : pType === 'magnet'
              ? 0xf43f5e
              : pType === 'speed'
                ? 0xf97316
                : pType === 'multiplier'
                  ? 0xfacc15
                  : 0x34d399;
        this.collectibles.emitBurst(item.x, item.y, item.z, burstHex, 16);
      }
      this.emitHud();
    }
  }

  private checkObstacles(): void {
    if (this.invulnTimer > 0) return;

    const playerHalfW = 0.36;
    const playerHalfD = 0.36;
    const playerMinY = this.playerY;
    const playerMaxY = this.playerY + (this.slideTimer > 0 ? 0.92 : 1.72);

    for (const obs of this.obstacles.items) {
      if (!obs.active) continue;

      const obsX = obs.lane * LANE_WIDTH;
      if (Math.abs(obsX - this.playerX) > obs.width * 0.5 + playerHalfW) continue;
      if (Math.abs(obs.z - this.playerZ) > obs.depth * 0.5 + playerHalfD) continue;

      if (obs.isHazardGap) {
        // River crossing or broken bridge: only safe if jumping cleanly over it
        if (playerMinY < 0.32) {
          if (this.powerUpTimers.shield > 0) {
            this.consumeShield(obs);
            return;
          }
          this.triggerDeath(obs.kind, true);
          return;
        }
        continue;
      }

      // Standard vertical overlap check
      const overlapY = playerMaxY > obs.minY + 0.08 && playerMinY < obs.maxY - 0.08;
      if (!overlapY) continue;

      if (this.powerUpTimers.shield > 0) {
        this.consumeShield(obs);
        return;
      }

      this.triggerDeath(obs.kind, false);
      return;
    }
  }

  private consumeShield(obs: { active: boolean; mesh: THREE.Group; z: number; lane: number }): void {
    this.powerUpTimers.shield = 0;
    this.invulnTimer = 1.0;
    this.hitstopTimer = 0.055;
    this.cameraShake = 0.9;
    obs.active = false;
    obs.mesh.visible = false;
    this.audio.playShieldBreak();
    this.collectibles.emitBurst(obs.lane * LANE_WIDTH, 1.0, obs.z, 0x38bdf8, 22);
    this.emitHud();
  }

  private triggerDeath(kind: string, fellInGap: boolean): void {
    this.isFallingIntoGap = fellInGap;
    this.deathTimer = 0.85;
    this.hitstopTimer = 0.06;
    this.cameraShake = 1.35;
    this.deathReason = OBSTACLE_LABELS[kind] ?? 'Hit a jungle hazard';
    this.audio.playCrash();
    this.audio.setRunState(false);
    this.collectibles.emitBurst(this.playerX, this.playerY + 0.9, this.playerZ, 0xef4444, 18);
  }

  private finishRun(): void {
    this.phase = 'gameover';
    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    this.isNewRecord = finalScore > this.bestScore;
    if (this.isNewRecord) this.bestScore = finalScore;
    this.totalCoins += this.runCoins;

    this.callbacks.onRunFinished({
      score: finalScore,
      distance: finalDist,
      runCoins: this.runCoins,
      isNewRecord: this.isNewRecord,
      deathReason: this.deathReason,
    });
    this.emitHud();
  }

  private emitHud(): void {
    const activePowerUps: ActivePowerUp[] = [];
    (Object.keys(this.powerUpTimers) as PowerUpType[]).forEach((type) => {
      const rem = this.powerUpTimers[type];
      if (rem > 0) {
        activePowerUps.push({
          type,
          label: POWERUP_LABELS[type],
          remaining: rem,
          duration: POWERUP_DURATIONS[type],
        });
      }
    });

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      runCoins: this.runCoins,
      diamonds: this.runDiamonds,
      speedKmh: Math.round(this.currentSpeed * 2.4),
      zoneName: this.activeZone.name,
      zoneId: this.activeZone.id,
      activePowerUps,
      shieldActive: this.powerUpTimers.shield > 0,
      bestScore: this.bestScore,
      totalCoins: this.totalCoins,
      isNewRecord: this.isNewRecord,
      deathReason: this.deathReason,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.audio.dispose();
    this.environment.dispose();
    this.obstacles.dispose();
    this.collectibles.dispose();
    this.textures.dispose();
    this.envRenderTarget?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    void CHUNK_LENGTH;
  }
}
