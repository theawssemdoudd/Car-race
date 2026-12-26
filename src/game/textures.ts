import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  kerbMap: THREE.CanvasTexture;
  desertGroundMap: THREE.CanvasTexture;
  mountainGroundMap: THREE.CanvasTexture;
  startBannerMap: THREE.CanvasTexture;
  boostPadMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleSoftMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  options: { repeatX?: number; repeatY?: number; srgb?: boolean; clamp?: boolean } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = Math.max(1, Math.min(8, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const rand = seededRandom(4217);

  // 1. Asphalt Albedo & Roughness
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const [roughC, roughCtx] = makeCanvas(512, 512);

  asphCtx.fillStyle = '#2c2f36';
  asphCtx.fillRect(0, 0, 512, 512);

  roughCtx.fillStyle = '#cfcfcf';
  roughCtx.fillRect(0, 0, 512, 512);

  // Aggregate stone speckle
  for (let i = 0; i < 14000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 30 + Math.floor(rand() * 34);
    const sz = rand() < 0.7 ? 1.5 : 2.6;
    asphCtx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    asphCtx.fillRect(x, y, sz, sz);

    const rv = 185 + Math.floor(rand() * 60);
    roughCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    roughCtx.fillRect(x, y, sz, sz);
  }

  // Subtle racing line rubber wear marks
  const gradL = asphCtx.createLinearGradient(120, 0, 210, 0);
  gradL.addColorStop(0, 'rgba(12,14,18,0)');
  gradL.addColorStop(0.5, 'rgba(12,14,18,0.22)');
  gradL.addColorStop(1, 'rgba(12,14,18,0)');
  asphCtx.fillStyle = gradL;
  asphCtx.fillRect(120, 0, 90, 512);

  const gradR = asphCtx.createLinearGradient(302, 0, 392, 0);
  gradR.addColorStop(0, 'rgba(12,14,18,0)');
  gradR.addColorStop(0.5, 'rgba(12,14,18,0.22)');
  gradR.addColorStop(1, 'rgba(12,14,18,0)');
  asphCtx.fillStyle = gradR;
  asphCtx.fillRect(302, 0, 90, 512);

  // Slightly shinier tire tracks in roughness map
  roughCtx.fillStyle = 'rgba(130,130,130,0.45)';
  roughCtx.fillRect(142, 0, 46, 512);
  roughCtx.fillRect(324, 0, 46, 512);

  // Subtle shoulder tarmac darker band
  asphCtx.fillStyle = 'rgba(18,20,25,0.35)';
  asphCtx.fillRect(0, 0, 32, 512);
  asphCtx.fillRect(480, 0, 32, 512);

  // Crisp edge lines
  asphCtx.fillStyle = '#e7e9ee';
  asphCtx.fillRect(26, 0, 9, 512);
  asphCtx.fillRect(477, 0, 9, 512);

  // Dashed center line
  asphCtx.fillStyle = 'rgba(240,242,245,0.88)';
  for (let y = 16; y < 512; y += 128) {
    asphCtx.fillRect(251, y, 10, 68);
  }

  // Painted markings are smoother
  roughCtx.fillStyle = 'rgba(155,155,155,0.75)';
  roughCtx.fillRect(26, 0, 9, 512);
  roughCtx.fillRect(477, 0, 9, 512);

  const asphaltMap = configureTexture(asphC, maxAnisotropy, { repeatX: 1, repeatY: 1, srgb: true });
  const asphaltRoughness = configureTexture(roughC, maxAnisotropy, { repeatX: 1, repeatY: 1, srgb: false });

  // 2. Red/White Apex Kerbs
  const [kerbC, kerbCtx] = makeCanvas(128, 256);
  for (let i = 0; i < 4; i++) {
    kerbCtx.fillStyle = i % 2 === 0 ? '#c92f26' : '#eceae4';
    kerbCtx.fillRect(0, i * 64, 128, 64);
  }
  // Light wear texture
  for (let i = 0; i < 600; i++) {
    kerbCtx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
    kerbCtx.fillRect(rand() * 128, rand() * 256, 3, 2);
  }
  const kerbMap = configureTexture(kerbC, maxAnisotropy, { repeatX: 1, repeatY: 1, srgb: true });

  // 3. Desert Sandstone Ground Texture
  const [desC, desCtx] = makeCanvas(512, 512);
  desCtx.fillStyle = '#c99768';
  desCtx.fillRect(0, 0, 512, 512);
  // Wind-swept dune ripples
  for (let y = 0; y < 512; y += 6) {
    const shade = Math.sin(y * 0.08) * 12;
    desCtx.fillStyle = `rgba(${200 + shade}, ${148 + shade * 0.8}, ${98 + shade * 0.6}, 0.35)`;
    desCtx.fillRect(0, y, 512, 4);
  }
  for (let i = 0; i < 9000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const light = rand() > 0.5;
    desCtx.fillStyle = light ? 'rgba(235, 200, 155, 0.25)' : 'rgba(135, 86, 48, 0.24)';
    const s = 1 + rand() * 3;
    desCtx.fillRect(x, y, s, s);
  }
  const desertGroundMap = configureTexture(desC, maxAnisotropy, { repeatX: 48, repeatY: 48, srgb: true });

  // 4. Mountain / Alpine Oasis Ground Texture
  const [mtnC, mtnCtx] = makeCanvas(512, 512);
  mtnCtx.fillStyle = '#556e4b';
  mtnCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 11000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const pick = rand();
    if (pick < 0.45) mtnCtx.fillStyle = 'rgba(66, 92, 56, 0.42)';
    else if (pick < 0.82) mtnCtx.fillStyle = 'rgba(104, 126, 78, 0.32)';
    else mtnCtx.fillStyle = 'rgba(130, 122, 108, 0.32)';
    const s = 1.5 + rand() * 4;
    mtnCtx.fillRect(x, y, s, s);
  }
  const mountainGroundMap = configureTexture(mtnC, maxAnisotropy, { repeatX: 48, repeatY: 48, srgb: true });

  // 5. Start/Finish Banner Texture
  const [banC, banCtx] = makeCanvas(512, 128);
  const cell = 32;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      banCtx.fillStyle = (x + y) % 2 === 0 ? '#12151c' : '#f2f4f7';
      banCtx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  const startBannerMap = configureTexture(banC, maxAnisotropy, { clamp: true, srgb: true });

  // 6. Boost Pad Texture (Glowing Amber-Cyan Chevrons)
  const [bstC, bstCtx] = makeCanvas(256, 512);
  bstCtx.fillStyle = 'rgba(10, 14, 22, 0.88)';
  bstCtx.fillRect(0, 0, 256, 512);
  bstCtx.strokeStyle = '#06b6d4';
  bstCtx.lineWidth = 8;
  bstCtx.strokeRect(8, 8, 240, 496);
  for (let i = 0; i < 4; i++) {
    const oy = 68 + i * 116;
    const grad = bstCtx.createLinearGradient(0, oy - 35, 0, oy + 45);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(1, '#22d3ee');
    bstCtx.fillStyle = grad;
    bstCtx.beginPath();
    bstCtx.moveTo(128, oy - 38);
    bstCtx.lineTo(222, oy + 26);
    bstCtx.lineTo(192, oy + 52);
    bstCtx.lineTo(128, oy + 6);
    bstCtx.lineTo(64, oy + 52);
    bstCtx.lineTo(34, oy + 26);
    bstCtx.closePath();
    bstCtx.fill();
  }
  const boostPadMap = configureTexture(bstC, maxAnisotropy, { clamp: true, srgb: true });

  // 7. Radial Contact Shadow under cars
  const [shC, shCtx] = makeCanvas(128, 256);
  const shGrad = shCtx.createRadialGradient(64, 128, 12, 64, 128, 60);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
  shGrad.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shGrad;
  shCtx.save();
  shCtx.translate(64, 128);
  shCtx.scale(1, 1.9);
  shCtx.beginPath();
  shCtx.arc(0, 0, 56, 0, Math.PI * 2);
  shCtx.fill();
  shCtx.restore();
  const contactShadowMap = configureTexture(shC, maxAnisotropy, { clamp: true, srgb: true });

  // 8. Soft Particle Sprite (smoke / dust / sparks)
  const [ptC, ptCtx] = makeCanvas(64, 64);
  const ptGrad = ptCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  ptGrad.addColorStop(0, 'rgba(255,255,255,1)');
  ptGrad.addColorStop(0.45, 'rgba(255,255,255,0.6)');
  ptGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ptCtx.fillStyle = ptGrad;
  ptCtx.fillRect(0, 0, 64, 64);
  const particleSoftMap = configureTexture(ptC, 1, { clamp: true, srgb: true });

  return {
    asphaltMap,
    asphaltRoughness,
    kerbMap,
    desertGroundMap,
    mountainGroundMap,
    startBannerMap,
    boostPadMap,
    contactShadowMap,
    particleSoftMap,
    dispose() {
      asphaltMap.dispose();
      asphaltRoughness.dispose();
      kerbMap.dispose();
      desertGroundMap.dispose();
      mountainGroundMap.dispose();
      startBannerMap.dispose();
      boostPadMap.dispose();
      contactShadowMap.dispose();
      particleSoftMap.dispose();
    },
  };
}
