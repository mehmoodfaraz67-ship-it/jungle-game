import * as THREE from 'three';
import { CollectibleKind, PowerUpType } from '../types';
import { LANE_WIDTH } from './environment';

export interface ActiveCollectible {
  active: boolean;
  kind: CollectibleKind;
  lane: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  phase: number;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

const COIN_POOL_SIZE = 75;
const DIAMOND_POOL_SIZE = 14;
const POWERUP_POOL_SIZE = 8;
const PARTICLE_POOL_SIZE = 90;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class CollectibleSystem {
  public readonly group = new THREE.Group();
  public readonly items: ActiveCollectible[] = [];

  private readonly particles: BurstParticle[] = [];
  private readonly particleMesh: THREE.InstancedMesh;

  private readonly coinMat: THREE.MeshStandardMaterial;
  private readonly diamondMat: THREE.MeshPhysicalMaterial;

  constructor(isSoftwareGl: boolean) {
    this.coinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0x92400e,
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.92,
    });

    this.diamondMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    });

    // Pool Gold Coins
    const coinRimGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.09, 16);
    coinRimGeo.rotateX(Math.PI / 2);
    const coinInnerGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.11, 12);
    coinInnerGeo.rotateX(Math.PI / 2);
    const coinInnerMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      roughness: 0.25,
      metalness: 0.85,
    });

    for (let i = 0; i < COIN_POOL_SIZE; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(coinRimGeo, this.coinMat));
      g.add(new THREE.Mesh(coinInnerGeo, coinInnerMat));
      g.visible = false;
      this.group.add(g);
      this.items.push({
        active: false,
        kind: 'coin',
        lane: 0,
        x: 0,
        y: 1,
        z: 999,
        mesh: g,
        phase: i * 0.35,
      });
    }

    // Pool Diamonds
    const diaGeo = new THREE.OctahedronGeometry(0.38, 0);
    const diaRingGeo = new THREE.TorusGeometry(0.48, 0.025, 6, 18);
    const diaRingMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });

    for (let i = 0; i < DIAMOND_POOL_SIZE; i++) {
      const g = new THREE.Group();
      const gem = new THREE.Mesh(diaGeo, this.diamondMat);
      gem.scale.set(0.85, 1.25, 0.85);
      const ring = new THREE.Mesh(diaRingGeo, diaRingMat);
      ring.rotation.x = Math.PI / 3;
      g.add(gem, ring);
      g.visible = false;
      this.group.add(g);
      this.items.push({
        active: false,
        kind: 'diamond',
        lane: 0,
        x: 0,
        y: 1.1,
        z: 999,
        mesh: g,
        phase: i * 0.5,
      });
    }

    // Pool Power-ups
    const pTypes: { kind: CollectibleKind; color: number }[] = [
      { kind: 'powerup_magnet', color: 0xf43f5e },
      { kind: 'powerup_shield', color: 0x38bdf8 },
      { kind: 'powerup_speed', color: 0xf97316 },
      { kind: 'powerup_multiplier', color: 0xfacc15 },
      { kind: 'powerup_superjump', color: 0x34d399 },
    ];

    for (let i = 0; i < POWERUP_POOL_SIZE; i++) {
      const spec = pTypes[i % pTypes.length];
      const g = this.buildPowerUpMesh(spec.kind, spec.color);
      g.visible = false;
      this.group.add(g);
      this.items.push({
        active: false,
        kind: spec.kind,
        lane: 0,
        x: 0,
        y: 1.2,
        z: 999,
        mesh: g,
        phase: i * 0.7,
      });
    }

    // Pooled InstancedMesh Particle Burst System
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this.group.add(this.particleMesh);

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        color: new THREE.Color(0xfbbf24),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    void isSoftwareGl;
  }

  private buildPowerUpMesh(kind: CollectibleKind, hex: number): THREE.Group {
    const g = new THREE.Group();
    const coreMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.5,
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    if (kind === 'powerup_magnet') {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 16, Math.PI), coreMat);
      arc.rotation.z = Math.PI;
      g.add(arc);
    } else if (kind === 'powerup_shield') {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.26, 0.14, 6), coreMat);
      shield.rotation.x = Math.PI / 2;
      g.add(shield);
    } else if (kind === 'powerup_speed') {
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 5), coreMat);
      bolt.rotation.x = Math.PI / 2;
      g.add(bolt);
    } else if (kind === 'powerup_multiplier') {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
      g.add(star);
    } else {
      // superjump winged boot crystal
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.65, 6), coreMat);
      g.add(arrow);
    }

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 6, 22), ringMat);
    halo.rotation.x = Math.PI / 3;
    g.add(halo);
    return g;
  }

  public reset(): void {
    for (const it of this.items) {
      it.active = false;
      it.mesh.visible = false;
    }
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  public spawnCoinTrail(zStart: number, lane: number, count: number, arcHeight = 0): void {
    let spawned = 0;
    for (const it of this.items) {
      if (it.active || it.kind !== 'coin') continue;
      const frac = count > 1 ? spawned / (count - 1) : 0.5;
      const arcY = arcHeight > 0 ? Math.sin(frac * Math.PI) * arcHeight : 0;
      it.active = true;
      it.lane = lane;
      it.x = lane * LANE_WIDTH;
      it.y = 0.9 + arcY;
      it.z = zStart - spawned * 2.1;
      it.mesh.position.set(it.x, it.y, it.z);
      it.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public spawnDiamond(zPos: number, lane: number, y = 1.15): void {
    const it = this.items.find((c) => !c.active && c.kind === 'diamond');
    if (!it) return;
    it.active = true;
    it.lane = lane;
    it.x = lane * LANE_WIDTH;
    it.y = y;
    it.z = zPos;
    it.mesh.position.set(it.x, it.y, it.z);
    it.mesh.visible = true;
  }

  public spawnRandomPowerUp(zPos: number, lane: number): void {
    const types: PowerUpType[] = ['magnet', 'shield', 'speed', 'multiplier', 'superjump'];
    const chosen = `powerup_${types[Math.floor(Math.random() * types.length)]}` as CollectibleKind;
    const it = this.items.find((c) => !c.active && c.kind === chosen);
    if (!it) return;
    it.active = true;
    it.lane = lane;
    it.x = lane * LANE_WIDTH;
    it.y = 1.2;
    it.z = zPos;
    it.mesh.position.set(it.x, it.y, it.z);
    it.mesh.visible = true;
  }

  public emitBurst(x: number, y: number, z: number, hexColor: number, count = 12): void {
    let emitted = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 4.5;
      p.vx = Math.cos(angle) * spd;
      p.vy = 2.0 + Math.random() * 4.2;
      p.vz = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.25;
      p.color.setHex(hexColor);
      emitted++;
      if (emitted >= count) break;
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    magnetActive: boolean,
  ): void {
    const t = performance.now() * 0.001;

    for (const it of this.items) {
      if (!it.active) continue;

      it.mesh.rotation.y += dt * 3.1;
      const bob = Math.sin(t * 4.2 + it.phase) * 0.12;

      if (magnetActive && (it.kind === 'coin' || it.kind === 'diamond')) {
        const dx = playerX - it.x;
        const dy = playerY + 0.9 - it.y;
        const dz = playerZ - it.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 196) {
          const pull = Math.min(1, dt * 13);
          it.x += dx * pull;
          it.y += dy * pull;
          it.z += dz * pull;
        }
      }

      it.mesh.position.set(it.x, it.y + bob, it.z);

      if (it.z > playerZ + 12) {
        it.active = false;
        it.mesh.visible = false;
      }
    }

    // Update particle bursts
    let needsMatrixUpdate = false;
    let needsColorUpdate = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        needsMatrixUpdate = true;
        continue;
      }

      p.vy -= 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const scale = Math.max(0.01, 1 - p.life / p.maxLife);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
      needsMatrixUpdate = true;
      needsColorUpdate = true;
    }

    if (needsMatrixUpdate) this.particleMesh.instanceMatrix.needsUpdate = true;
    if (needsColorUpdate && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material?.dispose();
      }
    });
  }
}
