import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EXHIBITION_ZONES, LamborghiniCar } from '../data/lamborghiniCars';
import {
  disposeObject3D,
  loadCarModelFromUrl,
  ModelLoadStatus,
  prefetchCarModelBuffer,
  prepareModelForGPU
} from './modelLoader';
import {
  getInitialQualityPreset,
  QUALITY_PROFILES,
  QualityPreset,
  QualityProfile,
  saveQualityPreset
} from './qualitySettings';

export type HoverTarget =
  | { type: 'car'; car: LamborghiniCar }
  | { type: 'dragrace' }
  | null;

interface MuseumSceneCallbacks {
  onSelectCar: (car: LamborghiniCar) => void;
  onEnterDragRace: () => void;
  onHoverChange: (target: HoverTarget) => void;
  onZoneChange: (zoneName: string) => void;
  onLockChange: (locked: boolean) => void;
  onContextLost: (lost: boolean) => void;
  onModelStatusChange?: (carId: string, status: ModelLoadStatus, error?: string) => void;
  onQualityChange?: (preset: QualityPreset) => void;
}

interface PlinthRig {
  car: LamborghiniCar;
  px: number;
  pz: number;
  turntable: THREE.Group;
  carHolder: THREE.Group;
  loadedModel: THREE.Group | null;
  loadingRing: THREE.Mesh;
  emptyRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  lightCone: THREE.Mesh;
  stelePlaque: THREE.Mesh;
  loadToken: number;
}

// Pre-allocated math helpers (Zero-GC in render loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _ndcCenter = new THREE.Vector2(0, 0);
const _ndcPointer = new THREE.Vector2();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class MuseumSceneController {
  private container: HTMLElement;
  private cars: LamborghiniCar[];
  private callbacks: MuseumSceneCallbacks;

  private isSoftwareGl: boolean;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private envTexture: THREE.Texture | null = null;
  private raycaster = new THREE.Raycaster();
  private clock = new THREE.Clock();

  private paused = true;
  private isLocked = false;
  private disposed = false;
  private frameId = 0;

  private keys = new Set<string>();
  private yaw = 0;
  private pitch = -0.03;
  private bobTimer = 0;
  private portalCooldown = 0;
  private hoverTimer = 0;
  private lastZoneName = '';

  private isDragging = false;
  private dragDistance = 0;
  private lastPointer = { x: 0, y: 0 };

  private interactables: THREE.Object3D[] = [];
  private turntables: Array<{ group: THREE.Group; speed: number }> = [];
  private plinthRigs = new Map<string, PlinthRig>();
  private plinthColliders: Array<{ x: number; z: number; r: number }> = [];
  private hoveredTarget: HoverTarget = null;
  private portalGlowMesh: THREE.Mesh | null = null;
  private maxAnisotropy = 4;
  private qualityPreset: QualityPreset;
  private qualityProfile: QualityProfile;
  private keyLight!: THREE.DirectionalLight;

  private pendingQueue: string[] = [];
  private priorityCarId: string | null = null;
  private queueRunning = false;
  private queueTimerId = 0;

  private cleanupListeners: Array<() => void> = [];

  constructor(
    container: HTMLElement,
    cars: LamborghiniCar[],
    callbacks: MuseumSceneCallbacks
  ) {
    this.container = container;
    this.cars = cars;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.qualityPreset = getInitialQualityPreset(this.isSoftwareGl);
    this.qualityProfile = QUALITY_PROFILES[this.qualityPreset];

    this._initScene();
    this._buildExhibitionHall();
    this._buildStandsAndPlinths();
    this._buildDragRacePortal();
    this._bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    this._startLoop();
    this._startModelQueue();
  }

  private _initScene() {
    const profile = this.qualityProfile;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090b10);
    this.scene.fog = new THREE.FogExp2(0x090b10, profile.fogDensity);
    this.scene.environmentIntensity = profile.envIntensity;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.camera = new THREE.PerspectiveCamera(66, width / height, 0.1, 185);
    this.camera.position.set(0, 1.72, 47.5);
    this.camera.rotation.order = 'YXZ';

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = profile.postProcessing
      ? THREE.ACESFilmicToneMapping
      : THREE.NoToneMapping;
    this.renderer.toneMappingExposure = profile.toneMappingExposure;
    const targetDpr = Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
    this.renderer.setPixelRatio(this.isSoftwareGl ? Math.min(1, targetDpr) : targetDpr);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.maxAnisotropy = Math.min(
      profile.maxAnisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.container.appendChild(this.renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1b1f2c, 1.0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.35);
    keyLight.position.set(14, 28, 18);
    keyLight.castShadow = profile.shadows;
    keyLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 90;
    keyLight.shadow.camera.left = -36;
    keyLight.shadow.camera.right = 36;
    keyLight.shadow.camera.top = 46;
    keyLight.shadow.camera.bottom = -46;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.keyLight = keyLight;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-16, 18, -32);
    this.scene.add(rimLight);
  }

  private _buildExhibitionHall() {
    const floorTex = this._createFloorGridTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.34,
      metalness: 0.24
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(72, 124), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const aisleCarpet = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.025, 98),
      new THREE.MeshStandardMaterial({ color: 0x7a1c1c, roughness: 0.86, metalness: 0.05 })
    );
    aisleCarpet.position.set(0, 0.015, -2);
    aisleCarpet.receiveShadow = true;
    this.scene.add(aisleCarpet);

    const ledMat = new THREE.MeshBasicMaterial({ color: 0xf5b800 });
    [-3.18, 3.18].forEach((x) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 98), ledMat);
      strip.position.set(x, 0.022, -2);
      this.scene.add(strip);
    });

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x10141e, roughness: 0.82 });
    [-33.0, 33.0].forEach((x) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 17.5, 124), wallMat);
      wall.position.set(x, 8.75, 0);
      this.scene.add(wall);
    });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(68, 25, 0.8), wallMat);
    backWall.position.set(0, 12.5, -59.5);
    this.scene.add(backWall);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(68, 25, 0.8), wallMat);
    frontWall.position.set(0, 12.5, 58.5);
    this.scene.add(frontWall);

    const glassGlowMat = new THREE.MeshBasicMaterial({ color: 0xcbdcf7 });
    const mullionMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      metalness: 0.7,
      roughness: 0.35
    });
    for (let col = -3; col <= 3; col++) {
      for (let row = 0; row < 2; row++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.1), glassGlowMat);
        win.position.set(col * 6.5, 13.5 + row * 5.1, -58.95);
        this.scene.add(win);
      }
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 13, 0.4), mullionMat);
      pillar.position.set(col * 6.5 + 3.25, 15.5, -58.9);
      this.scene.add(pillar);
    }

    const archMat = new THREE.MeshStandardMaterial({
      color: 0x2a3140,
      metalness: 0.72,
      roughness: 0.36
    });
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-33.0, 6, 0),
      new THREE.Vector3(0, 31.0, 0),
      new THREE.Vector3(33.0, 6, 0)
    );
    const archGeo = new THREE.TubeGeometry(curve, 24, 0.46, 8, false);
    for (let z = -54; z <= 54; z += 18) {
      const arch = new THREE.Mesh(archGeo, archMat);
      arch.position.z = z;
      this.scene.add(arch);
    }

    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x161a24,
      metalness: 0.78,
      roughness: 0.32
    });
    [-24, -8, 8, 24].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 112), trussMat);
      rail.position.set(x, 10.2, -1);
      this.scene.add(rail);
    });
    for (let z = -52; z <= 48; z += 12.5) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(60, 0.34, 0.34), trussMat);
      cross.position.set(0, 10.2, z);
      this.scene.add(cross);
    }

    const spotPositions: Array<[number, number, number]> = [];
    for (let z = -44; z <= 44; z += 14) {
      for (const x of [-22, -16.5, -11, 11, 16.5, 22]) {
        spotPositions.push([x, 9.85, z]);
      }
    }
    const spotCanGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.36, 12);
    const spotCanMat = new THREE.MeshStandardMaterial({
      color: 0x202634,
      metalness: 0.8,
      roughness: 0.25,
      emissive: 0xfff3d1,
      emissiveIntensity: 0.25
    });
    const instancedSpots = new THREE.InstancedMesh(spotCanGeo, spotCanMat, spotPositions.length);
    const dummy = new THREE.Object3D();
    spotPositions.forEach(([sx, sy, sz], i) => {
      dummy.position.set(sx, sy, sz);
      dummy.rotation.set(0.25, 0, 0);
      dummy.updateMatrix();
      instancedSpots.setMatrixAt(i, dummy.matrix);
    });
    instancedSpots.instanceMatrix.needsUpdate = true;
    instancedSpots.computeBoundingSphere();
    this.scene.add(instancedSpots);

    this._createBannerSign(
      0,
      4.9,
      40.5,
      'MUSEO VIRTUALE LAMBORGHINI',
      `SALON DE L’AUTO · ${this.cars.length} MODÈLES DE SANT’AGATA`,
      0xf5b800
    );
  }

  private _buildStandsAndPlinths() {
    const zoneCounts = new Array(EXHIBITION_ZONES.length).fill(0);
    this.cars.forEach((c) => {
      if (zoneCounts[c.standZone] !== undefined) zoneCounts[c.standZone]++;
    });

    EXHIBITION_ZONES.forEach((zone) => {
      const isFiveCarZone = zoneCounts[zone.id] >= 5;
      const carpetW = isFiveCarZone ? 21.4 : 19.6;
      const carpetD = isFiveCarZone ? 20.6 : 18.5;

      const carpet = new THREE.Mesh(
        new THREE.BoxGeometry(carpetW, 0.03, carpetD),
        new THREE.MeshStandardMaterial({ color: zone.color, roughness: 0.85, metalness: 0.06 })
      );
      carpet.position.set(zone.x, 0.02, zone.z);
      carpet.receiveShadow = true;
      this.scene.add(carpet);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(carpetW + 0.25, 0.02, carpetD + 0.25),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
      );
      trim.position.set(zone.x, 0.01, zone.z);
      this.scene.add(trim);

      this._createBannerSign(zone.x, 6.8, zone.z, zone.title, zone.subtitle, zone.color);
    });

    const threeCarOffsets = [
      { dx: -4.9, dz: -4.4, rot: 0.4 },
      { dx: 4.9, dz: -4.4, rot: -0.4 },
      { dx: 0, dz: 4.5, rot: 0 }
    ];
    const fourCarOffsets = [
      { dx: -4.9, dz: -4.5, rot: 0.4 },
      { dx: 4.9, dz: -4.5, rot: -0.4 },
      { dx: -4.9, dz: 4.5, rot: 0.25 },
      { dx: 4.9, dz: 4.5, rot: -0.25 }
    ];
    const fiveCarOffsets = [
      { dx: -5.4, dz: -5.3, rot: 0.38 },
      { dx: 5.4, dz: -5.3, rot: -0.38 },
      { dx: 0, dz: -0.4, rot: 0 },
      { dx: -5.4, dz: 4.8, rot: 0.28 },
      { dx: 5.4, dz: 4.8, rot: -0.28 }
    ];

    const slotCounters = new Array(EXHIBITION_ZONES.length).fill(0);
    const contactTex = this._createContactShadowTexture();

    this.cars.forEach((car) => {
      const zIdx = car.standZone;
      const zone = EXHIBITION_ZONES[zIdx];
      const slot = slotCounters[zIdx]++;
      const layout =
        zoneCounts[zIdx] >= 5
          ? fiveCarOffsets
          : zoneCounts[zIdx] === 4
          ? fourCarOffsets
          : threeCarOffsets;
      const offset = layout[slot % layout.length];

      const px = zone.x + offset.dx;
      const pz = zone.z + offset.dz;

      const turntable = new THREE.Group();
      turntable.position.set(px, 0, pz);

      const baseDisk = new THREE.Mesh(
        new THREE.CylinderGeometry(2.95, 3.18, 0.24, 48),
        new THREE.MeshStandardMaterial({ color: 0x171b24, metalness: 0.65, roughness: 0.28 })
      );
      baseDisk.position.y = 0.12;
      baseDisk.receiveShadow = true;
      turntable.add(baseDisk);

      // Plateau intérieur satiné
      const innerPad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.7, 2.7, 0.02, 48),
        new THREE.MeshStandardMaterial({ color: 0x0e1118, metalness: 0.35, roughness: 0.55 })
      );
      innerPad.position.y = 0.242;
      innerPad.receiveShadow = true;
      turntable.add(innerPad);

      const glowRing = new THREE.Mesh(
        new THREE.RingGeometry(2.88, 3.01, 48),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(car.color), side: THREE.DoubleSide })
      );
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = 0.246;
      turntable.add(glowRing);

      // Anneau discret sur podium en attente de chargement
      const emptyRing = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.24, 48),
        new THREE.MeshBasicMaterial({
          color: 0x94a3b8,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide
        })
      );
      emptyRing.rotation.x = -Math.PI / 2;
      emptyRing.position.y = 0.256;
      emptyRing.visible = false;
      turntable.add(emptyRing);

      // Anneau rotatif d'indicateur de chargement
      const loadingRing = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.26, 48, 1, 0, Math.PI * 1.15),
        new THREE.MeshBasicMaterial({
          color: 0xf5b800,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide
        })
      );
      loadingRing.rotation.x = -Math.PI / 2;
      loadingRing.position.y = 0.27;
      loadingRing.visible = true;
      turntable.add(loadingRing);

      // Ombre de contact sous la voiture (visible uniquement quand le vrai modèle 3D est chargé)
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 3.0),
        new THREE.MeshBasicMaterial({
          map: contactTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false
        })
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.rotation.z = offset.rot + (zone.x < 0 ? 0.5 : -0.5) + Math.PI / 2;
      contactShadow.position.y = 0.255;
      contactShadow.visible = false;
      turntable.add(contactShadow);

      // Conteneur du modèle 3D importé (aucun mesh low-poly de secours)
      const carHolder = new THREE.Group();
      carHolder.position.y = 0.25;
      carHolder.rotation.y = offset.rot + (zone.x < 0 ? 0.5 : -0.5);
      turntable.add(carHolder);

      this.scene.add(turntable);
      this.turntables.push({ group: turntable, speed: slot % 2 === 0 ? 0.14 : -0.14 });

      // Faisceau lumineux doux au-dessus du podium
      const lightCone = new THREE.Mesh(
        new THREE.ConeGeometry(3.4, 9.0, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfff3d1,
          transparent: true,
          opacity: 0.042,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      lightCone.position.set(px, 4.9, pz);
      this.scene.add(lightCone);

      // Hitbox simplifiée dédiée pour le raycasting FPS
      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 2.2, 5.4),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.set(px, 1.15, pz);
      hitBox.userData = { type: 'car', car };
      this.scene.add(hitBox);
      this.interactables.push(hitBox);

      // Stèle interactive devant le podium
      const stelePlaque = this._createCarStele(px, pz + 3.45, car, 'queued');

      this.plinthRigs.set(car.id, {
        car,
        px,
        pz,
        turntable,
        carHolder,
        loadedModel: null,
        loadingRing,
        emptyRing,
        contactShadow,
        lightCone,
        stelePlaque,
        loadToken: 0
      });

      this.plinthColliders.push({ x: px, z: pz, r: 3.25 });
    });
  }

  private _startModelQueue() {
    this.pendingQueue = this.cars.map((c) => c.id);
    if (!this.queueRunning) {
      this.queueRunning = true;
      void this._processNextInQueue();
    }
  }

  private _pickNextCarId(): string | null {
    if (this.pendingQueue.length === 0) return null;

    if (this.priorityCarId) {
      const idx = this.pendingQueue.indexOf(this.priorityCarId);
      this.priorityCarId = null;
      if (idx !== -1) {
        return this.pendingQueue.splice(idx, 1)[0];
      }
    }

    let bestIdx = 0;
    let bestDistSq = Infinity;
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;

    for (let i = 0; i < this.pendingQueue.length; i++) {
      const rig = this.plinthRigs.get(this.pendingQueue[i]);
      if (!rig) continue;
      const dx = rig.px - cx;
      const dz = rig.pz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }

    return this.pendingQueue.splice(bestIdx, 1)[0];
  }

  private _peekNextCarId(): string | null {
    if (this.pendingQueue.length === 0) return null;
    if (this.priorityCarId && this.pendingQueue.includes(this.priorityCarId)) {
      return this.priorityCarId;
    }

    let bestId = this.pendingQueue[0];
    let bestDistSq = Infinity;
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;

    for (let i = 0; i < this.pendingQueue.length; i++) {
      const id = this.pendingQueue[i];
      const rig = this.plinthRigs.get(id);
      if (!rig) continue;
      const dx = rig.px - cx;
      const dz = rig.pz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestId = id;
      }
    }
    return bestId;
  }

  private async _processNextInQueue() {
    if (this.disposed) {
      this.queueRunning = false;
      return;
    }

    const nextId = this._pickNextCarId();
    if (!nextId) {
      this.queueRunning = false;
      return;
    }

    // Overlap network fetch of the next closest car with current decode & GPU upload
    if (!this.isSoftwareGl) {
      const lookaheadId = this._peekNextCarId();
      const lookaheadRig = lookaheadId ? this.plinthRigs.get(lookaheadId) : undefined;
      if (lookaheadRig) {
        void prefetchCarModelBuffer(lookaheadRig.car.modelFile);
      }
    }

    await this.loadCarModel(nextId);

    if (this.disposed) {
      this.queueRunning = false;
      return;
    }

    const delay = this.isSoftwareGl ? 110 : 16;
    this.queueTimerId = window.setTimeout(() => {
      void this._processNextInQueue();
    }, delay);
  }

  async loadCarModel(carId: string) {
    const rig = this.plinthRigs.get(carId);
    if (!rig || this.disposed) return;

    const token = ++rig.loadToken;

    if (rig.loadedModel) {
      rig.carHolder.remove(rig.loadedModel);
      disposeObject3D(rig.loadedModel);
      rig.loadedModel = null;
    }

    rig.loadingRing.visible = true;
    rig.emptyRing.visible = false;
    rig.contactShadow.visible = false;
    this._updateSteleTexture(rig.stelePlaque, rig.car, 'loading');
    this.callbacks.onModelStatusChange?.(carId, 'loading');
    if (this.paused) this.renderer.render(this.scene, this.camera);

    try {
      const modelGroup = await loadCarModelFromUrl(rig.car.id, rig.car.modelFile, {
        targetLengthMeters: 4.45,
        enableShadows: false,
        forwardAxis: 'z',
        maxAnisotropy: this.maxAnisotropy,
        lowResTextures: this.qualityProfile.lowResTextures,
        isSoftwareGl: this.isSoftwareGl,
        separateWheels: false,
        mergeStaticMeshes: true
      });

      if (this.disposed || rig.loadToken !== token) {
        disposeObject3D(modelGroup);
        return;
      }

      // Hardware-accelerated GPU texture upload + parallel shader compile before showing on turntable
      await prepareModelForGPU(this.renderer, this.scene, this.camera, modelGroup, {
        isSoftwareGl: this.isSoftwareGl,
        isAborted: () => this.disposed || rig.loadToken !== token
      });

      if (this.disposed || rig.loadToken !== token) {
        disposeObject3D(modelGroup);
        return;
      }

      rig.loadedModel = modelGroup;
      rig.carHolder.add(modelGroup);
      rig.loadingRing.visible = false;
      rig.emptyRing.visible = false;
      this._applyPlinthDistanceVisibility(rig);
      this._updateSteleTexture(rig.stelePlaque, rig.car, 'ready');
      this.callbacks.onModelStatusChange?.(carId, 'ready');
      if (this.paused) this.renderer.render(this.scene, this.camera);
    } catch (err) {
      if (this.disposed || rig.loadToken !== token) return;
      rig.loadingRing.visible = false;
      rig.emptyRing.visible = true;
      rig.contactShadow.visible = false;
      this._updateSteleTexture(rig.stelePlaque, rig.car, 'error');
      const msg = err instanceof Error ? err.message : 'Erreur de lecture du modèle 3D';
      this.callbacks.onModelStatusChange?.(carId, 'error', msg);
      if (this.paused) this.renderer.render(this.scene, this.camera);
    }
  }

  private _renderSteleCanvas(car: LamborghiniCar, status: ModelLoadStatus): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0d111a';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = status === 'ready' ? '#f5b800' : '#475569';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 244);

    ctx.fillStyle = '#f5b800';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${car.annee}  ·  ${car.hp} ch`, 28, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(car.shortName.slice(0, 22), 28, 118);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '22px sans-serif';
    ctx.fillText(`Vmax : ${car.vitesseMax}`, 28, 168);

    if (status === 'loading' || status === 'queued') {
      ctx.fillStyle = '#f5b800';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('CHARGEMENT DU MODÈLE 3D...', 28, 220);
    } else if (status === 'ready') {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('MODÈLE 3D ACTIF · CLIC POUR FICHE', 28, 220);
    } else {
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('CLIC POUR FICHE TECHNIQUE', 28, 220);
    }

    return canvas;
  }

  private _updateSteleTexture(
    plaque: THREE.Mesh,
    car: LamborghiniCar,
    status: ModelLoadStatus
  ) {
    const mat = plaque.material as THREE.MeshBasicMaterial;
    const oldMap = mat.map;
    const canvas = this._renderSteleCanvas(car, status);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    mat.map = tex;
    mat.needsUpdate = true;
    oldMap?.dispose();
  }

  private _createCarStele(
    x: number,
    z: number,
    car: LamborghiniCar,
    status: ModelLoadStatus
  ): THREE.Mesh {
    const stele = new THREE.Group();
    stele.position.set(x, 0, z);

    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.05, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x202633, metalness: 0.72, roughness: 0.3 })
    );
    post.position.y = 0.525;
    stele.add(post);

    const canvas = this._renderSteleCanvas(car, status);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 0.68),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    plaque.position.set(0, 1.12, 0.08);
    plaque.rotation.x = -0.36;
    plaque.userData = { type: 'car', car };
    stele.add(plaque);
    this.interactables.push(plaque);
    this.scene.add(stele);
    return plaque;
  }

  private _createBannerSign(
    x: number,
    y: number,
    z: number,
    title: string,
    subtitle: string,
    colorHex: number
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0e131e';
    ctx.fillRect(0, 0, 768, 192);
    ctx.fillStyle = `#${new THREE.Color(colorHex).getHexString()}`;
    ctx.fillRect(0, 0, 768, 14);
    ctx.fillRect(0, 178, 768, 14);
    const maxTextWidth = 712;

    let titleSize = 44;
    ctx.textAlign = 'center';
    ctx.font = `bold ${titleSize}px sans-serif`;
    while (titleSize > 24 && ctx.measureText(title).width > maxTextWidth) {
      titleSize -= 2;
      ctx.font = `bold ${titleSize}px sans-serif`;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, 384, 92, maxTextWidth);

    let subSize = 24;
    ctx.font = `${subSize}px sans-serif`;
    while (subSize > 15 && ctx.measureText(subtitle).width > maxTextWidth) {
      subSize -= 1;
      ctx.font = `${subSize}px sans-serif`;
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(subtitle, 384, 142, maxTextWidth);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.8),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    sign.position.set(x, y, z);
    this.scene.add(sign);
  }

  private _buildDragRacePortal() {
    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 0, -52.5);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x181d26,
      metalness: 0.72,
      roughness: 0.3
    });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });

    [-3.45, 3.45].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 0.8), frameMat);
      pillar.position.set(px, 2.6, 0);
      portalGroup.add(pillar);

      const neon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.0, 0.86), neonMat);
      neon.position.set(px > 0 ? px - 0.32 : px + 0.32, 2.6, 0);
      portalGroup.add(neon);
    });

    const header = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.9, 0.9), frameMat);
    header.position.set(0, 5.2, 0);
    portalGroup.add(header);

    const gateway = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 4.7),
      new THREE.MeshBasicMaterial({
        color: 0xff7b00,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide
      })
    );
    gateway.position.set(0, 2.35, 0);
    gateway.userData = { type: 'dragrace' };
    portalGroup.add(gateway);
    this.portalGlowMesh = gateway;
    this.interactables.push(gateway);

    this.scene.add(portalGroup);
    this._createBannerSign(
      0,
      5.75,
      -52.0,
      'SALLE DRAG RACE — 400 M',
      'ENTREZ POUR LANCER UN DUEL D’ACCÉLÉRATION 3D',
      0xff5a1f
    );
  }

  private _createFloorGridTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#151922';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 32);
    return tex;
  }

  private _createContactShadowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
    grad.addColorStop(0, 'rgba(0,0,0,0.85)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private _bindEvents() {
    const dom = this.renderer.domElement;

    const onPointerLockChange = () => {
      this.isLocked = document.pointerLockElement === dom;
      this.callbacks.onLockChange(this.isLocked);
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);
    this.cleanupListeners.push(() =>
      document.removeEventListener('pointerlockchange', onPointerLockChange)
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.paused) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE') {
        this._triggerHoveredInteraction();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    this.cleanupListeners.push(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    });

    const onMouseDown = (e: MouseEvent) => {
      if (this.paused) return;
      this.isDragging = true;
      this.dragDistance = 0;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    };
    const onMouseMove = (e: MouseEvent) => {
      if (this.paused) return;
      if (this.isLocked) {
        this.yaw -= e.movementX * 0.0022;
        this.pitch = THREE.MathUtils.clamp(
          this.pitch - e.movementY * 0.0022,
          -1.15,
          1.15
        );
      } else if (this.isDragging) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.dragDistance += Math.hypot(dx, dy);
        this.yaw -= dx * 0.004;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.004, -1.15, 1.15);
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (this.paused) return;

      if (this.isLocked) {
        this._triggerRaycastClick(0, 0);
      } else if (this.dragDistance < 6) {
        const rect = dom.getBoundingClientRect();
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this._triggerRaycastClick(ndcX, ndcY);
      }
    };
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    this.cleanupListeners.push(() => {
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    });

    const onResize = () => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    this.cleanupListeners.push(() => window.removeEventListener('resize', onResize));

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    const onContextRestored = () => {
      this.callbacks.onContextLost(false);
    };
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);
    this.cleanupListeners.push(() => {
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);
    });
  }

  private _triggerRaycastClick(ndcX: number, ndcY: number) {
    _ndcPointer.set(ndcX, ndcY);
    this.raycaster.setFromCamera(_ndcPointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    if (hits.length > 0 && hits[0].distance < 18) {
      const data = hits[0].object.userData;
      if (data.type === 'car') {
        // Préserve la visée FPS active sans relâcher le verrouillage souris
        this.callbacks.onSelectCar(data.car);
      } else if (data.type === 'dragrace') {
        this.releasePointerLock();
        this.callbacks.onEnterDragRace();
      }
    }
  }

  private _triggerHoveredInteraction() {
    if (!this.hoveredTarget) return;
    if (this.hoveredTarget.type === 'car') {
      // Préserve la visée FPS active sans relâcher le verrouillage souris
      this.callbacks.onSelectCar(this.hoveredTarget.car);
    } else if (this.hoveredTarget.type === 'dragrace') {
      this.releasePointerLock();
      this.callbacks.onEnterDragRace();
    }
  }

  requestPointerLock() {
    try {
      this.renderer.domElement.requestPointerLock();
    } catch {
      // Fallback glisser-déposer disponible
    }
  }

  releasePointerLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  setPaused(flag: boolean, releaseLock: boolean = false) {
    this.paused = flag;
    if (flag) {
      this.keys.clear();
      if (releaseLock) {
        this.releasePointerLock();
      }
    }
  }

  stepBackFromPortal() {
    this.camera.position.set(0, 1.72, -43.5);
    this.yaw = 0;
    this.pitch = -0.03;
    this.portalCooldown = 1.5;
  }

  teleportToCar(car: LamborghiniCar) {
    this.priorityCarId = car.id;
    const rig = this.plinthRigs.get(car.id);
    if (rig) {
      this.camera.position.set(rig.px, 1.72, rig.pz + 5.2);
      this.camera.lookAt(rig.px, 1.25, rig.pz);
    } else {
      const zone = EXHIBITION_ZONES[car.standZone];
      this.camera.position.set(zone.x * 0.45, 1.72, zone.z + 5.8);
      this.camera.lookAt(zone.x, 1.3, zone.z);
    }
    _euler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.yaw = _euler.y;
    this.pitch = _euler.x;
  }

  getQualityPreset(): QualityPreset {
    return this.qualityPreset;
  }

  setQualityPreset(preset: QualityPreset) {
    if (this.disposed) return;
    const profile = QUALITY_PROFILES[preset];
    const prevShadows = this.qualityProfile.shadows;
    const prevToneMapping = this.renderer.toneMapping;
    const nextToneMapping = profile.postProcessing
      ? THREE.ACESFilmicToneMapping
      : THREE.NoToneMapping;
    this.qualityPreset = preset;
    this.qualityProfile = profile;
    saveQualityPreset(preset);

    // 1. Mise à jour du WebGLRenderer (sans invalider les textures/shaders existants inutilement)
    const targetDpr = Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
    this.renderer.setPixelRatio(this.isSoftwareGl ? Math.min(1, targetDpr) : targetDpr);
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = nextToneMapping;
    this.renderer.toneMappingExposure = profile.toneMappingExposure;

    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.autoUpdate = false;
    this.keyLight.castShadow = profile.shadows;
    if (this.keyLight.shadow.mapSize.x !== profile.shadowMapSize) {
      this.keyLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      if (this.keyLight.shadow.map) {
        this.keyLight.shadow.map.dispose();
        this.keyLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;

    // 2. Mise à jour de la Scene (brouillard, intensité d'environnement, portée de visibilité)
    this.scene.environmentIntensity = profile.envIntensity;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = profile.fogDensity;
    }

    this.maxAnisotropy = Math.min(
      profile.maxAnisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );

    this.plinthRigs.forEach((rig) => {
      this._applyPlinthDistanceVisibility(rig);
    });

    // Pré-compile les shaders en parallèle si l'état des ombres ou du toneMapping a changé
    if ((prevShadows !== profile.shadows || prevToneMapping !== nextToneMapping) && !this.isSoftwareGl) {
      void this.renderer.compileAsync(this.scene, this.camera).catch(() => {
        // fallback gracieux
      });
    }

    this.callbacks.onQualityChange?.(preset);
    this.renderer.render(this.scene, this.camera);
  }

  private _applyPlinthDistanceVisibility(rig: PlinthRig) {
    const dx = rig.px - this.camera.position.x;
    const dz = rig.pz - this.camera.position.z;
    const maxDist = this.qualityProfile.carVisibilityDistance;
    const withinRange = dx * dx + dz * dz <= maxDist * maxDist;
    rig.carHolder.visible = withinRange;
    rig.lightCone.visible = withinRange;
    rig.contactShadow.visible = Boolean(rig.loadedModel) && withinRange;
  }

  private _updateMovement(dt: number) {
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _move.set(0, 0, 0);

    if (this.keys.has('KeyW') || this.keys.has('KeyZ') || this.keys.has('ArrowUp')) {
      _move.add(_forward);
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      _move.sub(_forward);
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      _move.add(_right);
    }
    if (this.keys.has('KeyA') || this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) {
      _move.sub(_right);
    }

    const speed =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 12.5 : 6.8;

    if (_move.lengthSq() > 0) {
      _move.normalize().multiplyScalar(speed * dt);
      this.camera.position.add(_move);
      this.bobTimer += dt * (speed > 8 ? 12 : 8);
      this.camera.position.y = 1.72 + Math.sin(this.bobTimer) * 0.03;
    } else {
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        1.72,
        10,
        dt
      );
    }

    this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -29.5, 29.5);
    this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -54.5, 54.5);

    for (let i = 0; i < this.plinthColliders.length; i++) {
      const c = this.plinthColliders[i];
      const dx = this.camera.position.x - c.x;
      const dz = this.camera.position.z - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist < c.r && dist > 0.001) {
        const push = (c.r - dist) / dist;
        this.camera.position.x += dx * push;
        this.camera.position.z += dz * push;
      }
    }

    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    if (this.portalCooldown > 0) {
      this.portalCooldown -= dt;
    } else if (this.camera.position.z < -51.2 && Math.abs(this.camera.position.x) < 3.2) {
      this.releasePointerLock();
      this.callbacks.onEnterDragRace();
    }

    let zoneName = 'Allée Centrale · Salon de l’Auto';
    let bestDist = 14;
    for (let i = 0; i < EXHIBITION_ZONES.length; i++) {
      const z = EXHIBITION_ZONES[i];
      const d = Math.hypot(this.camera.position.x - z.x, this.camera.position.z - z.z);
      if (d < bestDist) {
        bestDist = d;
        zoneName = z.name;
      }
    }
    if (this.camera.position.z < -44 && Math.abs(this.camera.position.x) < 8) {
      zoneName = 'Portail Salle Drag Race (400 m)';
    }
    if (zoneName !== this.lastZoneName) {
      this.lastZoneName = zoneName;
      this.callbacks.onZoneChange(zoneName);
    }
  }

  private _updateHover() {
    this.raycaster.setFromCamera(_ndcCenter, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    let nextHover: HoverTarget = null;
    if (hits.length > 0 && hits[0].distance < 12) {
      const data = hits[0].object.userData;
      if (data.type === 'car') nextHover = { type: 'car', car: data.car };
      else if (data.type === 'dragrace') nextHover = { type: 'dragrace' };
    }

    const prevId =
      this.hoveredTarget?.type === 'car'
        ? this.hoveredTarget.car.id
        : this.hoveredTarget?.type ?? null;
    const nextId =
      nextHover?.type === 'car' ? nextHover.car.id : nextHover?.type ?? null;

    if (prevId !== nextId) {
      this.hoveredTarget = nextHover;
      this.callbacks.onHoverChange(nextHover);
    }
  }

  private _afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private _startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);

      if (!this.paused) {
        this._updateMovement(dt);
        this.hoverTimer += dt;
        if (this.hoverTimer >= 0.08) {
          this.hoverTimer = 0;
          this._updateHover();
        }
        const maxRotDistSq =
          this.qualityProfile.turntableRotateDistance *
          this.qualityProfile.turntableRotateDistance;
        const maxVisDistSq =
          this.qualityProfile.carVisibilityDistance *
          this.qualityProfile.carVisibilityDistance;
        const cx = this.camera.position.x;
        const cz = this.camera.position.z;

        for (let i = 0; i < this.turntables.length; i++) {
          const t = this.turntables[i];
          const dx = t.group.position.x - cx;
          const dz = t.group.position.z - cz;
          if (dx * dx + dz * dz <= maxRotDistSq) {
            t.group.rotation.y += t.speed * dt;
          }
        }
        this.plinthRigs.forEach((rig) => {
          const dx = rig.px - cx;
          const dz = rig.pz - cz;
          const withinRange = dx * dx + dz * dz <= maxVisDistSq;
          rig.carHolder.visible = withinRange;
          rig.lightCone.visible = withinRange;
          rig.contactShadow.visible = Boolean(rig.loadedModel) && withinRange;
          if (rig.loadingRing.visible && withinRange) {
            rig.loadingRing.rotation.z += dt * 3.2;
          }
        });
        if (this.portalGlowMesh) {
          const mat = this.portalGlowMesh.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.14 + Math.sin(this.clock.elapsedTime * 2.2) * 0.04;
        }
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this._afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this._afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    clearTimeout(this.queueTimerId);

    this.cleanupListeners.forEach((fn) => fn());
    this.cleanupListeners = [];
    this.releasePointerLock();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if ((m as THREE.MeshStandardMaterial).map) {
            (m as THREE.MeshStandardMaterial).map?.dispose();
          }
          m.dispose();
        });
      }
    });

    if (this.envTexture) {
      this.envTexture.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
