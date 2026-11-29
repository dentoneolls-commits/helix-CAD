import * as THREE from 'three';
import { ADDITION, Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import { CadObject, ObjectMetrics, SerializedMeshData, Vec2 } from '../types/cad';
import { buildMergedBimGeometry, isBimOrStructKind } from './bim';
import { buildMergedPrefabGeometry } from './prefabs';

export function build2DPolygonPoints(
  center: Vec2,
  radius: number,
  sides: number
): Vec2[] {
  const pts: Vec2[] = [];
  const count = Math.max(3, Math.round(sides));
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    pts.push({
      x: center.x + Math.cos(angle) * radius,
      z: center.z + Math.sin(angle) * radius,
    });
  }
  return pts;
}

export function build2DCirclePoints(
  center: Vec2,
  radius: number,
  segments = 48
): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({
      x: center.x + Math.cos(a) * radius,
      z: center.z + Math.sin(a) * radius,
    });
  }
  return pts;
}

export function extract2DShapePoints(obj: CadObject): Vec2[] {
  const p = obj.params;
  if (obj.kind === 'rectangle' && p.points && p.points.length >= 2) {
    const [a, b] = p.points;
    return [
      { x: a.x, z: a.z },
      { x: b.x, z: a.z },
      { x: b.x, z: b.z },
      { x: a.x, z: b.z },
    ];
  }
  if (obj.kind === 'circle') {
    const c = p.points?.[0] ?? { x: 0, z: 0 };
    return build2DCirclePoints(c, p.radius ?? 1, 48);
  }
  if (obj.kind === 'polygon') {
    const c = p.points?.[0] ?? { x: 0, z: 0 };
    return build2DPolygonPoints(c, p.radius ?? 1, p.sides ?? 6);
  }
  if (p.points && p.points.length >= 3) {
    return p.points;
  }
  return [];
}

export function isExtrudable2D(obj: CadObject): boolean {
  if (obj.is3D) return false;
  if (obj.kind === 'rectangle' || obj.kind === 'circle' || obj.kind === 'polygon') {
    return true;
  }
  if (
    (obj.kind === 'polyline' || obj.kind === 'spline') &&
    obj.params.closed &&
    (obj.params.points?.length ?? 0) >= 3
  ) {
    return true;
  }
  return false;
}

function ensureTangents(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.index && geo.attributes.uv && geo.attributes.normal && geo.attributes.position) {
    try {
      geo.computeTangents();
    } catch {
      // Ignore if degenerate UVs exist
    }
  }
  return geo;
}

function createRoundedBoxGeometry(
  w: number,
  h: number,
  d: number,
  bevelSize: number,
  bevelSegments: number
): THREE.BufferGeometry {
  const b = Math.min(bevelSize, w * 0.35, h * 0.35, d * 0.35);
  const innerW = Math.max(0.02, w - 2 * b);
  const innerD = Math.max(0.02, d - 2 * b);
  const innerH = Math.max(0.02, h - 2 * b);

  const shape = new THREE.Shape();
  const hw = innerW / 2;
  const hd = innerD / 2;
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return ensureTangents(geo);
}

function createBeveledCylinderGeometry(
  rTop: number,
  rBottom: number,
  h: number,
  bevelSize: number,
  isFillet: boolean
): THREE.BufferGeometry {
  const b = Math.min(bevelSize, Math.min(rTop, rBottom) * 0.4, h * 0.35);
  const halfH = h / 2;
  const pts: THREE.Vector2[] = [];
  pts.push(new THREE.Vector2(0, -halfH));

  if (isFillet) {
    const steps = 6;
    pts.push(new THREE.Vector2(Math.max(0.01, rBottom - b), -halfH));
    for (let i = 1; i <= steps; i++) {
      const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
      pts.push(
        new THREE.Vector2(
          Math.max(0.01, rBottom - b + Math.cos(a) * b),
          -halfH + b + Math.sin(a) * b
        )
      );
    }
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * (Math.PI / 2);
      pts.push(
        new THREE.Vector2(
          Math.max(0.01, rTop - b + Math.cos(a) * b),
          halfH - b + Math.sin(a) * b
        )
      );
    }
  } else {
    pts.push(new THREE.Vector2(Math.max(0.01, rBottom - b), -halfH));
    pts.push(new THREE.Vector2(rBottom, -halfH + b));
    pts.push(new THREE.Vector2(rTop, halfH - b));
    pts.push(new THREE.Vector2(Math.max(0.01, rTop - b), halfH));
  }

  pts.push(new THREE.Vector2(0, halfH));
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.computeVertexNormals();
  return ensureTangents(geo);
}

export function buildSolidGeometry(obj: CadObject, allObjects?: CadObject[]): THREE.BufferGeometry {
  const p = obj.params;
  const fillet = p.fillet ?? 0;
  const chamfer = p.chamfer ?? 0;

  if (obj.kind === 'box') {
    const w = Math.max(0.05, p.width ?? 2);
    const h = Math.max(0.05, p.height ?? 2);
    const d = Math.max(0.05, p.depth ?? 2);
    if (fillet > 0.005) {
      return createRoundedBoxGeometry(w, h, d, fillet, 4);
    }
    if (chamfer > 0.005) {
      return createRoundedBoxGeometry(w, h, d, chamfer, 1);
    }
    return new THREE.BoxGeometry(w, h, d);
  }

  if (obj.kind === 'sphere') {
    const r = Math.max(0.05, p.radius ?? 1);
    return new THREE.SphereGeometry(r, 36, 24);
  }

  if (obj.kind === 'cylinder') {
    const rt = Math.max(0.02, p.radiusTop ?? p.radius ?? 1);
    const rb = Math.max(0.02, p.radiusBottom ?? p.radius ?? 1);
    const h = Math.max(0.05, p.height ?? 2);
    if (fillet > 0.005) {
      return createBeveledCylinderGeometry(rt, rb, h, fillet, true);
    }
    if (chamfer > 0.005) {
      return createBeveledCylinderGeometry(rt, rb, h, chamfer, false);
    }
    return new THREE.CylinderGeometry(rt, rb, h, 40, 1);
  }

  if (obj.kind === 'cone') {
    const r = Math.max(0.05, p.radius ?? 1);
    const h = Math.max(0.05, p.height ?? 2);
    return new THREE.ConeGeometry(r, h, 40, 1);
  }

  if (obj.kind === 'torus') {
    const r = Math.max(0.1, p.radius ?? 1.2);
    const tube = Math.max(0.03, p.tube ?? 0.35);
    const geo = new THREE.TorusGeometry(r, tube, 24, 56);
    geo.rotateX(Math.PI / 2);
    return geo;
  }

  if (obj.kind === 'extrusion') {
    const pts = p.points ?? [
      { x: -1, z: -1 },
      { x: 1, z: -1 },
      { x: 1, z: 1 },
      { x: -1, z: 1 },
    ];
    const shape = new THREE.Shape();
    if (pts.length > 0) {
      shape.moveTo(pts[0].x, -pts[0].z);
      for (let i = 1; i < pts.length; i++) {
        shape.lineTo(pts[i].x, -pts[i].z);
      }
      shape.closePath();
    }

    const depth = Math.max(0.05, p.extrudeDepth ?? 1.5);
    const bevelAmt = fillet > 0.005 ? fillet : chamfer > 0.005 ? chamfer : 0;
    const bevelEnabled = bevelAmt > 0.005;

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled,
      bevelThickness: bevelEnabled ? Math.min(bevelAmt, depth * 0.35) : 0,
      bevelSize: bevelEnabled ? bevelAmt : 0,
      bevelSegments: fillet > 0.005 ? 4 : 1,
      curveSegments: 16,
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  if (obj.kind === 'csg' && p.csgData) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(p.csgData.positions), 3)
    );
    geo.setAttribute(
      'normal',
      new THREE.BufferAttribute(new Float32Array(p.csgData.normals), 3)
    );
    if (p.csgData.indices && p.csgData.indices.length > 0) {
      geo.setIndex(p.csgData.indices);
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

  if (obj.kind === 'prefab') {
    return buildMergedPrefabGeometry(obj);
  }

  if (isBimOrStructKind(obj.kind)) {
    return buildMergedBimGeometry(obj, allObjects && allObjects.length > 0 ? allObjects : [obj]);
  }

  return new THREE.BoxGeometry(1, 1, 1);
}

export function serializeGeometry(geo: THREE.BufferGeometry): SerializedMeshData {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (!nonIndexed.attributes.normal) {
    nonIndexed.computeVertexNormals();
  }
  const posAttr = nonIndexed.attributes.position;
  const normAttr = nonIndexed.attributes.normal;
  return {
    positions: Array.from(posAttr.array as Float32Array),
    normals: Array.from(normAttr.array as Float32Array),
  };
}

export function performBooleanOp(
  objA: CadObject,
  objB: CadObject,
  op: 'union' | 'subtract'
): { csgData: SerializedMeshData; position: { x: number; y: number; z: number } } {
  const geoA = buildSolidGeometry(objA);
  const geoB = buildSolidGeometry(objB);

  // Ensure UVs exist for three-bvh-csg Brush compatibility
  if (!geoA.attributes.uv) {
    const count = geoA.attributes.position.count;
    geoA.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (!geoB.attributes.uv) {
    const count = geoB.attributes.position.count;
    geoB.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  const brushA = new Brush(geoA);
  brushA.position.set(objA.position.x, objA.position.y, objA.position.z);
  brushA.rotation.set(objA.rotation.x, objA.rotation.y, objA.rotation.z);
  brushA.scale.set(objA.scale.x, objA.scale.y, objA.scale.z);
  brushA.updateMatrixWorld(true);

  const brushB = new Brush(geoB);
  brushB.position.set(objB.position.x, objB.position.y, objB.position.z);
  brushB.rotation.set(objB.rotation.x, objB.rotation.y, objB.rotation.z);
  brushB.scale.set(objB.scale.x, objB.scale.y, objB.scale.z);
  brushB.updateMatrixWorld(true);

  const evaluator = new Evaluator();
  const resultBrush = evaluator.evaluate(
    brushA,
    brushB,
    op === 'union' ? ADDITION : SUBTRACTION
  );

  const resGeo = resultBrush.geometry;
  if (!resGeo.attributes.position || resGeo.attributes.position.count === 0) {
    geoA.dispose();
    geoB.dispose();
    resGeo.dispose();
    throw new Error('Boolean operation produced an empty solid. Ensure the two solids overlap.');
  }
  resGeo.computeBoundingBox();
  const center = new THREE.Vector3();
  if (resGeo.boundingBox) {
    resGeo.boundingBox.getCenter(center);
    resGeo.translate(-center.x, -center.y, -center.z);
  }
  resGeo.computeVertexNormals();

  const csgData = serializeGeometry(resGeo);
  geoA.dispose();
  geoB.dispose();
  resGeo.dispose();

  return {
    csgData,
    position: { x: center.x, y: center.y, z: center.z },
  };
}

export function computeObjectMetrics(obj: CadObject): ObjectMetrics {
  if (!obj.is3D) {
    const pts = extract2DShapePoints(obj);
    let area = 0;
    if (obj.kind === 'circle') {
      const r = obj.params.radius ?? 1;
      area = Math.PI * r * r * Math.abs(obj.scale.x * obj.scale.z);
    } else if (pts.length >= 3) {
      let sum = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        sum += a.x * b.z - b.x * a.z;
      }
      area = Math.abs(sum) * 0.5 * Math.abs(obj.scale.x * obj.scale.z);
    }

    const allPts = obj.params.points ?? [{ x: 0, z: 0 }];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    if (obj.kind === 'circle' || obj.kind === 'arc' || obj.kind === 'polygon') {
      const c = allPts[0] ?? { x: 0, z: 0 };
      const r = obj.params.radius ?? 1;
      minX = c.x - r;
      maxX = c.x + r;
      minZ = c.z - r;
      maxZ = c.z + r;
    } else {
      for (const p of allPts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
    }
    if (!isFinite(minX)) {
      minX = 0;
      maxX = 0;
      minZ = 0;
      maxZ = 0;
    }

    const bxMin = {
      x: minX * obj.scale.x + obj.position.x,
      y: obj.position.y,
      z: minZ * obj.scale.z + obj.position.z,
    };
    const bxMax = {
      x: maxX * obj.scale.x + obj.position.x,
      y: obj.position.y,
      z: maxZ * obj.scale.z + obj.position.z,
    };

    return {
      area,
      volume: 0,
      triangles: 0,
      vertices: allPts.length,
      bboxMin: bxMin,
      bboxMax: bxMax,
      bboxSize: {
        x: Math.abs(bxMax.x - bxMin.x),
        y: 0,
        z: Math.abs(bxMax.z - bxMin.z),
      },
    };
  }

  const geo = buildSolidGeometry(obj);
  const mat = new THREE.Matrix4().compose(
    new THREE.Vector3(obj.position.x, obj.position.y, obj.position.z),
    new THREE.Quaternion().setFromEuler(
      new THREE.Euler(obj.rotation.x, obj.rotation.y, obj.rotation.z)
    ),
    new THREE.Vector3(obj.scale.x, obj.scale.y, obj.scale.z)
  );
  geo.applyMatrix4(mat);
  geo.computeBoundingBox();

  const pos = geo.attributes.position;
  const idx = geo.index;
  const triCount = idx ? idx.count / 3 : pos.count / 3;

  let area = 0;
  let volume = 0;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const crossVec = new THREE.Vector3();

  for (let i = 0; i < triCount; i++) {
    const i0 = idx ? idx.getX(i * 3) : i * 3;
    const i1 = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
    const i2 = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;

    vA.fromBufferAttribute(pos, i0);
    vB.fromBufferAttribute(pos, i1);
    vC.fromBufferAttribute(pos, i2);

    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab);
    area += cb.length() * 0.5;
    crossVec.crossVectors(vB, vC);
    volume += vA.dot(crossVec) / 6.0;
  }

  const bbox = geo.boundingBox ?? new THREE.Box3();
  const size = new THREE.Vector3();
  bbox.getSize(size);
  const vertCount = pos.count;
  geo.dispose();

  return {
    area: Math.abs(area),
    volume: Math.abs(volume),
    triangles: Math.round(triCount),
    vertices: vertCount,
    bboxMin: { x: bbox.min.x, y: bbox.min.y, z: bbox.min.z },
    bboxMax: { x: bbox.max.x, y: bbox.max.y, z: bbox.max.z },
    bboxSize: { x: size.x, y: size.y, z: size.z },
  };
}
