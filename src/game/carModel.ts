import * as THREE from 'three';

export interface CarVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheelSpinGroups: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  paintMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export interface CarColors {
  body: string;
  accent: string;
  stripe: string;
}

export function buildSportsCar(
  colors: CarColors,
  contactShadowTex: THREE.Texture,
  isPlayer: boolean,
): CarVisual {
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

  // PBR Materials with clear roughness/metalness contrast (>= 0.25 separation)
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colors.body),
      metalness: 0.62,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colors.accent),
      metalness: 0.25,
      roughness: 0.62,
    }),
  );

  const stripeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colors.stripe),
      metalness: 0.28,
      roughness: 0.26,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1320,
      metalness: 0.1,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.86,
    }),
  );

  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x17181c,
      metalness: 0.05,
      roughness: 0.9,
    }),
  );

  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0d6e0,
      metalness: 0.92,
      roughness: 0.2,
    }),
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colors.body),
      metalness: 0.4,
      roughness: 0.35,
    }),
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbfc7d4,
      metalness: 0.95,
      roughness: 0.16,
    }),
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xfff0c4,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const brakeLightsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f1111,
      emissive: 0xff2218,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.1,
    }),
  );

  // Soft radial contact shadow plane grounded beneath the car
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const shadowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.0, 5.4)), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.045;
  root.add(shadowPlane);

  // 1. Primary sculpted side-profile chassis (ExtrudeGeometry with bevel)
  // Shape is drawn in Z (horizontal) vs Y (vertical), then rotated around Y so front is -Z
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-2.12, 0.32); // front bumper low
  hullShape.lineTo(-1.82, 0.56); // front nose slope
  hullShape.lineTo(-0.88, 0.78); // hood top
  hullShape.lineTo(-0.22, 0.84); // cowl
  hullShape.lineTo(0.85, 0.86); // beltline rear
  hullShape.lineTo(1.75, 0.92); // rear haunch
  hullShape.lineTo(2.14, 0.78); // tail upper
  hullShape.lineTo(2.18, 0.42); // rear bumper
  hullShape.lineTo(1.88, 0.26); // diffuser tuck
  hullShape.lineTo(-1.95, 0.26); // undertray
  hullShape.closePath();

  const hullGeo = trackGeo(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 1.72,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.09,
      bevelSegments: 3,
      curveSegments: 8,
    }),
  );
  hullGeo.center();
  // Rotate so shape's X (-2.12..2.18) maps onto Z (-Z front, +Z rear)
  hullGeo.rotateY(-Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, paintMat);
  hullMesh.position.set(0, 0.58, 0);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyGroup.add(hullMesh);

  // 2. Sculpted Cockpit Canopy (Beveled extrusion)
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-0.98, 0.0);
  canopyShape.lineTo(-0.28, 0.46);
  canopyShape.lineTo(0.55, 0.47);
  canopyShape.lineTo(1.25, 0.08);
  canopyShape.lineTo(1.3, 0.0);
  canopyShape.closePath();

  const canopyGeo = trackGeo(
    new THREE.ExtrudeGeometry(canopyShape, {
      depth: 1.24,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.07,
      bevelSegments: 3,
    }),
  );
  canopyGeo.center();
  canopyGeo.rotateY(-Math.PI / 2);
  const canopyMesh = new THREE.Mesh(canopyGeo, glassMat);
  canopyMesh.position.set(0, 1.07, 0.14);
  canopyMesh.castShadow = true;
  bodyGroup.add(canopyMesh);

  // Roof cap painted panel over canopy center
  const roofCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.06, 0.92)), paintMat);
  roofCap.position.set(0, 1.32, 0.05);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  // Center racing stripe running from nose across hood, roof, and tail
  const hoodStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.035, 1.5)), stripeMat);
  hoodStripe.position.set(0, 0.87, -1.22);
  hoodStripe.rotation.x = 0.16;
  bodyGroup.add(hoodStripe);

  const roofStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.03, 0.94)), stripeMat);
  roofStripe.position.set(0, 1.355, 0.05);
  bodyGroup.add(roofStripe);

  const rearStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.035, 0.86)), stripeMat);
  rearStripe.position.set(0, 0.97, 1.55);
  rearStripe.rotation.x = -0.06;
  bodyGroup.add(rearStripe);

  // 3. Lower Aero Kit: Front Splitter, Side Skirts, Rear Diffuser
  const frontSplitter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.02, 0.07, 0.52)), carbonMat);
  frontSplitter.position.set(0, 0.24, -2.06);
  frontSplitter.castShadow = true;
  bodyGroup.add(frontSplitter);

  const skirtGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.13, 2.38));
  const skirtL = new THREE.Mesh(skirtGeo, carbonMat);
  skirtL.position.set(-0.98, 0.28, 0.02);
  const skirtR = new THREE.Mesh(skirtGeo, carbonMat);
  skirtR.position.set(0.98, 0.28, 0.02);
  bodyGroup.add(skirtL, skirtR);

  const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.22, 0.28)), carbonMat);
  diffuser.position.set(0, 0.31, 2.12);
  bodyGroup.add(diffuser);

  // Diffuser fins
  const finGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.22, 0.24));
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(finGeo, carbonMat);
    fin.position.set(i * 0.28, 0.3, 2.2);
    bodyGroup.add(fin);
  }

  // Front grille air intake
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.18, 0.08)), carbonMat);
  grille.position.set(0, 0.39, -2.23);
  bodyGroup.add(grille);

  // 4. Side mirrors
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.08, 0.14));
  const mirrorL = new THREE.Mesh(mirrorGeo, paintMat);
  mirrorL.position.set(-0.92, 0.99, -0.52);
  const mirrorR = new THREE.Mesh(mirrorGeo, paintMat);
  mirrorR.position.set(0.92, 0.99, -0.52);
  bodyGroup.add(mirrorL, mirrorR);

  // 5. Rear GT Wing Spoiler with Dual Struts & Endplates
  const wingStrutGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.42, 0.22));
  const strutL = new THREE.Mesh(wingStrutGeo, carbonMat);
  strutL.position.set(-0.56, 1.13, 1.88);
  strutL.rotation.x = 0.2;
  const strutR = new THREE.Mesh(wingStrutGeo, carbonMat);
  strutR.position.set(0.56, 1.13, 1.88);
  strutR.rotation.x = 0.2;
  bodyGroup.add(strutL, strutR);

  const wingBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.06, 0.42)), carbonMat);
  wingBlade.position.set(0, 1.35, 1.98);
  wingBlade.rotation.x = -0.11;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);

  const endplateGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.28, 0.48));
  const epL = new THREE.Mesh(endplateGeo, paintMat);
  epL.position.set(-0.99, 1.34, 1.98);
  const epR = new THREE.Mesh(endplateGeo, paintMat);
  epR.position.set(0.99, 1.34, 1.98);
  bodyGroup.add(epL, epR);

  // 6. Headlights & Brake/Tail Light Bar
  const hlGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.09, 0.14));
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(-0.62, 0.56, -2.14);
  hlL.rotation.y = 0.18;
  const hlR = new THREE.Mesh(hlGeo, headlightMat);
  hlR.position.set(0.62, 0.56, -2.14);
  hlR.rotation.y = -0.18;
  bodyGroup.add(hlL, hlR);

  const tailBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.08, 0.08)), brakeLightsMat);
  tailBar.position.set(0, 0.72, 2.24);
  bodyGroup.add(tailBar);

  // 7. Dual Exhaust Pipes + Nitro Flame Cones
  const exhaustGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.24, 12));
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, chromeMat);
  exL.position.set(-0.36, 0.34, 2.24);
  const exR = new THREE.Mesh(exhaustGeo, chromeMat);
  exR.position.set(0.36, 0.34, 2.24);
  bodyGroup.add(exL, exR);

  const nitroFlames: THREE.Mesh[] = [];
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

  // Subtle player indicator fin on roof so player car reads unmistakably in overview/crowds
  if (isPlayer) {
    const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.14, 0.36)), stripeMat);
    fin.position.set(0, 1.4, 0.34);
    bodyGroup.add(fin);
  }

  // 8. Four Detailed Wheels (Rubber tire + recessed metallic rim + 5 spokes + caliper)
  const wheelPositions: Array<{ x: number; z: number; front: boolean; radius: number; width: number }> = [
    { x: -0.98, z: -1.36, front: true, radius: 0.37, width: 0.32 },
    { x: 0.98, z: -1.36, front: true, radius: 0.37, width: 0.32 },
    { x: -1.0, z: 1.32, front: false, radius: 0.4, width: 0.38 },
    { x: 1.0, z: 1.32, front: false, radius: 0.4, width: 0.38 },
  ];

  const wheelSpinGroups: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wp.radius, wp.z);
    root.add(pivot);

    if (wp.front) {
      frontSteerPivots.push(pivot);
    }

    // Brake caliper stays non-spinning inside wheel hub
    const caliper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wp.width * 0.42, wp.radius * 0.56, wp.radius * 0.38)),
      caliperMat,
    );
    caliper.position.set(wp.x < 0 ? 0.02 : -0.02, 0.04, -wp.radius * 0.34);
    pivot.add(caliper);

    const spinGroup = new THREE.Group();
    pivot.add(spinGroup);
    wheelSpinGroups.push(spinGroup);

    const tireGeo = trackGeo(new THREE.CylinderGeometry(wp.radius, wp.radius, wp.width, 20));
    tireGeo.rotateZ(Math.PI / 2);
    const tireMesh = new THREE.Mesh(tireGeo, tireMat);
    tireMesh.castShadow = true;
    spinGroup.add(tireMesh);

    const sideSign = wp.x < 0 ? -1 : 1;
    const rimGeo = trackGeo(new THREE.CylinderGeometry(wp.radius * 0.64, wp.radius * 0.64, wp.width + 0.025, 16));
    rimGeo.rotateZ(Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    spinGroup.add(rimMesh);

    // 5-spoke accent bars on outer face
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.03, wp.radius * 1.16, 0.055));
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, carbonMat);
      spoke.position.x = sideSign * (wp.width * 0.5 + 0.014);
      spoke.rotation.x = (s / 5) * Math.PI * 2;
      spinGroup.add(spoke);
    }

    const hubCapGeo = trackGeo(new THREE.CylinderGeometry(wp.radius * 0.19, wp.radius * 0.19, 0.05, 12));
    hubCapGeo.rotateZ(Math.PI / 2);
    const hubCap = new THREE.Mesh(hubCapGeo, caliperMat);
    hubCap.position.x = sideSign * (wp.width * 0.5 + 0.018);
    spinGroup.add(hubCap);
  }

  return {
    root,
    bodyGroup,
    wheelSpinGroups,
    frontSteerPivots,
    brakeLightsMat,
    headlightMat,
    nitroFlames,
    paintMat,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
