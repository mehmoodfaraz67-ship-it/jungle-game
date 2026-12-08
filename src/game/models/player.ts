import * as THREE from 'three';
import { ExplorerProfile } from '../types';

export type PlayerAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'superJump'
  | 'slide'
  | 'fall'
  | 'death';

export interface PlayerAuraFlags {
  shield: boolean;
  magnet: boolean;
  speed: boolean;
  multiplier: boolean;
  superjump: boolean;
}

export class ExplorerCharacter {
  public readonly root = new THREE.Group();
  public readonly rig = new THREE.Group();
  public readonly shadowMesh: THREE.Mesh;

  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly leftForearmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly rightForearmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly leftKneePivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly rightKneePivot = new THREE.Group();

  // Power-up visual aura meshes
  private readonly shieldBubble: THREE.Mesh;
  private readonly magnetRingGroup = new THREE.Group();
  private readonly multiplierHalo: THREE.Mesh;
  private readonly speedAuraGroup = new THREE.Group();
  private readonly superJumpRings: THREE.Mesh[] = [];

  // Materials for live outfit switching
  private readonly jacketMat: THREE.MeshStandardMaterial;
  private readonly pantsMat: THREE.MeshStandardMaterial;
  private readonly hatMat: THREE.MeshStandardMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly skinMat: THREE.MeshStandardMaterial;
  private readonly bootMat: THREE.MeshStandardMaterial;
  private readonly packMat: THREE.MeshStandardMaterial;
  private readonly metalMat: THREE.MeshStandardMaterial;

  private runPhase = 0;
  private lastFootstepHalf = 0;
  private bankAngle = 0;
  private deathProgress = 0;
  private fallTime = 0;

  constructor(
    profile: ExplorerProfile,
    shadowTexture: THREE.Texture,
    isSoftwareGl: boolean,
  ) {
    this.jacketMat = new THREE.MeshStandardMaterial({
      color: profile.jacketHex,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.pantsMat = new THREE.MeshStandardMaterial({
      color: profile.pantsHex,
      roughness: 0.85,
      metalness: 0.02,
    });
    this.hatMat = new THREE.MeshStandardMaterial({
      color: profile.hatHex,
      roughness: 0.65,
      metalness: 0.05,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: profile.accentHex,
      roughness: 0.35,
      metalness: 0.25,
    });
    this.skinMat = new THREE.MeshStandardMaterial({
      color: profile.skinHex,
      roughness: 0.62,
      metalness: 0.0,
    });
    this.bootMat = new THREE.MeshStandardMaterial({
      color: 0x2b1e16,
      roughness: 0.55,
      metalness: 0.15,
    });
    this.packMat = new THREE.MeshStandardMaterial({
      color: 0x524632,
      roughness: 0.82,
      metalness: 0.05,
    });
    this.metalMat = new THREE.MeshStandardMaterial({
      color: 0xd9b25f,
      roughness: 0.22,
      metalness: 0.88,
    });

    // Grounded radial contact shadow
    const shadowGeo = new THREE.PlaneGeometry(1.45, 1.45);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.02;
    this.root.add(this.shadowMesh);
    this.root.add(this.rig);

    // --- 1. HIPS & TORSO ---
    this.torsoGroup.position.set(0, 0.98, 0);
    this.rig.add(this.torsoGroup);

    const pelvis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.17, 0.18, 10),
      this.pantsMat,
    );
    pelvis.position.y = -0.05;
    pelvis.castShadow = !isSoftwareGl;
    this.torsoGroup.add(pelvis);

    const chest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.19, 0.52, 10),
      this.jacketMat,
    );
    chest.position.y = 0.25;
    chest.castShadow = !isSoftwareGl;
    this.torsoGroup.add(chest);

    // Utility Belt & Brass Buckle
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.205, 0.075, 12),
      this.bootMat,
    );
    belt.position.y = 0.03;
    this.torsoGroup.add(belt);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.08, 0.05),
      this.metalMat,
    );
    buckle.position.set(0, 0.03, -0.195);
    this.torsoGroup.add(buckle);

    // Explorer Scarf / Collar Accent
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.045, 8, 14),
      this.accentMat,
    );
    scarf.rotation.x = Math.PI / 2 + 0.15;
    scarf.position.set(0, 0.5, 0);
    this.torsoGroup.add(scarf);

    // Backpack + Rolled Sleeping Mat + Metallic Canteen (behind character -> +Z since player runs toward -Z)
    const backpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.44, 0.22),
      this.packMat,
    );
    backpack.position.set(0, 0.27, 0.23);
    backpack.castShadow = !isSoftwareGl;
    this.torsoGroup.add(backpack);

    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.42, 10),
      this.accentMat,
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.52, 0.24);
    this.torsoGroup.add(bedroll);

    const canteen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.15, 10),
      this.metalMat,
    );
    canteen.position.set(0.21, 0.14, 0.18);
    this.torsoGroup.add(canteen);

    // --- 2. HEAD & EXPLORER HAT ---
    this.headGroup.position.set(0, 0.56, 0);
    this.torsoGroup.add(this.headGroup);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8),
      this.skinMat,
    );
    neck.position.y = 0.03;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 14, 12),
      this.skinMat,
    );
    head.position.y = 0.2;
    head.castShadow = !isSoftwareGl;
    this.headGroup.add(head);

    // Explorer Brimmed Safari/Adventure Hat
    const hatBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.31, 0.035, 16),
      this.hatMat,
    );
    hatBrim.position.set(0, 0.31, 0);
    hatBrim.rotation.x = -0.08;
    hatBrim.castShadow = !isSoftwareGl;
    this.headGroup.add(hatBrim);

    const hatCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.19, 0.16, 14),
      this.hatMat,
    );
    hatCrown.position.set(0, 0.39, 0.01);
    hatCrown.rotation.x = -0.08;
    hatCrown.castShadow = !isSoftwareGl;
    this.headGroup.add(hatCrown);

    const hatBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.186, 0.192, 0.04, 14),
      this.accentMat,
    );
    hatBand.position.set(0, 0.335, 0.005);
    hatBand.rotation.x = -0.08;
    this.headGroup.add(hatBand);

    // --- 3. ARTICULATED ARMS ---
    const buildArm = (
      side: -1 | 1,
      shoulderPivot: THREE.Group,
      elbowPivot: THREE.Group,
    ) => {
      shoulderPivot.position.set(side * 0.28, 0.45, 0);
      this.torsoGroup.add(shoulderPivot);

      const shoulderPad = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        this.jacketMat,
      );
      shoulderPivot.add(shoulderPad);

      const upperArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.058, 0.28, 8),
        this.jacketMat,
      );
      upperArm.position.y = -0.14;
      upperArm.castShadow = !isSoftwareGl;
      shoulderPivot.add(upperArm);

      elbowPivot.position.set(0, -0.28, 0);
      shoulderPivot.add(elbowPivot);

      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.048, 0.25, 8),
        this.skinMat,
      );
      forearm.position.y = -0.125;
      elbowPivot.add(forearm);

      const hand = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        this.bootMat,
      );
      hand.position.y = -0.26;
      elbowPivot.add(hand);
    };

    buildArm(-1, this.leftArmPivot, this.leftForearmPivot);
    buildArm(1, this.rightArmPivot, this.rightForearmPivot);

    // --- 4. ARTICULATED LEGS & BOOTS ---
    const buildLeg = (
      side: -1 | 1,
      hipPivot: THREE.Group,
      kneePivot: THREE.Group,
    ) => {
      hipPivot.position.set(side * 0.12, 0.88, 0);
      this.rig.add(hipPivot);

      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.075, 0.42, 8),
        this.pantsMat,
      );
      thigh.position.y = -0.21;
      thigh.castShadow = !isSoftwareGl;
      hipPivot.add(thigh);

      kneePivot.position.set(0, -0.42, 0);
      hipPivot.add(kneePivot);

      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.074, 0.062, 0.36, 8),
        this.pantsMat,
      );
      shin.position.y = -0.18;
      shin.castShadow = !isSoftwareGl;
      kneePivot.add(shin);

      const bootShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.075, 0.14, 8),
        this.bootMat,
      );
      bootShaft.position.y = -0.35;
      kneePivot.add(bootShaft);

      const bootSole = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.09, 0.23),
        this.bootMat,
      );
      bootSole.position.set(0, -0.415, -0.04);
      bootSole.castShadow = !isSoftwareGl;
      kneePivot.add(bootSole);

      // Super-jump glowing ring around each boot
      const jumpRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.1, 0.018, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0x34d399 }),
      );
      jumpRing.rotation.x = Math.PI / 2;
      jumpRing.position.set(0, -0.38, 0);
      jumpRing.visible = false;
      kneePivot.add(jumpRing);
      this.superJumpRings.push(jumpRing);
    };

    buildLeg(-1, this.leftLegPivot, this.leftKneePivot);
    buildLeg(1, this.rightLegPivot, this.rightKneePivot);

    // --- 5. POWER-UP VISUAL EFFECTS ---
    // Shield Energy Sphere
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 20, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    this.shieldBubble.position.y = 0.95;
    this.shieldBubble.visible = false;
    this.rig.add(this.shieldBubble);

    // Magnet Orbiting Arcs
    const magMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    for (let i = 0; i < 2; i++) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.03, 6, 18, Math.PI * 0.75),
        magMat,
      );
      arc.rotation.x = Math.PI / 2;
      arc.rotation.z = i * Math.PI;
      this.magnetRingGroup.add(arc);
    }
    this.magnetRingGroup.position.y = 0.95;
    this.magnetRingGroup.visible = false;
    this.rig.add(this.magnetRingGroup);

    // Coin Multiplier Halo
    this.multiplierHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.032, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    this.multiplierHalo.rotation.x = Math.PI / 2;
    this.multiplierHalo.position.y = 1.98;
    this.multiplierHalo.visible = false;
    this.rig.add(this.multiplierHalo);

    // Speed Boost Trailing Rings
    const speedMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.6,
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46 + i * 0.12, 0.02, 6, 20), speedMat);
      ring.position.set(0, 0.95, 0.55 + i * 0.45);
      this.speedAuraGroup.add(ring);
    }
    this.speedAuraGroup.visible = false;
    this.rig.add(this.speedAuraGroup);
  }

  public applyProfile(profile: ExplorerProfile): void {
    this.jacketMat.color.setHex(profile.jacketHex);
    this.pantsMat.color.setHex(profile.pantsHex);
    this.hatMat.color.setHex(profile.hatHex);
    this.accentMat.color.setHex(profile.accentHex);
    this.skinMat.color.setHex(profile.skinHex);
  }

  public resetPose(): void {
    this.deathProgress = 0;
    this.fallTime = 0;
    this.bankAngle = 0;
    this.rig.position.set(0, 0, 0);
    this.rig.rotation.set(0, 0, 0);
    this.rig.scale.set(1, 1, 1);
  }

  public update(
    dt: number,
    animState: PlayerAnimState,
    forwardSpeed: number,
    laneVelocityX: number,
    heightAboveGround: number,
    auras: PlayerAuraFlags,
    onFootstep?: () => void,
  ): void {
    // Ground contact shadow responds to player altitude
    const shadowScale = Math.max(0.35, 1 - heightAboveGround * 0.16);
    this.shadowMesh.scale.setScalar(shadowScale);
    (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity =
      animState === 'fall' ? 0 : Math.max(0.15, 0.72 - heightAboveGround * 0.15);
    this.shadowMesh.position.y = Math.max(0.02, -heightAboveGround + 0.02);

    // Power-up visuals
    this.shieldBubble.visible = auras.shield;
    if (auras.shield) {
      this.shieldBubble.rotation.y += dt * 1.8;
      const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.04;
      this.shieldBubble.scale.setScalar(pulse);
    }

    this.magnetRingGroup.visible = auras.magnet;
    if (auras.magnet) {
      this.magnetRingGroup.rotation.y += dt * 4.2;
      this.magnetRingGroup.position.y = 0.95 + Math.sin(performance.now() * 0.008) * 0.08;
    }

    this.multiplierHalo.visible = auras.multiplier;
    if (auras.multiplier) {
      this.multiplierHalo.rotation.z += dt * 3.5;
      this.multiplierHalo.position.y = 1.98 + Math.sin(performance.now() * 0.007) * 0.06;
    }

    this.speedAuraGroup.visible = auras.speed;
    if (auras.speed) {
      this.speedAuraGroup.children.forEach((child, idx) => {
        child.position.z = 0.45 + ((performance.now() * 0.004 + idx * 0.35) % 1.2);
      });
    }

    this.superJumpRings.forEach((r) => {
      r.visible = auras.superjump;
    });

    // Smooth turning bank tilt based on lane change velocity
    const targetBank = THREE.MathUtils.clamp(-laneVelocityX * 0.045, -0.34, 0.34);
    this.bankAngle = THREE.MathUtils.damp(this.bankAngle, targetBank, 14, dt);

    if (animState === 'death') {
      this.deathProgress = Math.min(1, this.deathProgress + dt * 2.8);
      this.rig.rotation.x = THREE.MathUtils.damp(this.rig.rotation.x, -Math.PI * 0.46, 10, dt);
      this.rig.rotation.z = THREE.MathUtils.damp(this.rig.rotation.z, 0.35, 10, dt);
      this.rig.position.y = THREE.MathUtils.damp(this.rig.position.y, 0.22, 10, dt);
      this.leftArmPivot.rotation.x = -1.6;
      this.rightArmPivot.rotation.x = -1.2;
      this.leftLegPivot.rotation.x = 0.5;
      this.rightLegPivot.rotation.x = -0.3;
      return;
    }

    if (animState === 'fall') {
      this.fallTime += dt;
      this.rig.rotation.x = THREE.MathUtils.damp(this.rig.rotation.x, 0.35, 8, dt);
      this.leftArmPivot.rotation.x = -2.4 + Math.sin(this.fallTime * 18) * 0.7;
      this.rightArmPivot.rotation.x = -2.4 - Math.sin(this.fallTime * 18) * 0.7;
      this.leftLegPivot.rotation.x = Math.sin(this.fallTime * 14) * 0.6;
      this.rightLegPivot.rotation.x = -Math.sin(this.fallTime * 14) * 0.6;
      return;
    }

    if (animState === 'slide') {
      // Symmetrical deep athletic crouch / low slide: both knees bent forward, boots flat at y ~ 0.02m
      this.rig.position.y = THREE.MathUtils.damp(this.rig.position.y, -0.52, 24, dt);
      this.rig.rotation.x = THREE.MathUtils.damp(this.rig.rotation.x, 0, 22, dt);
      this.rig.rotation.z = this.bankAngle * 0.6;
      this.rig.rotation.y = THREE.MathUtils.damp(this.rig.rotation.y, 0, 18, dt);

      // Torso crouches low forward, head stays level looking down the trail
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, -1.08, 22, dt);
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(this.torsoGroup.rotation.y, 0, 18, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0.78, 22, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 18, dt);

      // Both legs bent symmetrically at hips and knees (no leg sticking behind)
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 1.3, 24, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, -2.35, 24, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 1.3, 24, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, -2.35, 24, dt);

      // Both arms tucked compactly beside knees
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0.35, 20, dt);
      this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, -0.18, 20, dt);
      this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, 1.15, 20, dt);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, 0.35, 20, dt);
      this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, 0.18, 20, dt);
      this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, 1.15, 20, dt);
      return;
    }

    if (animState === 'jump' || animState === 'superJump') {
      const tucked = animState === 'superJump' ? 1.15 : 0.85;
      this.rig.position.y = THREE.MathUtils.damp(this.rig.position.y, 0, 16, dt);
      this.rig.rotation.x = THREE.MathUtils.damp(this.rig.rotation.x, -0.14, 14, dt);
      this.rig.rotation.z = this.bankAngle;
      this.rig.rotation.y = THREE.MathUtils.damp(this.rig.rotation.y, 0, 14, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0.15, 14, dt);
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(this.torsoGroup.rotation.y, 0, 14, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 14, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 14, dt);

      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, tucked, 14, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, -1.25, 14, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -0.25, 14, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, -0.6, 14, dt);

      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -2.2, 14, dt);
      this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0, 14, dt);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -1.6, 14, dt);
      this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, 0, 14, dt);
      this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, 0.5, 14, dt);
      this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, 0.6, 14, dt);
      return;
    }

    if (animState === 'idle') {
      const t = performance.now() * 0.002;
      this.rig.position.y = Math.sin(t * 1.5) * 0.025;
      this.rig.rotation.set(0, 0, 0);
      this.torsoGroup.rotation.x = 0.04;
      this.torsoGroup.rotation.y = 0;
      this.headGroup.rotation.y = Math.sin(t * 0.7) * 0.16;
      this.headGroup.rotation.x = 0;
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.leftKneePivot.rotation.x = 0;
      this.rightKneePivot.rotation.x = 0;
      this.leftArmPivot.rotation.x = 0.08;
      this.leftArmPivot.rotation.z = 0;
      this.rightArmPivot.rotation.x = -0.08;
      this.rightArmPivot.rotation.z = 0;
      this.leftForearmPivot.rotation.x = 0.25;
      this.rightForearmPivot.rotation.x = 0.25;
      return;
    }

    // --- RUN ANIMATION ---
    const strideFreq = 0.95 * forwardSpeed;
    this.runPhase += dt * strideFreq;

    const currentHalf = Math.floor(this.runPhase / Math.PI);
    if (currentHalf !== this.lastFootstepHalf) {
      this.lastFootstepHalf = currentHalf;
      onFootstep?.();
    }

    const swing = Math.sin(this.runPhase);
    const swingCos = Math.cos(this.runPhase);

    // Vertical run bob & slight forward sprint lean
    this.rig.position.y = THREE.MathUtils.damp(
      this.rig.position.y,
      Math.abs(swing) * 0.09,
      20,
      dt,
    );
    this.rig.rotation.x = THREE.MathUtils.damp(this.rig.rotation.x, -0.14, 16, dt);
    this.rig.rotation.z = this.bankAngle;
    this.rig.rotation.y = THREE.MathUtils.damp(this.rig.rotation.y, -this.bankAngle * 0.45, 16, dt);

    this.torsoGroup.rotation.y = swing * 0.12;
    this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0.1, 16, dt);
    this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0.05, 16, dt);
    this.headGroup.rotation.y = -swing * 0.06;

    // Legs
    this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, swing * 0.95, 22, dt);
    this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -swing * 0.95, 22, dt);
    this.leftKneePivot.rotation.x = THREE.MathUtils.damp(
      this.leftKneePivot.rotation.x,
      Math.min(0, -0.55 - swingCos * 0.65),
      22,
      dt,
    );
    this.rightKneePivot.rotation.x = THREE.MathUtils.damp(
      this.rightKneePivot.rotation.x,
      Math.min(0, -0.55 + swingCos * 0.65),
      22,
      dt,
    );

    // Counter-swinging arms
    this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -swing * 0.85, 20, dt);
    this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0, 18, dt);
    this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, swing * 0.85, 20, dt);
    this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, 0, 18, dt);
    this.leftForearmPivot.rotation.x = 0.85 + Math.max(0, -swing * 0.35);
    this.rightForearmPivot.rotation.x = 0.85 + Math.max(0, swing * 0.35);
  }
}
