import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  kerbMap: THREE.CanvasTexture;
  desertGroundMap: THREE.CanvasTexture;
  mountainGroundMap: THREE.CanvasTexture;
  cityGroundMap: THREE.CanvasTexture;
  cityFacadeMap: THREE.CanvasTexture;
  cityFacadeEmissive: THREE.CanvasTexture;
  coastGroundMap: THREE.CanvasTexture;
  circuitGroundMap: THREE.CanvasTexture;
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
  return [c, c.getContext('2d')!];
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
  asphCtx.fillStyle = '#2b2e36';
  asphCtx.fillRect(0, 0, 512, 512);
  roughCtx.fillStyle = '#cfcfcf';
  roughCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 14000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 30 + Math.floor(rand() * 32);
    const sz = rand() < 0.7 ? 1.5 : 2.5;
    asphCtx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    asphCtx.fillRect(x, y, sz, sz);
    const rv = 185 + Math.floor(rand() * 60);
    roughCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    roughCtx.fillRect(x, y, sz, sz);
  }

  for (const cx of [165, 347]) {
    const g = asphCtx.createLinearGradient(cx - 45, 0, cx + 45, 0);
    g.addColorStop(0, 'rgba(12,14,18,0)');
    g.addColorStop(0.5, 'rgba(12,14,18,0.22)');
    g.addColorStop(1, 'rgba(12,14,18,0)');
    asphCtx.fillStyle = g;
    asphCtx.fillRect(cx - 45, 0, 90, 512);
    roughCtx.fillStyle = 'rgba(130,130,130,0.45)';
    roughCtx.fillRect(cx - 22, 0, 44, 512);
  }

  asphCtx.fillStyle = 'rgba(18,20,25,0.38)';
  asphCtx.fillRect(0, 0, 32, 512);
  asphCtx.fillRect(480, 0, 32, 512);
  asphCtx.fillStyle = '#e7e9ee';
  asphCtx.fillRect(26, 0, 9, 512);
  asphCtx.fillRect(477, 0, 9, 512);
  asphCtx.fillStyle = 'rgba(240,242,245,0.86)';
  for (let y = 16; y < 512; y += 128) asphCtx.fillRect(251, y, 10, 68);
  roughCtx.fillStyle = 'rgba(155,155,155,0.75)';
  roughCtx.fillRect(26, 0, 9, 512);
  roughCtx.fillRect(477, 0, 9, 512);

  const asphaltMap = configureTexture(asphC, maxAnisotropy, { srgb: true });
  const asphaltRoughness = configureTexture(roughC, maxAnisotropy, { srgb: false });

  // 2. Red/White Apex Kerbs
  const [kerbC, kerbCtx] = makeCanvas(128, 256);
  for (let i = 0; i < 4; i++) {
    kerbCtx.fillStyle = i % 2 === 0 ? '#c92f26' : '#eceae4';
    kerbCtx.fillRect(0, i * 64, 128, 64);
  }
  for (let i = 0; i < 600; i++) {
    kerbCtx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
    kerbCtx.fillRect(rand() * 128, rand() * 256, 3, 2);
  }
  const kerbMap = configureTexture(kerbC, maxAnisotropy, { srgb: true });

  // 3. Desert Sandstone Ground
  const [desC, desCtx] = makeCanvas(512, 512);
  desCtx.fillStyle = '#c99768';
  desCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 6) {
    const shade = Math.sin(y * 0.08) * 12;
    desCtx.fillStyle = `rgba(${200 + shade}, ${148 + shade * 0.8}, ${98 + shade * 0.6}, 0.35)`;
    desCtx.fillRect(0, y, 512, 4);
  }
  for (let i = 0; i < 8000; i++) {
    desCtx.fillStyle = rand() > 0.5 ? 'rgba(235,200,155,0.24)' : 'rgba(135,86,48,0.24)';
    const s = 1 + rand() * 3;
    desCtx.fillRect(rand() * 512, rand() * 512, s, s);
  }
  const desertGroundMap = configureTexture(desC, maxAnisotropy, { repeatX: 48, repeatY: 48, srgb: true });

  // 4. Mountain / Alpine Ground
  const [mtnC, mtnCtx] = makeCanvas(512, 512);
  mtnCtx.fillStyle = '#536c49';
  mtnCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9500; i++) {
    const pick = rand();
    mtnCtx.fillStyle =
      pick < 0.45 ? 'rgba(66,92,56,0.42)' : pick < 0.82 ? 'rgba(104,126,78,0.32)' : 'rgba(130,122,108,0.32)';
    const s = 1.5 + rand() * 4;
    mtnCtx.fillRect(rand() * 512, rand() * 512, s, s);
  }
  const mountainGroundMap = configureTexture(mtnC, maxAnisotropy, { repeatX: 48, repeatY: 48, srgb: true });

  // 5. Modern City Urban Concrete Plaza Ground
  const [cityGC, cityGCtx] = makeCanvas(512, 512);
  cityGCtx.fillStyle = '#252a34';
  cityGCtx.fillRect(0, 0, 512, 512);
  cityGCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  cityGCtx.lineWidth = 2;
  for (let p = 0; p < 512; p += 64) {
    cityGCtx.beginPath();
    cityGCtx.moveTo(p, 0);
    cityGCtx.lineTo(p, 512);
    cityGCtx.stroke();
    cityGCtx.beginPath();
    cityGCtx.moveTo(0, p);
    cityGCtx.lineTo(512, p);
    cityGCtx.stroke();
  }
  for (let i = 0; i < 5000; i++) {
    const v = 32 + Math.floor(rand() * 24);
    cityGCtx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    cityGCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const cityGroundMap = configureTexture(cityGC, maxAnisotropy, { repeatX: 36, repeatY: 36, srgb: true });

  // 6. City Skyscraper Glass Facade (Albedo + Emissive Window Grid)
  const [facC, facCtx] = makeCanvas(256, 512);
  const [facEC, facECtx] = makeCanvas(256, 512);
  facCtx.fillStyle = '#182030';
  facCtx.fillRect(0, 0, 256, 512);
  facECtx.fillStyle = '#000000';
  facECtx.fillRect(0, 0, 256, 512);

  for (let row = 0; row < 28; row++) {
    for (let col = 0; col < 10; col++) {
      const wx = 10 + col * 24;
      const wy = 10 + row * 18;
      facCtx.fillStyle = '#243248';
      facCtx.fillRect(wx, wy, 16, 11);
      const lit = rand();
      if (lit > 0.56) {
        const warm = rand() > 0.35;
        const color = warm
          ? `rgba(255, ${205 + Math.floor(rand() * 40)}, ${135 + Math.floor(rand() * 40)}, 0.95)`
          : `rgba(${130 + Math.floor(rand() * 50)}, ${210 + Math.floor(rand() * 40)}, 255, 0.9)`;
        facCtx.fillStyle = color;
        facCtx.fillRect(wx, wy, 16, 11);
        facECtx.fillStyle = color;
        facECtx.fillRect(wx, wy, 16, 11);
      }
    }
  }
  const cityFacadeMap = configureTexture(facC, maxAnisotropy, { repeatX: 1, repeatY: 1, srgb: true });
  const cityFacadeEmissive = configureTexture(facEC, maxAnisotropy, { repeatX: 1, repeatY: 1, srgb: true });

  // 7. Coastal Warm Sand Ground
  const [cstC, cstCtx] = makeCanvas(512, 512);
  cstCtx.fillStyle = '#dec499';
  cstCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8500; i++) {
    cstCtx.fillStyle = rand() > 0.5 ? 'rgba(248,236,210,0.32)' : 'rgba(182,150,104,0.28)';
    const s = 1.5 + rand() * 3;
    cstCtx.fillRect(rand() * 512, rand() * 512, s, s);
  }
  const coastGroundMap = configureTexture(cstC, maxAnisotropy, { repeatX: 48, repeatY: 48, srgb: true });

  // 8. Grand Prix Circuit Manicured Turf
  const [cirC, cirCtx] = makeCanvas(512, 512);
  for (let i = 0; i < 16; i++) {
    cirCtx.fillStyle = i % 2 === 0 ? '#3f7344' : '#4a814f';
    cirCtx.fillRect(0, i * 32, 512, 32);
  }
  for (let i = 0; i < 6000; i++) {
    cirCtx.fillStyle = rand() > 0.5 ? 'rgba(92,148,88,0.25)' : 'rgba(42,78,46,0.25)';
    cirCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const circuitGroundMap = configureTexture(cirC, maxAnisotropy, { repeatX: 44, repeatY: 44, srgb: true });

  // 9. Start/Finish Checkered Banner
  const [banC, banCtx] = makeCanvas(512, 128);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      banCtx.fillStyle = (x + y) % 2 === 0 ? '#12151c' : '#f2f4f7';
      banCtx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const startBannerMap = configureTexture(banC, maxAnisotropy, { clamp: true, srgb: true });

  // 10. Boost Pad Chevrons
  const [bstC, bstCtx] = makeCanvas(256, 512);
  bstCtx.fillStyle = 'rgba(10, 14, 22, 0.9)';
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

  // 11. Contact Shadow
  const [shC, shCtx] = makeCanvas(128, 256);
  const shGrad = shCtx.createRadialGradient(64, 128, 12, 64, 128, 60);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.72)');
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

  // 12. Soft Particle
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
    cityGroundMap,
    cityFacadeMap,
    cityFacadeEmissive,
    coastGroundMap,
    circuitGroundMap,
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
      cityGroundMap.dispose();
      cityFacadeMap.dispose();
      cityFacadeEmissive.dispose();
      coastGroundMap.dispose();
      circuitGroundMap.dispose();
      startBannerMap.dispose();
      boostPadMap.dispose();
      contactShadowMap.dispose();
      particleSoftMap.dispose();
    },
  };
}
