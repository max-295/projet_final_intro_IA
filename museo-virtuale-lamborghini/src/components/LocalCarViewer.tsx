import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCw, RotateCcw, Sparkles } from 'lucide-react';
import { LamborghiniCar } from '../data/lamborghiniCars';
import {
  loadCarModelFromUrl,
  prepareModelForGPU,
  disposeObject3D,
  CarModelGroup
} from '../engine/modelLoader';
import { detectSoftwareWebGL } from '../engine/museumScene';

interface LocalCarViewerProps {
  car: LamborghiniCar;
}

export const LocalCarViewer: React.FC<LocalCarViewerProps> = ({ car }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let animId = 0;
    setLoading(true);
    setError(null);

    const isSoftwareGl = detectSoftwareWebGL();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07090e);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(3.4, 1.5, 3.8);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Studio Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(6, 9, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
    fillLight.position.set(-6, 4, -4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfef08a, 0.95);
    rimLight.position.set(0, 6, -6);
    scene.add(rimLight);

    // Soft Circular Contact Shadow
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(128, 128, 20, 128, 128, 120);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 256, 256);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeo = new THREE.PlaneGeometry(5.2, 3.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.005;
    scene.add(shadowMesh);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.58, 0);
    controls.minDistance = 2.4;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.2;
    controlsRef.current = controls;

    let activeModel: CarModelGroup | null = null;

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Load local GLB with hardware-accelerated GPU preparation
    loadCarModelFromUrl(car.id, car.modelFile, {
      targetLengthMeters: 4.45,
      forwardAxis: 'z',
      enableShadows: false,
      maxAnisotropy,
      isSoftwareGl,
      separateWheels: false,
      mergeStaticMeshes: true
    })
      .then(async (model) => {
        if (disposed) {
          disposeObject3D(model);
          return;
        }
        await prepareModelForGPU(renderer, scene, camera, model, {
          isSoftwareGl,
          isAborted: () => disposed
        });
        if (disposed) {
          disposeObject3D(model);
          return;
        }
        activeModel = model;
        scene.add(model);
        setLoading(false);
      })
      .catch((err) => {
        if (disposed) return;
        console.error('Failed to load modal GLB:', err);
        setError('Impossible de charger le modèle 3D local.');
        setLoading(false);
      });

    // Resize Observer
    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Animation Loop
    const tick = () => {
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      animId = requestAnimationFrame(tick);
    };
    animId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      ro.disconnect();

      if (activeModel) {
        scene.remove(activeModel);
        disposeObject3D(activeModel);
      }

      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();

      envTexture.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [car.id, car.modelFile]);

  // Sync autoRotate state with controls
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(3.4, 1.5, 3.8);
      controlsRef.current.target.set(0, 0.58, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div className="relative w-full h-full min-h-[300px] lg:min-h-[460px] flex flex-col bg-[#07090e] select-none">
      <div ref={mountRef} className="relative flex-1 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#07090e]/92 text-slate-300 pointer-events-none z-10">
          <div className="w-9 h-9 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
          <span className="text-xs font-medium tracking-wide">Chargement du modèle 3D GLB...</span>
        </div>
      )}

      {/* Error Fallback */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#07090e] text-rose-400 text-sm p-6 text-center z-10">
          <span>{error}</span>
        </div>
      )}

      {/* Floating HUD Controls */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/60 border border-white/10 text-[11px] font-medium text-amber-400">
          <Sparkles className="w-3 h-3" />
          <span>WebGL Accéléré · GLB</span>
        </div>
      </div>

      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setAutoRotate((prev) => !prev)}
          title={autoRotate ? 'Mettre en pause la rotation' : 'Activer la rotation automatique'}
          className={`p-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
            autoRotate
              ? 'bg-amber-400 text-slate-950 border-amber-400'
              : 'bg-slate-900/80 border-white/15 text-slate-300 hover:text-white'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleResetCamera}
          title="Réinitialiser l'angle de vue"
          className="p-1.5 rounded-lg bg-slate-900/80 border border-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
