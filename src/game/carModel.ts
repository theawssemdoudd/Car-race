import * as THREE from 'three';
import type {
  BodyKitStyle,
  ChassisStyle,
  DecalStyle,
  RimStyle,
  SpoilerStyle,
} from './types';

export interface CarVisualOptions {
  body: string;
  accent: string;
  stripe: string;
  chassis?: ChassisStyle;
  rimStyle?: RimStyle;
  rimColor?: string;
  spoiler?: SpoilerStyle;
  bodyKit?: BodyKitStyle;
  decal?: DecalStyle;
  isPlayer?: boolean;
  isPolice?: boolean;
  isTraffic?: boolean;
}

export interface CarVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheelSpinGroups: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  paintMat: THREE.MeshPhysicalMaterial;
  policeRedMat?: THREE.MeshStandardMaterial;
  policeBlueMat?: THREE.MeshStandardMaterial;
  setDamageVisual: (damagePct: number) => void;
  dispose: () => void;
}

function makeHullShape(chassis: ChassisStyle): { hull: THREE.Shape; canopy: THREE.Shape; width: number; canopyY: number } {
  const hull = new THREE.Shape();
  const canopy = new THREE.Shape();

  if (chassis === 'suv') {
    hull.moveTo(-2.15, 0.36);
    hull.lineTo(-1.92, 0.85);
    hull.lineTo(-0.82, 0.98);
    hull.lineTo(1.98, 1.02);
    hull.lineTo(2.14, 0.78);
    hull.lineTo(2.18, 0.42);
    hull.lineTo(1.88, 0.32);
    hull.lineTo(-1.95, 0.32);
    hull.closePath();

    canopy.moveTo(-0.85, 0);
    canopy.lineTo(-0.42, 0.62);
    canopy.lineTo(1.65, 0.62);
    canopy.lineTo(1.96, 0.12);
    canopy.lineTo(1.98, 0);
    canopy.closePath();
    return { hull, canopy, width: 1.88, canopyY: 1.24 };
  }

  if (chassis === 'muscle') {
    hull.moveTo(-2.22, 0.34);
    hull.lineTo(-2.05, 0.74);
    hull.lineTo(-0.72, 0.86);
    hull.lineTo(0.85, 0.88);
    hull.lineTo(1.9, 0.94);
    hull.lineTo(2.22, 0.76);
    hull.lineTo(2.22, 0.4);
    hull.lineTo(1.9, 0.28);
    hull.lineTo(-2.0, 0.28);
    hull.closePath();

    canopy.moveTo(-0.76, 0);
    canopy.lineTo(-0.22, 0.46);
    canopy.lineTo(0.76, 0.46);
    canopy.lineTo(1.42, 0.06);
    canopy.lineTo(1.46, 0);
    canopy.closePath();
    return { hull, canopy, width: 1.82, canopyY: 1.09 };
  }

  if (chassis === 'hyper') {
    hull.moveTo(-2.24, 0.26);
    hull.lineTo(-1.82, 0.52);
    hull.lineTo(-0.92, 0.72);
    hull.lineTo(0.2, 0.78);
    hull.lineTo(1.55, 0.86);
    hull.lineTo(2.16, 0.68);
    hull.lineTo(2.2, 0.36);
    hull.lineTo(1.86, 0.24);
    hull.lineTo(-1.98, 0.24);
    hull.closePath();

    canopy.moveTo(-1.05, 0);
    canopy.lineTo(-0.28, 0.42);
    canopy.lineTo(0.45, 0.44);
    canopy.lineTo(1.26, 0.06);
    canopy.lineTo(1.3, 0);
    canopy.closePath();
    return { hull, canopy, width: 1.88, canopyY: 0.98 };
  }

  if (chassis === 'gt') {
    hull.moveTo(-2.18, 0.28);
    hull.lineTo(-1.88, 0.56);
    hull.lineTo(-0.85, 0.79);
    hull.lineTo(0.85, 0.84);
    hull.lineTo(1.85, 0.88);
    hull.lineTo(2.18, 0.74);
    hull.lineTo(2.2, 0.38);
    hull.lineTo(1.9, 0.26);
    hull.lineTo(-1.98, 0.26);
    hull.closePath();

    canopy.moveTo(-0.92, 0);
    canopy.lineTo(-0.25, 0.45);
    canopy.lineTo(0.55, 0.46);
    canopy.lineTo(1.28, 0.08);
    canopy.lineTo(1.32, 0);
    canopy.closePath();
    return { hull, canopy, width: 1.82, canopyY: 1.04 };
  }

  if (chassis === 'rally') {
    hull.moveTo(-2.06, 0.32);
    hull.lineTo(-1.86, 0.68);
    hull.lineTo(-0.82, 0.84);
    hull.lineTo(0.95, 0.88);
    hull.lineTo(1.92, 0.92);
    hull.lineTo(2.08, 0.72);
    hull.lineTo(2.1, 0.38);
    hull.lineTo(1.82, 0.28);
    hull.lineTo(-1.88, 0.28);
    hull.closePath();

    canopy.moveTo(-0.82, 0);
    canopy.lineTo(-0.34, 0.54);
    canopy.lineTo(0.92, 0.54);
    canopy.lineTo(1.52, 0.08);
    canopy.lineTo(1.56, 0);
    canopy.closePath();
    return { hull, canopy, width: 1.72, canopyY: 1.12 };
  }

  // Default coupe
  hull.moveTo(-2.12, 0.32);
  hull.lineTo(-1.82, 0.56);
  hull.lineTo(-0.88, 0.78);
  hull.lineTo(-0.22, 0.84);
  hull.lineTo(0.85, 0.86);
  hull.lineTo(1.75, 0.92);
  hull.lineTo(2.14, 0.78);
  hull.lineTo(2.18, 0.42);
  hull.lineTo(1.88, 0.26);
  hull.lineTo(-1.95, 0.26);
  hull.closePath();

  canopy.moveTo(-0.98, 0);
  canopy.lineTo(-0.28, 0.46);
  canopy.lineTo(0.55, 0.47);
  canopy.lineTo(1.25, 0.08);
  canopy.lineTo(1.3, 0);
  canopy.closePath();
  return { hull, canopy, width: 1.72, canopyY: 1.07 };
}

export function buildSportsCar(
  opts: CarVisualOptions,
  contactShadowTex: THREE.Texture,
): CarVisual {
  const chassis = opts.chassis ?? 'coupe';
  const rimStyle = opts.rimStyle ?? 'sport';
  const spoiler = opts.isTraffic ? 'none' : opts.spoiler ?? 'lip';
  const bodyKit = opts.isTraffic ? 'stock' : opts.bodyKit ?? 'stock';
  const decal = opts.isTraffic ? 'none' : opts.decal ?? 'center';
  const kitWide = bodyKit === 'wide' ? 0.14 : bodyKit === 'track' ? 0.16 : bodyKit === 'street' ? 0.06 : 0;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const baseColor = new THREE.Color(opts.body);
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      metalness: opts.isTraffic ? 0.35 : 0.66,
      roughness: opts.isTraffic ? 0.42 : 0.2,
      clearcoat: opts.isTraffic ? 0.45 : 1.0,
      clearcoatRoughness: 0.08,
    }),
  );

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.accent),
      metalness: 0.28,
      roughness: 0.58,
    }),
  );

  const stripeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(opts.stripe),
      metalness: 0.28,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1320,
      metalness: 0.12,
      roughness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.86,
    }),
  );

  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16171b, metalness: 0.05, roughness: 0.9 }));
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.rimColor ?? '#d0d6e0'),
      metalness: 0.92,
      roughness: 0.18,
    }),
  );
  const caliperMat = trackMat(new THREE.MeshStandardMaterial({ color: baseColor.clone(), metalness: 0.45, roughness: 0.35 }));
  const chromeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbfc7d4, metalness: 0.95, roughness: 0.16 }));
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xfff0c4,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const brakeLightsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f1111,
      emissive: 0xff2218,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    }),
  );

  // Soft radial contact shadow
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const shadowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.15 + kitWide * 2, 5.45)), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.045;
  root.add(shadowPlane);

  const { hull, canopy, width, canopyY } = makeHullShape(chassis);
  const bodyW = width + kitWide;

  // 1. Primary Sculpted Hull
  const hullGeo = trackGeo(
    new THREE.ExtrudeGeometry(hull, {
      depth: bodyW,
      bevelEnabled: true,
      bevelThickness: 0.13,
      bevelSize: 0.085,
      bevelSegments: 3,
      curveSegments: 8,
    }),
  );
  hullGeo.center();
  hullGeo.rotateY(-Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, paintMat);
  hullMesh.position.set(0, chassis === 'suv' ? 0.68 : 0.58, 0);
  hullMesh.castShadow = !opts.isTraffic;
  hullMesh.receiveShadow = true;
  bodyGroup.add(hullMesh);

  // 2. Cockpit Canopy
  const canopyGeo = trackGeo(
    new THREE.ExtrudeGeometry(canopy, {
      depth: bodyW * 0.72,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.065,
      bevelSegments: 3,
    }),
  );
  canopyGeo.center();
  canopyGeo.rotateY(-Math.PI / 2);
  const canopyMesh = new THREE.Mesh(canopyGeo, glassMat);
  canopyMesh.position.set(0, canopyY, 0.14);
  canopyMesh.castShadow = !opts.isTraffic;
  bodyGroup.add(canopyMesh);

  const roofCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bodyW * 0.66, 0.06, chassis === 'suv' ? 1.8 : 0.92)),
    opts.isPolice ? stripeMat : paintMat,
  );
  roofCap.position.set(0, canopyY + (chassis === 'suv' ? 0.34 : 0.25), chassis === 'suv' ? 0.22 : 0.05);
  bodyGroup.add(roofCap);

  // 3. Decals / Racing Stripes
  if (decal === 'center') {
    const hs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.032, 1.48)), stripeMat);
    hs.position.set(0, chassis === 'suv' ? 1.01 : 0.87, -1.24);
    hs.rotation.x = 0.15;
    bodyGroup.add(hs);
    const rs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.028, 0.92)), stripeMat);
    rs.position.set(0, canopyY + (chassis === 'suv' ? 0.37 : 0.285), 0.05);
    bodyGroup.add(rs);
  } else if (decal === 'dual') {
    for (const dx of [-0.22, 0.22]) {
      const hs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.032, 1.48)), stripeMat);
      hs.position.set(dx, chassis === 'suv' ? 1.01 : 0.87, -1.24);
      hs.rotation.x = 0.15;
      bodyGroup.add(hs);
      const rs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.028, 0.92)), stripeMat);
      rs.position.set(dx, canopyY + (chassis === 'suv' ? 0.37 : 0.285), 0.05);
      bodyGroup.add(rs);
    }
  } else if (decal === 'side') {
    for (const sx of [-1, 1]) {
      const sideBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.14, 2.35)), stripeMat);
      sideBar.position.set(sx * (bodyW * 0.5 + 0.12), 0.56, 0.05);
      bodyGroup.add(sideBar);
    }
  }

  // 4. Lower Aero Kit (Front Splitter, Side Skirts, Rear Diffuser)
  const splitterDepth = bodyKit === 'track' ? 0.66 : bodyKit === 'street' || bodyKit === 'wide' ? 0.56 : 0.44;
  const frontSplitter = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bodyW + 0.3, 0.075, splitterDepth)),
    carbonMat,
  );
  frontSplitter.position.set(0, 0.24, -2.08);
  bodyGroup.add(frontSplitter);

  const skirtGeo = trackGeo(new THREE.BoxGeometry(0.16 + kitWide * 0.5, 0.13, 2.38));
  const skirtL = new THREE.Mesh(skirtGeo, carbonMat);
  skirtL.position.set(-(bodyW * 0.5 + 0.11), 0.28, 0.02);
  const skirtR = new THREE.Mesh(skirtGeo, carbonMat);
  skirtR.position.set(bodyW * 0.5 + 0.11, 0.28, 0.02);
  bodyGroup.add(skirtL, skirtR);

  const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bodyW + 0.04, 0.22, 0.28)), carbonMat);
  diffuser.position.set(0, 0.31, 2.12);
  bodyGroup.add(diffuser);

  // Side mirrors
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.08, 0.14));
  const mL = new THREE.Mesh(mirrorGeo, paintMat);
  mL.position.set(-(bodyW * 0.5 + 0.08), 0.99, -0.52);
  const mR = new THREE.Mesh(mirrorGeo, paintMat);
  mR.position.set(bodyW * 0.5 + 0.08, 0.99, -0.52);
  bodyGroup.add(mL, mR);

  // 5. Customizable Spoilers
  if (spoiler === 'lip') {
    const lip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bodyW + 0.08, 0.08, 0.22)), carbonMat);
    lip.position.set(0, 0.96, 2.08);
    lip.rotation.x = -0.25;
    bodyGroup.add(lip);
  } else if (spoiler === 'gt') {
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.42, 0.22));
    const sL = new THREE.Mesh(strutGeo, carbonMat);
    sL.position.set(-0.56, 1.13, 1.88);
    sL.rotation.x = 0.2;
    const sR = new THREE.Mesh(strutGeo, carbonMat);
    sR.position.set(0.56, 1.13, 1.88);
    sR.rotation.x = 0.2;
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bodyW + 0.24, 0.06, 0.42)), carbonMat);
    blade.position.set(0, 1.35, 1.98);
    blade.rotation.x = -0.11;
    const epGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.28, 0.48));
    const eL = new THREE.Mesh(epGeo, paintMat);
    eL.position.set(-(bodyW * 0.5 + 0.12), 1.34, 1.98);
    const eR = new THREE.Mesh(epGeo, paintMat);
    eR.position.set(bodyW * 0.5 + 0.12, 1.34, 1.98);
    bodyGroup.add(sL, sR, blade, eL, eR);
  } else if (spoiler === 'aero') {
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.54, 0.26));
    const sL = new THREE.Mesh(strutGeo, carbonMat);
    sL.position.set(-0.62, 1.2, 1.92);
    sL.rotation.x = 0.26;
    const sR = new THREE.Mesh(strutGeo, carbonMat);
    sR.position.set(0.62, 1.2, 1.92);
    sR.rotation.x = 0.26;
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bodyW + 0.46, 0.06, 0.48)), carbonMat);
    blade.position.set(0, 1.48, 2.02);
    blade.rotation.x = -0.14;
    const upperBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bodyW + 0.42, 0.04, 0.28)), paintMat);
    upperBlade.position.set(0, 1.56, 2.1);
    upperBlade.rotation.x = -0.18;
    const epGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.36, 0.56));
    const eL = new THREE.Mesh(epGeo, stripeMat);
    eL.position.set(-(bodyW * 0.5 + 0.23), 1.48, 2.04);
    const eR = new THREE.Mesh(epGeo, stripeMat);
    eR.position.set(bodyW * 0.5 + 0.23, 1.48, 2.04);
    bodyGroup.add(sL, sR, blade, upperBlade, eL, eR);
  }

  // 6. Police Interceptor Flashing Lightbar
  let policeRedMat: THREE.MeshStandardMaterial | undefined;
  let policeBlueMat: THREE.MeshStandardMaterial | undefined;
  if (opts.isPolice) {
    const barHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.12, 0.28)), carbonMat);
    barHousing.position.set(0, canopyY + 0.34, 0.08);
    bodyGroup.add(barHousing);

    policeRedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1e1e, emissiveIntensity: 3.5, roughness: 0.15 }),
    );
    policeBlueMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2266ff, emissive: 0x2277ff, emissiveIntensity: 0.4, roughness: 0.15 }),
    );
    const rPod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.11, 0.22)), policeRedMat);
    rPod.position.set(-0.3, canopyY + 0.42, 0.08);
    const bPod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.11, 0.22)), policeBlueMat);
    bPod.position.set(0.3, canopyY + 0.42, 0.08);
    bodyGroup.add(rPod, bPod);

    // Push bumper
    const pushBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.36, 0.18)), carbonMat);
    pushBar.position.set(0, 0.44, -2.28);
    bodyGroup.add(pushBar);
  }

  // 7. Headlights & Tail Bar
  const hlGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.09, 0.14));
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(-0.62, 0.56, -2.14);
  hlL.rotation.y = 0.18;
  const hlR = new THREE.Mesh(hlGeo, headlightMat);
  hlR.position.set(0.62, 0.56, -2.14);
  hlR.rotation.y = -0.18;
  bodyGroup.add(hlL, hlR);

  const tailBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bodyW - 0.04, 0.085, 0.08)), brakeLightsMat);
  tailBar.position.set(0, 0.72, 2.24);
  bodyGroup.add(tailBar);

  // 8. Exhaust + Nitro Flames
  const exhaustGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.24, 10));
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, chromeMat);
  exL.position.set(-0.36, 0.34, 2.24);
  const exR = new THREE.Mesh(exhaustGeo, chromeMat);
  exR.position.set(0.36, 0.34, 2.24);
  bodyGroup.add(exL, exR);

  const nitroFlames: THREE.Mesh[] = [];
  if (!opts.isTraffic) {
    const flameGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.95, 10));
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.48);
    const flameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const flameInnerMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    for (const x of [-0.36, 0.36]) {
      const outer = new THREE.Mesh(flameGeo, flameMat);
      outer.position.set(x, 0.34, 2.32);
      outer.visible = false;
      bodyGroup.add(outer);
      nitroFlames.push(outer);
      const inner = new THREE.Mesh(flameGeo, flameInnerMat);
      inner.scale.set(0.55, 0.55, 0.65);
      inner.position.set(x, 0.34, 2.32);
      inner.visible = false;
      bodyGroup.add(inner);
      nitroFlames.push(inner);
    }
  }

  // Player identification roof fin
  if (opts.isPlayer) {
    const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.14, 0.36)), stripeMat);
    fin.position.set(0, canopyY + (chassis === 'suv' ? 0.42 : 0.33), 0.32);
    bodyGroup.add(fin);
  }

  // 9. Four Detailed Customizable Wheels
  const wheelOffset = bodyW * 0.5 + 0.12;
  const rScale = chassis === 'suv' ? 1.15 : 1.0;
  const wheelPositions = [
    { x: -wheelOffset, z: -1.36, front: true, radius: 0.37 * rScale, width: 0.32 + kitWide * 0.3 },
    { x: wheelOffset, z: -1.36, front: true, radius: 0.37 * rScale, width: 0.32 + kitWide * 0.3 },
    { x: -wheelOffset - 0.02, z: 1.32, front: false, radius: 0.4 * rScale, width: 0.38 + kitWide * 0.4 },
    { x: wheelOffset + 0.02, z: 1.32, front: false, radius: 0.4 * rScale, width: 0.38 + kitWide * 0.4 },
  ];

  const wheelSpinGroups: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const spokeCount = rimStyle === 'classic' ? 8 : rimStyle === 'turbine' ? 6 : rimStyle === 'aero' ? 4 : 5;
  const spokeThick = rimStyle === 'aero' ? 0.1 : rimStyle === 'classic' ? 0.036 : 0.055;

  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wp.radius, wp.z);
    root.add(pivot);
    if (wp.front) frontSteerPivots.push(pivot);

    const caliper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wp.width * 0.42, wp.radius * 0.55, wp.radius * 0.36)),
      caliperMat,
    );
    caliper.position.set(wp.x < 0 ? 0.02 : -0.02, 0.04, -wp.radius * 0.32);
    pivot.add(caliper);

    const spinGroup = new THREE.Group();
    pivot.add(spinGroup);
    wheelSpinGroups.push(spinGroup);

    const tireGeo = trackGeo(new THREE.CylinderGeometry(wp.radius, wp.radius, wp.width, 18));
    tireGeo.rotateZ(Math.PI / 2);
    const tireMesh = new THREE.Mesh(tireGeo, tireMat);
    tireMesh.castShadow = !opts.isTraffic;
    spinGroup.add(tireMesh);

    const sideSign = wp.x < 0 ? -1 : 1;
    const rimGeo = trackGeo(new THREE.CylinderGeometry(wp.radius * 0.65, wp.radius * 0.65, wp.width + 0.025, 16));
    rimGeo.rotateZ(Math.PI / 2);
    spinGroup.add(new THREE.Mesh(rimGeo, rimMat));

    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.03, wp.radius * 1.16, spokeThick));
    for (let s = 0; s < spokeCount; s++) {
      const sp = new THREE.Mesh(spokeGeo, rimStyle === 'aero' ? rimMat : carbonMat);
      sp.position.x = sideSign * (wp.width * 0.5 + 0.015);
      sp.rotation.x = (s / spokeCount) * Math.PI * 2 + (rimStyle === 'turbine' ? 0.3 : 0);
      spinGroup.add(sp);
    }

    const hubGeo = trackGeo(new THREE.CylinderGeometry(wp.radius * 0.19, wp.radius * 0.19, 0.05, 10));
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, caliperMat);
    hub.position.x = sideSign * (wp.width * 0.5 + 0.02);
    spinGroup.add(hub);
  }

  const darkened = baseColor.clone().multiplyScalar(0.62);

  return {
    root,
    bodyGroup,
    wheelSpinGroups,
    frontSteerPivots,
    brakeLightsMat,
    headlightMat,
    nitroFlames,
    paintMat,
    policeRedMat,
    policeBlueMat,
    setDamageVisual(damagePct: number) {
      const ratio = THREE.MathUtils.clamp(damagePct / 100, 0, 1);
      paintMat.color.copy(baseColor).lerp(darkened, ratio * 0.65);
      paintMat.roughness = (opts.isTraffic ? 0.42 : 0.2) + ratio * 0.45;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
