import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RacingAudio } from './audio';
import { buildSportsCar, type CarVisual } from './carModel';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { buildTrackWorld, type BuiltTrack } from './track';
import { TRACK_CONFIGS } from './tracks';
import type {
  ActiveRaceConfig,
  CameraMode,
  Difficulty,
  GameMode,
  GamePhase,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  MinimapPoint,
  RaceResultEntry,
  ReplayFrame,
  RewardSummary,
  TimeOfDay,
  TrackId,
  VehicleCustomization,
  VehicleUpgrades,
  WeatherType,
} from './types';
import { AI_RIVAL_PROFILES, computeEffectiveStats, getVehicleById } from './vehicles';

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  nitro: boolean;
}

interface ActorState {
  id: string;
  name: string;
  color: string;
  role: 'player' | 'ai' | 'police' | 'traffic';
  visual: CarVisual;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  lateralVel: number;
  steerAngle: number;
  wheelSpin: number;
  bodyRoll: number;
  bodyPitch: number;
  sampleIdx: number;
  lap: number;
  maxProgressInLap: number;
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
  braking: number;
  grip: number;
  driftFactor: number;
  aiSkill: number;
  aiLaneTarget: number;
  aiLaneTimer: number;
  damage: number; // 0..100
  active: boolean;
}

interface ParticleItem {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
}

const MAX_PARTICLES = 150;
const WEATHER_COUNT = 260;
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

function createSkyDome(): {
  mesh: THREE.Mesh;
  updatePalette: (t: 'sunset' | 'day' | 'night', weather: WeatherType) => void;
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

  const updatePalette = (t: 'sunset' | 'day' | 'night', weather: WeatherType) => {
    if (weather === 'dust') {
      mat.uniforms.topColor.value.set(0x7d4c2c);
      mat.uniforms.midColor.value.set(0xc98850);
      mat.uniforms.horizonColor.value.set(0xe6b984);
      mat.uniforms.sunGlow.value = 0.45;
      return;
    }
    if (t === 'sunset') {
      mat.uniforms.topColor.value.set(weather === 'rain' ? 0x1d2536 : 0x1f3159);
      mat.uniforms.midColor.value.set(weather === 'rain' ? 0x5c4c50 : 0xb86246);
      mat.uniforms.horizonColor.value.set(weather === 'rain' ? 0x877773 : 0xf2b579);
      mat.uniforms.sunDir.value.set(-0.62, 0.22, -0.75).normalize();
      mat.uniforms.sunColor.value.set(0xffe4ad);
      mat.uniforms.sunGlow.value = weather === 'rain' ? 0.25 : 1.0;
    } else if (t === 'night') {
      mat.uniforms.topColor.value.set(0x040711);
      mat.uniforms.midColor.value.set(0x0c172c);
      mat.uniforms.horizonColor.value.set(0x1b2b48);
      mat.uniforms.sunDir.value.set(0.45, 0.32, -0.82).normalize();
      mat.uniforms.sunColor.value.set(0xc9ddff);
      mat.uniforms.sunGlow.value = weather === 'rain' ? 0.2 : 0.65;
    } else {
      mat.uniforms.topColor.value.set(weather === 'rain' || weather === 'fog' ? 0x4b5c6e : 0x286cb8);
      mat.uniforms.midColor.value.set(weather === 'rain' || weather === 'fog' ? 0x7a8a9b : 0x69aae4);
      mat.uniforms.horizonColor.value.set(weather === 'rain' || weather === 'fog' ? 0xb4c0ca : 0xd7eaf7);
      mat.uniforms.sunDir.value.set(0.42, 0.68, -0.58).normalize();
      mat.uniforms.sunColor.value.set(0xfff6dd);
      mat.uniforms.sunGlow.value = weather === 'clear' ? 0.95 : 0.22;
    }
  };

  return { mesh, updatePalette, dispose: () => { geo.dispose(); mat.dispose(); } };
}

export interface RaceFinishedPayload {
  mode: GameMode;
  trackId: TrackId;
  weather: WeatherType;
  position: number;
  raceTimeMs: number;
  bestLapMs: number | null;
  driftScore: number;
  pursuitScore: number;
  escaped: boolean;
  busted: boolean;
  distanceKm: number;
  maxSpeedKmh: number;
  careerEventId: string | null;
  vehicleName: string;
}

export class RacingEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onTrackMinimapReady: (
    path: MinimapPoint[],
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  ) => void;
  private onRaceComplete: (payload: RaceFinishedPayload) => RewardSummary;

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
  private actors: ActorState[] = [];

  private settings: GameSettings;
  private activeConfig: ActiveRaceConfig;
  private currentCarId: string;
  private currentUpgrades: VehicleUpgrades;
  private currentCustomization: VehicleCustomization;
  private effectiveTime: 'sunset' | 'day' | 'night' = 'sunset';
  private autoCycleTimer = 0;

  private phase: GamePhase = 'menu';
  private cameraMode: CameraMode = 'chase';
  private countdownTimer = 0;
  private lastCountdownShown = -1;
  private raceTimeMs = 0;
  private driftScore = 0;
  private currentDriftChain = 0;
  private driftCombo = 1;
  private driftChainTimer = 0;
  private wrongWay = false;
  private newRecord = false;
  private lastRewards: RewardSummary | null = null;
  private webglError: string | null = null;

  // Pursuit state
  private heatLevel = 1;
  private bustProgress = 0;
  private escapeProgress = 0;
  private pursuitScore = 0;
  private busted = false;
  private escaped = false;
  private policeFlashTimer = 0;

  // Distance & speed tracking
  private distanceMeters = 0;
  private maxSpeedKmh = 0;

  // Replay buffer
  private replayFrames: ReplayFrame[] = [];
  private replayRecordAccum = 0;
  private replayElapsed = 0;

  // Controls
  private input: InputState = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    nitro: false,
  };
  private tiltSteer = 0;

  // Particles & Weather
  private particles: ParticleItem[] = [];
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private particleGeo: THREE.BufferGeometry;
  private particlePoints: THREE.Points;
  private particleEmitTimer = 0;

  private weatherPositions: Float32Array;
  private weatherGeo: THREE.BufferGeometry;
  private weatherPoints: THREE.Points;
  private weatherMat: THREE.PointsMaterial;

  // Camera & Garage orbit
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private menuOrbitAngle = 0.7;
  private garageYaw = 0.75;
  private garagePitch = 0.24;
  private cameraShake = 0;
  private cameraRoll = 0;

  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundTilt: (e: DeviceOrientationEvent) => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialCarId: string,
    initialUpgrades: VehicleUpgrades,
    initialCustomization: VehicleCustomization,
    initialConfig: ActiveRaceConfig,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onTrackMinimapReady: (
      path: MinimapPoint[],
      bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    ) => void,
    onRaceComplete: (payload: RaceFinishedPayload) => RewardSummary,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.currentCarId = initialCarId;
    this.currentUpgrades = { ...initialUpgrades };
    this.currentCustomization = { ...initialCustomization };
    this.activeConfig = { ...initialConfig };
    this.onHudUpdate = onHudUpdate;
    this.onTrackMinimapReady = onTrackMinimapReady;
    this.onRaceComplete = onRaceComplete;

    this.audio.setMuted(initialSettings.muted);
    this.audio.setVolumes(initialSettings.engineVolume, initialSettings.sfxVolume);

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.35, 920);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMapTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMapTex;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);

    this.hemiLight = new THREE.HemisphereLight(0x95b8e3, 0x9e6742, 0.8);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffd7a1, 2.35);
    this.keyLight.shadow.mapSize.set(1024, 1024);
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

    this.rimLight = new THREE.DirectionalLight(0x88b4e8, 0.82);
    this.rimLight.position.set(70, 42, 85);
    this.scene.add(this.rimLight);

    this.applyGraphicsQuality(initialSettings.graphicsQuality);

    // Pooled smoke/spark particles
    this.particlePositions = new Float32Array(MAX_PARTICLES * 3);
    this.particleColors = new Float32Array(MAX_PARTICLES * 3);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({ active: false, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, x: 0, y: -999, z: 0, r: 1, g: 1, b: 1 });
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

    // Weather particles (Rain streaks / Dust storm motes)
    this.weatherPositions = new Float32Array(WEATHER_COUNT * 3);
    for (let i = 0; i < WEATHER_COUNT; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.weatherPositions[i * 3 + 1] = Math.random() * 34;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weatherMat = new THREE.PointsMaterial({
      color: 0xcbe8ff,
      size: 0.55,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.weatherPoints = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherPoints.frustumCulled = false;
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);

    this.effectiveTime = initialConfig.timeOfDay === 'auto' ? 'sunset' : initialConfig.timeOfDay;
    this.track = buildTrackWorld(
      TRACK_CONFIGS[initialConfig.trackId],
      this.textures,
      this.effectiveTime,
      initialConfig.weather,
    );
    this.scene.add(this.track.group);
    this.onTrackMinimapReady(this.track.minimapPath, this.track.minimapBounds);

    this.applyAtmosphere();
    this.spawnActorsForMode();
    this.placeShowcaseCamera(0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.boundResize = () => this.handleResize();
    this.boundKeyDown = (e: KeyboardEvent) => this.handleKey(e, true);
    this.boundKeyUp = (e: KeyboardEvent) => this.handleKey(e, false);
    this.boundTilt = (e: DeviceOrientationEvent) => {
      if (!this.settings.tiltSteering || e.gamma === null) return;
      this.tiltSteer = THREE.MathUtils.clamp(-e.gamma / 22, -1, 1);
    };
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.webglError = 'WebGL context lost';
      this.emitHud();
    };
    this.boundContextRestored = () => {
      this.webglError = null;
      this.emitHud();
    };

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('deviceorientation', this.boundTilt);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.emitHud();
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) this.afterDraw(() => this.tick());
    else this.frameId = requestAnimationFrame(() => this.tick());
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
      if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED) {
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
    this.applyGraphicsQuality(this.settings.graphicsQuality);
  }

  private applyGraphicsQuality(q: GraphicsQuality): void {
    const dprCap = this.isSoftwareGl ? 1 : q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    const shadowsOn = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.keyLight.castShadow = shadowsOn;
    const mapSize = q === 'high' ? 2048 : 1024;
    if (this.keyLight.shadow.mapSize.x !== mapSize) {
      this.keyLight.shadow.mapSize.set(mapSize, mapSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }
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
        if (down && (this.phase === 'racing' || this.phase === 'countdown' || this.phase === 'replay')) {
          this.cycleCamera();
        }
        break;
      case 'KeyV':
        if (down && this.phase === 'racing') this.recoverPlayer();
        break;
      case 'KeyR':
        if (down && (this.phase === 'racing' || this.phase === 'paused' || this.phase === 'finished')) {
          this.startRace(this.activeConfig);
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

  public orbitGarage(dx: number, dy: number): void {
    this.garageYaw -= dx * 0.0085;
    this.garagePitch = THREE.MathUtils.clamp(this.garagePitch + dy * 0.004, 0.1, 0.65);
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.setMuted(next.muted);
    this.audio.setVolumes(next.engineVolume, next.sfxVolume);
    this.applyGraphicsQuality(next.graphicsQuality);
    if (!next.tiltSteering) this.tiltSteer = 0;
    this.emitHud();
  }

  public updateVehicleSelection(
    carId: string,
    upgrades: VehicleUpgrades,
    customization: VehicleCustomization,
  ): void {
    this.currentCarId = carId;
    this.currentUpgrades = { ...upgrades };
    this.currentCustomization = { ...customization };
    this.spawnActorsForMode();
    this.emitHud();
  }

  public previewConfig(partial: Partial<ActiveRaceConfig>): void {
    const prevTrack = this.activeConfig.trackId;
    this.activeConfig = { ...this.activeConfig, ...partial };
    if (partial.timeOfDay) {
      this.effectiveTime = partial.timeOfDay === 'auto' ? 'sunset' : partial.timeOfDay;
    }
    if (partial.trackId && partial.trackId !== prevTrack) {
      this.rebuildTrack();
    }
    this.applyAtmosphere();
    if (partial.mode) this.spawnActorsForMode();
    this.emitHud();
  }

  public enterGarage(): void {
    this.phase = 'garage';
    this.audio.updateTelemetry(false, 0, 0, 0, false, 0, 0);
    this.emitHud();
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.wrongWay = false;
    this.audio.updateTelemetry(false, 0, 0, 0, false, 0, 0);
    this.setGantryLights('off');
    this.spawnActorsForMode();
    this.emitHud();
  }

  public startRace(cfg?: ActiveRaceConfig): void {
    if (cfg) {
      const trackChanged = cfg.trackId !== this.activeConfig.trackId;
      this.activeConfig = { ...cfg };
      this.effectiveTime = cfg.timeOfDay === 'auto' ? 'sunset' : cfg.timeOfDay;
      if (trackChanged) this.rebuildTrack();
    }
    this.audio.unlock();
    this.applyAtmosphere();
    this.spawnActorsForMode();
    this.clearParticles();

    this.raceTimeMs = 0;
    this.driftScore = 0;
    this.currentDriftChain = 0;
    this.driftCombo = 1;
    this.driftChainTimer = 0;
    this.distanceMeters = 0;
    this.maxSpeedKmh = 0;
    this.wrongWay = false;
    this.newRecord = false;
    this.lastRewards = null;
    this.heatLevel = 1;
    this.bustProgress = 0;
    this.escapeProgress = 0;
    this.pursuitScore = 0;
    this.busted = false;
    this.escaped = false;
    this.replayFrames = [];
    this.replayRecordAccum = 0;

    if (this.activeConfig.mode === 'freedrive') {
      this.phase = 'racing';
      this.setGantryLights('green');
    } else {
      this.phase = 'countdown';
      this.countdownTimer = 3.25;
      this.lastCountdownShown = 4;
      this.setGantryLights('red1');
    }
    this.snapCameraBehindPlayer();
    this.emitHud();
  }

  public finishCurrentDrive(): void {
    if (this.phase === 'racing' || this.phase === 'paused') {
      this.concludeRace();
    }
  }

  public startReplay(): void {
    if (this.replayFrames.length < 10) return;
    this.phase = 'replay';
    this.replayElapsed = 0;
    this.audio.updateTelemetry(false, 0, 0, 0, false, 0, 0);
    this.emitHud();
  }

  public exitReplay(): void {
    this.phase = 'finished';
    this.emitHud();
  }

  public recoverPlayer(): void {
    const p = this.getPlayer();
    if (!p) return;
    const s = this.track.samples[p.sampleIdx];
    p.x = s.pos.x;
    p.y = s.pos.y + 0.08;
    p.z = s.pos.z;
    p.heading = Math.atan2(-s.tangent.x, -s.tangent.z);
    p.speed = Math.max(8, p.speed * 0.4);
    p.lateralVel = 0;
    p.damage = Math.max(0, p.damage - 10);
    this.wrongWay = false;
    this.audio.playRecover();
    this.snapCameraBehindPlayer();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'hood', 'overview'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.settings.muted = next;
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'racing') {
      this.phase = 'paused';
      this.audio.updateTelemetry(false, 0, 0, 0, false, 0, 0);
      this.emitHud();
    } else if (!paused && this.phase === 'paused') {
      this.phase = 'racing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  private rebuildTrack(): void {
    this.scene.remove(this.track.group);
    this.track.dispose();
    this.track = buildTrackWorld(
      TRACK_CONFIGS[this.activeConfig.trackId],
      this.textures,
      this.effectiveTime,
      this.activeConfig.weather,
    );
    this.scene.add(this.track.group);
    this.onTrackMinimapReady(this.track.minimapPath, this.track.minimapBounds);
  }

  private applyAtmosphere(): void {
    const t = this.effectiveTime;
    const w = this.activeConfig.weather;
    this.skyDome.updatePalette(t, w);
    this.track.setEnvironmentVisuals(t, w);

    const fogColor =
      w === 'dust' ? 0xd9a168 :
      t === 'sunset' ? (w === 'rain' ? 0x756666 : 0xe2a573) :
      t === 'night' ? 0x101c32 :
      w === 'fog' || w === 'rain' ? 0xa9b8c4 : 0xcde2f3;
    const fogDensity =
      w === 'fog' ? 0.011 :
      w === 'dust' ? 0.0085 :
      w === 'rain' ? 0.0042 :
      t === 'night' ? 0.0028 : 0.0018;

    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);
    this.scene.background = new THREE.Color(fogColor);

    if (t === 'sunset') {
      this.hemiLight.color.set(0x95b8e3);
      this.hemiLight.groundColor.set(0x9e6742);
      this.hemiLight.intensity = w === 'rain' ? 0.62 : 0.78;
      this.keyLight.color.set(0xffd7a1);
      this.keyLight.intensity = w === 'rain' ? 1.35 : 2.4;
      this.rimLight.color.set(0x88b4e8);
      this.rimLight.intensity = 0.85;
      this.renderer.toneMappingExposure = 1.08;
    } else if (t === 'night') {
      this.hemiLight.color.set(0x4f74b0);
      this.hemiLight.groundColor.set(0x1d222b);
      this.hemiLight.intensity = 0.96;
      this.keyLight.color.set(0xaec8f5);
      this.keyLight.intensity = 1.35;
      this.rimLight.color.set(0xf5b971);
      this.rimLight.intensity = 0.72;
      this.renderer.toneMappingExposure = 1.15;
    } else {
      this.hemiLight.color.set(0xb5d9fc);
      this.hemiLight.groundColor.set(0x8c7b64);
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.set(0xfff4df);
      this.keyLight.intensity = w === 'rain' || w === 'fog' ? 1.55 : 2.55;
      this.rimLight.color.set(0x8cb8e8);
      this.rimLight.intensity = 0.65;
      this.renderer.toneMappingExposure = 1.04;
    }

    // Weather particle mode
    if (w === 'rain') {
      this.weatherPoints.visible = this.settings.graphicsQuality !== 'low';
      this.weatherMat.color.set(0xd4ecff);
      this.weatherMat.size = 0.52;
      this.weatherMat.opacity = 0.68;
    } else if (w === 'dust') {
      this.weatherPoints.visible = true;
      this.weatherMat.color.set(0xeab676);
      this.weatherMat.size = 1.65;
      this.weatherMat.opacity = 0.48;
    } else {
      this.weatherPoints.visible = false;
    }

    for (const a of this.actors) {
      a.visual.headlightMat.emissiveIntensity = t === 'night' ? 3.8 : t === 'sunset' ? 1.8 : 0.7;
    }
  }

  private setGantryLights(state: 'off' | 'red1' | 'red2' | 'red3' | 'green'): void {
    this.track.startLightMats.forEach((m, i) => {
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

  private spawnActorsForMode(): void {
    for (const a of this.actors) {
      this.scene.remove(a.visual.root);
      a.visual.dispose();
    }
    this.actors = [];

    const spec = getVehicleById(this.currentCarId);
    const eff = computeEffectiveStats(spec, this.currentUpgrades);
    const mode = this.activeConfig.mode;
    const diffMult = this.settings.difficulty === 'easy' ? 0.88 : this.settings.difficulty === 'hard' ? 1.04 : 0.96;

    const addActor = (
      cfg: Omit<ActorState, 'visual' | 'x' | 'y' | 'z' | 'heading' | 'sampleIdx' | 'totalProgress'>,
      distBack: number,
      lane: number,
      visOpts: Parameters<typeof buildSportsCar>[0],
    ) => {
      const pos = new THREE.Vector3();
      const tan = new THREE.Vector3();
      const right = new THREE.Vector3();
      const dist = ((this.track.totalLength - distBack) % this.track.totalLength + this.track.totalLength) % this.track.totalLength;
      this.track.sampleAtDist(dist, pos, tan, right);
      const x = pos.x + right.x * lane;
      const z = pos.z + right.z * lane;
      const heading = Math.atan2(-tan.x, -tan.z);
      const visual = buildSportsCar(visOpts, this.textures.contactShadowMap);
      visual.headlightMat.emissiveIntensity =
        this.effectiveTime === 'night' ? 3.8 : this.effectiveTime === 'sunset' ? 1.8 : 0.7;
      visual.root.position.set(x, pos.y + 0.06, z);
      visual.root.rotation.y = heading;
      this.scene.add(visual.root);
      const closest = this.track.getClosestSample(x, z);
      this.actors.push({
        ...cfg,
        visual,
        x,
        y: pos.y + 0.06,
        z,
        heading,
        sampleIdx: closest.index,
        totalProgress: -distBack / this.track.totalLength,
      });
    };

    // Player always index 0
    addActor(
      {
        id: 'player',
        name: spec.name[this.settings.language],
        color: this.currentCustomization.paint,
        role: 'player',
        speed: 0,
        lateralVel: 0,
        steerAngle: 0,
        wheelSpin: 0,
        bodyRoll: 0,
        bodyPitch: 0,
        lap: 1,
        maxProgressInLap: 0,
        lapStartMs: 0,
        bestLapMs: null,
        lastLapMs: null,
        finished: false,
        finishTimeMs: 0,
        nitro: 0.7,
        isNitroActive: false,
        isDrifting: false,
        boostCooldown: 0,
        topSpeedMs: eff.topSpeedKmh / 3.6,
        accel: eff.acceleration,
        handling: eff.handling,
        braking: eff.braking,
        grip: eff.grip,
        driftFactor: eff.drift,
        aiSkill: 1,
        aiLaneTarget: 0,
        aiLaneTimer: 2,
        damage: 0,
        active: true,
      },
      mode === 'circuit' ? 14 : 6,
      mode === 'circuit' ? 3.2 : 0,
      {
        body: this.currentCustomization.paint,
        accent: this.currentCustomization.accent,
        stripe: this.currentCustomization.stripe,
        chassis: spec.chassis,
        rimStyle: this.currentCustomization.rimStyle,
        rimColor: this.currentCustomization.rimColor,
        spoiler: this.currentCustomization.spoiler,
        bodyKit: this.currentCustomization.bodyKit,
        decal: this.currentCustomization.decal,
        isPlayer: true,
      },
    );

    // Circuit AI Rivals
    if (mode === 'circuit') {
      const slots = [
        { distBack: 4, lane: -3.2, skill: 0.96 },
        { distBack: 6.5, lane: 3.2, skill: 0.92 },
        { distBack: 11.5, lane: -3.2, skill: 0.89 },
      ];
      AI_RIVAL_PROFILES.forEach((ai, i) => {
        const s = slots[i];
        addActor(
          {
            id: ai.id,
            name: ai.name,
            color: ai.color,
            role: 'ai',
            speed: 0,
            lateralVel: 0,
            steerAngle: 0,
            wheelSpin: 0,
            bodyRoll: 0,
            bodyPitch: 0,
            lap: 1,
            maxProgressInLap: 0,
            lapStartMs: 0,
            bestLapMs: null,
            lastLapMs: null,
            finished: false,
            finishTimeMs: 0,
            nitro: 0.35,
            isNitroActive: false,
            isDrifting: false,
            boostCooldown: 0,
            topSpeedMs: ((eff.topSpeedKmh * 0.92 + 18) * s.skill * diffMult) / 3.6,
            accel: eff.acceleration * 0.92 * diffMult,
            handling: 2.38,
            braking: 42,
            grip: 1.05,
            driftFactor: 1.0,
            aiSkill: s.skill * diffMult,
            aiLaneTarget: s.lane,
            aiLaneTimer: 1.5 + Math.random() * 2,
            damage: 0,
            active: true,
          },
          s.distBack,
          s.lane,
          { body: ai.color, accent: ai.accent, stripe: ai.stripe, chassis: ai.chassis, spoiler: 'gt', decal: 'center' },
        );
      });
    }

    // Police Interceptors (Pursuit Mode)
    if (mode === 'pursuit') {
      const policeSlots = [
        { distBack: 24, lane: -3.5, active: true },
        { distBack: 46, lane: 3.5, active: false },
        { distBack: 68, lane: 0, active: false },
      ];
      policeSlots.forEach((ps, i) => {
        addActor(
          {
            id: `police-${i + 1}`,
            name: `Interceptor ${i + 1}`,
            color: '#2266ff',
            role: 'police',
            speed: 0,
            lateralVel: 0,
            steerAngle: 0,
            wheelSpin: 0,
            bodyRoll: 0,
            bodyPitch: 0,
            lap: 1,
            maxProgressInLap: 0,
            lapStartMs: 0,
            bestLapMs: null,
            lastLapMs: null,
            finished: false,
            finishTimeMs: 0,
            nitro: 0.5,
            isNitroActive: false,
            isDrifting: false,
            boostCooldown: 0,
            topSpeedMs: (eff.topSpeedKmh * (0.94 + i * 0.04) * diffMult) / 3.6,
            accel: eff.acceleration * (0.96 + i * 0.03) * diffMult,
            handling: 2.55,
            braking: 46,
            grip: 1.12,
            driftFactor: 1.0,
            aiSkill: 0.96 * diffMult,
            aiLaneTarget: ps.lane,
            aiLaneTimer: 1,
            damage: 0,
            active: ps.active,
          },
          ps.distBack,
          ps.lane,
          { body: '#0f172a', accent: '#090d16', stripe: '#f8fafc', chassis: 'muscle', spoiler: 'lip', decal: 'side', isPolice: true },
        );
      });
    }

    // Civilian Traffic AI (Free Drive & City/Coast/Pursuit atmosphere)
    if (mode === 'freedrive' || mode === 'pursuit') {
      const trafficColors = ['#cbd5e1', '#475569', '#a3a3a3', '#b45309', '#1d4ed8', '#0f766e'];
      const count = 6;
      for (let i = 0; i < count; i++) {
        const distAhead = this.track.totalLength - (90 + i * 115);
        const lane = i % 2 === 0 ? -4.1 : 4.1;
        addActor(
          {
            id: `traffic-${i}`,
            name: 'Traffic',
            color: trafficColors[i % trafficColors.length],
            role: 'traffic',
            speed: 18 + (i % 3) * 4,
            lateralVel: 0,
            steerAngle: 0,
            wheelSpin: 0,
            bodyRoll: 0,
            bodyPitch: 0,
            lap: 1,
            maxProgressInLap: 0,
            lapStartMs: 0,
            bestLapMs: null,
            lastLapMs: null,
            finished: false,
            finishTimeMs: 0,
            nitro: 0,
            isNitroActive: false,
            isDrifting: false,
            boostCooldown: 0,
            topSpeedMs: 22 + (i % 3) * 4,
            accel: 12,
            handling: 2.0,
            braking: 25,
            grip: 1.0,
            driftFactor: 0.5,
            aiSkill: 0.7,
            aiLaneTarget: lane,
            aiLaneTimer: 5,
            damage: 0,
            active: true,
          },
          distAhead,
          lane,
          { body: trafficColors[i % trafficColors.length], accent: '#1e242c', stripe: '#334155', chassis: i % 3 === 0 ? 'suv' : 'coupe', isTraffic: true },
        );
      }
    }
  }

  private getPlayer(): ActorState {
    return this.actors[0];
  }

  private readGamepad(): { throttle: number; brake: number; steer: number; drift: boolean; nitro: boolean } | null {
    try {
      const pads = navigator.getGamepads?.();
      if (!pads) return null;
      const gp = pads.find((p) => p && p.connected);
      if (!gp) return null;
      const ax = Math.abs(gp.axes[0] ?? 0) > 0.14 ? gp.axes[0] : 0;
      return {
        steer: -ax,
        throttle: Math.max(gp.buttons[7]?.value ?? 0, gp.buttons[0]?.pressed ? 1 : 0),
        brake: Math.max(gp.buttons[6]?.value ?? 0, gp.buttons[1]?.pressed ? 1 : 0),
        drift: Boolean(gp.buttons[2]?.pressed || gp.buttons[4]?.pressed),
        nitro: Boolean(gp.buttons[5]?.pressed || gp.buttons[3]?.pressed),
      };
    } catch {
      return null;
    }
  }

  private clearParticles(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.particlePositions[i * 3 + 1] = -999;
    }
    this.particleGeo.attributes.position.needsUpdate = true;
  }

  private emitParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, maxLife: number, r: number, g: number, b: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.life = 0;
        p.maxLife = maxLife;
        p.x = x; p.y = y; p.z = z;
        p.vx = vx; p.vy = vy; p.vz = vz;
        p.r = r; p.g = g; p.b = b;
        return;
      }
    }
  }

  private updateParticles(dt: number): void {
    let any = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      any = true;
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
      this.particleColors[i * 3] = p.r * fade;
      this.particleColors[i * 3 + 1] = p.g * fade;
      this.particleColors[i * 3 + 2] = p.b * fade;
    }
    if (any) {
      this.particleGeo.attributes.position.needsUpdate = true;
      this.particleGeo.attributes.color.needsUpdate = true;
    }
  }

  private updateWeatherParticles(dt: number, player: ActorState): void {
    if (!this.weatherPoints.visible) return;
    const isRain = this.activeConfig.weather === 'rain';
    for (let i = 0; i < WEATHER_COUNT; i++) {
      let wx = this.weatherPositions[i * 3];
      let wy = this.weatherPositions[i * 3 + 1];
      let wz = this.weatherPositions[i * 3 + 2];
      if (isRain) {
        wy -= 44 * dt;
        wx -= 4 * dt;
      } else {
        wx += 14 * dt;
        wy += Math.sin(performance.now() * 0.002 + i) * 1.4 * dt;
      }
      if (wy < -2 || wy > 36 || Math.abs(wx - player.x) > 48 || Math.abs(wz - player.z) > 48) {
        wx = player.x + (Math.random() - 0.5) * 86;
        wz = player.z + (Math.random() - 0.5) * 86;
        wy = isRain ? 24 + Math.random() * 12 : Math.random() * 14;
      }
      this.weatherPositions[i * 3] = wx;
      this.weatherPositions[i * 3 + 1] = wy;
      this.weatherPositions[i * 3 + 2] = wz;
    }
    this.weatherGeo.attributes.position.needsUpdate = true;
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // Auto Day/Night cycle
    if (this.activeConfig.timeOfDay === 'auto' && this.phase === 'racing') {
      this.autoCycleTimer += dt;
      if (this.autoCycleTimer > 28) {
        this.autoCycleTimer = 0;
        this.effectiveTime = this.effectiveTime === 'day' ? 'sunset' : this.effectiveTime === 'sunset' ? 'night' : 'day';
        this.applyAtmosphere();
      }
    }

    const player = this.getPlayer();

    if (this.phase === 'menu' || this.phase === 'garage') {
      this.placeShowcaseCamera(dt);
    } else if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const ceilVal = Math.max(0, Math.ceil(this.countdownTimer));
      if (ceilVal !== this.lastCountdownShown && ceilVal <= 3) {
        this.lastCountdownShown = ceilVal;
        if (ceilVal === 3) { this.setGantryLights('red1'); this.audio.playCountdownBeep(false); }
        else if (ceilVal === 2) { this.setGantryLights('red2'); this.audio.playCountdownBeep(false); }
        else if (ceilVal === 1) { this.setGantryLights('red3'); this.audio.playCountdownBeep(false); }
        else if (ceilVal === 0) {
          this.setGantryLights('green');
          this.audio.playCountdownBeep(true);
          this.phase = 'racing';
          for (const a of this.actors) a.lapStartMs = 0;
        }
        this.emitHud();
      }
      this.audio.updateTelemetry(true, 0.22 + (this.input.throttle ? 0.42 : 0.04), this.input.throttle ? 0.65 : 0.08, 0, false, this.activeConfig.weather === 'rain' ? 0.7 : 0, 0, dt);
      this.updateCamera(dt, player);
    } else if (this.phase === 'racing') {
      this.raceTimeMs += dt * 1000;
      this.stepActors(dt);
      this.resolveCollisions();
      if (this.activeConfig.mode === 'pursuit') this.stepPursuitLogic(dt, player);
      if (this.activeConfig.mode === 'drift' && this.raceTimeMs >= 90000) this.concludeRace();
      if (this.driftChainTimer > 0) {
        this.driftChainTimer -= dt;
        if (this.driftChainTimer <= 0) {
          this.driftScore += Math.round(this.currentDriftChain * this.driftCombo);
          this.currentDriftChain = 0;
          this.driftCombo = 1;
        }
      }
      this.recordReplayFrame(dt, player);
      this.updateParticles(dt);
      this.updateWeatherParticles(dt, player);
      this.updateCamera(dt, player);
      this.updateAudio(dt, player);
    } else if (this.phase === 'replay') {
      this.stepReplay(dt, player);
      this.updateWeatherParticles(dt, player);
    } else if (this.phase === 'finished') {
      this.stepActorsCoast(dt);
      this.updateParticles(dt);
      this.placeFinishCamera(dt);
      this.audio.updateTelemetry(false, 0, 0, 0, false, 0, 0, dt);
    } else if (this.phase === 'paused') {
      this.audio.updateTelemetry(false, 0, 0, 0, false, 0, 0, dt);
    }

    if (player) {
      const sunOffX = this.effectiveTime === 'sunset' ? -55 : 42;
      const sunOffY = this.effectiveTime === 'sunset' ? 48 : 75;
      this.keyLight.position.set(player.x + sunOffX, player.y + sunOffY, player.z - 40);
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

  private recordReplayFrame(dt: number, p: ActorState): void {
    this.replayRecordAccum += dt;
    if (this.replayRecordAccum < 0.06) return;
    this.replayRecordAccum = 0;
    this.replayFrames.push({
      t: this.raceTimeMs,
      x: p.x,
      y: p.y,
      z: p.z,
      heading: p.heading,
      speed: p.speed,
      steerAngle: p.steerAngle,
      isNitro: p.isNitroActive,
      isDrifting: p.isDrifting,
    });
    if (this.replayFrames.length > 900) this.replayFrames.shift();
  }

  private stepReplay(dt: number, p: ActorState): void {
    if (this.replayFrames.length < 2) return;
    this.replayElapsed += dt * 1000;
    const total = this.replayFrames[this.replayFrames.length - 1].t - this.replayFrames[0].t;
    const targetT = this.replayFrames[0].t + (this.replayElapsed % Math.max(100, total));
    let idx = 0;
    for (let i = 0; i < this.replayFrames.length - 1; i++) {
      if (this.replayFrames[i + 1].t >= targetT) { idx = i; break; }
    }
    const f = this.replayFrames[idx];
    p.x = f.x; p.y = f.y; p.z = f.z; p.heading = f.heading; p.speed = f.speed;
    p.steerAngle = f.steerAngle;
    p.isNitroActive = f.isNitro;
    p.visual.root.position.set(f.x, f.y, f.z);
    p.visual.root.rotation.y = f.heading;
    p.wheelSpin += (f.speed / 0.38) * dt;
    for (const wg of p.visual.wheelSpinGroups) wg.rotation.x = -p.wheelSpin;
    for (const fp of p.visual.frontSteerPivots) fp.rotation.y = f.steerAngle * 0.85;
    for (const fl of p.visual.nitroFlames) fl.visible = f.isNitro;
    this.updateCamera(dt, p);
  }

  private stepPursuitLogic(dt: number, player: ActorState): void {
    // Escalate heat over time
    const nextHeat = this.raceTimeMs > 46000 ? 3 : this.raceTimeMs > 20000 ? 2 : 1;
    if (nextHeat !== this.heatLevel) {
      this.heatLevel = nextHeat;
      const cops = this.actors.filter((a) => a.role === 'police');
      cops.forEach((c, i) => {
        if (i < this.heatLevel) c.active = true;
      });
    }

    // Flash police lightbars
    this.policeFlashTimer += dt * 11;
    const redOn = Math.floor(this.policeFlashTimer) % 2 === 0;
    let nearestCopDist = Infinity;

    for (const a of this.actors) {
      if (a.role !== 'police' || !a.active) continue;
      if (a.visual.policeRedMat) a.visual.policeRedMat.emissiveIntensity = redOn ? 4.2 : 0.25;
      if (a.visual.policeBlueMat) a.visual.policeBlueMat.emissiveIntensity = redOn ? 0.25 : 4.2;
      const d = Math.hypot(a.x - player.x, a.z - player.z);
      if (d < nearestCopDist) nearestCopDist = d;
    }

    // Pursuit scoring for high speed & staying free
    this.pursuitScore += Math.round(dt * (18 + Math.abs(player.speed) * 0.65) * this.heatLevel);

    if (nearestCopDist < 10.5 && Math.abs(player.speed) < 22) {
      this.bustProgress = Math.min(1, this.bustProgress + dt * 0.34);
      this.escapeProgress = Math.max(0, this.escapeProgress - dt * 0.25);
    } else if (nearestCopDist > 42) {
      this.escapeProgress = Math.min(1, this.escapeProgress + dt * 0.14);
      this.bustProgress = Math.max(0, this.bustProgress - dt * 0.22);
    } else {
      this.bustProgress = Math.max(0, this.bustProgress - dt * 0.15);
      this.escapeProgress = Math.max(0, this.escapeProgress - dt * 0.08);
    }

    if (this.bustProgress >= 1) {
      this.busted = true;
      this.concludeRace();
    } else if (this.escapeProgress >= 1 && this.raceTimeMs > 18000) {
      this.escaped = true;
      this.pursuitScore += 1500 * this.heatLevel;
      this.concludeRace();
    }
  }

  private stepActors(dt: number): void {
    const player = this.getPlayer();
    const halfRoad = this.track.roadWidth * 0.5;
    const kerbEdge = halfRoad + 1.1;
    const wallLimit = halfRoad + 1.9;
    const totalLaps = this.activeConfig.laps ?? this.track.config.laps;
    const isWet = this.activeConfig.weather === 'rain';
    const surfaceGrip = isWet ? 0.84 : this.activeConfig.weather === 'dust' ? 0.92 : 1.0;
    const gp = this.readGamepad();

    this.particleEmitTimer += dt;
    const canEmit = this.particleEmitTimer >= 0.032;
    if (canEmit) this.particleEmitTimer = 0;

    for (const r of this.actors) {
      if (!r.active) {
        r.visual.root.visible = false;
        continue;
      }
      r.visual.root.visible = true;
      if (r.boostCooldown > 0) r.boostCooldown = Math.max(0, r.boostCooldown - dt);

      let throttle = 0;
      let brake = 0;
      let steer = 0;
      let driftHeld = false;
      let nitroHeld = false;

      if (r.role === 'player' && !r.finished) {
        const keySteer = ((this.input.left ? 1 : 0) - (this.input.right ? 1 : 0)) * this.settings.touchSensitivity;
        steer = THREE.MathUtils.clamp(keySteer + this.tiltSteer + (gp?.steer ?? 0), -1, 1);
        throttle = this.input.throttle ? 1 : gp?.throttle ?? 0;
        brake = this.input.brake ? 1 : gp?.brake ?? 0;
        driftHeld = this.input.drift || Boolean(gp?.drift);
        nitroHeld = this.input.nitro || Boolean(gp?.nitro);
      } else if (r.role === 'traffic') {
        const curS = this.track.samples[r.sampleIdx];
        this.track.sampleAtDist(curS.dist + 18, _vecA, _vecB, _vecC);
        const tx = _vecA.x + _vecC.x * r.aiLaneTarget;
        const tz = _vecA.z + _vecC.z * r.aiLaneTarget;
        steer = THREE.MathUtils.clamp(normalizeAngle(Math.atan2(-(tx - r.x), -(tz - r.z)) - r.heading) * 2.2, -1, 1);
        throttle = r.speed < r.topSpeedMs ? 0.55 : 0.1;
      } else if (r.role === 'police') {
        const dToPlayer = Math.hypot(player.x - r.x, player.z - r.z);
        if (dToPlayer < 48) {
          // Direct intercept steering with slight lead
          const leadX = player.x - Math.sin(player.heading) * Math.min(8, player.speed * 0.25);
          const leadZ = player.z - Math.cos(player.heading) * Math.min(8, player.speed * 0.25);
          steer = THREE.MathUtils.clamp(normalizeAngle(Math.atan2(-(leadX - r.x), -(leadZ - r.z)) - r.heading) * 2.3, -1, 1);
          throttle = 1;
          nitroHeld = dToPlayer > 20 && r.nitro > 0.35;
        } else {
          // Follow spline to catch up cleanly without teleporting
          const curS = this.track.samples[r.sampleIdx];
          this.track.sampleAtDist(curS.dist + 26, _vecA, _vecB, _vecC);
          steer = THREE.MathUtils.clamp(normalizeAngle(Math.atan2(-(_vecA.x - r.x), -(_vecA.z - r.z)) - r.heading) * 2.2, -1, 1);
          throttle = 1;
        }
      } else {
        // Competitive AI racer
        const curSample = this.track.samples[r.sampleIdx];
        this.track.sampleAtDist(curSample.dist + 22 + Math.max(0, r.speed * 0.38), _vecA, _vecB, _vecC);
        r.aiLaneTimer -= dt;
        if (r.aiLaneTimer <= 0) {
          r.aiLaneTimer = 1.6 + Math.random() * 2.4;
          r.aiLaneTarget = (Math.random() - 0.5) * (this.track.roadWidth * 0.54);
        }
        let skillMod = r.aiSkill;
        const gap = r.totalProgress - player.totalProgress;
        if (gap > 0.14) skillMod *= 0.88;
        else if (gap < -0.1) skillMod *= 1.06;

        const tx = _vecA.x + _vecC.x * r.aiLaneTarget;
        const tz = _vecA.z + _vecC.z * r.aiLaneTarget;
        const err = normalizeAngle(Math.atan2(-(tx - r.x), -(tz - r.z)) - r.heading);
        steer = THREE.MathUtils.clamp(err * 2.15, -1, 1);

        const aheadIdx = (r.sampleIdx + 10) % this.track.samples.length;
        const absCurv = Math.abs(this.track.samples[aheadIdx].curvature);
        const cap = absCurv > 0.016 ? r.topSpeedMs * 0.68 : r.topSpeedMs * skillMod * (absCurv > 0.008 ? 0.86 : 1.02);
        if (r.speed > cap * 1.06) { brake = 0.7; throttle = 0; }
        else throttle = r.finished ? 0.45 : THREE.MathUtils.clamp(0.75 + skillMod * 0.25, 0.72, 1);
        driftHeld = absCurv > 0.022 && r.speed > 38;
        nitroHeld = !r.finished && r.nitro > 0.84 && absCurv < 0.006 && Math.abs(err) < 0.12;
      }

      // Nitro
      const wantsNitro = nitroHeld && r.nitro > 0.04 && throttle > 0 && r.speed > 10 && r.role !== 'traffic';
      r.isNitroActive = wantsNitro;
      if (wantsNitro) r.nitro = Math.max(0, r.nitro - dt * 0.34);
      else if (r.role === 'player' && !r.isDrifting) r.nitro = Math.min(1, r.nitro + dt * 0.018);

      const damagePenalty = r.role === 'player' ? 1 - Math.max(0, (r.damage - 50) / 50) * 0.12 : 1;
      const maxSpd = r.topSpeedMs * (r.isNitroActive ? 1.28 : 1.0) * damagePenalty;
      const accelForce = r.accel * (r.isNitroActive ? 1.65 : 1.0);

      if (throttle > 0) {
        const speedFactor = 1 - Math.pow(Math.max(0, r.speed) / (maxSpd * 1.1), 1.8);
        r.speed += accelForce * throttle * Math.max(0.18, speedFactor) * dt;
      }
      if (brake > 0) {
        r.speed -= (r.speed > 2 ? r.braking : 18) * brake * dt;
      }
      r.speed -= r.speed * (throttle > 0 ? 0.16 : 0.6) * dt;
      r.speed = THREE.MathUtils.clamp(r.speed, -18, maxSpd * 1.22);

      // Steering, Drift & Weight Transfer
      const speedNorm = Math.min(1, Math.abs(r.speed) / 28);
      const turnDir = r.speed >= -0.5 ? 1 : -1;
      const isDrifting = driftHeld && Math.abs(r.speed) > 16 && Math.abs(steer) > 0.08;
      r.isDrifting = isDrifting;

      const targetSteer = steer * (isDrifting ? 0.56 : 0.44);
      r.steerAngle = THREE.MathUtils.damp(r.steerAngle, targetSteer, 11, dt);
      const turnRate =
        r.handling *
        surfaceGrip *
        (isDrifting ? 1.28 : 1.0) *
        speedNorm *
        (1.12 - Math.min(0.45, Math.abs(r.speed) / 115));
      r.heading += steer * turnRate * turnDir * dt;

      if (isDrifting) {
        r.lateralVel += steer * Math.abs(r.speed) * 0.34 * r.driftFactor * dt;
        r.lateralVel = THREE.MathUtils.clamp(r.lateralVel, -17, 17);
        r.speed *= 1 - 0.1 * dt;
        r.nitro = Math.min(1, r.nitro + dt * 0.24);
        if (r.role === 'player') {
          const pts = Math.abs(r.speed) * dt * 2.8;
          this.currentDriftChain += pts;
          this.driftCombo = Math.min(5, 1 + Math.floor(this.currentDriftChain / 350));
          this.driftChainTimer = 1.15;
        }
      } else {
        r.lateralVel = THREE.MathUtils.damp(r.lateralVel, 0, 7.2 * surfaceGrip * r.grip, dt);
      }

      const fwdX = -Math.sin(r.heading);
      const fwdZ = -Math.cos(r.heading);
      const rightX = Math.cos(r.heading);
      const rightZ = -Math.sin(r.heading);
      const stepX = (fwdX * r.speed + rightX * r.lateralVel) * dt;
      const stepZ = (fwdZ * r.speed + rightZ * r.lateralVel) * dt;
      r.x += stepX;
      r.z += stepZ;

      if (r.role === 'player') {
        this.distanceMeters += Math.hypot(stepX, stepZ);
        const kmh = Math.abs(r.speed) * 3.6;
        if (kmh > this.maxSpeedKmh) this.maxSpeedKmh = kmh;
      }

      const closest = this.track.getClosestSample(r.x, r.z, r.sampleIdx);
      const prevIdx = r.sampleIdx;
      r.sampleIdx = closest.index;
      const sample = closest.sample;
      r.y = THREE.MathUtils.damp(r.y, sample.pos.y + 0.06, 20, dt);

      const absLat = Math.abs(closest.lateralOffset);
      if (absLat > kerbEdge - 0.9 && absLat <= wallLimit) {
        r.speed *= 1 - 0.26 * dt;
        if (r.role === 'player' && r.speed > 18 && this.settings.cameraShake) {
          this.cameraShake = Math.max(this.cameraShake, 0.045);
        }
      }
      if (absLat > wallLimit) {
        const sign = closest.lateralOffset > 0 ? 1 : -1;
        r.x = sample.pos.x + sample.right.x * sign * wallLimit;
        r.z = sample.pos.z + sample.right.z * sign * wallLimit;
        const impactSpeed = Math.abs(r.speed);
        r.speed *= 0.88;
        r.lateralVel = -sign * Math.max(2, Math.abs(r.lateralVel) * 0.45);
        r.heading += normalizeAngle(Math.atan2(-sample.tangent.x, -sample.tangent.z) - r.heading) * 0.28;
        if (r.role === 'player' && impactSpeed > 14) {
          r.damage = Math.min(100, r.damage + Math.min(8, impactSpeed * 0.1));
          r.visual.setDamageVisual(r.damage);
          if (this.settings.cameraShake) this.cameraShake = Math.max(this.cameraShake, 0.22);
          this.audio.playCollision(Math.min(1, impactSpeed / 55));
        }
      }

      // Boost Pads
      if (r.boostCooldown <= 0 && r.role !== 'traffic') {
        for (const pad of this.track.boostPads) {
          if ((r.x - pad.pos.x) ** 2 + (r.z - pad.pos.z) ** 2 < pad.radius * pad.radius) {
            r.speed = Math.min(r.topSpeedMs * 1.38, r.speed + 24);
            r.nitro = Math.min(1, r.nitro + 0.35);
            r.boostCooldown = 1.4;
            if (r.role === 'player') {
              this.audio.playBoostPad();
              if (this.settings.cameraShake) this.cameraShake = Math.max(this.cameraShake, 0.16);
            }
            break;
          }
        }
      }

      // Lap tracking for circuit & timetrial
      const sampleCount = this.track.samples.length;
      const curT = closest.index / sampleCount;
      if (curT > r.maxProgressInLap && curT - r.maxProgressInLap < 0.25) r.maxProgressInLap = curT;

      if (
        (this.activeConfig.mode === 'circuit' || this.activeConfig.mode === 'timetrial') &&
        (r.role === 'player' || r.role === 'ai') &&
        prevIdx > sampleCount * 0.78 &&
        closest.index < sampleCount * 0.22 &&
        r.maxProgressInLap > 0.65
      ) {
        const lapTime = this.raceTimeMs - r.lapStartMs;
        r.lastLapMs = lapTime;
        if (r.bestLapMs === null || lapTime < r.bestLapMs) r.bestLapMs = lapTime;
        r.lapStartMs = this.raceTimeMs;
        r.maxProgressInLap = curT;
        if (r.lap >= totalLaps && !r.finished) {
          r.finished = true;
          r.finishTimeMs = this.raceTimeMs;
          if (r.role === 'player') this.concludeRace();
        } else {
          r.lap++;
          if (r.role === 'player') this.audio.playLapChime(r.lap === totalLaps);
        }
      }

      const effectiveT = r.totalProgress < 0 && closest.index > sampleCount * 0.75 ? curT - 1 : curT;
      r.totalProgress = (r.lap - 1) + effectiveT + (r.finished ? 10 - r.finishTimeMs * 0.000001 : 0);

      if (r.role === 'player') {
        const align = fwdX * sample.tangent.x + fwdZ * sample.tangent.z;
        this.wrongWay = align < -0.35 && r.speed > 6;
      }

      // Visual suspension kinematics
      r.wheelSpin += (r.speed / 0.38) * dt;
      r.bodyRoll = THREE.MathUtils.damp(r.bodyRoll, THREE.MathUtils.clamp(-steer * (r.speed / 45) * 0.088, -0.12, 0.12), 10, dt);
      r.bodyPitch = THREE.MathUtils.damp(r.bodyPitch, THREE.MathUtils.clamp(throttle * -0.028 + brake * 0.046 + (r.isNitroActive ? -0.02 : 0), -0.06, 0.06), 9, dt);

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

      if (canEmit && r.isDrifting) {
        const rearX = r.x - fwdX * 1.45;
        const rearZ = r.z - fwdZ * 1.45;
        for (const s of [-0.95, 0.95]) {
          this.emitParticle(rearX + rightX * s, r.y + 0.22, rearZ + rightZ * s, (Math.random() - 0.5) * 2.2, 0.9, (Math.random() - 0.5) * 2.2, 0.52, 0.9, 0.88, 0.85);
        }
      } else if (canEmit && r.role === 'player' && r.damage > 55) {
        this.emitParticle(r.x + fwdX * 1.4, r.y + 0.9, r.z + fwdZ * 1.4, 0, 2.2, 0, 0.6, 0.35, 0.35, 0.38);
      } else if (canEmit && r.isNitroActive && r.role === 'player') {
        this.emitParticle(r.x - fwdX * 2.4, r.y + 0.32, r.z - fwdZ * 2.4, -fwdX * 5, 0.3, -fwdZ * 5, 0.24, 0.35, 0.85, 1.0);
      }
    }
  }

  private stepActorsCoast(dt: number): void {
    for (const r of this.actors) {
      if (!r.active) continue;
      r.speed *= 1 - 0.9 * dt;
      r.x += -Math.sin(r.heading) * r.speed * dt;
      r.z += -Math.cos(r.heading) * r.speed * dt;
      r.wheelSpin += (r.speed / 0.38) * dt;
      r.visual.root.position.set(r.x, r.y, r.z);
      for (const wg of r.visual.wheelSpinGroups) wg.rotation.x = -r.wheelSpin;
      for (const fl of r.visual.nitroFlames) fl.visible = false;
    }
  }

  private resolveCollisions(): void {
    const minDist = 2.65;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (!a.active) continue;
      for (let j = i + 1; j < this.actors.length; j++) {
        const b = this.actors[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const ov = (minDist - d) * 0.52;
          a.x -= nx * ov; a.z -= nz * ov;
          b.x += nx * ov; b.z += nz * ov;
          a.speed *= 0.95; b.speed *= 0.95;
          if (a.role === 'player' || b.role === 'player') {
            const p = a.role === 'player' ? a : b;
            p.damage = Math.min(100, p.damage + 4);
            p.visual.setDamageVisual(p.damage);
            if (this.settings.cameraShake) this.cameraShake = Math.max(this.cameraShake, 0.25);
            this.audio.playCollision(0.7);
          }
        }
      }
    }
  }

  private concludeRace(): void {
    if (this.phase === 'finished') return;
    if (this.currentDriftChain > 0) {
      this.driftScore += Math.round(this.currentDriftChain * this.driftCombo);
      this.currentDriftChain = 0;
    }
    this.phase = 'finished';
    this.audio.playLapChime(true);

    const p = this.getPlayer();
    const sorted = this.getSortedRacers();
    const position = Math.max(1, sorted.findIndex((r) => r.role === 'player') + 1);
    const spec = getVehicleById(this.currentCarId);

    this.lastRewards = this.onRaceComplete({
      mode: this.activeConfig.mode,
      trackId: this.activeConfig.trackId,
      weather: this.activeConfig.weather,
      position,
      raceTimeMs: this.raceTimeMs,
      bestLapMs: p.bestLapMs,
      driftScore: this.driftScore,
      pursuitScore: this.pursuitScore,
      escaped: this.escaped,
      busted: this.busted,
      distanceKm: this.distanceMeters / 1000,
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      careerEventId: this.activeConfig.careerEventId ?? null,
      vehicleName: spec.name[this.settings.language],
    });
    this.newRecord = Boolean(this.lastRewards.isNewRecord);
    this.emitHud();
  }

  private snapCameraBehindPlayer(): void {
    const p = this.getPlayer();
    if (!p) return;
    const fx = -Math.sin(p.heading);
    const fz = -Math.cos(p.heading);
    this.camera.position.set(p.x - fx * 9.5, p.y + 4.3, p.z - fz * 9.5);
    _camLookCur.set(p.x + fx * 8, p.y + 1.2, p.z + fz * 8);
    this.camera.lookAt(_camLookCur);
  }

  private placeShowcaseCamera(dt: number): void {
    const p = this.getPlayer();
    if (!p) return;
    if (this.phase === 'menu') {
      this.menuOrbitAngle += dt * 0.24;
      const dist = 10.6;
      this.camera.position.set(p.x + Math.cos(this.menuOrbitAngle) * dist, p.y + 3.4, p.z + Math.sin(this.menuOrbitAngle) * dist);
      this.camera.lookAt(p.x, p.y + 1.12, p.z);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
      this.camera.updateProjectionMatrix();
    } else {
      // Garage close-up draggable orbit
      this.garageYaw += dt * 0.12;
      const dist = 6.6;
      const cx = p.x + Math.cos(this.garageYaw) * Math.cos(this.garagePitch) * dist;
      const cy = p.y + 1.15 + Math.sin(this.garagePitch) * dist;
      const cz = p.z + Math.sin(this.garageYaw) * Math.cos(this.garagePitch) * dist;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, cx, 7, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, cy, 7, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, cz, 7, dt);
      this.camera.lookAt(p.x, p.y + 0.9, p.z);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 5, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private placeFinishCamera(dt: number): void {
    const p = this.getPlayer();
    if (!p) return;
    this.menuOrbitAngle += dt * 0.52;
    this.camera.position.set(
      THREE.MathUtils.damp(this.camera.position.x, p.x + Math.cos(this.menuOrbitAngle) * 9.2, 3, dt),
      THREE.MathUtils.damp(this.camera.position.y, p.y + 3.2, 3, dt),
      THREE.MathUtils.damp(this.camera.position.z, p.z + Math.sin(this.menuOrbitAngle) * 9.2, 3, dt),
    );
    this.camera.lookAt(p.x, p.y + 1.1, p.z);
  }

  private updateCamera(dt: number, p: ActorState): void {
    const fx = -Math.sin(p.heading);
    const fz = -Math.cos(p.heading);
    const speedRatio = Math.min(1.2, Math.abs(p.speed) / Math.max(1, p.topSpeedMs));

    if (this.cameraMode === 'hood') {
      _camTargetPos.set(p.x + fx * 0.95, p.y + 1.38, p.z + fz * 0.95);
      _camTargetLook.set(p.x + fx * 28, p.y + 1.1, p.z + fz * 28);
      this.camera.position.copy(_camTargetPos);
      _camLookCur.copy(_camTargetLook);
    } else if (this.cameraMode === 'overview') {
      _camTargetPos.set(p.x - fx * 14, p.y + 24, p.z - fz * 14);
      _camTargetLook.set(p.x + fx * 6, p.y + 0.5, p.z + fz * 6);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 5.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 5.5, dt);
      _camLookCur.lerp(_camTargetLook, Math.min(1, dt * 8));
    } else {
      const followDist = 8.4 + speedRatio * 1.45 + (p.isNitroActive ? 0.9 : 0);
      const followHeight = 3.7 + speedRatio * 0.45;
      _camTargetPos.set(p.x - fx * followDist, p.y + followHeight, p.z - fz * followDist);
      _camTargetLook.set(p.x + fx * 9.5, p.y + 1.25, p.z + fz * 9.5);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 8.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 7.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 8.5, dt);
      _camLookCur.x = THREE.MathUtils.damp(_camLookCur.x, _camTargetLook.x, 12, dt);
      _camLookCur.y = THREE.MathUtils.damp(_camLookCur.y, _camTargetLook.y, 12, dt);
      _camLookCur.z = THREE.MathUtils.damp(_camLookCur.z, _camTargetLook.z, 12, dt);
    }

    let sx = 0; let sy = 0;
    if (this.cameraShake > 0.005) {
      sx = (Math.random() - 0.5) * this.cameraShake;
      sy = (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
    }
    this.camera.lookAt(_camLookCur.x + sx, _camLookCur.y + sy, _camLookCur.z);
    const targetRoll = this.cameraMode === 'chase' ? p.steerAngle * speedRatio * 0.045 : 0;
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 7, dt);
    this.camera.rotation.z += this.cameraRoll;

    const baseFov = this.cameraMode === 'hood' ? 68 : this.cameraMode === 'overview' ? 56 : 60;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, baseFov + speedRatio * 10 + (p.isNitroActive ? 10 : 0), 5.5, dt);
    this.camera.updateProjectionMatrix();
  }

  private computeGearAndRpm(speedKmh: number): { gear: number; rpmRatio: number } {
    const p = this.getPlayer();
    const maxKmh = Math.max(180, (p?.topSpeedMs ?? 70) * 3.6 * 1.15);
    const ratio = THREE.MathUtils.clamp(Math.abs(speedKmh) / maxKmh, 0, 1);
    const gear = Math.min(6, Math.max(1, Math.floor(ratio * 6) + 1));
    const span = 1 / 6;
    const localRpm = ((ratio - (gear - 1) * span) / span) * 0.65 + 0.32;
    return { gear, rpmRatio: THREE.MathUtils.clamp(localRpm, 0.16, 1.0) };
  }

  private updateAudio(dt: number, p: ActorState): void {
    const { rpmRatio } = this.computeGearAndRpm(p.speed * 3.6);
    const siren = this.activeConfig.mode === 'pursuit' ? Math.min(1, 0.45 + this.heatLevel * 0.18) : 0;
    this.audio.updateTelemetry(
      this.phase === 'racing',
      rpmRatio,
      this.input.throttle ? 1 : 0,
      p.isDrifting ? Math.min(1, Math.abs(p.lateralVel) / 10) : 0,
      p.isNitroActive,
      this.activeConfig.weather === 'rain' ? 0.9 : 0,
      siren,
      dt,
    );
  }

  private getSortedRacers(): ActorState[] {
    return this.actors
      .filter((a) => a.role === 'player' || a.role === 'ai')
      .sort((a, b) => b.totalProgress - a.totalProgress);
  }

  private emitHud(): void {
    const p = this.getPlayer();
    if (!p) return;
    const sorted = this.getSortedRacers();
    const pos = Math.max(1, sorted.findIndex((r) => r.role === 'player') + 1);
    const speedKmh = Math.round(Math.abs(p.speed) * 3.6);
    const { gear, rpmRatio } = this.computeGearAndRpm(speedKmh);
    const totalLaps = this.activeConfig.laps ?? this.track.config.laps;

    const results: RaceResultEntry[] =
      this.phase === 'finished'
        ? sorted.map((r, i) => ({
            id: r.id,
            name: r.name,
            color: r.color,
            isPlayer: r.role === 'player',
            position: i + 1,
            totalTime: r.finished ? r.finishTimeMs : this.raceTimeMs + (totalLaps - r.totalProgress) * 26000,
            bestLap: r.bestLapMs ?? this.raceTimeMs / Math.max(1, r.lap),
            finished: r.finished,
          }))
        : [];

    const replayTotal =
      this.replayFrames.length > 1
        ? Math.max(100, this.replayFrames[this.replayFrames.length - 1].t - this.replayFrames[0].t)
        : 1;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.activeConfig.mode,
      trackId: this.activeConfig.trackId,
      timeOfDay: this.activeConfig.timeOfDay,
      weather: this.activeConfig.weather,
      countdownValue: Math.min(3, Math.max(0, Math.ceil(this.countdownTimer))),
      speedKmh,
      rpmRatio,
      gear,
      nitro: p.nitro,
      isNitroActive: p.isNitroActive,
      isDrifting: p.isDrifting,
      driftScore: this.driftScore + Math.round(this.currentDriftChain * this.driftCombo),
      driftCombo: this.driftCombo,
      currentDriftChain: Math.round(this.currentDriftChain),
      damage: Math.round(p.damage),
      lap: Math.min(totalLaps, p.lap),
      totalLaps,
      position: pos,
      totalRacers: sorted.length,
      raceTimeMs: this.raceTimeMs,
      timeRemainingMs: this.activeConfig.mode === 'drift' ? Math.max(0, 90000 - this.raceTimeMs) : 0,
      currentLapMs: this.phase === 'racing' ? Math.max(0, this.raceTimeMs - p.lapStartMs) : 0,
      bestLapMs: p.bestLapMs,
      lastLapMs: p.lastLapMs,
      wrongWay: this.wrongWay,
      cameraMode: this.cameraMode,
      muted: this.audio.isMuted(),
      heatLevel: this.heatLevel,
      bustProgress: this.bustProgress,
      escapeProgress: this.escapeProgress,
      pursuitScore: this.pursuitScore,
      busted: this.busted,
      escaped: this.escaped,
      policeCount: this.actors.filter((a) => a.role === 'police' && a.active).length,
      hasReplay: this.replayFrames.length >= 10,
      replayProgress: (this.replayElapsed % replayTotal) / replayTotal,
      minimapRacers: this.actors
        .filter((a) => a.active)
        .map((a) => ({
          id: a.id,
          x: a.x,
          z: a.z,
          angle: a.heading,
          color: a.role === 'police' ? '#ef4444' : a.role === 'traffic' ? '#94a3b8' : a.color,
          isPlayer: a.role === 'player',
          role: a.role,
        })),
      results,
      newRecord: this.newRecord,
      rewards: this.lastRewards,
      careerEventId: this.activeConfig.careerEventId ?? null,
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
    window.removeEventListener('deviceorientation', this.boundTilt);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.audio.dispose();
    this.track.dispose();
    for (const a of this.actors) a.visual.dispose();
    this.skyDome.dispose();
    this.particleGeo.dispose();
    (this.particlePoints.material as THREE.Material).dispose();
    this.weatherGeo.dispose();
    this.weatherMat.dispose();
    this.textures.dispose();
    this.envMapTex?.dispose();
    this.renderer.dispose();
  }
}
