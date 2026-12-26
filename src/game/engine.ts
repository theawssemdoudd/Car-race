import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RacingAudio } from './audio';
import { buildSportsCar, type CarVisual } from './carModel';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { buildTrackWorld, type BuiltTrack } from './track';
import {
  AI_DRIVERS,
  CAR_PRESETS,
  TRACK_CONFIGS,
  type CameraMode,
  type CarPreset,
  type GamePhase,
  type HudSnapshot,
  type MinimapPoint,
  type RaceResultEntry,
  type SavedRecord,
  type TimeOfDay,
  type TrackId,
} from './types';

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  nitro: boolean;
}

interface RacerState {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  visual: CarVisual;
  x: number;
  y: number;
  z: number;
  heading: number; // 0 faces -Z, positive rotates CCW around +Y
  speed: number; // forward m/s
  lateralVel: number; // right m/s
  steerAngle: number;
  wheelSpin: number;
  bodyRoll: number;
  bodyPitch: number;
  sampleIdx: number;
  lap: number; // 1-based
  maxProgressInLap: number; // 0..1 for anti-cheat lap counting
  lapStartMs: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  totalProgress: number;
  finished: boolean;
  finishTimeMs: number;
  nitro: number;
  isNitroActive: boolean;
  isDrifting: boolean;
  boostCooldown: number;
  topSpeedMs: number;
  accel: number;
  handling: number;
  aiSkill: number;
  aiLaneTarget: number;
  aiLaneTimer: number;
}

interface ParticleItem {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 120;
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camLookCur = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function getStorageKey(trackId: TrackId): string {
  return `sunset_circuit_record_v1_${trackId}`;
}

function loadRecord(trackId: TrackId): SavedRecord {
  try {
    const raw = window.localStorage.getItem(getStorageKey(trackId));
    if (!raw) return { bestRaceMs: null, bestLapMs: null };
    const parsed = JSON.parse(raw) as Partial<SavedRecord>;
    return {
      bestRaceMs: typeof parsed.bestRaceMs === 'number' ? parsed.bestRaceMs : null,
      bestLapMs: typeof parsed.bestLapMs === 'number' ? parsed.bestLapMs : null,
    };
  } catch {
    return { bestRaceMs: null, bestLapMs: null };
  }
}

function saveRecord(trackId: TrackId, rec: SavedRecord): void {
  try {
    window.localStorage.setItem(getStorageKey(trackId), JSON.stringify(rec));
  } catch {
    // ignore storage quota errors
  }
}

function createSkyDome(time: TimeOfDay): {
  mesh: THREE.Mesh;
  updatePalette: (t: TimeOfDay) => void;
  dispose: () => void;
} {
  const geo = new THREE.SphereGeometry(620, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x203562) },
      midColor: { value: new THREE.Color(0xc46b45) },
      horizonColor: { value: new THREE.Color(0xf6b97a) },
      sunDir: { value: new THREE.Vector3(-0.62, 0.22, -0.75).normalize() },
      sunColor: { value: new THREE.Color(0xffe7b8) },
      sunGlow: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float sunGlow;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));
        float sunAmt = max(dot(normalize(vWorldDir), sunDir), 0.0);
        col += sunColor * pow(sunAmt, 14.0) * 0.35 * sunGlow;
        col += sunColor * smoothstep(0.9965, 0.999, sunAmt) * 1.1 * sunGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);

  const updatePalette = (t: TimeOfDay) => {
    if (t === 'sunset') {
      mat.uniforms.topColor.value.set(0x1f3159);
      mat.uniforms.midColor.value.set(0xb86246);
      mat.uniforms.horizonColor.value.set(0xf2b579);
      mat.uniforms.sunDir.value.set(-0.62, 0.22, -0.75).normalize();
      mat.uniforms.sunColor.value.set(0xffe4ad);
      mat.uniforms.sunGlow.value = 1.0;
    } else if (t === 'night') {
      mat.uniforms.topColor.value.set(0x040711);
      mat.uniforms.midColor.value.set(0x0c172c);
      mat.uniforms.horizonColor.value.set(0x1b2b48);
      mat.uniforms.sunDir.value.set(0.45, 0.32, -0.82).normalize();
      mat.uniforms.sunColor.value.set(0xc9ddff);
      mat.uniforms.sunGlow.value = 0.65;
    } else {
      mat.uniforms.topColor.value.set(0x286cb8);
      mat.uniforms.midColor.value.set(0x69aae4);
      mat.uniforms.horizonColor.value.set(0xd7eaf7);
      mat.uniforms.sunDir.value.set(0.42, 0.68, -0.58).normalize();
      mat.uniforms.sunColor.value.set(0xfff6dd);
      mat.uniforms.sunGlow.value = 0.95;
    }
  };
  updatePalette(time);

  return {
    mesh,
    updatePalette,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

export class RacingEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onTrackMinimapReady: (
    path: MinimapPoint[],
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  ) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envMapTex: THREE.Texture | null = null;
  private textures: ProceduralTextureSet;
  private skyDome: ReturnType<typeof createSkyDome>;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private audio = new RacingAudio();

  private track: BuiltTrack;
  private racers: RacerState[] = [];
  private selectedTrackId: TrackId = 'desert';
  private selectedTime: TimeOfDay = 'sunset';
  private selectedCar: CarPreset = CAR_PRESETS[0];
  private cameraMode: CameraMode = 'chase';

  private phase: GamePhase = 'menu';
  private countdownTimer = 0;
  private lastCountdownShown = -1;
  private raceTimeMs = 0;
  private driftScore = 0;
  private wrongWay = false;
  private newRecord = false;
  private savedRecord: SavedRecord;
  private webglError: string | null = null;

  private input: InputState = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    nitro: false,
  };

  // Particle system (pre-allocated pool)
  private particles: ParticleItem[] = [];
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private particleGeo: THREE.BufferGeometry;
  private particlePoints: THREE.Points;
  private particleEmitTimer = 0;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private menuOrbitAngle = 0.65;
  private cameraShake = 0;
  private cameraRoll = 0;

  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onTrackMinimapReady: (
      path: MinimapPoint[],
      bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    ) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onTrackMinimapReady = onTrackMinimapReady;
    this.savedRecord = loadRecord(this.selectedTrackId);

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xe6a874, 0.0022);

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.35, 900);

    // Zero-dependency studio reflections via RoomEnvironment on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMapTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMapTex;
    pmrem.dispose();

    // Procedural PBR textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Sky Dome
    this.skyDome = createSkyDome(this.selectedTime);
    this.scene.add(this.skyDome.mesh);

    // Balanced 3-Point Outdoor Lighting Rig (Warm Key + Cool Sky Fill + Rim)
    this.hemiLight = new THREE.HemisphereLight(0x88b4e6, 0x996540, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffdca8, 2.3);
    this.keyLight.position.set(-80, 95, -60);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 260;
    const d = 52;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7ca7e6, 0.78);
    this.rimLight.position.set(70, 42, 85);
    this.scene.add(this.rimLight);

    // Pre-allocated Particle System for drift smoke, dust, and nitro sparks
    this.particlePositions = new Float32Array(MAX_PARTICLES * 3);
    this.particleColors = new Float32Array(MAX_PARTICLES * 3);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        grow: 1,
        x: 0,
        y: -999,
        z: 0,
        color: new THREE.Color(1, 1, 1),
      });
      this.particlePositions[i * 3 + 1] = -999;
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 2.1,
      map: this.textures.particleSoftMap,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Build initial track & cars
    this.track = buildTrackWorld(TRACK_CONFIGS[this.selectedTrackId], this.textures, this.selectedTime);
    this.scene.add(this.track.group);
    this.onTrackMinimapReady(this.track.minimapPath, this.track.minimapBounds);

    this.applyAtmosphere(this.selectedTime);
    this.spawnRacersOnGrid();
    this.placeMenuCamera(0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.boundResize = () => this.handleResize();
    this.boundKeyDown = (e: KeyboardEvent) => this.handleKey(e, true);
    this.boundKeyUp = (e: KeyboardEvent) => this.handleKey(e, false);
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.webglError = 'فقد الاتصال بالرسوميات ثلاثية الأبعاد مؤقتاً.';
      this.emitHud();
    };
    this.boundContextRestored = () => {
      this.webglError = null;
      this.emitHud();
    };

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.emitHud();
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl && typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  private handleKey(e: KeyboardEvent, down: boolean): void {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.throttle = down;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.brake = down;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = down;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = down;
        break;
      case 'Space':
        this.input.drift = down;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
      case 'KeyE':
        this.input.nitro = down;
        break;
      case 'KeyC':
        if (down && (this.phase === 'racing' || this.phase === 'countdown')) {
          this.cycleCamera();
        }
        break;
      case 'KeyR':
        if (down && (this.phase === 'racing' || this.phase === 'paused' || this.phase === 'finished')) {
          this.startRace();
        }
        break;
      case 'KeyP':
      case 'Escape':
        if (down) {
          if (this.phase === 'racing') this.setPaused(true);
          else if (this.phase === 'paused') this.setPaused(false);
        }
        break;
    }
  }

  public setTouchInput(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
  }

  public selectTrack(trackId: TrackId): void {
    if (trackId === this.selectedTrackId) return;
    this.selectedTrackId = trackId;
    this.savedRecord = loadRecord(trackId);

    this.scene.remove(this.track.group);
    this.track.dispose();
    this.track = buildTrackWorld(TRACK_CONFIGS[trackId], this.textures, this.selectedTime);
    this.scene.add(this.track.group);
    this.onTrackMinimapReady(this.track.minimapPath, this.track.minimapBounds);

    this.spawnRacersOnGrid();
    this.emitHud();
  }

  public selectTimeOfDay(time: TimeOfDay): void {
    this.selectedTime = time;
    this.applyAtmosphere(time);
    this.emitHud();
  }

  public selectCar(carId: string): void {
    const preset = CAR_PRESETS.find((c) => c.id === carId);
    if (!preset) return;
    this.selectedCar = preset;
    this.spawnRacersOnGrid();
    this.emitHud();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'hood', 'overview'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'racing') {
      this.phase = 'paused';
      this.audio.updateTelemetry(false, 0, 0, 0, false);
      this.emitHud();
    } else if (!paused && this.phase === 'paused') {
      this.phase = 'racing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.wrongWay = false;
    this.audio.updateTelemetry(false, 0, 0, 0, false);
    this.spawnRacersOnGrid();
    this.setGantryLights('off');
    this.emitHud();
  }

  public startRace(): void {
    this.audio.unlock();
    this.spawnRacersOnGrid();
    this.clearParticles();
    this.phase = 'countdown';
    this.countdownTimer = 3.25;
    this.lastCountdownShown = 4;
    this.raceTimeMs = 0;
    this.driftScore = 0;
    this.wrongWay = false;
    this.newRecord = false;
    this.savedRecord = loadRecord(this.selectedTrackId);
    this.setGantryLights('red1');
    this.snapCameraBehindPlayer();
    this.emitHud();
  }

  private applyAtmosphere(time: TimeOfDay): void {
    this.skyDome.updatePalette(time);
    this.track.setTimeOfDayVisuals(time);

    if (time === 'sunset') {
      this.scene.fog = new THREE.FogExp2(0xe2a573, 0.0021);
      this.scene.background = new THREE.Color(0xe2a573);
      this.hemiLight.color.set(0x95b8e3);
      this.hemiLight.groundColor.set(0x9e6742);
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.set(0xffd7a1);
      this.keyLight.intensity = 2.4;
      this.keyLight.position.set(-85, 72, -55);
      this.rimLight.color.set(0x88b4e8);
      this.rimLight.intensity = 0.85;
      this.renderer.toneMappingExposure = 1.08;
    } else if (time === 'night') {
      this.scene.fog = new THREE.FogExp2(0x132038, 0.0028);
      this.scene.background = new THREE.Color(0x0b1526);
      this.hemiLight.color.set(0x4f74b0);
      this.hemiLight.groundColor.set(0x1d222b);
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.set(0xaec8f5);
      this.keyLight.intensity = 1.35;
      this.keyLight.position.set(55, 85, -70);
      this.rimLight.color.set(0xf5b971);
      this.rimLight.intensity = 0.7;
      this.renderer.toneMappingExposure = 1.15;
    } else {
      this.scene.fog = new THREE.FogExp2(0xcde2f3, 0.0016);
      this.scene.background = new THREE.Color(0xcde2f3);
      this.hemiLight.color.set(0xb5d9fc);
      this.hemiLight.groundColor.set(0x8c7b64);
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.set(0xfff4df);
      this.keyLight.intensity = 2.55;
      this.keyLight.position.set(60, 125, -50);
      this.rimLight.color.set(0x8cb8e8);
      this.rimLight.intensity = 0.65;
      this.renderer.toneMappingExposure = 1.04;
    }

    // Brighter car headlights at night & sunset
    for (const r of this.racers) {
      r.visual.headlightMat.emissiveIntensity = time === 'night' ? 3.8 : time === 'sunset' ? 1.8 : 0.7;
    }
  }

  private setGantryLights(state: 'off' | 'red1' | 'red2' | 'red3' | 'green'): void {
    const mats = this.track.startLightMats;
    mats.forEach((m, i) => {
      if (state === 'off') {
        m.emissive.set(0xef4444);
        m.emissiveIntensity = 0.15;
      } else if (state === 'green') {
        m.emissive.set(0x22c55e);
        m.emissiveIntensity = 3.6;
      } else {
        const count = state === 'red1' ? 1 : state === 'red2' ? 2 : 3;
        m.emissive.set(0xef4444);
        m.emissiveIntensity = i < count ? 3.4 : 0.18;
      }
    });
  }

  private spawnRacersOnGrid(): void {
    for (const r of this.racers) {
      this.scene.remove(r.visual.root);
      r.visual.dispose();
    }
    this.racers = [];

    const gridSlots = [
      { distBack: 12, lane: -3.2 }, // Player rear-right / P4? Put player P3 or P1! Let's put player P4 for exciting overtakes
      { distBack: 4, lane: -3.2 },
      { distBack: 6.5, lane: 3.2 },
      { distBack: 14.5, lane: 3.2 },
    ];

    const specs = [
      {
        id: 'player',
        name: this.selectedCar.name,
        color: this.selectedCar.color,
        accent: this.selectedCar.accent,
        stripe: this.selectedCar.stripe,
        isPlayer: true,
        topSpeedMs: this.selectedCar.topSpeedKmh / 3.6,
        accel: this.selectedCar.acceleration,
        handling: this.selectedCar.handling,
        aiSkill: 1,
        slot: gridSlots[3],
      },
      ...AI_DRIVERS.map((ai, i) => ({
        id: ai.id,
        name: ai.name,
        color: ai.color,
        accent: ai.accent,
        stripe: ai.stripe,
        isPlayer: false,
        topSpeedMs: (246 + i * 3) / 3.6,
        accel: 26.5 + i * 0.6,
        handling: 2.35,
        aiSkill: ai.skill,
        slot: gridSlots[i],
      })),
    ];

    const pos = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const right = new THREE.Vector3();

    for (const sp of specs) {
      const startDist = this.track.totalLength - sp.slot.distBack;
      this.track.sampleAtDist(startDist, pos, tan, right);
      const sx = pos.x + right.x * sp.slot.lane;
      const sz = pos.z + right.z * sp.slot.lane;
      // Car faces -Z in local space, so align -Z with tangent (+tan)
      const heading = Math.atan2(-tan.x, -tan.z);

      const visual = buildSportsCar(
        { body: sp.color, accent: sp.accent, stripe: sp.stripe },
        this.textures.contactShadowMap,
        sp.isPlayer,
      );
      visual.headlightMat.emissiveIntensity =
        this.selectedTime === 'night' ? 3.8 : this.selectedTime === 'sunset' ? 1.8 : 0.7;
      visual.root.position.set(sx, pos.y + 0.06, sz);
      visual.root.rotation.y = heading;
      this.scene.add(visual.root);

      const closest = this.track.getClosestSample(sx, sz);

      this.racers.push({
        id: sp.id,
        name: sp.name,
        color: sp.color,
        isPlayer: sp.isPlayer,
        visual,
        x: sx,
        y: pos.y + 0.06,
        z: sz,
        heading,
        speed: 0,
        lateralVel: 0,
        steerAngle: 0,
        wheelSpin: 0,
        bodyRoll: 0,
        bodyPitch: 0,
        sampleIdx: closest.index,
        lap: 1,
        maxProgressInLap: 0,
        lapStartMs: 0,
        bestLapMs: null,
        lastLapMs: null,
        totalProgress: -sp.slot.distBack / this.track.totalLength,
        finished: false,
        finishTimeMs: 0,
        nitro: sp.isPlayer ? 0.65 : 0.35,
        isNitroActive: false,
        isDrifting: false,
        boostCooldown: 0,
        topSpeedMs: sp.topSpeedMs,
        accel: sp.accel,
        handling: sp.handling,
        aiSkill: sp.aiSkill,
        aiLaneTarget: sp.slot.lane,
        aiLaneTimer: 1.5 + Math.random() * 2,
      });
    }
  }

  private getPlayer(): RacerState {
    return this.racers[0];
  }

  private clearParticles(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.particlePositions[i * 3 + 1] = -999;
    }
    this.particleGeo.attributes.position.needsUpdate = true;
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    r: number,
    g: number,
    b: number,
  ): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.life = 0;
        p.maxLife = maxLife;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.color.setRGB(r, g, b);
        this.particlePositions[i * 3] = x;
        this.particlePositions[i * 3 + 1] = y;
        this.particlePositions[i * 3 + 2] = z;
        this.particleColors[i * 3] = r;
        this.particleColors[i * 3 + 1] = g;
        this.particleColors[i * 3 + 2] = b;
        return;
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyChange = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChange = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -999;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy += 0.6 * dt;
      p.vx *= 0.96;
      p.vz *= 0.96;

      const fade = 1 - p.life / p.maxLife;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
      this.particleColors[i * 3] = p.color.r * fade;
      this.particleColors[i * 3 + 1] = p.color.g * fade;
      this.particleColors[i * 3 + 2] = p.color.b * fade;
    }
    if (anyChange) {
      this.particleGeo.attributes.position.needsUpdate = true;
      this.particleGeo.attributes.color.needsUpdate = true;
    }
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.phase === 'menu') {
      this.placeMenuCamera(dt);
    } else if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const ceilVal = Math.max(0, Math.ceil(this.countdownTimer));
      if (ceilVal !== this.lastCountdownShown && ceilVal <= 3) {
        this.lastCountdownShown = ceilVal;
        if (ceilVal === 3) {
          this.setGantryLights('red1');
          this.audio.playCountdownBeep(false);
        } else if (ceilVal === 2) {
          this.setGantryLights('red2');
          this.audio.playCountdownBeep(false);
        } else if (ceilVal === 1) {
          this.setGantryLights('red3');
          this.audio.playCountdownBeep(false);
        } else if (ceilVal === 0) {
          this.setGantryLights('green');
          this.audio.playCountdownBeep(true);
          this.phase = 'racing';
          for (const r of this.racers) r.lapStartMs = 0;
        }
        this.emitHud();
      }
      // Subtle idle rev engine audio during countdown
      const player = this.getPlayer();
      const throttle = this.input.throttle ? 0.65 : 0.08;
      this.audio.updateTelemetry(true, 0.2 + (this.input.throttle ? 0.42 : 0.05), throttle, 0, false);
      this.updateCamera(dt, player);
    } else if (this.phase === 'racing') {
      this.raceTimeMs += dt * 1000;
      this.stepRacers(dt);
      this.resolveCarCollisions();
      this.updateParticles(dt);
      const player = this.getPlayer();
      this.updateCamera(dt, player);
      this.updateAudio(player);
    } else if (this.phase === 'finished') {
      // Keep cars coasting gently and orbit camera heroically around winner/player
      this.stepRacersCoast(dt);
      this.updateParticles(dt);
      this.placeFinishCamera(dt);
      this.audio.updateTelemetry(false, 0, 0, 0, false);
    } else if (this.phase === 'paused') {
      this.updateAudio(this.getPlayer());
    }

    // Keep shadow map tightly anchored around the player car
    const player = this.getPlayer();
    if (player) {
      const sunOffX = this.selectedTime === 'sunset' ? -55 : 42;
      const sunOffY = this.selectedTime === 'sunset' ? 48 : 75;
      const sunOffZ = -40;
      this.keyLight.position.set(player.x + sunOffX, player.y + sunOffY, player.z + sunOffZ);
      this.keyLight.target.position.set(player.x, player.y, player.z);
      this.keyLight.target.updateMatrixWorld();
      this.skyDome.mesh.position.set(player.x, player.y, player.z);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private stepRacers(dt: number): void {
    const player = this.getPlayer();
    const halfRoad = this.track.roadWidth * 0.5;
    const kerbEdge = halfRoad + 1.1;
    const wallLimit = halfRoad + 1.9;
    const totalLaps = this.track.config.laps;

    this.particleEmitTimer += dt;
    const canEmitParticle = this.particleEmitTimer >= 0.032;
    if (canEmitParticle) this.particleEmitTimer = 0;

    for (const r of this.racers) {
      if (r.boostCooldown > 0) r.boostCooldown = Math.max(0, r.boostCooldown - dt);

      let throttle = 0;
      let brake = 0;
      let steer = 0;
      let driftHeld = false;
      let nitroHeld = false;

      if (r.isPlayer && !r.finished) {
        throttle = this.input.throttle ? 1 : 0;
        brake = this.input.brake ? 1 : 0;
        steer = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
        driftHeld = this.input.drift;
        nitroHeld = this.input.nitro;
      } else {
        // AI driver (also takes over player car gracefully after finishing)
        const targetOffsetDist = 22 + Math.max(0, r.speed * 0.38);
        const curSample = this.track.samples[r.sampleIdx];
        const lookDist = curSample.dist + targetOffsetDist;
        this.track.sampleAtDist(lookDist, _vecA, _vecB, _vecC);

        r.aiLaneTimer -= dt;
        if (r.aiLaneTimer <= 0) {
          r.aiLaneTimer = 1.6 + Math.random() * 2.5;
          r.aiLaneTarget = (Math.random() - 0.5) * (this.track.roadWidth * 0.55);
        }

        // Rubber-banding so races stay exciting without feeling unfair
        let skillMod = r.aiSkill;
        if (!r.isPlayer) {
          const gap = r.totalProgress - player.totalProgress;
          if (gap > 0.14) skillMod *= 0.87;
          else if (gap < -0.1) skillMod *= 1.07;
        }

        const tx = _vecA.x + _vecC.x * r.aiLaneTarget;
        const tz = _vecA.z + _vecC.z * r.aiLaneTarget;
        const desiredHeading = Math.atan2(-(tx - r.x), -(tz - r.z));
        const angleErr = normalizeAngle(desiredHeading - r.heading);
        steer = THREE.MathUtils.clamp(angleErr * 2.15, -1, 1);

        // Look ahead curvature for braking into tight turns
        const aheadIdx = (r.sampleIdx + 10) % this.track.samples.length;
        const absCurv = Math.abs(this.track.samples[aheadIdx].curvature);
        const cornerSpeedCap = absCurv > 0.016 ? r.topSpeedMs * 0.68 : r.topSpeedMs * (skillMod * (absCurv > 0.008 ? 0.86 : 1.03));

        if (r.speed > cornerSpeedCap * 1.06) {
          brake = 0.7;
          throttle = 0;
        } else {
          throttle = r.finished ? 0.45 : THREE.MathUtils.clamp(0.75 + skillMod * 0.25, 0.72, 1);
        }
        driftHeld = absCurv > 0.022 && r.speed > 38;
        nitroHeld = !r.isPlayer && !r.finished && r.nitro > 0.85 && absCurv < 0.006 && Math.abs(angleErr) < 0.12;
      }

      // Nitro activation
      const wantsNitro = nitroHeld && r.nitro > 0.04 && throttle > 0 && r.speed > 10;
      r.isNitroActive = wantsNitro;
      if (wantsNitro) {
        r.nitro = Math.max(0, r.nitro - dt * 0.34);
      } else if (r.isPlayer && !r.isDrifting) {
        // Gentle passive trickle refill
        r.nitro = Math.min(1, r.nitro + dt * 0.018);
      }

      const maxSpd = r.topSpeedMs * (r.isNitroActive ? 1.28 : 1.0);
      const accelForce = r.accel * (r.isNitroActive ? 1.65 : 1.0);

      if (throttle > 0) {
        const speedFactor = 1 - Math.pow(Math.max(0, r.speed) / (maxSpd * 1.1), 1.8);
        r.speed += accelForce * throttle * Math.max(0.18, speedFactor) * dt;
      }

      if (brake > 0) {
        if (r.speed > 2) {
          r.speed -= 42 * brake * dt;
        } else {
          r.speed -= 18 * brake * dt; // Reverse
        }
      }

      // Natural aerodynamic & rolling drag
      const drag = throttle > 0 ? 0.16 : 0.62;
      r.speed -= r.speed * drag * dt;
      r.speed = THREE.MathUtils.clamp(r.speed, -18, maxSpd * 1.22);

      // Steering & Drift Physics
      const speedNorm = Math.min(1, Math.abs(r.speed) / 28);
      const turnDir = r.speed >= -0.5 ? 1 : -1;
      const isDrifting = driftHeld && Math.abs(r.speed) > 18 && Math.abs(steer) > 0.1;
      r.isDrifting = isDrifting;

      const targetSteer = steer * (isDrifting ? 0.56 : 0.44);
      r.steerAngle = THREE.MathUtils.damp(r.steerAngle, targetSteer, 11, dt);

      const turnRate = r.handling * (isDrifting ? 1.26 : 1.0) * speedNorm * (1.12 - Math.min(0.45, Math.abs(r.speed) / 110));
      r.heading += steer * turnRate * turnDir * dt;

      // Lateral velocity (drift slide pushes car outward opposite the turn)
      if (isDrifting) {
        r.lateralVel += steer * Math.abs(r.speed) * 0.34 * dt;
        r.lateralVel = THREE.MathUtils.clamp(r.lateralVel, -16, 16);
        r.speed *= 1 - 0.1 * dt;
        r.nitro = Math.min(1, r.nitro + dt * 0.24);
        if (r.isPlayer) this.driftScore += Math.round(Math.abs(r.speed) * dt * 2.4);
      } else {
        r.lateralVel = THREE.MathUtils.damp(r.lateralVel, 0, 7.2, dt);
      }

      // Advance world position (forward is -sin(h), -cos(h); right is cos(h), -sin(h))
      const fwdX = -Math.sin(r.heading);
      const fwdZ = -Math.cos(r.heading);
      const rightX = Math.cos(r.heading);
      const rightZ = -Math.sin(r.heading);

      r.x += (fwdX * r.speed + rightX * r.lateralVel) * dt;
      r.z += (fwdZ * r.speed + rightZ * r.lateralVel) * dt;

      // Query nearest track spline frame
      const closest = this.track.getClosestSample(r.x, r.z, r.sampleIdx);
      const prevIdx = r.sampleIdx;
      r.sampleIdx = closest.index;
      const sample = closest.sample;
      r.y = THREE.MathUtils.damp(r.y, sample.pos.y + 0.06, 20, dt);

      // Gentle kerb rumble resistance when riding on red/white kerbs
      const absLat = Math.abs(closest.lateralOffset);
      if (absLat > kerbEdge - 0.9 && absLat <= wallLimit) {
        r.speed *= 1 - 0.28 * dt;
        if (r.isPlayer && r.speed > 18) {
          this.cameraShake = Math.max(this.cameraShake, 0.045);
        }
      }

      // Outer guardrail slide & bounce (momentum-preserving)
      if (absLat > wallLimit) {
        const sign = closest.lateralOffset > 0 ? 1 : -1;
        const clampedLat = sign * wallLimit;
        r.x = sample.pos.x + sample.right.x * clampedLat;
        r.z = sample.pos.z + sample.right.z * clampedLat;
        r.speed *= 0.88;
        r.lateralVel = -sign * Math.max(2, Math.abs(r.lateralVel) * 0.45);
        // Gently nudge heading back along track tangent
        const trackHeading = Math.atan2(-sample.tangent.x, -sample.tangent.z);
        r.heading += normalizeAngle(trackHeading - r.heading) * 0.28;
        if (r.isPlayer) {
          this.cameraShake = Math.max(this.cameraShake, 0.22);
          this.audio.playCollision(Math.min(1, Math.abs(r.speed) / 55));
        }
      }

      // Check boost pads
      if (r.boostCooldown <= 0) {
        for (const pad of this.track.boostPads) {
          const dx = r.x - pad.pos.x;
          const dz = r.z - pad.pos.z;
          if (dx * dx + dz * dz < pad.radius * pad.radius) {
            r.speed = Math.min(r.topSpeedMs * 1.38, r.speed + 24);
            r.nitro = Math.min(1, r.nitro + 0.35);
            r.boostCooldown = 1.4;
            if (r.isPlayer) {
              this.audio.playBoostPad();
              this.cameraShake = Math.max(this.cameraShake, 0.16);
            }
            break;
          }
        }
      }

      // Lap progress & checkpoint tracking
      const sampleCount = this.track.samples.length;
      const curT = closest.index / sampleCount;
      if (curT > r.maxProgressInLap && curT - r.maxProgressInLap < 0.25) {
        r.maxProgressInLap = curT;
      }

      // Detect crossing finish line forward (high index -> low index) after covering >= 65% of lap
      if (prevIdx > sampleCount * 0.78 && closest.index < sampleCount * 0.22 && r.maxProgressInLap > 0.65) {
        const lapTime = this.raceTimeMs - r.lapStartMs;
        r.lastLapMs = lapTime;
        if (r.bestLapMs === null || lapTime < r.bestLapMs) {
          r.bestLapMs = lapTime;
        }
        r.lapStartMs = this.raceTimeMs;
        r.maxProgressInLap = curT;

        if (r.lap >= totalLaps && !r.finished) {
          r.finished = true;
          r.finishTimeMs = this.raceTimeMs;
          if (r.isPlayer) {
            this.handlePlayerFinished();
          }
        } else {
          r.lap++;
          if (r.isPlayer) {
            this.audio.playLapChime(r.lap === totalLaps);
          }
        }
      }

      // Smooth monotonic race progress for live standings
      const effectiveT = r.totalProgress < 0 && closest.index > sampleCount * 0.75 ? curT - 1 : curT;
      r.totalProgress = (r.lap - 1) + effectiveT + (r.finished ? 10 - r.finishTimeMs * 0.000001 : 0);

      // Wrong-way indicator for player
      if (r.isPlayer) {
        const align = fwdX * sample.tangent.x + fwdZ * sample.tangent.z;
        this.wrongWay = align < -0.35 && r.speed > 6;
      }

      // Update 3D car visual & kinematics
      r.wheelSpin += (r.speed / 0.38) * dt;
      const targetRoll = THREE.MathUtils.clamp(-steer * (r.speed / 45) * 0.085, -0.11, 0.11);
      const targetPitch = THREE.MathUtils.clamp((throttle * -0.028) + (brake * 0.042) + (r.isNitroActive ? -0.02 : 0), -0.06, 0.06);
      r.bodyRoll = THREE.MathUtils.damp(r.bodyRoll, targetRoll, 10, dt);
      r.bodyPitch = THREE.MathUtils.damp(r.bodyPitch, targetPitch, 9, dt);

      r.visual.root.position.set(r.x, r.y, r.z);
      r.visual.root.rotation.y = r.heading;
      r.visual.bodyGroup.rotation.z = r.bodyRoll;
      r.visual.bodyGroup.rotation.x = r.bodyPitch;

      for (const wg of r.visual.wheelSpinGroups) wg.rotation.x = -r.wheelSpin;
      for (const fp of r.visual.frontSteerPivots) fp.rotation.y = r.steerAngle * 0.85;

      r.visual.brakeLightsMat.emissiveIntensity = brake > 0 ? 3.8 : 0.75;
      const flamePulse = 0.82 + Math.sin(performance.now() * 0.045) * 0.28;
      for (const fl of r.visual.nitroFlames) {
        fl.visible = r.isNitroActive;
        if (r.isNitroActive) fl.scale.z = flamePulse;
      }

      // Emit drift smoke / nitro sparks
      if (canEmitParticle && r.isDrifting) {
        const rearX = r.x - fwdX * 1.45;
        const rearZ = r.z - fwdZ * 1.45;
        for (const s of [-0.95, 0.95]) {
          this.emitParticle(
            rearX + rightX * s,
            r.y + 0.22,
            rearZ + rightZ * s,
            (Math.random() - 0.5) * 2.2,
            0.8 + Math.random() * 1.1,
            (Math.random() - 0.5) * 2.2,
            0.48 + Math.random() * 0.2,
            0.9,
            0.88,
            0.84,
          );
        }
      } else if (canEmitParticle && r.isNitroActive && r.isPlayer) {
        const rearX = r.x - fwdX * 2.4;
        const rearZ = r.z - fwdZ * 2.4;
        this.emitParticle(
          rearX + (Math.random() - 0.5) * 0.6,
          r.y + 0.32,
          rearZ + (Math.random() - 0.5) * 0.6,
          -fwdX * 5 + (Math.random() - 0.5) * 1.5,
          0.3,
          -fwdZ * 5 + (Math.random() - 0.5) * 1.5,
          0.24,
          0.35,
          0.85,
          1.0,
        );
      }
    }
  }

  private stepRacersCoast(dt: number): void {
    for (const r of this.racers) {
      r.speed *= 1 - 0.9 * dt;
      const fwdX = -Math.sin(r.heading);
      const fwdZ = -Math.cos(r.heading);
      r.x += fwdX * r.speed * dt;
      r.z += fwdZ * r.speed * dt;
      r.wheelSpin += (r.speed / 0.38) * dt;
      r.visual.root.position.set(r.x, r.y, r.z);
      for (const wg of r.visual.wheelSpinGroups) wg.rotation.x = -r.wheelSpin;
      for (const fl of r.visual.nitroFlames) fl.visible = false;
    }
  }

  private resolveCarCollisions(): void {
    const minDist = 2.65;
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i];
        const b = this.racers[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const overlap = (minDist - d) * 0.52;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          // Subtle lateral nudge & speed exchange
          a.speed *= 0.96;
          b.speed *= 0.96;
          if (a.isPlayer || b.isPlayer) {
            this.cameraShake = Math.max(this.cameraShake, 0.24);
            this.audio.playCollision(0.65);
          }
        }
      }
    }
  }

  private handlePlayerFinished(): void {
    const player = this.getPlayer();
    this.phase = 'finished';
    this.audio.playLapChime(true);

    // Check & persist new record
    let updated = false;
    const nextRec: SavedRecord = { ...this.savedRecord };
    if (nextRec.bestRaceMs === null || player.finishTimeMs < nextRec.bestRaceMs) {
      nextRec.bestRaceMs = player.finishTimeMs;
      updated = true;
    }
    if (player.bestLapMs !== null && (nextRec.bestLapMs === null || player.bestLapMs < nextRec.bestLapMs)) {
      nextRec.bestLapMs = player.bestLapMs;
      updated = true;
    }
    if (updated) {
      this.newRecord = true;
      this.savedRecord = nextRec;
      saveRecord(this.selectedTrackId, nextRec);
    }
    this.emitHud();
  }

  private snapCameraBehindPlayer(): void {
    const p = this.getPlayer();
    const fwdX = -Math.sin(p.heading);
    const fwdZ = -Math.cos(p.heading);
    this.camera.position.set(p.x - fwdX * 9.5, p.y + 4.3, p.z - fwdZ * 9.5);
    _camLookCur.set(p.x + fwdX * 8, p.y + 1.2, p.z + fwdZ * 8);
    this.camera.lookAt(_camLookCur);
  }

  private placeMenuCamera(dt: number): void {
    const p = this.getPlayer();
    if (!p) return;
    this.menuOrbitAngle += dt * 0.24;
    const dist = 10.5;
    const tx = p.x + Math.cos(this.menuOrbitAngle) * dist;
    const tz = p.z + Math.sin(this.menuOrbitAngle) * dist;
    this.camera.position.set(tx, p.y + 3.4, tz);
    this.camera.lookAt(p.x, p.y + 1.15, p.z);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
    this.camera.updateProjectionMatrix();
  }

  private placeFinishCamera(dt: number): void {
    const p = this.getPlayer();
    if (!p) return;
    this.menuOrbitAngle += dt * 0.55;
    const dist = 9.2;
    this.camera.position.set(
      THREE.MathUtils.damp(this.camera.position.x, p.x + Math.cos(this.menuOrbitAngle) * dist, 3, dt),
      THREE.MathUtils.damp(this.camera.position.y, p.y + 3.2, 3, dt),
      THREE.MathUtils.damp(this.camera.position.z, p.z + Math.sin(this.menuOrbitAngle) * dist, 3, dt),
    );
    this.camera.lookAt(p.x, p.y + 1.1, p.z);
  }

  private updateCamera(dt: number, p: RacerState): void {
    const fwdX = -Math.sin(p.heading);
    const fwdZ = -Math.cos(p.heading);
    const speedRatio = Math.min(1.2, Math.abs(p.speed) / Math.max(1, p.topSpeedMs));

    if (this.cameraMode === 'hood') {
      _camTargetPos.set(p.x + fwdX * 0.95, p.y + 1.38, p.z + fwdZ * 0.95);
      _camTargetLook.set(p.x + fwdX * 28, p.y + 1.1, p.z + fwdZ * 28);
      this.camera.position.copy(_camTargetPos);
      _camLookCur.copy(_camTargetLook);
    } else if (this.cameraMode === 'overview') {
      _camTargetPos.set(p.x - fwdX * 14, p.y + 24, p.z - fwdZ * 14);
      _camTargetLook.set(p.x + fwdX * 6, p.y + 0.5, p.z + fwdZ * 6);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 5.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 5.5, dt);
      _camLookCur.x = THREE.MathUtils.damp(_camLookCur.x, _camTargetLook.x, 8, dt);
      _camLookCur.y = THREE.MathUtils.damp(_camLookCur.y, _camTargetLook.y, 8, dt);
      _camLookCur.z = THREE.MathUtils.damp(_camLookCur.z, _camTargetLook.z, 8, dt);
    } else {
      // Dynamic Chase Camera
      const followDist = 8.4 + speedRatio * 1.45 + (p.isNitroActive ? 0.9 : 0);
      const followHeight = 3.7 + speedRatio * 0.45;
      _camTargetPos.set(p.x - fwdX * followDist, p.y + followHeight, p.z - fwdZ * followDist);
      _camTargetLook.set(p.x + fwdX * 9.5, p.y + 1.25, p.z + fwdZ * 9.5);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 8.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 7.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 8.5, dt);
      _camLookCur.x = THREE.MathUtils.damp(_camLookCur.x, _camTargetLook.x, 12, dt);
      _camLookCur.y = THREE.MathUtils.damp(_camLookCur.y, _camTargetLook.y, 12, dt);
      _camLookCur.z = THREE.MathUtils.damp(_camLookCur.z, _camTargetLook.z, 12, dt);
    }

    // Impact/kerb shake
    let sx = 0;
    let sy = 0;
    if (this.cameraShake > 0.005) {
      sx = (Math.random() - 0.5) * this.cameraShake;
      sy = (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
    }

    this.camera.lookAt(_camLookCur.x + sx, _camLookCur.y + sy, _camLookCur.z);

    // Subtle corner roll
    const targetRoll = this.cameraMode === 'chase' ? p.steerAngle * speedRatio * 0.045 : 0;
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 7, dt);
    this.camera.rotation.z += this.cameraRoll;

    // Speed-driven FOV expansion
    const baseFov = this.cameraMode === 'hood' ? 68 : this.cameraMode === 'overview' ? 56 : 60;
    const targetFov = baseFov + speedRatio * 10 + (p.isNitroActive ? 10 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5.5, dt);
    this.camera.updateProjectionMatrix();
  }

  private computeGearAndRpm(speedKmh: number): { gear: number; rpmRatio: number } {
    const absSpd = Math.abs(speedKmh);
    const maxSpd = this.selectedCar.topSpeedKmh * 1.15;
    const ratio = THREE.MathUtils.clamp(absSpd / maxSpd, 0, 1);
    const gear = Math.min(6, Math.max(1, Math.floor(ratio * 6) + 1));
    const gearSpan = 1 / 6;
    const localRpm = ((ratio - (gear - 1) * gearSpan) / gearSpan) * 0.65 + 0.32;
    return { gear, rpmRatio: THREE.MathUtils.clamp(localRpm, 0.16, 1.0) };
  }

  private updateAudio(p: RacerState): void {
    const active = this.phase === 'racing';
    const { rpmRatio } = this.computeGearAndRpm(p.speed * 3.6);
    this.audio.updateTelemetry(
      active,
      rpmRatio,
      this.input.throttle ? 1 : 0,
      p.isDrifting ? Math.min(1, Math.abs(p.lateralVel) / 10) : 0,
      p.isNitroActive,
    );
  }

  private getSortedRacers(): RacerState[] {
    return [...this.racers].sort((a, b) => b.totalProgress - a.totalProgress);
  }

  private emitHud(): void {
    const p = this.getPlayer();
    if (!p) return;

    const sorted = this.getSortedRacers();
    const pos = sorted.findIndex((r) => r.isPlayer) + 1;
    const speedKmh = Math.round(Math.abs(p.speed) * 3.6);
    const { gear, rpmRatio } = this.computeGearAndRpm(speedKmh);

    const results: RaceResultEntry[] =
      this.phase === 'finished'
        ? sorted.map((r, i) => ({
            id: r.id,
            name: r.name,
            color: r.color,
            isPlayer: r.isPlayer,
            position: i + 1,
            totalTime: r.finished ? r.finishTimeMs : this.raceTimeMs + (this.track.config.laps - r.totalProgress) * 28000,
            bestLap: r.bestLapMs ?? this.raceTimeMs / Math.max(1, r.lap),
            finished: r.finished,
          }))
        : [];

    this.onHudUpdate({
      phase: this.phase,
      countdownValue: Math.min(3, Math.max(0, Math.ceil(this.countdownTimer))),
      speedKmh,
      rpmRatio,
      gear,
      nitro: p.nitro,
      isNitroActive: p.isNitroActive,
      isDrifting: p.isDrifting,
      driftScore: this.driftScore,
      lap: Math.min(this.track.config.laps, p.lap),
      totalLaps: this.track.config.laps,
      position: pos,
      totalRacers: this.racers.length,
      raceTimeMs: this.raceTimeMs,
      currentLapMs: this.phase === 'racing' ? Math.max(0, this.raceTimeMs - p.lapStartMs) : 0,
      bestLapMs: p.bestLapMs,
      lastLapMs: p.lastLapMs,
      wrongWay: this.wrongWay,
      cameraMode: this.cameraMode,
      muted: this.audio.isMuted(),
      minimapRacers: this.racers.map((r) => ({
        id: r.id,
        x: r.x,
        z: r.z,
        angle: r.heading,
        color: r.color,
        isPlayer: r.isPlayer,
      })),
      results,
      newRecord: this.newRecord,
      savedBestRaceMs: this.savedRecord.bestRaceMs,
      savedBestLapMs: this.savedRecord.bestLapMs,
      webglError: this.webglError,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.audio.dispose();
    this.track.dispose();
    for (const r of this.racers) r.visual.dispose();
    this.skyDome.dispose();
    this.particleGeo.dispose();
    (this.particlePoints.material as THREE.Material).dispose();
    this.textures.dispose();
    this.envMapTex?.dispose();
    this.renderer.dispose();
  }
}
