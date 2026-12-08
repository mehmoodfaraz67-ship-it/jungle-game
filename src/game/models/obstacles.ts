import * as THREE from 'three';
import { JungleTextureBundle } from '../textures';
import { ObstacleKind, ZoneId } from '../types';
import { LANE_WIDTH } from './environment';

export interface ActiveObstacle {
  active: boolean;
  kind: ObstacleKind;
  lane: number; // -1, 0, 1
  z: number;
  width: number;
  minY: number;
  maxY: number;
  depth: number;
  isHazardGap: boolean; // river_gap or broken_bridge
  mesh: THREE.Group;
  animParts: {
    rollMesh?: THREE.Object3D;
    jawMesh?: THREE.Object3D;
    tailMesh?: THREE.Object3D;
    wingL?: THREE.Object3D;
    wingR?: THREE.Object3D;
    legFL?: THREE.Object3D;
    legFR?: THREE.Object3D;
    legBL?: THREE.Object3D;
    legBR?: THREE.Object3D;
    snakeSegments?: THREE.Object3D[];
  };
  speedOffset: number; // e.g., rolling log or charging tiger moves toward player
  phase: number;
}

const POOL_SIZE = 40;

export class ObstaclePool {
  public readonly group = new THREE.Group();
  public readonly items: ActiveObstacle[] = [];

  private readonly barkMat: THREE.MeshStandardMaterial;
  private readonly mossMat: THREE.MeshStandardMaterial;
  private readonly rockMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly waterMat: THREE.MeshStandardMaterial;
  private readonly ropeMat: THREE.MeshStandardMaterial;
  private readonly snakeMat: THREE.MeshStandardMaterial;
  private readonly snakeBellyMat: THREE.MeshStandardMaterial;
  private readonly crocMat: THREE.MeshStandardMaterial;
  private readonly tigerMat: THREE.MeshStandardMaterial;
  private readonly tigerStripeMat: THREE.MeshStandardMaterial;
  private readonly eagleMat: THREE.MeshStandardMaterial;

  private readonly isSoftwareGl: boolean;

  constructor(textures: JungleTextureBundle, isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;
    this.barkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.9 });
    this.mossMat = new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.8 });
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x5c625b, roughness: 0.88 });
    this.woodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.78 });
    this.waterMat = new THREE.MeshStandardMaterial({
      map: textures.water,
      color: 0x2cc8d6,
      roughness: 0.16,
      metalness: 0.2,
    });
    this.ropeMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.85 });
    this.snakeMat = new THREE.MeshStandardMaterial({ color: 0x3b8c2a, roughness: 0.45 });
    this.snakeBellyMat = new THREE.MeshStandardMaterial({ color: 0xd9c76c, roughness: 0.5 });
    this.crocMat = new THREE.MeshStandardMaterial({ color: 0x2c4f2a, roughness: 0.65 });
    this.tigerMat = new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.6 });
    this.tigerStripeMat = new THREE.MeshStandardMaterial({ color: 0x1e1814, roughness: 0.7 });
    this.eagleMat = new THREE.MeshStandardMaterial({ color: 0x4e3722, roughness: 0.65 });

    // Pre-allocate balanced pool across all 10 obstacle/animal kinds
    const kinds: ObstacleKind[] = [
      'fallen_tree',
      'large_rock',
      'wooden_barrier',
      'river_gap',
      'broken_bridge',
      'rolling_log',
      'snake',
      'crocodile',
      'tiger',
      'eagle',
    ];

    for (let i = 0; i < POOL_SIZE; i++) {
      const kind = kinds[i % kinds.length];
      const built = this.buildObstacleMesh(kind);
      built.mesh.visible = false;
      this.group.add(built.mesh);
      this.items.push({
        active: false,
        kind,
        lane: 0,
        z: 999,
        width: built.width,
        minY: built.minY,
        maxY: built.maxY,
        depth: built.depth,
        isHazardGap: kind === 'river_gap' || kind === 'broken_bridge',
        mesh: built.mesh,
        animParts: built.animParts,
        speedOffset: built.speedOffset,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private buildObstacleMesh(kind: ObstacleKind): {
    mesh: THREE.Group;
    width: number;
    minY: number;
    maxY: number;
    depth: number;
    speedOffset: number;
    animParts: ActiveObstacle['animParts'];
  } {
    const mesh = new THREE.Group();
    const animParts: ActiveObstacle['animParts'] = {};
    const shadow = !this.isSoftwareGl;

    switch (kind) {
      case 'fallen_tree': {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 2.3, 10), this.barkMat);
        trunk.rotation.z = Math.PI / 2;
        trunk.position.y = 0.44;
        trunk.castShadow = shadow;
        mesh.add(trunk);

        const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.7, 7), this.barkMat);
        stub.position.set(0.55, 0.8, 0.15);
        stub.rotation.z = -0.5;
        mesh.add(stub);

        const mossCap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.45), this.mossMat);
        mossCap.position.set(-0.2, 0.84, 0);
        mesh.add(mossCap);

        return { mesh, width: 1.9, minY: 0, maxY: 0.95, depth: 0.9, speedOffset: 0, animParts };
      }

      case 'large_rock': {
        const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 0), this.rockMat);
        main.position.set(0, 0.68, 0);
        main.scale.set(1.1, 0.88, 0.95);
        main.castShadow = shadow;
        mesh.add(main);

        const side = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), this.rockMat);
        side.position.set(0.65, 0.36, 0.25);
        mesh.add(side);

        const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), this.mossMat);
        moss.position.set(-0.2, 1.15, 0);
        moss.scale.y = 0.35;
        mesh.add(moss);

        return { mesh, width: 1.75, minY: 0, maxY: 1.25, depth: 1.2, speedOffset: 0, animParts };
      }

      case 'wooden_barrier': {
        // High wooden crossbar: slide under (y < 1.1) or jump very high
        [-1.02, 1.02].forEach((px) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.35, 8), this.barkMat);
          post.position.set(px, 1.175, 0);
          post.castShadow = shadow;
          mesh.add(post);

          const lash = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 6, 12), this.ropeMat);
          lash.rotation.x = Math.PI / 2;
          lash.position.set(px, 1.75, 0);
          mesh.add(lash);
        });

        const beam = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.56, 0.32), this.woodMat);
        beam.position.set(0, 1.72, 0);
        beam.castShadow = shadow;
        mesh.add(beam);

        const warningLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.36), this.mossMat);
        warningLeaf.position.set(0, 2.02, 0);
        mesh.add(warningLeaf);

        return { mesh, width: 1.9, minY: 1.32, maxY: 2.35, depth: 0.6, speedOffset: 0, animParts };
      }

      case 'river_gap': {
        const river = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 3.6), this.waterMat);
        river.rotation.x = -Math.PI / 2;
        river.position.y = 0.03;
        mesh.add(river);

        [-1.25, 1.25].forEach((bx) => {
          const bank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 3.6), this.rockMat);
          bank.position.set(bx, 0.1, 0);
          mesh.add(bank);
        });
        return { mesh, width: 2.1, minY: 0, maxY: 0.45, depth: 3.1, speedOffset: 0, animParts };
      }

      case 'broken_bridge': {
        const chasm = new THREE.Mesh(
          new THREE.PlaneGeometry(2.5, 3.4),
          new THREE.MeshBasicMaterial({ color: 0x0b1f24 }),
        );
        chasm.rotation.x = -Math.PI / 2;
        chasm.position.y = 0.025;
        mesh.add(chasm);

        [-1.4, 1.4].forEach((pz, idx) => {
          const brokenPlank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.55), this.woodMat);
          brokenPlank.position.set(0, 0.12, pz);
          brokenPlank.rotation.x = idx === 0 ? 0.28 : -0.28;
          mesh.add(brokenPlank);
        });
        return { mesh, width: 2.0, minY: 0, maxY: 0.55, depth: 2.9, speedOffset: 0, animParts };
      }

      case 'rolling_log': {
        const logGroup = new THREE.Group();
        logGroup.position.y = 0.5;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.05, 12), this.barkMat);
        cyl.rotation.z = Math.PI / 2;
        cyl.castShadow = shadow;
        logGroup.add(cyl);

        for (let k = 0; k < 4; k++) {
          const knot = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.18), this.mossMat);
          const a = (k / 4) * Math.PI * 2;
          knot.position.set((k - 1.5) * 0.42, Math.cos(a) * 0.48, Math.sin(a) * 0.48);
          knot.rotation.x = a;
          logGroup.add(knot);
        }
        mesh.add(logGroup);
        animParts.rollMesh = logGroup;

        return { mesh, width: 1.85, minY: 0, maxY: 0.98, depth: 0.95, speedOffset: 3.4, animParts };
      }

      case 'snake': {
        const segs: THREE.Object3D[] = [];
        for (let i = 0; i < 6; i++) {
          const r = 0.16 - i * 0.018;
          const seg = new THREE.Mesh(
            new THREE.SphereGeometry(r, 8, 8),
            i % 2 === 0 ? this.snakeMat : this.snakeBellyMat,
          );
          seg.position.set((i - 2.5) * 0.28, 0.18 + (i === 0 ? 0.22 : 0), 0);
          seg.castShadow = shadow;
          mesh.add(seg);
          segs.push(seg);
        }
        const fangs = new THREE.Mesh(
          new THREE.ConeGeometry(0.05, 0.14, 5),
          new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
        );
        fangs.position.set(-0.72, 0.34, 0.1);
        fangs.rotation.x = Math.PI;
        segs[0].add(fangs);
        animParts.snakeSegments = segs;

        return { mesh, width: 1.7, minY: 0, maxY: 0.65, depth: 0.8, speedOffset: 0, animParts };
      }

      case 'crocodile': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 1.65), this.crocMat);
        body.position.y = 0.24;
        body.castShadow = shadow;
        mesh.add(body);

        const snout = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.72), this.crocMat);
        snout.position.set(0, 0.28, 1.05);
        mesh.add(snout);

        const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.68), this.crocMat);
        jaw.position.set(0, 0.15, 1.02);
        mesh.add(jaw);
        animParts.jawMesh = jaw;

        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.1, 6), this.crocMat);
        tail.rotation.x = -Math.PI / 2;
        tail.position.set(0, 0.2, -1.32);
        mesh.add(tail);
        animParts.tailMesh = tail;

        for (let r = 0; r < 4; r++) {
          const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), this.mossMat);
          ridge.position.set(0, 0.44, -0.55 + r * 0.38);
          mesh.add(ridge);
        }

        return { mesh, width: 1.25, minY: 0, maxY: 0.62, depth: 2.1, speedOffset: 0, animParts };
      }

      case 'tiger': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 1.45), this.tigerMat);
        body.position.set(0, 0.72, 0);
        body.castShadow = shadow;
        mesh.add(body);

        for (let s = 0; s < 4; s++) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.12), this.tigerStripeMat);
          stripe.position.set(0, 0.76, -0.45 + s * 0.3);
          mesh.add(stripe);
        }

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.48), this.tigerMat);
        head.position.set(0, 0.92, 0.85);
        head.castShadow = shadow;
        mesh.add(head);

        const makeLeg = (lx: number, lz: number) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.62, 7), this.tigerMat);
          leg.position.set(lx, 0.31, lz);
          mesh.add(leg);
          return leg;
        };
        animParts.legFL = makeLeg(-0.22, 0.52);
        animParts.legFR = makeLeg(0.22, 0.52);
        animParts.legBL = makeLeg(-0.22, -0.52);
        animParts.legBR = makeLeg(0.22, -0.52);

        const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.8, 6), this.tigerMat);
        tail.position.set(0, 0.88, -0.95);
        tail.rotation.x = -0.8;
        mesh.add(tail);
        animParts.tailMesh = tail;

        return { mesh, width: 1.15, minY: 0, maxY: 1.18, depth: 1.7, speedOffset: 2.2, animParts };
      }

      case 'eagle': {
        // Swooping eagle at head height -> SLIDE under or DODGE
        const eagleGroup = new THREE.Group();
        eagleGroup.position.y = 1.72;

        const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 8), this.eagleMat);
        body.rotation.x = -Math.PI / 2;
        body.castShadow = shadow;
        eagleGroup.add(body);

        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.5 }),
        );
        head.position.set(0, 0.08, 0.48);
        eagleGroup.add(head);

        const beak = new THREE.Mesh(
          new THREE.ConeGeometry(0.06, 0.18, 5),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
        );
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 0.05, 0.65);
        eagleGroup.add(beak);

        const wLGeo = new THREE.BoxGeometry(1.05, 0.05, 0.42);
        wLGeo.translate(-0.52, 0, 0);
        const wingL = new THREE.Mesh(wLGeo, this.eagleMat);
        eagleGroup.add(wingL);

        const wRGeo = new THREE.BoxGeometry(1.05, 0.05, 0.42);
        wRGeo.translate(0.52, 0, 0);
        const wingR = new THREE.Mesh(wRGeo, this.eagleMat);
        eagleGroup.add(wingR);

        mesh.add(eagleGroup);
        animParts.wingL = wingL;
        animParts.wingR = wingR;

        return { mesh, width: 1.85, minY: 1.3, maxY: 2.25, depth: 0.9, speedOffset: 4.0, animParts };
      }
    }
  }

  public reset(): void {
    for (const item of this.items) {
      item.active = false;
      item.mesh.visible = false;
    }
  }

  public spawnRow(zPos: number, zoneId: ZoneId, difficulty: number): void {
    // Choose 1 or 2 lanes to occupy; ALWAYS leave at least 1 safe lane or passable slide/jump
    const poolForZone: ObstacleKind[] =
      zoneId === 'river'
        ? ['broken_bridge', 'river_gap', 'crocodile', 'wooden_barrier', 'eagle']
        : zoneId === 'waterfall'
          ? ['river_gap', 'large_rock', 'fallen_tree', 'snake', 'wooden_barrier', 'crocodile']
          : zoneId === 'temple'
            ? ['large_rock', 'wooden_barrier', 'snake', 'tiger', 'eagle', 'rolling_log']
            : zoneId === 'mystery'
              ? ['snake', 'tiger', 'eagle', 'fallen_tree', 'large_rock', 'wooden_barrier']
              : ['fallen_tree', 'large_rock', 'wooden_barrier', 'rolling_log', 'snake', 'tiger', 'eagle'];

    const laneCount = difficulty > 0.35 && Math.random() < 0.48 ? 2 : 1;
    const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5).slice(0, laneCount);

    for (const lane of lanes) {
      const kind = poolForZone[Math.floor(Math.random() * poolForZone.length)];
      const candidate = this.items.find((it) => !it.active && it.kind === kind) ??
        this.items.find((it) => !it.active);

      if (!candidate) continue;
      // Only activate matching kind if available; otherwise skip to keep mesh accurate
      if (candidate.kind !== kind) continue;

      candidate.active = true;
      candidate.lane = lane;
      candidate.z = zPos;
      candidate.mesh.position.set(lane * LANE_WIDTH, 0, zPos);
      candidate.mesh.visible = true;
    }
  }

  public update(dt: number, playerZ: number): void {
    const t = performance.now() * 0.001;
    for (const item of this.items) {
      if (!item.active) continue;

      if (item.speedOffset > 0) {
        item.z += item.speedOffset * dt;
        item.mesh.position.z = item.z;
      }

      if (item.animParts.rollMesh) {
        item.animParts.rollMesh.rotation.x += dt * 5.2;
      }
      if (item.animParts.jawMesh) {
        item.animParts.jawMesh.rotation.x = Math.abs(Math.sin(t * 4.5 + item.phase)) * 0.35;
      }
      if (item.animParts.tailMesh) {
        item.animParts.tailMesh.rotation.y = Math.sin(t * 6 + item.phase) * 0.35;
      }
      if (item.animParts.wingL && item.animParts.wingR) {
        const flap = Math.sin(t * 11 + item.phase) * 0.5;
        item.animParts.wingL.rotation.z = flap;
        item.animParts.wingR.rotation.z = -flap;
      }
      if (item.animParts.legFL && item.animParts.legFR && item.animParts.legBL && item.animParts.legBR) {
        const s = Math.sin(t * 13 + item.phase) * 0.65;
        item.animParts.legFL.rotation.x = s;
        item.animParts.legFR.rotation.x = -s;
        item.animParts.legBL.rotation.x = -s;
        item.animParts.legBR.rotation.x = s;
      }
      if (item.animParts.snakeSegments) {
        item.animParts.snakeSegments.forEach((seg, idx) => {
          seg.position.z = Math.sin(t * 7 + idx * 0.7 + item.phase) * 0.16;
        });
      }

      if (item.z > playerZ + 14) {
        item.active = false;
        item.mesh.visible = false;
      }
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material?.dispose();
      }
    });
  }
}
