import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MinimapPoint, TimeOfDay, TrackConfig, WeatherType } from './types';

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
  minimapPath: MinimapPoint[];
  minimapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  getClosestSample: (
    x: number,
    z: number,
    hintIndex?: number,
  ) => { index: number; sample: TrackSample; lateralOffset: number; distSq: number };
  sampleAtDist: (dist: number, outPos: THREE.Vector3, outTangent: THREE.Vector3, outRight: THREE.Vector3) => void;
  setEnvironmentVisuals: (time: TimeOfDay, weather: WeatherType) => void;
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
  weather: WeatherType,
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

  const isNight = timeOfDay === 'night';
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
    samples.push({ t, dist: t * totalLength, pos, tangent, right, curvature: 0 });
  }
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const next = samples[(i + 2) % SAMPLE_COUNT];
    const crossY = prev.tangent.x * next.tangent.z - prev.tangent.z * next.tangent.x;
    samples[i].curvature = crossY / Math.max(1, (4 / SAMPLE_COUNT) * totalLength);
  }

  const roadWidth = config.roadWidth;
  const halfW = roadWidth * 0.5;
  const kerbW = 1.15;
  const wallOffset = halfW + kerbW + 1.35;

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
      positions.push(
        s.pos.x + s.right.x * offsetInner, s.pos.y + yInner, s.pos.z + s.right.z * offsetInner,
        s.pos.x + s.right.x * offsetOuter, s.pos.y + yOuter, s.pos.z + s.right.z * offsetOuter,
      );
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, vCoord, 1, vCoord);
      if (i < SAMPLE_COUNT) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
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

  // 1. Asphalt Road Surface (supports dynamic wet sheen on rain!)
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      roughnessMap: textures.asphaltRoughness,
      roughness: weather === 'rain' ? 0.28 : 0.9,
      metalness: weather === 'rain' ? 0.36 : 0.06,
      side: THREE.DoubleSide,
    }),
  );
  group.add(buildRibbon(-halfW, halfW, 0.06, 0.06, 16, roadMat, true));

  // Shoulder Skirt
  const apronColor =
    config.id === 'desert' ? 0x8f6b4a :
    config.id === 'city' ? 0x2c323c :
    config.id === 'coast' ? 0xcbb084 :
    config.id === 'circuit' ? 0x6c727a : 0x4c524b;
  const apronMat = trackMat(new THREE.MeshStandardMaterial({ color: apronColor, roughness: 0.92, side: THREE.DoubleSide }));
  group.add(buildRibbon(-wallOffset - 2.6, -halfW, -0.35, 0.04, 18, apronMat, true));
  group.add(buildRibbon(halfW, wallOffset + 2.6, 0.04, -0.35, 18, apronMat, true));

  // Apex Kerbs
  const kerbMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.kerbMap, roughness: 0.7, side: THREE.DoubleSide }));
  group.add(buildRibbon(-halfW - kerbW, -halfW + 0.08, 0.11, 0.075, 11, kerbMat, true));
  group.add(buildRibbon(halfW - 0.08, halfW + kerbW, 0.075, 0.11, 11, kerbMat, true));

  // Guardrail Barrier Walls
  const buildWall = (offset: number) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const thickness = offset < 0 ? -0.45 : 0.45;
    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const u = ((i / SAMPLE_COUNT) * totalLength) / 14;
      const bx = s.pos.x + s.right.x * offset;
      const bz = s.pos.z + s.right.z * offset;
      const ox = s.pos.x + s.right.x * (offset + thickness);
      const oz = s.pos.z + s.right.z * (offset + thickness);
      positions.push(bx, s.pos.y - 0.35, bz, bx, s.pos.y + 1.05, bz, ox, s.pos.y + 1.05, oz);
      uvs.push(u, 0, u, 1, u, 1.3);
      if (i < SAMPLE_COUNT) {
        const a = i * 3;
        if (offset < 0) indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
        else indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
      }
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: config.id === 'city' ? 0x3b4454 : 0xd6dbe2,
        roughness: 0.62,
        metalness: config.id === 'city' ? 0.52 : 0.25,
        side: THREE.DoubleSide,
      }),
    );
    const w = new THREE.Mesh(geo, mat);
    w.receiveShadow = true;
    return w;
  };
  group.add(buildWall(-wallOffset), buildWall(wallOffset));

  // Barrier Posts & Reflectors
  const postGeo = trackGeo(new THREE.BoxGeometry(0.28, 1.25, 0.28));
  const postMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x353b46, roughness: 0.48, metalness: 0.68 }));
  const reflectorColor = config.id === 'city' ? 0x22d3ee : config.id === 'coast' ? 0xfacc15 : 0xff6b35;
  const reflectorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: reflectorColor,
      emissive: reflectorColor,
      emissiveIntensity: isNight ? 1.8 : 0.22,
      roughness: 0.28,
    }),
  );
  const reflectorGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.9));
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
      dummy.position.set(s.pos.x + s.right.x * side * (wallOffset + 0.15), s.pos.y + 0.62, s.pos.z + s.right.z * side * (wallOffset + 0.15));
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(pIdx, dummy.matrix);

      dummy.position.set(s.pos.x + s.right.x * side * (wallOffset - 0.04), s.pos.y + 0.86, s.pos.z + s.right.z * side * (wallOffset - 0.04));
      dummy.updateMatrix();
      reflInst.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;
    }
  }
  postInst.computeBoundingSphere();
  reflInst.computeBoundingSphere();
  group.add(postInst, reflInst);

  // Start/Finish Checkered Line & Overhead Gantry
  const startS = samples[0];
  const startYaw = Math.atan2(startS.tangent.x, startS.tangent.z);

  const startLine = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(roadWidth - 0.4, 3.2)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.startBannerMap,
        roughness: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    ),
  );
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

  const bannerMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.startBannerMap, roughness: 0.55 }));
  const banner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roadWidth + 1.8, 1.1)), bannerMat);
  banner.position.set(0, 8.75, 0.6);
  gantryGroup.add(banner);
  const bannerBack = banner.clone();
  bannerBack.rotation.y = Math.PI;
  bannerBack.position.z = -0.6;
  gantryGroup.add(bannerBack);

  const startLightMats: THREE.MeshStandardMaterial[] = [];
  const podHousingGeo = trackGeo(new THREE.BoxGeometry(0.9, 0.9, 0.45));
  const bulbGeo = trackGeo(new THREE.CircleGeometry(0.3, 16));
  for (let i = 0; i < 3; i++) {
    const lx = (i - 1) * 1.45;
    const housing = new THREE.Mesh(podHousingGeo, steelMat);
    housing.position.set(lx, 7.6, 0.35);
    gantryGroup.add(housing);
    const lm = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3a1010, emissive: 0xef4444, emissiveIntensity: 0.2, roughness: 0.2 }),
    );
    startLightMats.push(lm);
    const bulb = new THREE.Mesh(bulbGeo, lm);
    bulb.position.set(lx, 7.6, 0.59);
    gantryGroup.add(bulb);
  }

  // Grandstands (Desert, Circuit, Coast, Mountain)
  if (config.id !== 'city') {
    const standGroup = new THREE.Group();
    standGroup.position.set(
      startS.pos.x + startS.right.x * (wallOffset + 10.5),
      startS.pos.y,
      startS.pos.z + startS.right.z * (wallOffset + 10.5),
    );
    standGroup.rotation.y = startYaw;
    group.add(standGroup);

    const concreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc8c3ba, roughness: 0.85 }));
    const standRoofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 }));
    const standLen = config.id === 'circuit' ? 68 : 42;
    const baseStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 5.5, standLen)), concreteMat);
    baseStand.position.set(2.5, 2.75, -8);
    baseStand.castShadow = true;
    baseStand.receiveShadow = true;
    standGroup.add(baseStand);

    for (let step = 0; step < 5; step++) {
      const row = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.6, 0.65, standLen - 2)),
        trackMat(new THREE.MeshStandardMaterial({ color: step % 2 === 0 ? 0xc93a2b : 0xf1f5f9, roughness: 0.72 })),
      );
      row.position.set(-2.2 + step * 1.45, 1.4 + step * 0.95, -8);
      standGroup.add(row);
    }
    const standRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13, 0.45, standLen + 2)), standRoofMat);
    standRoof.position.set(1.5, 9.6, -8);
    standRoof.rotation.z = 0.08;
    standRoof.castShadow = true;
    standGroup.add(standRoof);

    // Opposite Pit Lane Garage Building on Professional Circuit
    if (config.id === 'circuit') {
      const pitGroup = new THREE.Group();
      pitGroup.position.set(
        startS.pos.x - startS.right.x * (wallOffset + 12.5),
        startS.pos.y,
        startS.pos.z - startS.right.z * (wallOffset + 12.5),
      );
      pitGroup.rotation.y = startYaw;
      const pitBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 7.5, 62)), standRoofMat);
      pitBody.position.set(-2, 3.75, -6);
      pitBody.castShadow = true;
      pitGroup.add(pitBody);
      const pitStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.4, 1.2, 62)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.35 })),
      );
      pitStrip.position.set(4.1, 6.2, -6);
      pitGroup.add(pitStrip);
      const bayMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 }));
      for (let b = -3; b <= 3; b++) {
        const bay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 3.8, 6.2)), bayMat);
        bay.position.set(4.05, 1.9, -6 + b * 8);
        pitGroup.add(bay);
      }
      group.add(pitGroup);
    }
  }

  // Boost Pads
  const boostPads: BoostPadZone[] = [];
  const padGeo = trackGeo(new THREE.PlaneGeometry(3.8, 7.6));
  const padMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.boostPadMap,
      emissive: 0x06b6d4,
      emissiveMap: textures.boostPadMap,
      emissiveIntensity: isNight ? 2.1 : 1.35,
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
    pad.rotation.order = 'YXZ';
    pad.rotation.set(-Math.PI / 2, yaw + Math.PI, 0);
    const laneOffset = idx % 2 === 0 ? -2.2 : 2.2;
    const px = s.pos.x + s.right.x * laneOffset;
    const pz = s.pos.z + s.right.z * laneOffset;
    pad.position.set(px, s.pos.y + 0.085, pz);
    group.add(pad);
    boostPads.push({ pos: new THREE.Vector3(px, s.pos.y, pz), tangent: s.tangent.clone(), radius: 4.3, mesh: pad });
  }

  // Trackside Lamp Posts
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff7e6,
      emissive: config.id === 'city' ? 0xbae6fd : 0xffd28a,
      emissiveIntensity: isNight ? 4.2 : timeOfDay === 'sunset' ? 1.25 : 0.1,
      roughness: 0.15,
    }),
  );
  const lampStep = config.id === 'city' ? 8 : 13;
  const lampCount = Math.floor(SAMPLE_COUNT / lampStep);
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.17, 7.2, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.18));
  const bulbBoxGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.14, 0.38));
  const poleInst = new THREE.InstancedMesh(poleGeo, steelMat, lampCount);
  const armInst = new THREE.InstancedMesh(armGeo, steelMat, lampCount);
  const bulbInst = new THREE.InstancedMesh(bulbBoxGeo, lampBulbMat, lampCount);
  for (let i = 0; i < lampCount; i++) {
    const s = samples[(i * lampStep + 5) % SAMPLE_COUNT];
    const side = i % 2 === 0 ? -1 : 1;
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const outDist = wallOffset + 1.4;
    dummy.position.set(s.pos.x + s.right.x * side * outDist, s.pos.y + 3.6, s.pos.z + s.right.z * side * outDist);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(s.pos.x + s.right.x * side * (outDist - 1.2), s.pos.y + 7.15, s.pos.z + s.right.z * side * (outDist - 1.2));
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(s.pos.x + s.right.x * side * (outDist - 2.0), s.pos.y + 7.05, s.pos.z + s.right.z * side * (outDist - 2.0));
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  }
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  group.add(poleInst, armInst, bulbInst);

  // Vast Continuous Terrain
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(1150, 1150, 88, 88));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i) + cx;
    const vz = tPos.getZ(i) + cz;
    let minD = Infinity;
    let nearestY = 0;
    for (let j = 0; j < SAMPLE_COUNT; j += 4) {
      const sp = samples[j].pos;
      const dSq = (vx - sp.x) ** 2 + (vz - sp.z) ** 2;
      if (dSq < minD) {
        minD = dSq;
        nearestY = sp.y;
      }
    }
    const dist = Math.sqrt(minD);
    const clearRadius = wallOffset + 12;
    let h = nearestY - 0.18;
    if (dist > clearRadius) {
      const factor = Math.min(1, (dist - clearRadius) / 52);
      if (config.id === 'city') {
        h = nearestY - 0.18;
      } else if (config.id === 'coast') {
        // Gentle beach sloping down into ocean on far side
        h = nearestY - 0.25 - factor * 4.2 + Math.sin(vx * 0.022) * 1.4;
      } else if (config.id === 'circuit') {
        h = nearestY - 0.18 + factor * Math.max(0, (dist - 140) * 0.06);
      } else {
        const dune =
          Math.sin(vx * 0.017) * Math.cos(vz * 0.019) * (config.id === 'desert' ? 14 : 21) +
          Math.sin(vx * 0.041 + vz * 0.033) * (config.id === 'desert' ? 5.5 : 8.5);
        const rimRise = Math.max(0, (dist - 140) * 0.14);
        h = nearestY - 0.15 + factor * (Math.max(-2, dune + 4) + rimRise);
      }
    }
    tPos.setXYZ(i, vx, h, vz);
  }
  terrainGeo.computeVertexNormals();

  const groundTex =
    config.id === 'desert' ? textures.desertGroundMap :
    config.id === 'city' ? textures.cityGroundMap :
    config.id === 'coast' ? textures.coastGroundMap :
    config.id === 'circuit' ? textures.circuitGroundMap : textures.mountainGroundMap;
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    trackMat(new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0.02 })),
  );
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Environment-specific Landmarks & Instanced Scenery
  const rand = seededRand(config.id.charCodeAt(0) * 1009 + config.id.charCodeAt(1) * 73);
  const colorTmp = new THREE.Color();
  const isClearOfTrack = (x: number, z: number, margin: number) => {
    for (let j = 0; j < SAMPLE_COUNT; j += 4) {
      const sp = samples[j].pos;
      if ((x - sp.x) ** 2 + (z - sp.z) ** 2 < margin * margin) return false;
    }
    return true;
  };

  let cityFacadeMatRef: THREE.MeshStandardMaterial | null = null;

  if (config.id === 'city') {
    // Skyscrapers with illuminated glass facades
    const bGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    cityFacadeMatRef = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.cityFacadeMap,
        emissiveMap: textures.cityFacadeEmissive,
        emissive: 0xffffff,
        emissiveIntensity: isNight ? 1.45 : timeOfDay === 'sunset' ? 0.65 : 0.08,
        roughness: 0.3,
        metalness: 0.55,
      }),
    );
    const BCOUNT = 96;
    const bInst = new THREE.InstancedMesh(bGeo, cityFacadeMatRef, BCOUNT);
    let placed = 0;
    for (let attempt = 0; attempt < 900 && placed < BCOUNT; attempt++) {
      const s = samples[Math.floor(rand() * SAMPLE_COUNT)];
      const side = rand() > 0.5 ? 1 : -1;
      const distOut = wallOffset + 15 + rand() * 95;
      const bx = s.pos.x + s.right.x * side * distOut + (rand() - 0.5) * 16;
      const bz = s.pos.z + s.right.z * side * distOut + (rand() - 0.5) * 16;
      if (!isClearOfTrack(bx, bz, wallOffset + 13)) continue;
      const bw = 11 + rand() * 14;
      const bd = 11 + rand() * 14;
      const bh = 24 + rand() * 78;
      dummy.position.set(bx, bh * 0.5 - 0.2, bz);
      dummy.rotation.set(0, Math.floor(rand() * 4) * (Math.PI / 2), 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      bInst.setMatrixAt(placed, dummy.matrix);
      const shade = 0.78 + rand() * 0.36;
      colorTmp.setRGB(shade, shade * 1.02, shade * 1.08);
      bInst.setColorAt(placed, colorTmp);
      placed++;
    }
    bInst.count = placed;
    bInst.instanceMatrix.needsUpdate = true;
    if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
    bInst.computeBoundingSphere();
    group.add(bInst);
  } else {
    // Ocean plane & Lighthouse for Coastal Highway
    if (config.id === 'coast') {
      const oceanGeo = trackGeo(new THREE.PlaneGeometry(1400, 1400));
      oceanGeo.rotateX(-Math.PI / 2);
      const oceanMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0b7b99,
          roughness: 0.14,
          metalness: 0.32,
          clearcoat: 1.0,
          clearcoatRoughness: 0.12,
        }),
      );
      const ocean = new THREE.Mesh(oceanGeo, oceanMat);
      ocean.position.set(cx, -1.65, cz);
      group.add(ocean);

      // Iconic Coastal Lighthouse inside bay
      const lhGroup = new THREE.Group();
      lhGroup.position.set(cx + 25, -0.5, cz - 15);
      const lhWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 }));
      const lhRed = trackMat(new THREE.MeshStandardMaterial({ color: 0xc92f26, roughness: 0.6 }));
      const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.2, 3.8, 22, 12)), lhWhite);
      tower.position.y = 11;
      const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.1, 4.5, 12)), lhRed);
      band.position.y = 14;
      const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(2.3, 12, 10)), lhRed);
      dome.position.y = 24;
      const lantern = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.9, 1.9, 2.4, 12)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8d6, emissive: 0xffd27d, emissiveIntensity: 3.0 })),
      );
      lantern.position.y = 22.8;
      lhGroup.add(tower, band, dome, lantern);
      group.add(lhGroup);
    }

    // Desert Natural Sandstone Arch Landmark
    if (config.id === 'desert') {
      const archS = samples[58];
      const archGroup = new THREE.Group();
      archGroup.position.set(archS.pos.x, archS.pos.y, archS.pos.z);
      archGroup.rotation.y = Math.atan2(archS.tangent.x, archS.tangent.z);
      const archMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb06e44, roughness: 0.92, flatShading: true }));
      const archMesh = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(wallOffset + 8, 4.2, 8, 18, Math.PI)), archMat);
      archMesh.position.y = 1.0;
      archMesh.castShadow = true;
      archGroup.add(archMesh);
      group.add(archGroup);
    }

    // Instanced Rocks / Boulders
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
    const rockColor = config.id === 'desert' ? 0xb57a52 : config.id === 'coast' ? 0xa39784 : 0x6f7275;
    const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.92, flatShading: true }));
    const ROCK_COUNT = config.id === 'circuit' ? 35 : 95;
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
    let placedRocks = 0;
    for (let attempt = 0; attempt < 700 && placedRocks < ROCK_COUNT; attempt++) {
      const s = samples[Math.floor(rand() * SAMPLE_COUNT)];
      const side = rand() > 0.5 ? 1 : -1;
      const distOut = wallOffset + 16 + rand() * 88;
      const rx = s.pos.x + s.right.x * side * distOut + (rand() - 0.5) * 16;
      const rz = s.pos.z + s.right.z * side * distOut + (rand() - 0.5) * 16;
      if (!isClearOfTrack(rx, rz, wallOffset + 13)) continue;
      const sc = 3.0 + rand() * 11.0;
      dummy.position.set(rx, s.pos.y + sc * 0.12, rz);
      dummy.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
      dummy.scale.set(sc * (0.9 + rand() * 0.4), sc * (0.65 + rand() * 0.8), sc * (0.9 + rand() * 0.4));
      dummy.updateMatrix();
      rockInst.setMatrixAt(placedRocks, dummy.matrix);
      colorTmp.set(rockColor).multiplyScalar(0.82 + rand() * 0.32);
      rockInst.setColorAt(placedRocks, colorTmp);
      placedRocks++;
    }
    rockInst.count = placedRocks;
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    group.add(rockInst);

    // Multi-part Instanced Trees (Palms vs Pines)
    const isPalm = config.id === 'desert' || config.id === 'coast';
    const TREE_COUNT = config.id === 'mountain' ? 120 : 88;
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.36, 5.2, 7));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6e513a, roughness: 0.92 }));
    const canopyGeo = isPalm
      ? trackGeo(new THREE.ConeGeometry(2.8, 1.4, 7))
      : trackGeo(new THREE.ConeGeometry(2.4, 4.4, 7));
    const foliageHex = isPalm ? 0x3b7a45 : config.id === 'circuit' ? 0x2f6b3e : 0x26593a;
    const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.82, flatShading: true }));
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_COUNT);
    const canopyLowerInst = new THREE.InstancedMesh(canopyGeo, canopyMat, TREE_COUNT);
    const canopyUpperInst = new THREE.InstancedMesh(canopyGeo, canopyMat, TREE_COUNT);
    let placedTrees = 0;
    for (let attempt = 0; attempt < 800 && placedTrees < TREE_COUNT; attempt++) {
      const s = samples[Math.floor(rand() * SAMPLE_COUNT)];
      const side = rand() > 0.5 ? 1 : -1;
      const distOut = wallOffset + 7.5 + rand() * 44;
      const tx = s.pos.x + s.right.x * side * distOut + (rand() - 0.5) * 8;
      const tz = s.pos.z + s.right.z * side * distOut + (rand() - 0.5) * 8;
      if (!isClearOfTrack(tx, tz, wallOffset + 6.5)) continue;
      const sc = 0.85 + rand() * 0.42;
      const yaw = rand() * Math.PI * 2;
      const lean = isPalm ? (rand() - 0.5) * 0.14 : 0;
      dummy.position.set(tx, s.pos.y + 2.4 * sc, tz);
      dummy.rotation.set(lean, yaw, lean * 0.7);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(placedTrees, dummy.matrix);

      dummy.position.set(tx, s.pos.y + (isPalm ? 4.9 : 3.8) * sc, tz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(sc * (isPalm ? 1.15 : 1.1), sc * (isPalm ? 0.85 : 1.0), sc * (isPalm ? 1.15 : 1.1));
      dummy.updateMatrix();
      canopyLowerInst.setMatrixAt(placedTrees, dummy.matrix);

      dummy.position.set(tx, s.pos.y + (isPalm ? 5.55 : 5.9) * sc, tz);
      dummy.rotation.set(0, yaw + 0.45, 0);
      dummy.scale.set(sc * 0.74, sc * 0.85, sc * 0.74);
      dummy.updateMatrix();
      canopyUpperInst.setMatrixAt(placedTrees, dummy.matrix);

      colorTmp.set(foliageHex).multiplyScalar(0.84 + rand() * 0.3);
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
  }

  const getClosestSample = (x: number, z: number, hintIndex?: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < SAMPLE_COUNT) {
      for (let off = -18; off <= 18; off++) {
        const idx = (hintIndex + off + SAMPLE_COUNT) % SAMPLE_COUNT;
        const p = samples[idx].pos;
        const dSq = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      if (bestDistSq > 900) {
        for (let i = 0; i < SAMPLE_COUNT; i++) {
          const p = samples[i].pos;
          const dSq = (x - p.x) ** 2 + (z - p.z) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const p = samples[i].pos;
        const dSq = (x - p.x) ** 2 + (z - p.z) ** 2;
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

  const sampleAtDist = (dist: number, outPos: THREE.Vector3, outTangent: THREE.Vector3, outRight: THREE.Vector3) => {
    const wrapped = ((dist % totalLength) + totalLength) % totalLength;
    const f = (wrapped / totalLength) * SAMPLE_COUNT;
    const i0 = Math.floor(f) % SAMPLE_COUNT;
    const i1 = (i0 + 1) % SAMPLE_COUNT;
    const alpha = f - Math.floor(f);
    outPos.lerpVectors(samples[i0].pos, samples[i1].pos, alpha);
    outTangent.lerpVectors(samples[i0].tangent, samples[i1].tangent, alpha).normalize();
    outRight.crossVectors(outTangent, WORLD_UP).normalize();
  };

  const setEnvironmentVisuals = (time: TimeOfDay, w: WeatherType) => {
    const night = time === 'night';
    const rain = w === 'rain';
    roadMat.roughness = rain ? 0.26 : 0.9;
    roadMat.metalness = rain ? 0.38 : 0.06;
    reflectorMat.emissiveIntensity = night ? 1.9 : time === 'sunset' ? 0.45 : 0.1;
    lampBulbMat.emissiveIntensity = night ? 4.2 : time === 'sunset' ? 1.25 : 0.1;
    padMat.emissiveIntensity = night ? 2.1 : 1.3;
    if (cityFacadeMatRef) {
      cityFacadeMatRef.emissiveIntensity = night ? 1.45 : time === 'sunset' ? 0.65 : 0.08;
    }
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
    minimapPath,
    minimapBounds,
    getClosestSample,
    sampleAtDist,
    setEnvironmentVisuals,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
