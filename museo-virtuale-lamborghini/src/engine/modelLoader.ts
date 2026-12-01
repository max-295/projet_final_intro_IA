import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export type ModelLoadStatus = 'queued' | 'loading' | 'ready' | 'error';

export interface CarModelStatusInfo {
  carId: string;
  status: ModelLoadStatus;
  errorMessage?: string;
}

const sharedDraco = new DRACOLoader();
sharedDraco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
if (typeof Worker !== 'undefined') {
  try {
    sharedDraco.setWorkerLimit(2);
  } catch {
    // ignore if workers unsupported
  }
}

const sharedGltfLoader = new GLTFLoader();
sharedGltfLoader.setDRACOLoader(sharedDraco);
sharedGltfLoader.setMeshoptDecoder(MeshoptDecoder);

let meshoptWorkersInitialized = false;
async function ensureDecodersReady(isSoftwareGl: boolean): Promise<void> {
  await MeshoptDecoder.ready;
  if (
    !meshoptWorkersInitialized &&
    !isSoftwareGl &&
    typeof Worker !== 'undefined' &&
    typeof Blob !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  ) {
    meshoptWorkersInitialized = true;
    try {
      const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
      MeshoptDecoder.useWorkers(Math.min(4, Math.max(2, cores - 1)));
    } catch {
      // Fall back cleanly to single-thread WASM decoder
    }
  }
}

export function yieldToNextFrame(): Promise<void> {
  if (typeof requestAnimationFrame === 'function') {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }
  return Promise.resolve();
}

export interface CarWheels {
  fl: THREE.Object3D | null;
  fr: THREE.Object3D | null;
  rl: THREE.Object3D | null;
  rr: THREE.Object3D | null;
}

export interface CarModelGroup extends THREE.Group {
  wheels: CarWheels;
  wheelRadius: number;
}

export interface LoadModelOptions {
  targetLengthMeters?: number;
  enableShadows?: boolean;
  /** Default alignment facing axis: 'z' for museum turntable, 'x' for drag strip */
  forwardAxis?: 'z' | 'x';
  maxAnisotropy?: number;
  lowResTextures?: boolean;
  isSoftwareGl?: boolean;
  /** Extract & center wheel rotation pivots (needed for Drag Race wheel spin, optional for static display) */
  separateWheels?: boolean;
  /** Merge static meshes sharing identical material & vertex layout to drastically reduce WebGL draw calls */
  mergeStaticMeshes?: boolean;
}

type WheelKey = keyof CarWheels;

// Bounded LRU cache of GLB ArrayBuffers so Drag Race & Spec Modal share fast loads without retaining 300+ MB
const MAX_BUFFER_CACHE = 8;
const glbBufferCache = new Map<string, ArrayBuffer>();
const inFlightFetches = new Map<string, Promise<ArrayBuffer>>();

function getCachedBuffer(url: string): ArrayBuffer | null {
  const existing = glbBufferCache.get(url);
  if (!existing) return null;
  // Refresh LRU order
  glbBufferCache.delete(url);
  glbBufferCache.set(url, existing);
  return existing.slice(0);
}

function setCachedBuffer(url: string, buffer: ArrayBuffer) {
  if (glbBufferCache.has(url)) {
    glbBufferCache.delete(url);
  } else if (glbBufferCache.size >= MAX_BUFFER_CACHE) {
    const oldestKey = glbBufferCache.keys().next().value;
    if (oldestKey) glbBufferCache.delete(oldestKey);
  }
  glbBufferCache.set(url, buffer.slice(0));
}

async function fetchGlbBuffer(url: string): Promise<ArrayBuffer> {
  const cached = getCachedBuffer(url);
  if (cached) return cached;

  let pending = inFlightFetches.get(url);
  if (!pending) {
    pending = fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Impossible de charger le modèle 3D (${res.status})`);
        }
        const buf = await res.arrayBuffer();
        setCachedBuffer(url, buf);
        return buf;
      })
      .finally(() => {
        inFlightFetches.delete(url);
      });
    inFlightFetches.set(url, pending);
  }

  const buf = await pending;
  return buf.slice(0);
}

/** Preload GLB ArrayBuffer in background so network fetch overlaps with GPU upload */
export function prefetchCarModelBuffer(modelUrl: string): Promise<void> {
  if (glbBufferCache.has(modelUrl)) return Promise.resolve();
  return fetchGlbBuffer(modelUrl).then(
    () => undefined,
    () => undefined
  );
}

const HARD_EXCLUDE_SELF_OR_PARENT_RE =
  /steering|caliper|calliper|sm_brake|sm_hub|\bhub\b|hub_|wiper|door|hood|bonnet|trunk|spoiler|wing|mirror|engine|cockpit|interior|seat|dash|bumper|fender|splitter|grille|license_?plate|number_?plate|gallaplate|glass|window|headlight|taillight|lightcluster|undercarriage|chassis|body|carpaint|car_paint|detach_anim/i;

const HARD_EXCLUDE_ANCESTOR_RE = /steering|engine|cockpit|interior|cabin/i;

const WHEEL_INCLUDE_RE =
  /3dwheel|wheel1a|wheel2a|wheel_fl|wheel_fr|wheel_rl|wheel_rr|wheel_lf|wheel_rf|wheel_lr|wheelfl|wheelfr|wheelbl|wheelbr|ani_wheel|ani_disc_scale|lambowheel|tnr_rim|tireblur|sk_rim|vorsteiner_vfe|mm_wheel|mm_rotor|lod_a_wheel|rims_0|\btyre\b|\btire\b|_tyre|_tire|_rim_0|_rims_0|_rim1|rimcolor/i;

const FRONT_MARKER_RE =
  /head_?light|frontkit|hooda|wheelfl|wheelfr|wheel_fl|wheel_fr|wheel2a_lf|wheel2a_rf|front_l|front_r/i;
const REAR_MARKER_RE =
  /tail_?light|rearkit|trunk|spoiler|wheelbl|wheelbr|wheelrl|wheelrr|wheel_rl|wheel_rr|wheel2a_lr|wheel2a_rr|rear_l|rear_r/i;

function getAncestorChainNames(obj: THREE.Object3D, stopAt: THREE.Object3D): string[] {
  const names: string[] = [];
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (cur.name) names.push(cur.name.toLowerCase());
    cur = cur.parent;
  }
  return names;
}

function getMaterialNames(mesh: THREE.Mesh): string {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return mats
    .map((m) => (m && m.name ? m.name.toLowerCase() : ''))
    .filter(Boolean)
    .join(' ');
}

function isHardExcludedMesh(mesh: THREE.Mesh, rawRoot: THREE.Object3D): boolean {
  const meshName = (mesh.name || '').toLowerCase();
  const parentName = (mesh.parent?.name || '').toLowerCase();
  const selfAndParent = `${meshName} ${parentName}`;

  if (HARD_EXCLUDE_SELF_OR_PARENT_RE.test(selfAndParent)) {
    return true;
  }

  // Check ancestors strictly above the mesh so reused material suffixes (e.g. Cabin_Carbon) don't false-exclude wheel nodes
  const ancestors = mesh.parent ? getAncestorChainNames(mesh.parent, rawRoot) : [];
  if (ancestors.some((n) => HARD_EXCLUDE_ANCESTOR_RE.test(n))) {
    return true;
  }

  if (selfAndParent.includes('badge') && !selfAndParent.includes('wheel')) {
    return true;
  }

  return false;
}

function isConfirmedWheelMesh(mesh: THREE.Mesh, rawRoot: THREE.Object3D): boolean {
  if (isHardExcludedMesh(mesh, rawRoot)) return false;

  const meshName = (mesh.name || '').toLowerCase();
  const parentName = (mesh.parent?.name || '').toLowerCase();
  const grandparentName = (mesh.parent?.parent?.name || '').toLowerCase();
  const matNames = getMaterialNames(mesh);

  // Exclude caliper sub-parts even if grandparent was named Calliper
  if (/caliper|calliper|brake_?pad/i.test(`${meshName} ${parentName}`)) {
    return false;
  }

  const probe = `${meshName} ${parentName} ${grandparentName} ${matNames}`;
  if (WHEEL_INCLUDE_RE.test(probe)) {
    return true;
  }

  // Fallback for "WHEEL_FLShape" etc.
  if (/\bwheel\b|wheel_?(fl|fr|rl|rr|bl|br|lf|rf|lr)/i.test(`${meshName} ${parentName}`)) {
    return true;
  }

  return false;
}

function hasCaliperSibling(mesh: THREE.Mesh): boolean {
  const parent = mesh.parent;
  if (!parent) return false;
  for (const child of parent.children) {
    if (/caliper|calliper/i.test(child.name || '')) {
      return true;
    }
  }
  return false;
}

function copyAttrVertex(
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  index: number,
  out: number[]
) {
  const size = attr.itemSize;
  out.push(attr.getX(index));
  if (size >= 2) out.push(attr.getY(index));
  if (size >= 3) out.push(attr.getZ(index));
  if (size >= 4) out.push(attr.getW(index));
}

function splitMergedWheelMesh(
  mesh: THREE.Mesh
): Partial<Record<WheelKey, THREE.Mesh>> | null {
  const geom = mesh.geometry;
  const posAttr = geom.getAttribute('position');
  if (!posAttr || posAttr.count < 3) return null;

  const attrNames = Object.keys(geom.attributes);
  const indexAttr = geom.getIndex();
  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);
  if (triCount === 0) return null;

  // Build triangle -> materialIndex lookup if geometry uses groups
  const groups = geom.groups && geom.groups.length > 0 ? geom.groups : null;
  const getTriMatIndex = (triIdx: number): number => {
    if (!groups) return 0;
    const vertOffset = triIdx * 3;
    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      if (vertOffset >= grp.start && vertOffset < grp.start + grp.count) {
        return grp.materialIndex ?? 0;
      }
    }
    return 0;
  };

  type QuadBucket = {
    matBuckets: Map<number, Record<string, number[]>>;
  };

  const buckets: Record<WheelKey, QuadBucket> = {
    fl: { matBuckets: new Map() },
    fr: { matBuckets: new Map() },
    rl: { matBuckets: new Map() },
    rr: { matBuckets: new Map() }
  };

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const centroid = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;

    vA.fromBufferAttribute(posAttr, i0).applyMatrix4(mesh.matrixWorld);
    vB.fromBufferAttribute(posAttr, i1).applyMatrix4(mesh.matrixWorld);
    vC.fromBufferAttribute(posAttr, i2).applyMatrix4(mesh.matrixWorld);
    centroid.copy(vA).add(vB).add(vC).multiplyScalar(1 / 3);

    const isLeft = centroid.x >= 0;
    const isFront = centroid.z >= 0;
    const qKey: WheelKey = isFront ? (isLeft ? 'fl' : 'fr') : isLeft ? 'rl' : 'rr';

    const matIdx = getTriMatIndex(t);
    const qb = buckets[qKey];
    let mb = qb.matBuckets.get(matIdx);
    if (!mb) {
      mb = {};
      for (const name of attrNames) mb[name] = [];
      qb.matBuckets.set(matIdx, mb);
    }

    for (const name of attrNames) {
      const attr = geom.getAttribute(name);
      const arr = mb[name];
      copyAttrVertex(attr, i0, arr);
      copyAttrVertex(attr, i1, arr);
      copyAttrVertex(attr, i2, arr);
    }
  }

  const parent = mesh.parent;
  if (!parent) return null;

  const result: Partial<Record<WheelKey, THREE.Mesh>> = {};
  const keys: WheelKey[] = ['fl', 'fr', 'rl', 'rr'];

  for (const key of keys) {
    const qb = buckets[key];
    if (qb.matBuckets.size === 0) continue;

    const newGeom = new THREE.BufferGeometry();
    const mergedArrays: Record<string, number[]> = {};
    for (const name of attrNames) mergedArrays[name] = [];

    let vertStart = 0;
    const sortedMatIndices = Array.from(qb.matBuckets.keys()).sort((a, b) => a - b);

    for (const matIdx of sortedMatIndices) {
      const mb = qb.matBuckets.get(matIdx)!;
      const count = mb.position.length / 3;
      if (count === 0) continue;

      for (const name of attrNames) {
        const dst = mergedArrays[name];
        const src = mb[name];
        for (let k = 0; k < src.length; k++) dst.push(src[k]);
      }

      if (groups) {
        newGeom.addGroup(vertStart, count, matIdx);
      }
      vertStart += count;
    }

    if (vertStart === 0) {
      newGeom.dispose();
      continue;
    }

    for (const name of attrNames) {
      const srcAttr = geom.getAttribute(name);
      newGeom.setAttribute(
        name,
        new THREE.Float32BufferAttribute(mergedArrays[name], srcAttr.itemSize, srcAttr.normalized)
      );
    }
    newGeom.computeBoundingBox();
    newGeom.computeBoundingSphere();

    const splitMesh = new THREE.Mesh(newGeom, mesh.material);
    splitMesh.name = `${mesh.name}_${key}`;
    splitMesh.position.copy(mesh.position);
    splitMesh.quaternion.copy(mesh.quaternion);
    splitMesh.scale.copy(mesh.scale);
    parent.add(splitMesh);
    result[key] = splitMesh;
  }

  if (Object.keys(result).length > 0) {
    parent.remove(mesh);
    geom.dispose();
    return result;
  }

  return null;
}

function mergeContainerMeshesByMaterial(
  container: THREE.Object3D,
  excludeRoots?: Set<THREE.Object3D>
): void {
  container.updateMatrixWorld(true);
  const invContainerMatrix = container.matrixWorld.clone().invert();

  interface MergeCandidate {
    mesh: THREE.Mesh;
    clonedGeom: THREE.BufferGeometry;
    material: THREE.Material;
    groupKey: string;
  }

  const groups = new Map<string, MergeCandidate[]>();
  const relMatrix = new THREE.Matrix4();

  const walk = (obj: THREE.Object3D) => {
    if (obj !== container && excludeRoots?.has(obj)) return;

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      const geom = mesh.geometry;
      if (
        !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
        mat &&
        !Array.isArray(mat) &&
        geom &&
        geom.getAttribute('position') &&
        (!geom.morphAttributes || Object.keys(geom.morphAttributes).length === 0)
      ) {
        relMatrix.multiplyMatrices(invContainerMatrix, mesh.matrixWorld);
        if (relMatrix.determinant() > 1e-10) {
          const clonedGeom = geom.clone();
          let hasInterleaved = false;
          for (const key in clonedGeom.attributes) {
            const attr = clonedGeom.attributes[key] as THREE.InterleavedBufferAttribute;
            if (attr && attr.isInterleavedBufferAttribute) {
              hasInterleaved = true;
              break;
            }
          }
          if (hasInterleaved) {
            BufferGeometryUtils.deinterleaveGeometry(clonedGeom);
          }

          clonedGeom.applyMatrix4(relMatrix);
          clonedGeom.clearGroups();

          const attrKeys = Object.keys(clonedGeom.attributes).sort();
          const sig = attrKeys
            .map((k) => {
              const a = clonedGeom.getAttribute(k) as THREE.BufferAttribute;
              return `${k}:${a.array.constructor.name}:${a.itemSize}:${a.normalized ? 1 : 0}`;
            })
            .join(',');

          if (sig) {
            const groupKey = `${mat.uuid}|${clonedGeom.index ? 'idx' : 'nonidx'}|${sig}`;
            let bucket = groups.get(groupKey);
            if (!bucket) {
              bucket = [];
              groups.set(groupKey, bucket);
            }
            bucket.push({ mesh, clonedGeom, material: mat, groupKey });
          } else {
            clonedGeom.dispose();
          }
        }
      }
    }

    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      walk(children[i]);
    }
  };

  walk(container);

  for (const bucket of groups.values()) {
    if (bucket.length < 2) {
      for (const item of bucket) item.clonedGeom.dispose();
      continue;
    }

    const mergedGeom = BufferGeometryUtils.mergeGeometries(
      bucket.map((item) => item.clonedGeom),
      false
    );

    for (const item of bucket) {
      item.clonedGeom.dispose();
    }

    if (!mergedGeom) continue;

    mergedGeom.computeBoundingBox();
    mergedGeom.computeBoundingSphere();

    const mat = bucket[0].material;
    const mergedMesh = new THREE.Mesh(mergedGeom, mat);
    mergedMesh.name = `merged_${mat.name || 'part'}`;
    container.add(mergedMesh);

    for (const item of bucket) {
      item.mesh.parent?.remove(item.mesh);
      item.mesh.geometry.dispose();
    }
  }
}

export async function loadCarModelFromUrl(
  _carId: string,
  modelUrl: string,
  options: LoadModelOptions = {}
): Promise<CarModelGroup> {
  const {
    targetLengthMeters = 4.45,
    enableShadows = false,
    forwardAxis = 'z',
    maxAnisotropy = 4,
    lowResTextures = false,
    isSoftwareGl = false,
    separateWheels = true,
    mergeStaticMeshes = false
  } = options;

  await ensureDecodersReady(isSoftwareGl);

  const buffer = await fetchGlbBuffer(modelUrl);

  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    sharedGltfLoader.parse(
      buffer,
      '',
      (result) => resolve(result),
      (err) => reject(err)
    );
  });

  if (!isSoftwareGl) {
    await yieldToNextFrame();
  }

  const rawRoot = gltf.scene;
  const pivotGroup = new THREE.Group() as CarModelGroup;
  const carSpaceGroup = new THREE.Group();
  carSpaceGroup.add(rawRoot);
  pivotGroup.add(carSpaceGroup);

  // 1. Scale uniformly to targetLengthMeters
  pivotGroup.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(rawRoot);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  const uniformScale = targetLengthMeters / maxDim;
  rawRoot.scale.multiplyScalar(uniformScale);

  // 2. Align longitudinal axis along Z (+Z forward)
  if (rawSize.x > rawSize.z * 1.15) {
    rawRoot.rotation.y = -Math.PI / 2;
  }
  pivotGroup.updateMatrixWorld(true);

  // Detect if model faces -Z instead of +Z (e.g., 2007 Murcielago LP640) and flip 180°
  let frontZSum = 0;
  let frontZCount = 0;
  let rearZSum = 0;
  let rearZCount = 0;
  const tmpBox = new THREE.Box3();
  const tmpCenter = new THREE.Vector3();

  rawRoot.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const nm = `${obj.name || ''} ${obj.parent?.name || ''}`.toLowerCase();
    if (/steering/i.test(nm)) return;
    const isFrontMarker = FRONT_MARKER_RE.test(nm);
    const isRearMarker = REAR_MARKER_RE.test(nm);
    if (!isFrontMarker && !isRearMarker) return;

    tmpBox.setFromObject(obj);
    if (tmpBox.isEmpty()) return;
    tmpBox.getCenter(tmpCenter);

    if (isFrontMarker && !isRearMarker) {
      frontZSum += tmpCenter.z;
      frontZCount++;
    } else if (isRearMarker && !isFrontMarker) {
      rearZSum += tmpCenter.z;
      rearZCount++;
    }
  });

  if (frontZCount > 0 && rearZCount > 0) {
    const avgFrontZ = frontZSum / frontZCount;
    const avgRearZ = rearZSum / rearZCount;
    if (avgFrontZ < avgRearZ - 0.3) {
      rawRoot.rotation.y += Math.PI;
      pivotGroup.updateMatrixWorld(true);
    }
  }

  // 3. Center in X/Z and place flush on ground (y = 0) in canonical carSpaceGroup
  const normBox = new THREE.Box3().setFromObject(rawRoot);
  const normCenter = new THREE.Vector3();
  normBox.getCenter(normCenter);

  rawRoot.position.x -= normCenter.x;
  rawRoot.position.z -= normCenter.z;
  rawRoot.position.y -= normBox.min.y;
  pivotGroup.updateMatrixWorld(true);

  // 4-6. Localize & auto-center wheel rotation pivots when requested (Drag Race)
  const wheels: CarWheels = { fl: null, fr: null, rl: null, rr: null };
  let wheelRadius = 0.34;
  const wheelPivotRoots = new Set<THREE.Object3D>();

  if (separateWheels) {
    const quadrantMeshes: Record<WheelKey, THREE.Mesh[]> = {
      fl: [],
      fr: [],
      rl: [],
      rr: []
    };
    const assignedMeshes = new Set<THREE.Mesh>();

    const candidateMeshes: THREE.Mesh[] = [];
    rawRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (isConfirmedWheelMesh(mesh, rawRoot)) {
          candidateMeshes.push(mesh);
        }
      }
    });

    const mBox = new THREE.Box3();
    const mSize = new THREE.Vector3();
    const mCenter = new THREE.Vector3();

    for (const mesh of candidateMeshes) {
      mBox.setFromObject(mesh);
      if (mBox.isEmpty()) continue;
      mBox.getSize(mSize);
      mBox.getCenter(mCenter);

      // Split merged 4-wheel meshes (e.g. Gallardo LP550-2, Aventador Patrol)
      if (mSize.x > 1.0 || mSize.z > 1.2) {
        const split = splitMergedWheelMesh(mesh);
        if (split) {
          for (const qKey of Object.keys(split) as WheelKey[]) {
            const sm = split[qKey];
            if (sm) {
              quadrantMeshes[qKey].push(sm);
              assignedMeshes.add(sm);
            }
          }
          continue;
        }
      }

      // Single-wheel meshes must sit on left/right flanks near axle height (ignores roof/louvers)
      if (Math.abs(mCenter.x) < 0.35 || mCenter.y > 0.72) {
        continue;
      }

      const qKey: WheelKey =
        mCenter.z >= 0 ? (mCenter.x >= 0 ? 'fl' : 'fr') : mCenter.x >= 0 ? 'rl' : 'rr';
      quadrantMeshes[qKey].push(mesh);
      assignedMeshes.add(mesh);
    }

    pivotGroup.updateMatrixWorld(true);

    // 5. Concentric rim/rotor capture for hash-named rims inside wheel wells (e.g. LP640)
    const initialCenters: Partial<Record<WheelKey, THREE.Vector3>> = {};
    for (const qKey of ['fl', 'fr', 'rl', 'rr'] as WheelKey[]) {
      const meshes = quadrantMeshes[qKey];
      if (meshes.length === 0) continue;
      const qBox = new THREE.Box3();
      for (const m of meshes) qBox.expandByObject(m);
      initialCenters[qKey] = qBox.getCenter(new THREE.Vector3());
    }

    const remainingMeshes: THREE.Mesh[] = [];
    rawRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (assignedMeshes.has(mesh)) return;
        if (isHardExcludedMesh(mesh, rawRoot)) return;
        const ancestors = getAncestorChainNames(mesh, rawRoot);
        if (ancestors.some((n) => /caliper|calliper|body|chassis/i.test(n))) return;
        if (hasCaliperSibling(mesh)) return;
        remainingMeshes.push(mesh);
      }
    });

    for (const mesh of remainingMeshes) {
      mBox.setFromObject(mesh);
      if (mBox.isEmpty()) continue;
      mBox.getSize(mSize);
      mBox.getCenter(mCenter);

      if (mSize.x > 0.65 || mSize.y > 0.9 || mSize.z > 0.9 || mCenter.y > 0.72) {
        continue;
      }

      for (const qKey of ['fl', 'fr', 'rl', 'rr'] as WheelKey[]) {
        const qc = initialCenters[qKey];
        if (!qc) continue;
        const yzDist = Math.hypot(mCenter.y - qc.y, mCenter.z - qc.z);
        const xDist = Math.abs(mCenter.x - qc.x);
        if (yzDist < 0.095 && xDist < 0.22) {
          quadrantMeshes[qKey].push(mesh);
          assignedMeshes.add(mesh);
          break;
        }
      }
    }

    // 6. Auto-center a dedicated rotation pivot THREE.Group for each wheel in carSpaceGroup
    let radiusSum = 0;
    let radiusCount = 0;

    pivotGroup.updateMatrixWorld(true);

    for (const qKey of ['fl', 'fr', 'rl', 'rr'] as WheelKey[]) {
      const meshes = quadrantMeshes[qKey];
      if (meshes.length === 0) continue;

      const qBox = new THREE.Box3();
      for (const m of meshes) {
        qBox.expandByObject(m);
      }
      if (qBox.isEmpty()) continue;

      const qCenter = qBox.getCenter(new THREE.Vector3());
      const wheelPivot = new THREE.Group();
      wheelPivot.name = `wheel_pivot_${qKey}`;
      wheelPivot.position.copy(qCenter);
      carSpaceGroup.add(wheelPivot);
      wheelPivot.updateMatrixWorld(true);

      for (const m of meshes) {
        wheelPivot.attach(m);
      }

      wheels[qKey] = wheelPivot;
      wheelPivotRoots.add(wheelPivot);

      const r = (qBox.max.y - qBox.min.y) * 0.5;
      if (r > 0.2 && r < 0.55) {
        radiusSum += r;
        radiusCount++;
      }
    }

    if (radiusCount > 0) {
      wheelRadius = radiusSum / radiusCount;
    }
  }

  // 7. Merge static meshes sharing identical material & attributes to minimize draw calls
  if (mergeStaticMeshes) {
    mergeContainerMeshesByMaterial(
      carSpaceGroup,
      wheelPivotRoots.size > 0 ? wheelPivotRoots : undefined
    );
    for (const wheelPivot of wheelPivotRoots) {
      mergeContainerMeshesByMaterial(wheelPivot);
    }
  }

  // 8. Rotate carSpaceGroup to requested forwardAxis ('z' or 'x')
  if (forwardAxis === 'x') {
    carSpaceGroup.rotation.y = Math.PI / 2;
  }
  pivotGroup.updateMatrixWorld(true);

  // 9. Calibrate embedded GLB PBR textures and shadow flags (always keep hardware mipmaps enabled!)
  const minFilter = THREE.LinearMipmapLinearFilter;
  const seenMaterials = new Set<THREE.Material>();
  const seenTextures = new Set<THREE.Texture>();

  pivotGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = enableShadows;
      mesh.receiveShadow = enableShadows;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m || seenMaterials.has(m)) return;
        seenMaterials.add(m);
        const std = m as THREE.MeshStandardMaterial;
        const applyTexSettings = (tex: THREE.Texture | null | undefined, isColor: boolean) => {
          if (!tex || seenTextures.has(tex)) return;
          seenTextures.add(tex);
          tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.anisotropy = maxAnisotropy;
          tex.minFilter = minFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.needsUpdate = true;
        };

        applyTexSettings(std.map, true);
        applyTexSettings(std.emissiveMap, true);
        applyTexSettings(std.normalMap, false);
        applyTexSettings(std.roughnessMap, false);
        applyTexSettings(std.metalnessMap, false);
        applyTexSettings(std.aoMap, false);

        if (typeof std.envMapIntensity === 'number') {
          std.envMapIntensity = Math.max(1.0, std.envMapIntensity);
        }
        std.needsUpdate = true;
      });
    }
  });

  pivotGroup.wheels = wheels;
  pivotGroup.wheelRadius = wheelRadius;
  pivotGroup.userData.wheels = wheels;
  pivotGroup.userData.wheelRadius = wheelRadius;

  return pivotGroup;
}

/**
 * Hardware-accelerated GPU preparation before making a GLB visible:
 * 1) Incremental frame-budgeted texture & mipmap upload (`renderer.initTexture`)
 * 2) Parallel GPU shader compilation via `KHR_parallel_shader_compile` (`renderer.compileAsync`)
 */
export async function prepareModelForGPU(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  model: THREE.Object3D,
  options: {
    isSoftwareGl?: boolean;
    isAborted?: () => boolean;
    textureBudgetMsPerFrame?: number;
  } = {}
): Promise<void> {
  const { isSoftwareGl = false, isAborted, textureBudgetMsPerFrame = 4.0 } = options;
  if (isAborted?.() || isSoftwareGl) return;

  const textures: THREE.Texture[] = [];
  const seen = new Set<THREE.Texture>();

  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      const std = m as THREE.MeshStandardMaterial;
      const candidates = [
        std.map,
        std.normalMap,
        std.roughnessMap,
        std.metalnessMap,
        std.aoMap,
        std.emissiveMap
      ];
      for (const tex of candidates) {
        if (tex && !seen.has(tex)) {
          seen.add(tex);
          textures.push(tex);
        }
      }
    }
  });

  if (textures.length > 0) {
    let i = 0;
    while (i < textures.length) {
      if (isAborted?.()) return;
      const frameStart = performance.now();
      let uploadedThisFrame = 0;
      while (i < textures.length) {
        renderer.initTexture(textures[i]);
        i++;
        uploadedThisFrame++;
        if (uploadedThisFrame >= 2 || performance.now() - frameStart >= textureBudgetMsPerFrame) {
          break;
        }
      }
      if (i < textures.length) {
        await yieldToNextFrame();
      }
    }
  }

  if (isAborted?.()) return;

  try {
    await renderer.compileAsync(model, camera, scene);
  } catch {
    // Graceful fallback if driver doesn't support async shader compile
  }
}

export function disposeObject3D(root: THREE.Object3D) {
  const closedImages = new Set<unknown>();
  const disposeTex = (tex: THREE.Texture | null | undefined) => {
    if (!tex) return;
    const img = tex.image;
    if (
      img &&
      typeof ImageBitmap !== 'undefined' &&
      img instanceof ImageBitmap &&
      !closedImages.has(img)
    ) {
      closedImages.add(img);
      try {
        img.close();
      } catch {
        // already closed
      }
    }
    tex.dispose();
  };

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as THREE.MeshStandardMaterial;
        disposeTex(std.map);
        disposeTex(std.normalMap);
        disposeTex(std.roughnessMap);
        disposeTex(std.metalnessMap);
        disposeTex(std.aoMap);
        disposeTex(std.emissiveMap);
        m.dispose();
      });
    }
  });
}
