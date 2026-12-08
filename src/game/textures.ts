import * as THREE from 'three';

export interface JungleTextureBundle {
  pathDirt: THREE.CanvasTexture;
  pathBump: THREE.CanvasTexture;
  mossGrass: THREE.CanvasTexture;
  templeStone: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  waterfall: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sunbeam: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTex(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createJungleTextures(maxAnisotropy: number): JungleTextureBundle {
  const aniso = Math.min(maxAnisotropy || 4, 8);
  const all: THREE.Texture[] = [];

  // 1. Jungle Path Dirt + 3-lane track grooves + pebbles
  const [dirtC, dirtCtx] = makeCanvas(512, 512);
  dirtCtx.fillStyle = '#5c4631';
  dirtCtx.fillRect(0, 0, 512, 512);

  // Subtle lush mossy edges on left & right shoulders
  const leftEdge = dirtCtx.createLinearGradient(0, 0, 75, 0);
  leftEdge.addColorStop(0, '#2c5429');
  leftEdge.addColorStop(1, 'rgba(44, 84, 41, 0)');
  dirtCtx.fillStyle = leftEdge;
  dirtCtx.fillRect(0, 0, 75, 512);

  const rightEdge = dirtCtx.createLinearGradient(512, 0, 437, 0);
  rightEdge.addColorStop(0, '#2c5429');
  rightEdge.addColorStop(1, 'rgba(44, 84, 41, 0)');
  dirtCtx.fillStyle = rightEdge;
  dirtCtx.fillRect(437, 0, 75, 512);

  // Subtle worn lane tracks
  [128, 256, 384].forEach((cx) => {
    const g = dirtCtx.createLinearGradient(cx - 46, 0, cx + 46, 0);
    g.addColorStop(0, 'rgba(45,30,18,0)');
    g.addColorStop(0.5, 'rgba(92,72,50,0.5)');
    g.addColorStop(1, 'rgba(45,30,18,0)');
    dirtCtx.fillStyle = g;
    dirtCtx.fillRect(cx - 46, 0, 92, 512);
  });

  // Pebbles, roots & organic soil speckles
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.2;
    const shade = Math.random();
    dirtCtx.fillStyle =
      shade < 0.35 ? 'rgba(34,24,15,0.45)' : shade < 0.7 ? 'rgba(116,90,62,0.4)' : 'rgba(65,92,42,0.32)';
    dirtCtx.beginPath();
    dirtCtx.arc(x, y, r, 0, Math.PI * 2);
    dirtCtx.fill();
  }
  const pathDirt = configureTex(new THREE.CanvasTexture(dirtC), aniso, true, 1, 2);
  all.push(pathDirt);

  // 2. Path Bump Map
  const [bumpC, bumpCtx] = makeCanvas(256, 256);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 95 + Math.floor(Math.random() * 75);
    bumpCtx.fillStyle = `rgb(${v},${v},${v})`;
    bumpCtx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  const pathBump = configureTex(new THREE.CanvasTexture(bumpC), aniso, false, 1, 2);
  all.push(pathBump);

  // 3. Lush Jungle Forest Floor Moss & Grass
  const [mossC, mossCtx] = makeCanvas(256, 256);
  mossCtx.fillStyle = '#244d25';
  mossCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const g = 65 + Math.floor(Math.random() * 65);
    mossCtx.fillStyle = `rgb(${24 + Math.floor(Math.random() * 25)},${g},${22 + Math.floor(Math.random() * 20)})`;
    mossCtx.beginPath();
    mossCtx.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 4, 0, Math.PI * 2);
    mossCtx.fill();
  }
  const mossGrass = configureTex(new THREE.CanvasTexture(mossC), aniso, true, 6, 6);
  all.push(mossGrass);

  // 4. Ancient Temple Carved Stone
  const [stoneC, stoneCtx] = makeCanvas(256, 256);
  stoneCtx.fillStyle = '#736d5e';
  stoneCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const tone = 104 + Math.floor(Math.random() * 22);
      stoneCtx.fillStyle = `rgb(${tone}, ${tone - 5}, ${tone - 16})`;
      stoneCtx.fillRect(x + 2, y + 2, 60, 60);
      stoneCtx.strokeStyle = 'rgba(35,32,26,0.65)';
      stoneCtx.lineWidth = 3;
      stoneCtx.strokeRect(x + 1, y + 1, 62, 62);
    }
  }
  // Moss flecks on temple blocks
  for (let i = 0; i < 320; i++) {
    stoneCtx.fillStyle = 'rgba(56, 98, 46, 0.35)';
    stoneCtx.beginPath();
    stoneCtx.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 4, 0, Math.PI * 2);
    stoneCtx.fill();
  }
  const templeStone = configureTex(new THREE.CanvasTexture(stoneC), aniso, true, 2, 2);
  all.push(templeStone);

  // 5. Wooden Bridge Planks
  const [woodC, woodCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#6e4a2b';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const tone = 95 + Math.floor(Math.random() * 28);
    woodCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.65)}, ${Math.floor(tone * 0.38)})`;
    woodCtx.fillRect(0, y + 2, 256, 28);
    // Grain lines
    woodCtx.strokeStyle = 'rgba(42,24,10,0.38)';
    woodCtx.lineWidth = 1.5;
    for (let g = 0; g < 5; g++) {
      woodCtx.beginPath();
      const gy = y + 5 + g * 5;
      woodCtx.moveTo(0, gy);
      woodCtx.bezierCurveTo(85, gy + (Math.random() - 0.5) * 4, 170, gy + (Math.random() - 0.5) * 4, 256, gy);
      woodCtx.stroke();
    }
  }
  const woodPlank = configureTex(new THREE.CanvasTexture(woodC), aniso, true, 1, 2);
  all.push(woodPlank);

  // 6. Tree Bark
  const [barkC, barkCtx] = makeCanvas(256, 256);
  barkCtx.fillStyle = '#4a3525';
  barkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256;
    barkCtx.strokeStyle = Math.random() > 0.5 ? 'rgba(30,20,12,0.55)' : 'rgba(92,68,46,0.4)';
    barkCtx.lineWidth = 2 + Math.random() * 4;
    barkCtx.beginPath();
    barkCtx.moveTo(x, 0);
    barkCtx.lineTo(x + (Math.random() - 0.5) * 14, 256);
    barkCtx.stroke();
  }
  const bark = configureTex(new THREE.CanvasTexture(barkC), aniso, true, 1, 2);
  all.push(bark);

  // 7. River Water Ripples
  const [waterC, waterCtx] = makeCanvas(256, 256);
  waterCtx.fillStyle = '#1d7e8c';
  waterCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    waterCtx.strokeStyle = Math.random() > 0.3 ? 'rgba(170,242,250,0.38)' : 'rgba(16,88,102,0.45)';
    waterCtx.lineWidth = 1.5 + Math.random() * 2.5;
    waterCtx.beginPath();
    waterCtx.moveTo(x, y);
    waterCtx.quadraticCurveTo(x + 14, y - 5, x + 28, y);
    waterCtx.stroke();
  }
  const water = configureTex(new THREE.CanvasTexture(waterC), aniso, true, 3, 4);
  all.push(water);

  // 8. Cascading Waterfall Streaks
  const [wfC, wfCtx] = makeCanvas(256, 256);
  const wfGrad = wfCtx.createLinearGradient(0, 0, 256, 0);
  wfGrad.addColorStop(0, '#3da5b5');
  wfGrad.addColorStop(0.5, '#7ee0eb');
  wfGrad.addColorStop(1, '#3da5b5');
  wfCtx.fillStyle = wfGrad;
  wfCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 256;
    wfCtx.fillStyle = 'rgba(240, 253, 255, 0.55)';
    wfCtx.fillRect(x, Math.random() * 256, 2 + Math.random() * 5, 32 + Math.random() * 90);
  }
  const waterfall = configureTex(new THREE.CanvasTexture(wfC), aniso, true, 2, 2);
  all.push(waterfall);

  // 9. Radial Soft Contact Shadow
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const sg = shadCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sg.addColorStop(0, 'rgba(6, 12, 8, 0.72)');
  sg.addColorStop(0.55, 'rgba(6, 12, 8, 0.32)');
  sg.addColorStop(1, 'rgba(6, 12, 8, 0)');
  shadCtx.fillStyle = sg;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;
  all.push(contactShadow);

  // 10. Volumetric Sunbeam Shaft
  const [rayC, rayCtx] = makeCanvas(128, 256);
  const rg = rayCtx.createLinearGradient(0, 0, 0, 256);
  rg.addColorStop(0, 'rgba(255, 245, 195, 0.34)');
  rg.addColorStop(0.7, 'rgba(255, 245, 195, 0.1)');
  rg.addColorStop(1, 'rgba(255, 245, 195, 0)');
  rayCtx.fillStyle = rg;
  rayCtx.fillRect(0, 0, 128, 256);
  const hg = rayCtx.createLinearGradient(0, 0, 128, 0);
  hg.addColorStop(0, 'rgba(0,0,0,1)');
  hg.addColorStop(0.5, 'rgba(0,0,0,0)');
  hg.addColorStop(1, 'rgba(0,0,0,1)');
  rayCtx.globalCompositeOperation = 'destination-out';
  rayCtx.fillStyle = hg;
  rayCtx.fillRect(0, 0, 128, 256);
  const sunbeam = new THREE.CanvasTexture(rayC);
  sunbeam.colorSpace = THREE.SRGBColorSpace;
  sunbeam.needsUpdate = true;
  all.push(sunbeam);

  return {
    pathDirt,
    pathBump,
    mossGrass,
    templeStone,
    woodPlank,
    bark,
    water,
    waterfall,
    contactShadow,
    sunbeam,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
