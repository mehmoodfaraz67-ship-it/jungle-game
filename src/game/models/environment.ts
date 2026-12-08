import * as THREE from 'three';
import { JungleTextureBundle } from '../textures';
import { ZoneId } from '../types';

export const CHUNK_LENGTH = 26;
export const CHUNK_COUNT = 8;
export const LANE_WIDTH = 2.6;

interface MonkeyProp {
  pivot: THREE.Group;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  tail: THREE.Mesh;
  phase: number;
}

interface EagleProp {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  baseX: number;
  baseY: number;
  phase: number;
}

interface TrackChunk {
  group: THREE.Group;
  zStart: number; // Back edge (+Z); extends from zStart to zStart - CHUNK_LENGTH
  dirtRoad: THREE.Mesh;
  templeRoad: THREE.Mesh;
  bridgeDeck: THREE.Group;
  riverUnder: THREE.Mesh;
  sideBanks: THREE.Group;
  waterfallGroup: THREE.Group;
  templeArch: THREE.Group;
  mysteryGroup: THREE.Group;
  sunbeams: THREE.Group;
  monkeys: MonkeyProp[];
  eagles: EagleProp[];
  mode: 'normal' | 'bridge';
}

export class JungleEnvironment {
  public readonly group = new THREE.Group();
  public readonly chunks: TrackChunk[] = [];

  private readonly roadMat: THREE.MeshStandardMaterial;
  private readonly templeMat: THREE.MeshStandardMaterial;
  private readonly bridgeMat: THREE.MeshStandardMaterial;
  private readonly groundMat: THREE.MeshStandardMaterial;
  private readonly foliageMat: THREE.MeshStandardMaterial;
  private readonly palmFoliageMat: THREE.MeshStandardMaterial;
  private readonly barkMat: THREE.MeshStandardMaterial;
  private readonly rockMat: THREE.MeshStandardMaterial;
  private readonly waterMat: THREE.MeshStandardMaterial;
  private readonly waterfallMat: THREE.MeshStandardMaterial;
  private readonly glowMat: THREE.MeshStandardMaterial;
  private readonly torchGlowMat: THREE.MeshBasicMaterial;
  private readonly monkeyFurMat: THREE.MeshStandardMaterial;

  private readonly fireflies: THREE.Points;
  private readonly fireflyPositions: Float32Array;
  private readonly textures: JungleTextureBundle;
  private readonly isSoftwareGl: boolean;

  constructor(textures: JungleTextureBundle, isSoftwareGl: boolean) {
    this.textures = textures;
    this.isSoftwareGl = isSoftwareGl;

    this.roadMat = new THREE.MeshStandardMaterial({
      map: textures.pathDirt,
      bumpMap: textures.pathBump,
      bumpScale: 0.08,
      roughness: 0.9,
      metalness: 0.02,
    });

    this.templeMat = new THREE.MeshStandardMaterial({
      map: textures.templeStone,
      roughness: 0.82,
      metalness: 0.05,
    });

    this.bridgeMat = new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      roughness: 0.78,
      metalness: 0.04,
    });

    this.groundMat = new THREE.MeshStandardMaterial({
      map: textures.mossGrass,
      roughness: 0.94,
      metalness: 0.0,
    });

    this.foliageMat = new THREE.MeshStandardMaterial({
      color: 0x2d8c42,
      roughness: 0.76,
      metalness: 0.0,
    });

    this.palmFoliageMat = new THREE.MeshStandardMaterial({
      color: 0x3b9e45,
      roughness: 0.68,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    this.barkMat = new THREE.MeshStandardMaterial({
      map: textures.bark,
      roughness: 0.92,
      metalness: 0.0,
    });

    this.rockMat = new THREE.MeshStandardMaterial({
      color: 0x5c645a,
      roughness: 0.88,
      metalness: 0.05,
    });

    this.waterMat = new THREE.MeshStandardMaterial({
      map: textures.water,
      color: 0x3ad1db,
      roughness: 0.14,
      metalness: 0.25,
    });

    this.waterfallMat = new THREE.MeshStandardMaterial({
      map: textures.waterfall,
      color: 0xbef5ff,
      emissive: 0x1e606b,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      transparent: true,
      opacity: 0.88,
    });

    this.glowMat = new THREE.MeshStandardMaterial({
      color: 0x38f2b8,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.6,
      roughness: 0.3,
    });

    this.torchGlowMat = new THREE.MeshBasicMaterial({ color: 0xffa73b });

    this.monkeyFurMat = new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      roughness: 0.85,
    });

    // Ambient fireflies / sunlit pollen motes
    const ffCount = isSoftwareGl ? 60 : 140;
    this.fireflyPositions = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      this.fireflyPositions[i * 3] = (Math.random() - 0.5) * 26;
      this.fireflyPositions[i * 3 + 1] = 0.8 + Math.random() * 6.5;
      this.fireflyPositions[i * 3 + 2] = -Math.random() * 110;
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(this.fireflyPositions, 3));
    const ffMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.16,
      transparent: true,
      opacity: 0.78,
    });
    this.fireflies = new THREE.Points(ffGeo, ffMat);
    this.group.add(this.fireflies);

    // Pre-build pooled chunks
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunk = this.createChunk(i);
      chunk.zStart = 20 - i * CHUNK_LENGTH;
      chunk.group.position.z = chunk.zStart;
      this.chunks.push(chunk);
      this.group.add(chunk.group);
    }
  }

  private createTropicalTree(scale = 1, isPalm = false): THREE.Group {
    const tree = new THREE.Group();

    if (isPalm) {
      // Segmented curved palm trunk (3 segments) + coconut cluster + 6 arching fronds
      let y = 0;
      let xOff = 0;
      for (let s = 0; s < 3; s++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24 - s * 0.04, 0.3 - s * 0.04, 2.3, 7),
          this.barkMat,
        );
        seg.position.set(xOff, y + 1.15, 0);
        seg.rotation.z = -0.06 * (s + 1);
        seg.castShadow = !this.isSoftwareGl;
        tree.add(seg);
        y += 2.2;
        xOff += 0.14 * (s + 1);
      }

      const crownPivot = new THREE.Group();
      crownPivot.position.set(xOff, y, 0);
      tree.add(crownPivot);

      for (let c = 0; c < 3; c++) {
        const coco = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 7, 7),
          this.barkMat,
        );
        const a = (c / 3) * Math.PI * 2;
        coco.position.set(Math.cos(a) * 0.24, -0.15, Math.sin(a) * 0.24);
        crownPivot.add(coco);
      }

      const frondGeo = new THREE.ConeGeometry(0.65, 3.2, 4);
      frondGeo.scale(1, 1, 0.18);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(frondGeo, this.palmFoliageMat);
        const angle = (f / 6) * Math.PI * 2;
        frond.position.set(Math.cos(angle) * 1.35, 0.1, Math.sin(angle) * 1.35);
        frond.rotation.y = -angle;
        frond.rotation.z = -Math.PI / 2 - 0.32;
        crownPivot.add(frond);
      }
    } else {
      // Buttress-rooted rainforest canopy tree
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.58, 6.2, 8),
        this.barkMat,
      );
      trunk.position.y = 3.1;
      trunk.castShadow = !this.isSoftwareGl;
      tree.add(trunk);

      // Buttress roots
      for (let r = 0; r < 3; r++) {
        const root = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 1.5, 0.9),
          this.barkMat,
        );
        const a = (r / 3) * Math.PI * 2;
        root.position.set(Math.cos(a) * 0.45, 0.7, Math.sin(a) * 0.45);
        root.rotation.y = -a;
        root.rotation.x = 0.35;
        tree.add(root);
      }

      // Layered leafy canopy clusters
      const canopyOffsets = [
        [0, 6.6, 0, 2.3],
        [-1.3, 5.8, 0.8, 1.65],
        [1.4, 5.9, -0.6, 1.7],
        [0.3, 7.6, 0.5, 1.45],
      ];
      canopyOffsets.forEach(([cx, cy, cz, cr]) => {
        const bush = new THREE.Mesh(
          new THREE.DodecahedronGeometry(cr, 1),
          this.foliageMat,
        );
        bush.position.set(cx, cy, cz);
        bush.scale.y = 0.65;
        bush.castShadow = !this.isSoftwareGl;
        tree.add(bush);
      });
    }

    tree.scale.setScalar(scale);
    return tree;
  }

  private createFernCluster(): THREE.Group {
    const fern = new THREE.Group();
    const leafGeo = new THREE.ConeGeometry(0.28, 1.3, 4);
    leafGeo.scale(1, 1, 0.16);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(leafGeo, this.palmFoliageMat);
      leaf.position.set(Math.cos(a) * 0.45, 0.45, Math.sin(a) * 0.45);
      leaf.rotation.y = -a;
      leaf.rotation.z = -1.05;
      fern.add(leaf);
    }
    return fern;
  }

  private createMonkey(x: number, y: number, z: number): MonkeyProp {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 0.32, 4, 8),
      this.monkeyFurMat,
    );
    pivot.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      this.monkeyFurMat,
    );
    head.position.set(0, 0.32, -0.05);
    pivot.add(head);

    const face = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xd6a67e, roughness: 0.7 }),
    );
    face.position.set(0, 0.31, -0.14);
    pivot.add(face);

    const armL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.045, 0.45, 6),
      this.monkeyFurMat,
    );
    armL.position.set(-0.2, 0.25, 0);
    armL.rotation.z = 2.6;
    pivot.add(armL);

    const armR = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.045, 0.45, 6),
      this.monkeyFurMat,
    );
    armR.position.set(0.2, 0.25, 0);
    armR.rotation.z = -2.6;
    pivot.add(armR);

    const tail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.02, 0.65, 6),
      this.monkeyFurMat,
    );
    tail.position.set(0, -0.15, 0.24);
    tail.rotation.x = 0.8;
    pivot.add(tail);

    return { pivot, armL, armR, tail, phase: Math.random() * Math.PI * 2 };
  }

  private createAmbientEagle(x: number, y: number, z: number): EagleProp {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const featherMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.6 });

    const body = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.85, 7), featherMat);
    body.rotation.x = Math.PI / 2;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), headMat);
    head.position.set(0, 0.06, -0.45);
    group.add(head);

    const wingGeo = new THREE.BoxGeometry(1.15, 0.04, 0.42);
    wingGeo.translate(-0.55, 0, 0);
    const wingL = new THREE.Mesh(wingGeo, featherMat);
    group.add(wingL);

    const wingGeoR = new THREE.BoxGeometry(1.15, 0.04, 0.42);
    wingGeoR.translate(0.55, 0, 0);
    const wingR = new THREE.Mesh(wingGeoR, featherMat);
    group.add(wingR);

    return { group, wingL, wingR, baseX: x, baseY: y, phase: Math.random() * Math.PI * 2 };
  }

  private createChunk(index: number): TrackChunk {
    const group = new THREE.Group();

    // 1. Dirt Road (9.2m wide, CHUNK_LENGTH deep)
    const dirtRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, CHUNK_LENGTH),
      this.roadMat,
    );
    dirtRoad.rotation.x = -Math.PI / 2;
    dirtRoad.position.set(0, 0, -CHUNK_LENGTH / 2);
    dirtRoad.receiveShadow = true;
    group.add(dirtRoad);

    // 2. Temple Stone Road (slightly raised when active)
    const templeRoad = new THREE.Mesh(
      new THREE.BoxGeometry(9.4, 0.14, CHUNK_LENGTH),
      this.templeMat,
    );
    templeRoad.position.set(0, -0.05, -CHUNK_LENGTH / 2);
    templeRoad.receiveShadow = true;
    templeRoad.visible = false;
    group.add(templeRoad);

    // 3. Wooden Bridge Deck & Rope Rails (for River Adventure Zone)
    const bridgeDeck = new THREE.Group();
    const deckMesh = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.25, CHUNK_LENGTH),
      this.bridgeMat,
    );
    deckMesh.position.set(0, -0.1, -CHUNK_LENGTH / 2);
    deckMesh.receiveShadow = true;
    bridgeDeck.add(deckMesh);

    for (let p = 0; p < 4; p++) {
      const pz = -3 - p * 6.5;
      [-4.35, 4.35].forEach((px) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.16, 1.4, 7),
          this.barkMat,
        );
        post.position.set(px, 0.55, pz);
        bridgeDeck.add(post);
      });
    }
    [-4.35, 4.35].forEach((rx) => {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, CHUNK_LENGTH, 6),
        this.barkMat,
      );
      rail.rotation.x = Math.PI / 2;
      rail.position.set(rx, 1.05, -CHUNK_LENGTH / 2);
      bridgeDeck.add(rail);
    });
    bridgeDeck.visible = false;
    group.add(bridgeDeck);

    // 4. River Under Bridge
    const riverUnder = new THREE.Mesh(
      new THREE.PlaneGeometry(80, CHUNK_LENGTH),
      this.waterMat,
    );
    riverUnder.rotation.x = -Math.PI / 2;
    riverUnder.position.set(0, -2.1, -CHUNK_LENGTH / 2);
    riverUnder.visible = false;
    group.add(riverUnder);

    // 5. Lush Side Jungle Banks (extend far outward so no empty void exists)
    const sideBanks = new THREE.Group();
    [-1, 1].forEach((side) => {
      const bank = new THREE.Mesh(
        new THREE.PlaneGeometry(46, CHUNK_LENGTH),
        this.groundMat,
      );
      bank.rotation.x = -Math.PI / 2;
      bank.position.set(side * (4.6 + 23), -0.02, -CHUNK_LENGTH / 2);
      bank.receiveShadow = true;
      sideBanks.add(bank);

      // Raised jungle ridge bank edges
      const berm = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.85, CHUNK_LENGTH),
        this.groundMat,
      );
      berm.position.set(side * 6.2, 0.25, -CHUNK_LENGTH / 2);
      sideBanks.add(berm);

      // Dense roadside trees & ferns
      for (let t = 0; t < 4; t++) {
        const tz = -3 - t * 6.2 + (Math.random() - 0.5) * 1.8;
        const tx = side * (6.8 + Math.random() * 5.5);
        const tree = this.createTropicalTree(0.9 + Math.random() * 0.5, (t + index) % 2 === 0);
        tree.position.set(tx, 0, tz);
        sideBanks.add(tree);

        if (t % 2 === 0) {
          const farTree = this.createTropicalTree(1.2 + Math.random() * 0.5, false);
          farTree.position.set(side * (14 + Math.random() * 8), 0, tz - 1.5);
          sideBanks.add(farTree);
        }
      }

      for (let f = 0; f < 5; f++) {
        const fern = this.createFernCluster();
        fern.position.set(
          side * (5.2 + Math.random() * 3.5),
          0.1,
          -2 - f * 5,
        );
        fern.scale.setScalar(0.8 + Math.random() * 0.5);
        sideBanks.add(fern);
      }

      // Mossy roadside boulder
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.1 + Math.random() * 0.6, 0),
        this.rockMat,
      );
      rock.position.set(side * (6.4 + Math.random() * 2), 0.4, -7 - Math.random() * 12);
      rock.scale.y = 0.7;
      sideBanks.add(rock);
    });
    group.add(sideBanks);

    // 6. Waterfall Cliff & Cascade (for Waterfall Forest zone)
    const waterfallGroup = new THREE.Group();
    const cliffSide = index % 2 === 0 ? -1 : 1;
    const cliff = new THREE.Mesh(
      new THREE.BoxGeometry(8, 16, 12),
      this.rockMat,
    );
    cliff.position.set(cliffSide * 13.5, 6.5, -CHUNK_LENGTH / 2);
    waterfallGroup.add(cliff);

    const cascade = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 14),
      this.waterfallMat,
    );
    cascade.position.set(cliffSide * 9.3, 6.2, -CHUNK_LENGTH / 2);
    cascade.rotation.y = cliffSide === -1 ? Math.PI / 2 : -Math.PI / 2;
    waterfallGroup.add(cascade);

    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(4.8, 16),
      this.waterMat,
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(cliffSide * 8.2, 0.04, -CHUNK_LENGTH / 2);
    waterfallGroup.add(pool);
    waterfallGroup.visible = false;
    group.add(waterfallGroup);

    // 7. Ancient Temple Ruins Archway & Torch Pillars
    const templeArch = new THREE.Group();
    [-5.1, 5.1].forEach((px) => {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 6.5, 1.3),
        this.templeMat,
      );
      pillar.position.set(px, 3.25, -CHUNK_LENGTH / 2);
      pillar.castShadow = !this.isSoftwareGl;
      templeArch.add(pillar);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.45, 1.65),
        this.templeMat,
      );
      cap.position.set(px, 6.6, -CHUNK_LENGTH / 2);
      templeArch.add(cap);

      // Flame torch sconce
      const torchFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.55, 6),
        this.torchGlowMat,
      );
      torchFlame.position.set(px * 0.82, 3.4, -CHUNK_LENGTH / 2);
      templeArch.add(torchFlame);
    });
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 1.25, 1.45),
      this.templeMat,
    );
    lintel.position.set(0, 7.2, -CHUNK_LENGTH / 2);
    lintel.castShadow = !this.isSoftwareGl;
    templeArch.add(lintel);
    templeArch.visible = false;
    group.add(templeArch);

    // 8. Dark Mystery Bioluminescent Mushrooms & Crystals
    const mysteryGroup = new THREE.Group();
    [-5.2, 5.2].forEach((mx, sIdx) => {
      for (let k = 0; k < 3; k++) {
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.12, 0.65, 6),
          this.rockMat,
        );
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
          this.glowMat,
        );
        const mz = -4 - k * 8 - sIdx * 2;
        stem.position.set(mx, 0.3, mz);
        cap.position.set(mx, 0.62, mz);
        mysteryGroup.add(stem, cap);
      }
    });
    mysteryGroup.visible = false;
    group.add(mysteryGroup);

    // 9. Sunlight Rays Slanting Through Canopy
    const sunbeams = new THREE.Group();
    const rayMat = new THREE.MeshBasicMaterial({
      map: this.textures.sunbeam,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.55,
    });
    if (index % 2 === 0) {
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 16), rayMat);
      ray.position.set(-2.2, 6.8, -CHUNK_LENGTH / 2);
      ray.rotation.z = -0.32;
      ray.rotation.y = 0.25;
      sunbeams.add(ray);
    }
    group.add(sunbeams);

    // 10. Animated Jungle Wildlife (Monkeys & Circling Eagles)
    const monkeys: MonkeyProp[] = [];
    if (index % 2 === 1) {
      const side = index % 4 === 1 ? -1 : 1;
      const m = this.createMonkey(side * 5.6, 3.6, -CHUNK_LENGTH * 0.4);
      group.add(m.pivot);
      monkeys.push(m);
    }

    const eagles: EagleProp[] = [];
    if (index % 3 === 0) {
      const e = this.createAmbientEagle((index % 2 === 0 ? -1 : 1) * 4.5, 9.5, -CHUNK_LENGTH * 0.5);
      group.add(e.group);
      eagles.push(e);
    }

    return {
      group,
      zStart: 0,
      dirtRoad,
      templeRoad,
      bridgeDeck,
      riverUnder,
      sideBanks,
      waterfallGroup,
      templeArch,
      mysteryGroup,
      sunbeams,
      monkeys,
      eagles,
      mode: 'normal',
    };
  }

  private configureChunkForZone(chunk: TrackChunk, zoneId: ZoneId): void {
    chunk.dirtRoad.visible = zoneId !== 'temple' && zoneId !== 'river';
    chunk.templeRoad.visible = zoneId === 'temple';
    chunk.bridgeDeck.visible = zoneId === 'river';
    chunk.riverUnder.visible = zoneId === 'river';
    chunk.sideBanks.visible = zoneId !== 'river';
    chunk.waterfallGroup.visible = zoneId === 'waterfall';
    chunk.templeArch.visible = zoneId === 'temple';
    chunk.mysteryGroup.visible = zoneId === 'mystery';
    chunk.sunbeams.visible = zoneId !== 'mystery';
    chunk.mode = zoneId === 'river' ? 'bridge' : 'normal';
  }

  public setZoneVisuals(
    groundTint: number,
    foliageTint: number,
  ): void {
    this.roadMat.color.setHex(groundTint);
    this.foliageMat.color.setHex(foliageTint);
  }

  public reset(zoneId: ZoneId): void {
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      chunk.zStart = 20 - i * CHUNK_LENGTH;
      chunk.group.position.z = chunk.zStart;
      this.configureChunkForZone(chunk, zoneId);
    }
  }

  public update(
    dt: number,
    playerZ: number,
    forwardSpeed: number,
    activeZoneId: ZoneId,
  ): void {
    const t = performance.now() * 0.001;

    // Scroll water & waterfall textures smoothly
    this.textures.water.offset.y -= dt * 0.9;
    this.textures.waterfall.offset.y += dt * 1.8;

    // Recycle chunks behind camera (player moves toward -Z)
    for (const chunk of this.chunks) {
      if (chunk.zStart - CHUNK_LENGTH > playerZ + 22) {
        let minZ = Infinity;
        for (const c of this.chunks) {
          if (c.zStart < minZ) minZ = c.zStart;
        }
        chunk.zStart = minZ - CHUNK_LENGTH;
        chunk.group.position.z = chunk.zStart;
        this.configureChunkForZone(chunk, activeZoneId);
      }

      // Animate roadside wildlife
      for (const m of chunk.monkeys) {
        const s = Math.sin(t * 4.5 + m.phase);
        m.pivot.rotation.z = s * 0.22;
        m.armL.rotation.x = s * 0.4;
        m.armR.rotation.x = -s * 0.4;
        m.tail.rotation.z = Math.cos(t * 5 + m.phase) * 0.35;
      }

      for (const e of chunk.eagles) {
        const flap = Math.sin(t * 8 + e.phase) * 0.42;
        e.wingL.rotation.z = flap;
        e.wingR.rotation.z = -flap;
        e.group.position.x = e.baseX + Math.sin(t * 0.9 + e.phase) * 3.5;
        e.group.position.y = e.baseY + Math.cos(t * 1.3 + e.phase) * 0.7;
      }
    }

    // Update ambient fireflies / motes ahead of player
    for (let i = 0; i < this.fireflyPositions.length; i += 3) {
      this.fireflyPositions[i] += Math.sin(t * 1.6 + i) * dt * 0.45;
      this.fireflyPositions[i + 1] += Math.cos(t * 2.1 + i) * dt * 0.35;
      if (this.fireflyPositions[i + 2] > playerZ + 8) {
        this.fireflyPositions[i + 2] = playerZ - 85 - Math.random() * 25;
        this.fireflyPositions[i] = (Math.random() - 0.5) * 24;
      }
    }
    this.fireflies.geometry.attributes.position.needsUpdate = true;

    void forwardSpeed;
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }
}
