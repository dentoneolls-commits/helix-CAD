import * as THREE from 'three';
import {
  CadObject,
  RenderMode,
  RenderQuality,
  SimHeatmapMode,
  Spatial5DParams,
} from '../types/cad';
import { buildCadMaterial } from './materials';

export type Vec5 = [number, number, number, number, number];

export const DEFAULT_SPATIAL_5D_PARAMS: Spatial5DParams = {
  shape: 'penteract',
  size: 1.85,
  rotations: {
    xw: 0.45,
    yw: 0.25,
    zw: 0.15,
    xv: 0.35,
    yv: 0.52,
    zv: 0.2,
    wv: 0.4,
  },
  wSlice: 0,
  vSlice: 0,
  sliceTolerance: 3.0,
  autoSpin: true,
};

export interface Spatial5DProjectionResult {
  verts5D: Vec5[];
  verts3D: THREE.Vector3[];
  edges: [number, number][];
  activeEdges: [number, number][];
  activeVertexIndices: number[];
}

export function buildPenteractGeometryData(): {
  verts: Vec5[];
  edges: [number, number][];
} {
  const verts: Vec5[] = [];
  for (let i = 0; i < 32; i++) {
    verts.push([
      i & 1 ? 1 : -1,
      i & 2 ? 1 : -1,
      i & 4 ? 1 : -1,
      i & 8 ? 1 : -1,
      i & 16 ? 1 : -1,
    ]);
  }
  const edges: [number, number][] = [];
  for (let a = 0; a < 32; a++) {
    for (let bit = 0; bit < 5; bit++) {
      const b = a ^ (1 << bit);
      if (a < b) edges.push([a, b]);
    }
  }
  return { verts, edges };
}

export function buildSimplex5GeometryData(): {
  verts: Vec5[];
  edges: [number, number][];
} {
  // Regular 5-simplex (Hexateron): 6 vertices, 15 edges in R^5
  const raw: Vec5[] = [];
  for (let i = 0; i < 5; i++) {
    const v: Vec5 = [0, 0, 0, 0, 0];
    v[i] = 1.65;
    raw.push(v);
  }
  const f = (1 - Math.sqrt(6)) / 5;
  raw.push([f * 1.65, f * 1.65, f * 1.65, f * 1.65, f * 1.65]);

  // Center at origin
  const centroid: Vec5 = [0, 0, 0, 0, 0];
  for (const v of raw) {
    for (let d = 0; d < 5; d++) centroid[d] += v[d] / 6;
  }
  const verts: Vec5[] = raw.map((v) => [
    (v[0] - centroid[0]) * 1.35,
    (v[1] - centroid[1]) * 1.35,
    (v[2] - centroid[2]) * 1.35,
    (v[3] - centroid[3]) * 1.35,
    (v[4] - centroid[4]) * 1.35,
  ]);

  const edges: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      edges.push([i, j]);
    }
  }
  return { verts, edges };
}

function rotatePlane(v: Vec5, i: number, j: number, angle: number) {
  if (Math.abs(angle) < 1e-6) return;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const a = v[i];
  const b = v[j];
  v[i] = a * c - b * s;
  v[j] = a * s + b * c;
}

export function rotateVec5(
  src: Vec5,
  rot: Spatial5DParams['rotations'],
  spinPhase = 0
): Vec5 {
  const v: Vec5 = [src[0], src[1], src[2], src[3], src[4]];
  rotatePlane(v, 0, 3, rot.xw + spinPhase * 0.65); // XW
  rotatePlane(v, 1, 3, rot.yw); // YW
  rotatePlane(v, 2, 3, rot.zw + spinPhase * 0.25); // ZW
  rotatePlane(v, 0, 4, rot.xv + spinPhase * 0.42); // XV
  rotatePlane(v, 1, 4, rot.yv); // YV
  rotatePlane(v, 2, 4, rot.zv); // ZV
  rotatePlane(v, 3, 4, rot.wv + spinPhase * 0.55); // WV
  return v;
}

export function project5Dto3D(
  verts: Vec5[],
  params: Spatial5DParams,
  spinPhase = 0
): Spatial5DProjectionResult {
  const { verts: baseVerts, edges } =
    params.shape === 'simplex5'
      ? buildSimplex5GeometryData()
      : buildPenteractGeometryData();
  const useVerts = verts.length > 0 ? verts : baseVerts;

  const size = Math.max(0.4, params.size ?? 1.85);
  const d5 = 3.6;
  const d4 = 3.4;

  const verts5D: Vec5[] = [];
  const verts3D: THREE.Vector3[] = [];
  const activeVertFlag: boolean[] = [];

  for (const raw of useVerts) {
    const r5 = rotateVec5(raw, params.rotations, spinPhase);
    verts5D.push(r5);

    const wDist = Math.abs(r5[3] - params.wSlice);
    const vDist = Math.abs(r5[4] - params.vSlice);
    const insideSlice =
      params.sliceTolerance >= 2.85 ||
      (wDist <= params.sliceTolerance && vDist <= params.sliceTolerance);
    activeVertFlag.push(insideSlice);

    // 5D -> 4D perspective projection
    const k5 = d5 / Math.max(0.45, d5 - r5[4]);
    const x4 = r5[0] * k5;
    const y4 = r5[1] * k5;
    const z4 = r5[2] * k5;
    const w4 = r5[3] * k5;

    // 4D -> 3D perspective projection
    const k4 = d4 / Math.max(0.45, d4 - w4);
    verts3D.push(
      new THREE.Vector3(
        x4 * k4 * size,
        y4 * k4 * size,
        z4 * k4 * size
      )
    );
  }

  const activeEdges = edges.filter(
    ([a, b]) => activeVertFlag[a] && activeVertFlag[b]
  );
  const finalEdges = activeEdges.length > 0 ? activeEdges : edges.slice(0, 12);
  const activeVertexIndices = activeVertFlag
    .map((ok, idx) => (ok ? idx : -1))
    .filter((i) => i >= 0);

  return {
    verts5D,
    verts3D,
    edges,
    activeEdges: finalEdges,
    activeVertexIndices:
      activeVertexIndices.length > 0
        ? activeVertexIndices
        : useVerts.map((_, i) => i),
  };
}

export function generateProjected5D(params: Spatial5DParams): {
  activeVerticesCount: number;
  activeEdgesCount: number;
  vertices5D: Vec5[];
} {
  const proj = project5Dto3D([], params, 0);
  return {
    activeVerticesCount: proj.activeVertexIndices.length,
    activeEdgesCount: proj.activeEdges.length,
    vertices5D: proj.verts5D,
  };
}

export function buildSpatial5DGroup(
  obj: CadObject,
  renderMode: RenderMode,
  isSelected: boolean,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  renderQuality: RenderQuality,
  simHeatmapMode: SimHeatmapMode,
  spinPhase = 0
): THREE.Group {
  const s5 = obj.params.spatial5d ?? DEFAULT_SPATIAL_5D_PARAMS;
  const proj = project5Dto3D([], s5, spinPhase);

  const group = new THREE.Group();
  group.position.set(obj.position.x, obj.position.y, obj.position.z);
  group.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
  group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
  group.userData.cadId = obj.id;
  group.userData.spatial5dObj = obj;

  const shadowsOn =
    !isSoftwareGl &&
    renderQuality !== 'draft' &&
    renderMode !== 'wireframe' &&
    renderMode !== 'xray';

  const strutMat = buildCadMaterial(
    obj.materialPreset ?? 'titanium',
    obj.color ?? '#06b6d4',
    renderMode,
    isSelected,
    isSoftwareGl,
    maxAnisotropy,
    renderQuality,
    simHeatmapMode
  );
  const nodeMat = buildCadMaterial(
    'chrome',
    isSelected ? '#22d3ee' : '#e2e8f0',
    renderMode,
    isSelected,
    isSoftwareGl,
    maxAnisotropy,
    renderQuality,
    simHeatmapMode
  );

  // Vertex nodes via InstancedMesh
  const nodeGeo = new THREE.SphereGeometry(0.085, 14, 12);
  const nodeInst = new THREE.InstancedMesh(
    nodeGeo,
    nodeMat,
    proj.activeVertexIndices.length
  );
  nodeInst.castShadow = shadowsOn;
  nodeInst.userData.cadId = obj.id;
  const dummy = new THREE.Object3D();
  proj.activeVertexIndices.forEach((vIdx, idx) => {
    const p = proj.verts3D[vIdx];
    dummy.position.copy(p);
    const wNorm = THREE.MathUtils.clamp((proj.verts5D[vIdx][3] + 1.5) / 3, 0.55, 1.35);
    dummy.scale.setScalar(wNorm);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    nodeInst.setMatrixAt(idx, dummy.matrix);
  });
  nodeInst.instanceMatrix.needsUpdate = true;
  nodeInst.computeBoundingSphere();
  group.add(nodeInst);

  // Strut edges via InstancedMesh
  if (proj.activeEdges.length > 0 && renderMode !== 'wireframe') {
    const strutGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 8);
    const strutInst = new THREE.InstancedMesh(
      strutGeo,
      strutMat,
      proj.activeEdges.length
    );
    strutInst.castShadow = shadowsOn;
    strutInst.userData.cadId = obj.id;
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const quat = new THREE.Quaternion();

    proj.activeEdges.forEach(([a, b], idx) => {
      const pA = proj.verts3D[a];
      const pB = proj.verts3D[b];
      dir.subVectors(pB, pA);
      const len = Math.max(0.01, dir.length());
      mid.addVectors(pA, pB).multiplyScalar(0.5);
      quat.setFromUnitVectors(up, dir.normalize());
      dummy.position.copy(mid);
      dummy.quaternion.copy(quat);
      dummy.scale.set(1, len, 1);
      dummy.updateMatrix();
      strutInst.setMatrixAt(idx, dummy.matrix);
    });
    strutInst.instanceMatrix.needsUpdate = true;
    strutInst.computeBoundingSphere();
    group.add(strutInst);
  }

  // Crisp CAD Edge Lines for all active projected edges
  const linePts: THREE.Vector3[] = [];
  for (const [a, b] of proj.activeEdges) {
    linePts.push(proj.verts3D[a], proj.verts3D[b]);
  }
  if (linePts.length > 0) {
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const lineMat = new THREE.LineBasicMaterial({
      color: isSelected ? 0x22d3ee : renderMode === 'wireframe' ? 0x38bdf8 : 0x09090b,
      transparent: true,
      opacity: isSelected || renderMode === 'wireframe' ? 0.92 : 0.48,
    });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    lines.userData.cadId = obj.id;
    lines.userData.isEdgeOutline = true;
    group.add(lines);
  }

  return group;
}
