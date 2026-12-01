import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LamborghiniCar } from '../data/lamborghiniCars';
import {
  disposeObject3D,
  loadCarModelFromUrl,
  prepareModelForGPU,
  CarWheels,
  CarModelGroup
} from './modelLoader';
import { detectSoftwareWebGL } from './museumScene';

interface DragCarSlot {
  holder: THREE.Group;
  model: CarModelGroup | null;
  wheels: CarWheels | null;
  wheelRadius: number;
  isAwd: boolean;
  emptyPad: THREE.Mesh;
  flameGroup: THREE.Group;
  loadToken: number;
}

interface SmokeMesh {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const _smokeGeo = new THREE.SphereGeometry(0.28, 10, 10);

export class DragRace3DScene {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private envTexture: THREE.Texture | null = null;
  private maxAnisotropy = 4;

  private slots: { p1: DragCarSlot; p2: DragCarSlot } = {
    p1: {
      holder: new THREE.Group(),
      model: null,
      wheels: null,
      wheelRadius: 0.34,
      isAwd: false,
      emptyPad: new THREE.Mesh(),
      flameGroup: new THREE.Group(),
      loadToken: 0
    },
    p2: {
      holder: new THREE.Group(),
      model: null,
      wheels: null,
      wheelRadius: 0.34,
      isAwd: false,
      emptyPad: new THREE.Mesh(),
      flameGroup: new THREE.Group(),
      loadToken: 0
    }
  };

  private smokePool: SmokeMesh[] = [];
  private smokeMat: THREE.MeshBasicMaterial;
  private camX = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.smokeMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.4,
      depthWrite: false
    });

    this._initScene();
    this._buildDragStrip();
    this._buildCarHolders();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8897a8);
    this.scene.fog = new THREE.Fog(0x8897a8, 45, 220);

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 260);
    this.camera.position.set(3.5, 2.55, 13.5);
    this.camera.lookAt(3.5, 0.9, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.container.appendChild(this.renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x28303d, 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    keyLight.position.set(18, 28, 22);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-12, 14, -18);
    this.scene.add(rimLight);
  }

  private _buildDragStrip() {
    // Sol asphalte sur 460 m (-20 -> +440)
    const asphaltTex = this._createAsphaltTexture();
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.78,
      metalness: 0.08
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(470, 12.5), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(210, 0, 0);
    this.scene.add(road);

    // Double ligne jaune centrale
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });
    [-0.14, 0.14].forEach((zOff) => {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(470, 0.12), yellowMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(210, 0.015, zOff);
      this.scene.add(line);
    });

    // Lignes blanches latérales
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    [-5.5, 5.5].forEach((zOff) => {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(470, 0.16), whiteMat);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(210, 0.015, zOff);
      this.scene.add(edge);
    });

    // Bas-côté herbe & muret béton arrière
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(480, 32),
      new THREE.MeshStandardMaterial({ color: 0x5c6b43, roughness: 0.95 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(210, -0.02, -22);
    this.scene.add(grass);

    const barrier = new THREE.Mesh(
      new THREE.BoxGeometry(470, 1.1, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 })
    );
    barrier.position.set(210, 0.55, -6.5);
    this.scene.add(barrier);

    // Bannières & tribunes colorées le long de la piste (Instanced/répétées pour sensation de vitesse)
    const bannerColors = [0x1e3a8a, 0x991b1b, 0xb45309, 0x065f46, 0x1f2937];
    const bannerGeo = new THREE.BoxGeometry(11.4, 2.8, 0.35);
    const bannerMats = bannerColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 })
    );
    for (let x = -12; x <= 430; x += 12) {
      const idx = Math.abs(Math.floor(x / 12)) % bannerMats.length;
      const b = new THREE.Mesh(bannerGeo, bannerMats[idx]);
      b.position.set(x, 2.5, -7.2);
      this.scene.add(b);
    }

    // Marqueurs tous les 50 m et arche d'arrivée damier à 400 m
    for (let m = 0; m <= 400; m += 50) {
      if (m === 400) {
        this._buildFinishArch(400);
      } else {
        const marker = new THREE.Mesh(
          new THREE.PlaneGeometry(0.25, 11.2),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.3
          })
        );
        marker.rotation.x = -Math.PI / 2;
        marker.position.set(m, 0.02, 0);
        this.scene.add(marker);

        this._createDistanceSign(m, -6.15);
      }
    }
  }

  private _createDistanceSign(meters: number, z: number) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#f5b800';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${meters}m`, 128, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 0.9),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    sign.position.set(meters, 1.7, z);
    this.scene.add(sign);
  }

  private _buildFinishArch(x: number) {
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.7 });
    [-6.1, 6.1].forEach((z) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.4, 0.5), pillarMat);
      p.position.set(x, 2.7, z);
      this.scene.add(p);
    });

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const sq = 32;
    for (let cy = 0; cy < 128; cy += sq) {
      for (let cx = 0; cx < 512; cx += sq) {
        ctx.fillStyle = ((cx + cy) / sq) % 2 === 0 ? '#ffffff' : '#0f172a';
        ctx.fillRect(cx, cy, sq, sq);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 1.2, 12.8),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    banner.position.set(x, 5.1, 0);
    this.scene.add(banner);

    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 11.4),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.025, 0);
    this.scene.add(line);
  }

  private _buildCarHolders() {
    const setupSlot = (slot: DragCarSlot, zLane: number, padColor: number) => {
      slot.holder.position.set(0, 0, zLane);

      const pad = new THREE.Mesh(
        new THREE.RingGeometry(1.3, 1.5, 36),
        new THREE.MeshBasicMaterial({
          color: padColor,
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.03;
      slot.holder.add(pad);
      slot.emptyPad = pad;

      // Flammes d'échappement derrière le véhicule (-X)
      const flameMatOuter = new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const flameMatCore = new THREE.MeshBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      [-0.3, 0.3].forEach((zOff) => {
        const coneOuter = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 10), flameMatOuter);
        coneOuter.rotation.z = Math.PI / 2;
        coneOuter.position.set(-2.6, 0.42, zOff);
        slot.flameGroup.add(coneOuter);

        const coneCore = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.55, 10), flameMatCore);
        coneCore.rotation.z = Math.PI / 2;
        coneCore.position.set(-2.45, 0.42, zOff);
        slot.flameGroup.add(coneCore);
      });
      slot.flameGroup.visible = false;
      slot.holder.add(slot.flameGroup);

      this.scene.add(slot.holder);
    };

    setupSlot(this.slots.p1, 2.5, 0xf5b800);
    setupSlot(this.slots.p2, -2.5, 0x38bdf8);
  }

  async loadCarForLane(
    lane: 'p1' | 'p2',
    car: LamborghiniCar
  ): Promise<boolean> {
    const slot = this.slots[lane];
    const token = ++slot.loadToken;

    if (slot.model) {
      slot.holder.remove(slot.model);
      disposeObject3D(slot.model);
      slot.model = null;
    }

    slot.emptyPad.visible = true;

    try {
      const model = await loadCarModelFromUrl(car.id, car.modelFile, {
        targetLengthMeters: 4.5,
        enableShadows: false,
        forwardAxis: 'x',
        maxAnisotropy: this.maxAnisotropy,
        isSoftwareGl: this.isSoftwareGl,
        separateWheels: true,
        mergeStaticMeshes: true
      });

      if (this.disposed || slot.loadToken !== token) {
        disposeObject3D(model);
        return false;
      }

      await prepareModelForGPU(this.renderer, this.scene, this.camera, model, {
        isSoftwareGl: this.isSoftwareGl,
        isAborted: () => this.disposed || slot.loadToken !== token
      });

      if (this.disposed || slot.loadToken !== token) {
        disposeObject3D(model);
        return false;
      }

      slot.model = model;
      slot.wheels = model.wheels;
      slot.wheelRadius = model.wheelRadius || 0.34;
      slot.isAwd = Boolean(car.awd);
      slot.emptyPad.visible = false;
      slot.holder.add(model);
      return true;
    } catch {
      if (this.disposed || slot.loadToken !== token) return false;
      slot.emptyPad.visible = true;
      return false;
    }
  }

  spawnSmoke(lane: 'p1' | 'p2', carX: number) {
    if (this.smokePool.length > 28) return;
    const zLane = lane === 'p1' ? 2.5 : -2.5;
    const mesh = new THREE.Mesh(_smokeGeo, this.smokeMat);
    mesh.position.set(carX - 1.5, 0.28, zLane + (Math.random() - 0.5) * 0.9);
    const scale = 0.7 + Math.random() * 0.6;
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);
    this.smokePool.push({
      mesh,
      vx: -3 - Math.random() * 2,
      vy: 0.7 + Math.random() * 0.5,
      life: 0.5,
      maxLife: 0.5
    });
  }

  updateFrame(params: {
    dt: number;
    p1Dist: number;
    p1Pitch: number;
    p1Speed: number;
    p1Flame: boolean;
    p1Burnout?: boolean;
    p2Dist: number;
    p2Pitch: number;
    p2Speed?: number;
    p2Flame: boolean;
    p2Burnout?: boolean;
  }) {
    if (this.disposed) return;

    this.slots.p1.holder.position.x = params.p1Dist;
    this.slots.p1.holder.rotation.z = -params.p1Pitch * 0.4;
    this.slots.p1.flameGroup.visible = params.p1Flame;

    this.slots.p2.holder.position.x = params.p2Dist;
    this.slots.p2.holder.rotation.z = -params.p2Pitch * 0.4;
    this.slots.p2.flameGroup.visible = params.p2Flame;

    // Rotation des roues synchronisée à la vitesse + burnout au départ (P1)
    const p1Radius = this.slots.p1.wheelRadius || 0.34;
    const p1BaseAngle = (params.p1Speed * params.dt) / p1Radius;
    const p1BurnoutSlip = params.p1Burnout ? 34 * params.dt : 0;
    const p1DeltaFront = p1BaseAngle + (this.slots.p1.isAwd ? p1BurnoutSlip * 0.6 : 0);
    const p1DeltaRear = p1BaseAngle + p1BurnoutSlip;

    if (this.slots.p1.wheels) {
      const w = this.slots.p1.wheels;
      if (w.fl) w.fl.rotation.x += p1DeltaFront;
      if (w.fr) w.fr.rotation.x += p1DeltaFront;
      if (w.rl) w.rl.rotation.x += p1DeltaRear;
      if (w.rr) w.rr.rotation.x += p1DeltaRear;
    }

    // Rotation des roues synchronisée à la vitesse + burnout (P2)
    const p2Speed = typeof params.p2Speed === 'number' ? params.p2Speed : params.p1Speed;
    const p2Radius = this.slots.p2.wheelRadius || 0.34;
    const p2BaseAngle = (p2Speed * params.dt) / p2Radius;
    const p2BurnoutSlip = params.p2Burnout ? 34 * params.dt : 0;
    const p2DeltaFront = p2BaseAngle + (this.slots.p2.isAwd ? p2BurnoutSlip * 0.6 : 0);
    const p2DeltaRear = p2BaseAngle + p2BurnoutSlip;

    if (this.slots.p2.wheels) {
      const w = this.slots.p2.wheels;
      if (w.fl) w.fl.rotation.x += p2DeltaFront;
      if (w.fr) w.fr.rotation.x += p2DeltaFront;
      if (w.rl) w.rl.rotation.x += p2DeltaRear;
      if (w.rr) w.rr.rotation.x += p2DeltaRear;
    }

    if (params.p1Burnout && Math.random() < 0.28) {
      this.spawnSmoke('p1', params.p1Dist);
    }
    if (params.p2Burnout && Math.random() < 0.28) {
      this.spawnSmoke('p2', params.p2Dist);
    }

    // Mise à jour fumée
    for (let i = this.smokePool.length - 1; i >= 0; i--) {
      const s = this.smokePool[i];
      s.life -= params.dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.smokePool.splice(i, 1);
      } else {
        s.mesh.position.x += s.vx * params.dt;
        s.mesh.position.y += s.vy * params.dt;
        s.mesh.scale.multiplyScalar(1 + params.dt * 1.8);
      }
    }

    // Caméra latérale fluide suivant la voiture du joueur
    const targetCamX = params.p1Dist + 3.2;
    this.camX = THREE.MathUtils.damp(this.camX, targetCamX, 12, params.dt);
    const targetFov = 42 + Math.min(8, params.p1Speed * 0.08);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, params.dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(this.camX, 2.55, 13.5);
    this.camera.lookAt(this.camX + 0.6, 0.95, 0);

    this.renderer.render(this.scene, this.camera);
  }

  scheduleNextFrame(cb: () => void): number {
    if (this.disposed) return 0;
    if (!this.isSoftwareGl) {
      return requestAnimationFrame(cb);
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    let timerId = 0;
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        timerId = window.setTimeout(cb, 80);
      }
    };
    timerId = window.setTimeout(poll, 5);
    return timerId;
  }

  resize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private _createAsphaltTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#22262e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const v = 25 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(90, 3);
    return tex;
  }

  dispose() {
    this.disposed = true;
    this.smokePool.forEach((s) => this.scene.remove(s.mesh));
    this.smokePool = [];
    this.smokeMat.dispose();

    if (this.slots.p1.model) disposeObject3D(this.slots.p1.model);
    if (this.slots.p2.model) disposeObject3D(this.slots.p2.model);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if ((mat as THREE.MeshStandardMaterial).map) {
            (mat as THREE.MeshStandardMaterial).map?.dispose();
          }
          mat?.dispose();
        });
      }
    });

    this.envTexture?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
