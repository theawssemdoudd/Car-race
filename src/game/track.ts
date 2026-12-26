import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MinimapPoint, TimeOfDay, TrackConfig } from './types';

export interface TrackSample {
  t: number;
  dist: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  curvature: number;
}

export interface BoostPadZone {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  radius: number;
  mesh: THREE.Mesh;
}

export interface BuiltTrack {
  config: TrackConfig;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  roadWidth: number;
  group: THREE.Group;
  boostPads: BoostPadZone[];
  startLightMats: THREE.MeshStandardMaterial[];
  lampBulbMats: THREE.MeshStandardMaterial[];
  minimapPath: MinimapPoint[];
  minimapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  getClosestSample: (
    x: number,
    z: number,
    hintIndex?: number,
  ) => { index: number; sample: TrackSample; lateralOffset: number; distSq: number };
  sampleAtDist: (dist: number, outPos: THREE.Vector3, outTangent: THREE.Vector3, outRight: THREE.Vector3) => void;
  setTimeOfDayVisuals: (time: TimeOfDay) => void;
  dispose: () => void;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildTrackWorld(
  config: TrackConfig,
  textures: ProceduralTextureSet,
  timeOfDay: TimeOfDay,
): BuiltTrack {
  const group = new THREE.Group();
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

  const controlPts = config.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'centripetal', 0.45);
  const totalLength = curve.getLength();

  const SAMPLE_COUNT = 260;
  const samples: TrackSample[] = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, WORLD_UP).normalize();
    samples.push({
      t,
      dist: t * totalLength,
      pos,
      tangent,
      right,
      curvature: 0,
    });
  }

  // Compute curvature for AI braking & kerb placement
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const next = samples[(i + 2) % SAMPLE_COUNT];
    const crossY = prev.tangent.x * next.tangent.z - prev.tangent.z * next.tangent.x;
    const dLen = (4 / SAMPLE_COUNT) * totalLength;
    samples[i].curvature = crossY / Math.max(1, dLen);
  }

  const roadWidth = config.roadWidth;
  const halfW = roadWidth * 0.5;
  const kerbW = 1.15;
  const wallOffset = halfW + kerbW + 1.35;

  // Compute track bounding box for terrain & minimap
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const minimapPath: MinimapPoint[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const p = samples[i].pos;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    if (i % 2 === 0) minimapPath.push({ x: p.x, z: p.z });
  }
  const minimapBounds = { minX, maxX, minZ, maxZ };

  // Helper to build a closed ribbon mesh along the spline
  const buildRibbon = (
    offsetInner: number,
    offsetOuter: number,
    yInner: number,
    yOuter: number,
    uvLengthScale: number,
    material: THREE.Material,
    receiveShadow: boolean,
  ) => {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const vCoord = ((i / SAMPLE_COUNT) * totalLength) / uvLengthScale;

      const lx = s.pos.x + s.right.x * offsetInner;
      const ly = s.pos.y + yInner;
      const lz = s.pos.z + s.right.z * offsetInner;

      const rx = s.pos.x + s.right.x * offsetOuter;
      const ry = s.pos.y + yOuter;
      const rz = s.pos.z + s.right.z * offsetOuter;

      positions.push(lx, ly, lz, rx, ry, rz);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, vCoord, 1, vCoord);

      if (i < SAMPLE_COUNT) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = receiveShadow;
    return mesh;
  };

  // 1. Road Surface Mesh
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.92,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  const roadMesh = buildRibbon(-halfW, halfW, 0.06, 0.06, 16, roadMat, true);
  group.add(roadMesh);

  // 2. Shoulder Apron Skirt underneath edges so elevated track sections look anchored
  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: config.id === 'desert' ? 0x8f6b4a : 0x4c524b,
      roughness: 0.95,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  group.add(buildRibbon(-wallOffset - 2.6, -halfW, -0.35, 0.04, 18, apronMat, true));
  group.add(buildRibbon(halfW, wallOffset + 2.6, 0.04, -0.35, 18, apronMat, true));

  // 3. Raised Red/White Kerbs
  const kerbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.kerbMap,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  group.add(buildRibbon(-halfW - kerbW, -halfW + 0.08, 0.11, 0.075, 11, kerbMat, true));
  group.add(buildRibbon(halfW - 0.08, halfW + kerbW, 0.075, 0.11, 11, kerbMat, true));

  // 4. Outer Guardrail Barrier Walls (low sleek racing concrete/steel walls)
  const buildWall = (offset: number) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const hBottom = -0.35;
    const hTop = 1.05;
    const thickness = offset < 0 ? -0.45 : 0.45;

    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const u = ((i / SAMPLE_COUNT) * totalLength) / 14;
      const bx = s.pos.x + s.right.x * offset;
      const bz = s.pos.z + s.right.z * offset;
      const ox = s.pos.x + s.right.x * (offset + thickness);
      const oz = s.pos.z + s.right.z * (offset + thickness);

      // inner bottom, inner top, outer top
      positions.push(
        bx, s.pos.y + hBottom, bz,
        bx, s.pos.y + hTop, bz,
        ox, s.pos.y + hTop, oz,
      );
      uvs.push(u, 0, u, 1, u, 1.3);

      if (i < SAMPLE_COUNT) {
        const a = i * 3;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        const e = a + 4;
        const f = a + 5;
        if (offset < 0) {
          indices.push(a, d, b, b, d, e, b, e, c, c, e, f);
        } else {
          indices.push(a, b, d, b, e, d, b, c, e, c, f, e);
        }
      }
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9dde3,
        roughness: 0.68,
        metalness: 0.25,
        side: THREE.DoubleSide,
      }),
    );
    const wall = new THREE.Mesh(geo, mat);
    wall.castShadow = false;
    wall.receiveShadow = true;
    return wall;
  };
  group.add(buildWall(-wallOffset));
  group.add(buildWall(wallOffset));

  // Accent red/white top reflector strips along outer barrier posts via InstancedMesh
  const postGeo = trackGeo(new THREE.BoxGeometry(0.28, 1.25, 0.28));
  const postMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x39404b, roughness: 0.5, metalness: 0.65 }));
  const reflectorGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.9));
  const reflectorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff6b35,
      emissive: 0xff5a22,
      emissiveIntensity: timeOfDay === 'night' ? 1.4 : 0.2,
      roughness: 0.3,
    }),
  );

  const postStep = 4;
  const postCount = Math.floor(SAMPLE_COUNT / postStep) * 2;
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postCount);
  const reflInst = new THREE.InstancedMesh(reflectorGeo, reflectorMat, postCount);
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  for (let i = 0; i < SAMPLE_COUNT; i += postStep) {
    const s = samples[i];
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    for (const side of [-1, 1]) {
      const distOut = wallOffset + 0.15;
      dummy.position.set(
        s.pos.x + s.right.x * side * distOut,
        s.pos.y + 0.62,
        s.pos.z + s.right.z * side * distOut,
      );
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(pIdx, dummy.matrix);

      dummy.position.set(
        s.pos.x + s.right.x * side * (wallOffset - 0.04),
        s.pos.y + 0.86,
        s.pos.z + s.right.z * side * (wallOffset - 0.04),
      );
      dummy.updateMatrix();
      reflInst.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;
    }
  }
  postInst.computeBoundingSphere();
  reflInst.computeBoundingSphere();
  group.add(postInst, reflInst);

  // 5. Start/Finish Checkered Line & Overhead Gantry with Countdown Lights
  const startS = samples[0];
  const startYaw = Math.atan2(startS.tangent.x, startS.tangent.z);

  const startLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.startBannerMap,
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const startLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roadWidth - 0.4, 3.2)), startLineMat);
  startLine.rotation.order = 'YXZ';
  startLine.rotation.set(-Math.PI / 2, startYaw, 0);
  startLine.position.set(startS.pos.x, startS.pos.y + 0.08, startS.pos.z);
  startLine.receiveShadow = true;
  group.add(startLine);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(startS.pos.x, startS.pos.y, startS.pos.z);
  gantryGroup.rotation.y = startYaw;
  group.add(gantryGroup);

  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262b35, metalness: 0.78, roughness: 0.34 }));
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.9, 9.2, 0.9));
  const pillarL = new THREE.Mesh(pillarGeo, steelMat);
  pillarL.position.set(-wallOffset - 0.7, 4.6, 0);
  pillarL.castShadow = true;
  const pillarR = new THREE.Mesh(pillarGeo, steelMat);
  pillarR.position.set(wallOffset + 0.7, 4.6, 0);
  pillarR.castShadow = true;
  gantryGroup.add(pillarL, pillarR);

  const trussBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallOffset * 2 + 2.6, 1.45, 1.15)), steelMat);
  trussBeam.position.set(0, 8.75, 0);
  trussBeam.castShadow = true;
  gantryGroup.add(trussBeam);

  const bannerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.startBannerMap,
      roughness: 0.55,
      metalness: 0.1,
    }),
  );
  const banner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roadWidth + 1.8, 1.1)), bannerMat);
  banner.position.set(0, 8.75, 0.6);
  gantryGroup.add(banner);
  const bannerBack = banner.clone();
  bannerBack.rotation.y = Math.PI;
  bannerBack.position.z = -0.6;
  gantryGroup.add(bannerBack);

  // Starting Grid Lights (3 pods facing drivers coming toward -Z)
  const startLightMats: THREE.MeshStandardMaterial[] = [];
  const podHousingGeo = trackGeo(new THREE.BoxGeometry(0.9, 0.9, 0.45));
  const bulbGeo = trackGeo(new THREE.CircleGeometry(0.3, 16));
  for (let i = 0; i < 3; i++) {
    const lx = (i - 1) * 1.45;
    const housing = new THREE.Mesh(podHousingGeo, steelMat);
    housing.position.set(lx, 7.6, 0.35);
    gantryGroup.add(housing);

    const lm = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3a1010,
        emissive: 0xef4444,
        emissiveIntensity: 0.2,
        roughness: 0.2,
      }),
    );
    startLightMats.push(lm);
    const bulb = new THREE.Mesh(bulbGeo, lm);
    bulb.position.set(lx, 7.6, 0.59);
    gantryGroup.add(bulb);
  }

  // 6. Grandstands along Start/Finish Straight
  const standGroup = new THREE.Group();
  standGroup.position.set(startS.pos.x + startS.right.x * (wallOffset + 10.5), startS.pos.y, startS.pos.z + startS.right.z * (wallOffset + 10.5));
  standGroup.rotation.y = startYaw;
  group.add(standGroup);

  const concreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc8c3ba, roughness: 0.85, metalness: 0.02 }));
  const standRoofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 }));
  const baseStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 5.5, 42)), concreteMat);
  baseStand.position.set(2.5, 2.75, -8);
  baseStand.castShadow = true;
  baseStand.receiveShadow = true;
  standGroup.add(baseStand);

  for (let step = 0; step < 5; step++) {
    const row = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.6, 0.65, 40)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: step % 2 === 0 ? 0xc93a2b : 0xf1f5f9,
          roughness: 0.72,
        }),
      ),
    );
    row.position.set(-2.2 + step * 1.45, 1.4 + step * 0.95, -8);
    standGroup.add(row);
  }
  const standRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13, 0.45, 44)), standRoofMat);
  standRoof.position.set(1.5, 9.6, -8);
  standRoof.rotation.z = 0.08;
  standRoof.castShadow = true;
  standGroup.add(standRoof);

  // 7. Boost Pads embedded cleanly on the road
  const boostPads: BoostPadZone[] = [];
  const padGeo = trackGeo(new THREE.PlaneGeometry(3.8, 7.6));
  const padMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.boostPadMap,
      emissive: 0x06b6d4,
      emissiveMap: textures.boostPadMap,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  for (const idx of config.boostIndices) {
    const s = samples[idx % SAMPLE_COUNT];
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const pad = new THREE.Mesh(padGeo, padMat);
    // Align boost pad chevrons to point forward along s.tangent
    pad.rotation.order = 'YXZ';
    pad.rotation.set(-Math.PI / 2, yaw + Math.PI, 0);
    const laneOffset = idx % 2 === 0 ? -2.2 : 2.2;
    const px = s.pos.x + s.right.x * laneOffset;
    const pz = s.pos.z + s.right.z * laneOffset;
    pad.position.set(px, s.pos.y + 0.085, pz);
    group.add(pad);
    boostPads.push({
      pos: new THREE.Vector3(px, s.pos.y, pz),
      tangent: s.tangent.clone(),
      radius: 4.3,
      mesh: pad,
    });
  }

  // 8. Trackside Floodlight Lamp Posts (essential atmosphere for Night Coast & Sunset rim)
  const lampBulbMats: THREE.MeshStandardMaterial[] = [];
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff7e6,
      emissive: 0xffd28a,
      emissiveIntensity: timeOfDay === 'night' ? 3.5 : timeOfDay === 'sunset' ? 1.1 : 0.1,
      roughness: 0.15,
    }),
  );
  lampBulbMats.push(lampBulbMat);

  const lampStep = 13;
  const lampCount = Math.floor(SAMPLE_COUNT / lampStep);
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.17, 7.2, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.18));
  const bulbBoxGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.14, 0.38));

  const poleInst = new THREE.InstancedMesh(poleGeo, steelMat, lampCount);
  const armInst = new THREE.InstancedMesh(armGeo, steelMat, lampCount);
  const bulbInst = new THREE.InstancedMesh(bulbBoxGeo, lampBulbMat, lampCount);

  for (let i = 0; i < lampCount; i++) {
    const sIdx = (i * lampStep + 5) % SAMPLE_COUNT;
    const s = samples[sIdx];
    const side = i % 2 === 0 ? -1 : 1;
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const outDist = wallOffset + 1.4;
    const lx = s.pos.x + s.right.x * side * outDist;
    const lz = s.pos.z + s.right.z * side * outDist;

    dummy.position.set(lx, s.pos.y + 3.6, lz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    const inwardX = s.pos.x + s.right.x * side * (outDist - 1.2);
    const inwardZ = s.pos.z + s.right.z * side * (outDist - 1.2);
    dummy.position.set(inwardX, s.pos.y + 7.15, inwardZ);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);

    const bulbX = s.pos.x + s.right.x * side * (outDist - 2.0);
    const bulbZ = s.pos.z + s.right.z * side * (outDist - 2.0);
    dummy.position.set(bulbX, s.pos.y + 7.05, bulbZ);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  }
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  group.add(poleInst, armInst, bulbInst);

  // 9. Vast Continuous Natural Terrain with Distance-based Ridge Displacement
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(1100, 1100, 96, 96));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i) + cx;
    const vz = tPos.getZ(i) + cz;

    // Nearest sample distance for clean track clearance
    let minD = Infinity;
    let nearestY = 0;
    for (let j = 0; j < SAMPLE_COUNT; j += 3) {
      const sp = samples[j].pos;
      const dx = vx - sp.x;
      const dz = vz - sp.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD) {
        minD = dSq;
        nearestY = sp.y;
      }
    }
    const dist = Math.sqrt(minD);
    const clearRadius = wallOffset + 12;
    let h = nearestY - 0.18;
    if (dist > clearRadius) {
      const factor = Math.min(1, (dist - clearRadius) / 55);
      const dune =
        Math.sin(vx * 0.017) * Math.cos(vz * 0.019) * (config.id === 'desert' ? 14 : 20) +
        Math.sin(vx * 0.041 + vz * 0.033) * (config.id === 'desert' ? 5.5 : 8.5);
      const rimRise = Math.max(0, (dist - 140) * 0.14);
      h = nearestY - 0.15 + factor * (Math.max(-2, dune + 4) + rimRise);
    }
    tPos.setXYZ(i, vx, h, vz);
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: config.id === 'desert' ? textures.desertGroundMap : textures.mountainGroundMap,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 10. Instanced Natural Scenery: Cliffs/Rocks + Multi-part Palm/Pine Trees
  const rand = seededRand(config.id === 'desert' ? 9123 : 5481);

  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1, 1));
  const rAttr = rockGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rAttr.count; i++) {
    const rx = rAttr.getX(i);
    const ry = rAttr.getY(i);
    const rz = rAttr.getZ(i);
    const n = 0.78 + Math.sin(rx * 3.1 + rz * 2.4) * 0.18 + Math.cos(ry * 4.2) * 0.12;
    rAttr.setXYZ(i, rx * n, ry * n * 0.72, rz * n);
  }
  rockGeo.computeVertexNormals();

  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: config.id === 'desert' ? 0xb57a52 : 0x6f7275,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const ROCK_COUNT = 120;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  const colorTmp = new THREE.Color();
  let placedRocks = 0;
  for (let attempt = 0; attempt < 900 && placedRocks < ROCK_COUNT; attempt++) {
    const s = samples[Math.floor(rand() * SAMPLE_COUNT)];
    const side = rand() > 0.5 ? 1 : -1;
    const distOut = wallOffset + 16 + rand() * 95;
    const rx = s.pos.x + s.right.x * side * distOut + (rand() - 0.5) * 18;
    const rz = s.pos.z + s.right.z * side * distOut + (rand() - 0.5) * 18;

    // Ensure not too close to ANY part of track
    let ok = true;
    for (let j = 0; j < SAMPLE_COUNT; j += 4) {
      const sp = samples[j].pos;
      const dx = rx - sp.x;
      const dz = rz - sp.z;
      if (dx * dx + dz * dz < (wallOffset + 13) * (wallOffset + 13)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    const sc = 3.2 + rand() * 11.5;
    dummy.position.set(rx, s.pos.y + sc * 0.15, rz);
    dummy.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
    dummy.scale.set(sc * (0.9 + rand() * 0.4), sc * (0.65 + rand() * 0.85), sc * (0.9 + rand() * 0.4));
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);

    const shade = 0.82 + rand() * 0.32;
    colorTmp.set(config.id === 'desert' ? 0xb57a52 : 0x73767a).multiplyScalar(shade);
    rockInst.setColorAt(placedRocks, colorTmp);
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // Multi-part Instanced Trees (Palms for Desert Oasis, Multi-tier Pines for Mountain)
  const TREE_COUNT = 110;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.36, 5.2, 7));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6e513a, roughness: 0.92 }));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_COUNT);

  const canopyGeo =
    config.id === 'desert'
      ? trackGeo(new THREE.ConeGeometry(2.8, 1.4, 7))
      : trackGeo(new THREE.ConeGeometry(2.4, 4.4, 7));
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: config.id === 'desert' ? 0x3b7a45 : 0x26593a,
      roughness: 0.82,
      flatShading: true,
    }),
  );
  const canopyLowerInst = new THREE.InstancedMesh(canopyGeo, canopyMat, TREE_COUNT);
  const canopyUpperInst = new THREE.InstancedMesh(canopyGeo, canopyMat, TREE_COUNT);

  let placedTrees = 0;
  for (let attempt = 0; attempt < 900 && placedTrees < TREE_COUNT; attempt++) {
    const s = samples[Math.floor(rand() * SAMPLE_COUNT)];
    const side = rand() > 0.5 ? 1 : -1;
    const distOut = wallOffset + 7.5 + rand() * 44;
    const tx = s.pos.x + s.right.x * side * distOut + (rand() - 0.5) * 8;
    const tz = s.pos.z + s.right.z * side * distOut + (rand() - 0.5) * 8;

    let ok = true;
    for (let j = 0; j < SAMPLE_COUNT; j += 4) {
      const sp = samples[j].pos;
      const dx = tx - sp.x;
      const dz = tz - sp.z;
      if (dx * dx + dz * dz < (wallOffset + 6.5) * (wallOffset + 6.5)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    const sc = 0.85 + rand() * 0.42;
    const yaw = rand() * Math.PI * 2;
    const lean = config.id === 'desert' ? (rand() - 0.5) * 0.14 : 0;
    dummy.position.set(tx, s.pos.y + 2.4 * sc, tz);
    dummy.rotation.set(lean, yaw, lean * 0.7);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placedTrees, dummy.matrix);

    if (config.id === 'desert') {
      // Palm frond tiers (wide low crown + tighter top crown)
      dummy.position.set(tx, s.pos.y + 4.9 * sc, tz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
      dummy.updateMatrix();
      canopyLowerInst.setMatrixAt(placedTrees, dummy.matrix);

      dummy.position.set(tx, s.pos.y + 5.55 * sc, tz);
      dummy.rotation.set(0, yaw + 0.5, 0);
      dummy.scale.set(sc * 0.72, sc * 0.75, sc * 0.72);
      dummy.updateMatrix();
      canopyUpperInst.setMatrixAt(placedTrees, dummy.matrix);
    } else {
      // Multi-tier alpine pine
      dummy.position.set(tx, s.pos.y + 3.8 * sc, tz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(sc * 1.1, sc * 1.0, sc * 1.1);
      dummy.updateMatrix();
      canopyLowerInst.setMatrixAt(placedTrees, dummy.matrix);

      dummy.position.set(tx, s.pos.y + 5.9 * sc, tz);
      dummy.rotation.set(0, yaw + 0.4, 0);
      dummy.scale.set(sc * 0.76, sc * 0.9, sc * 0.76);
      dummy.updateMatrix();
      canopyUpperInst.setMatrixAt(placedTrees, dummy.matrix);
    }

    const greenTint = 0.84 + rand() * 0.3;
    colorTmp.set(config.id === 'desert' ? 0x3b7a45 : 0x26593a).multiplyScalar(greenTint);
    canopyLowerInst.setColorAt(placedTrees, colorTmp);
    canopyUpperInst.setColorAt(placedTrees, colorTmp);
    placedTrees++;
  }
  trunkInst.count = placedTrees;
  canopyLowerInst.count = placedTrees;
  canopyUpperInst.count = placedTrees;
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyLowerInst.instanceMatrix.needsUpdate = true;
  canopyUpperInst.instanceMatrix.needsUpdate = true;
  if (canopyLowerInst.instanceColor) canopyLowerInst.instanceColor.needsUpdate = true;
  if (canopyUpperInst.instanceColor) canopyUpperInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyLowerInst.computeBoundingSphere();
  canopyUpperInst.computeBoundingSphere();
  group.add(trunkInst, canopyLowerInst, canopyUpperInst);

  // Fast closest-sample lookup (with local hint window to keep per-frame cost negligible)
  const getClosestSample = (x: number, z: number, hintIndex?: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < SAMPLE_COUNT) {
      const windowSize = 18;
      for (let off = -windowSize; off <= windowSize; off++) {
        const idx = (hintIndex + off + SAMPLE_COUNT) % SAMPLE_COUNT;
        const p = samples[idx].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      // Fallback to full scan if car somehow teleported far from hint
      if (bestDistSq > 900) {
        for (let i = 0; i < SAMPLE_COUNT; i++) {
          const p = samples[i].pos;
          const dx = x - p.x;
          const dz = z - p.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const p = samples[i].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const sample = samples[bestIdx];
    const lateralOffset = (x - sample.pos.x) * sample.right.x + (z - sample.pos.z) * sample.right.z;
    return { index: bestIdx, sample, lateralOffset, distSq: bestDistSq };
  };

  const sampleAtDist = (
    dist: number,
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3,
  ) => {
    const wrapped = ((dist % totalLength) + totalLength) % totalLength;
    const f = (wrapped / totalLength) * SAMPLE_COUNT;
    const i0 = Math.floor(f) % SAMPLE_COUNT;
    const i1 = (i0 + 1) % SAMPLE_COUNT;
    const alpha = f - Math.floor(f);
    outPos.lerpVectors(samples[i0].pos, samples[i1].pos, alpha);
    outTangent.lerpVectors(samples[i0].tangent, samples[i1].tangent, alpha).normalize();
    outRight.crossVectors(outTangent, WORLD_UP).normalize();
  };

  const setTimeOfDayVisuals = (time: TimeOfDay) => {
    reflectorMat.emissiveIntensity = time === 'night' ? 1.8 : time === 'sunset' ? 0.45 : 0.08;
    lampBulbMat.emissiveIntensity = time === 'night' ? 4.0 : time === 'sunset' ? 1.25 : 0.1;
    padMat.emissiveIntensity = time === 'night' ? 2.1 : 1.3;
  };

  return {
    config,
    curve,
    samples,
    totalLength,
    roadWidth,
    group,
    boostPads,
    startLightMats,
    lampBulbMats,
    minimapPath,
    minimapBounds,
    getClosestSample,
    sampleAtDist,
    setTimeOfDayVisuals,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
