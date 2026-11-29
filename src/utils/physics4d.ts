import * as THREE from 'three';
import { CadObject, Keyframe4D, Vec3 } from '../types/cad';
import { computeObjectMetrics } from './geometry';

const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();
const _euler = new THREE.Euler();

export const TIMELINE_DURATION_SEC = 30.0;

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function computeAssemblyCenter(objects: CadObject[]): Vec3 {
  const solids = objects.filter((o) => o.is3D && o.visible);
  if (solids.length === 0) return { x: 0, y: 0.5, z: 0 };
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const o of solids) {
    sx += o.position.x;
    sy += o.position.y;
    sz += o.position.z;
  }
  return {
    x: sx / solids.length,
    y: sy / solids.length,
    z: sz / solids.length,
  };
}

export function computeExplodeDelta(
  obj: CadObject,
  center: Vec3,
  factor: number,
  indexHint = 0
): Vec3 {
  if (factor <= 0.0001 || !obj.is3D) {
    return { x: 0, y: 0, z: 0 };
  }
  const dx = obj.position.x - center.x;
  const dy = obj.position.y - center.y;
  const dz = obj.position.z - center.z;
  const distXZ = Math.hypot(dx, dz);

  // Radial outward expansion + vertical lift proportional to height layer
  const angle = distXZ > 0.05 ? Math.atan2(dz, dx) : indexHint * 1.15;
  const radialPush = (distXZ * 1.15 + (distXZ < 0.05 ? 0 : 1.1)) * factor;
  const verticalPush = Math.max(0, dy + 0.35) * 1.35 * factor + (dy > 0.1 ? 0.55 * factor : 0);

  return {
    x: Math.cos(angle) * radialPush,
    y: verticalPush,
    z: Math.sin(angle) * radialPush,
  };
}

export function evaluateObject4DTransform(
  obj: CadObject,
  time: number,
  explodeFactor: number,
  assemblyCenter: Vec3,
  indexHint: number,
  outPos: THREE.Vector3,
  outEuler: THREE.Euler,
  outScale: THREE.Vector3
): void {
  const keys = obj.keyframes;
  if (!keys || keys.length === 0) {
    outPos.set(obj.position.x, obj.position.y, obj.position.z);
    outEuler.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
    outScale.set(obj.scale.x, obj.scale.y, obj.scale.z);
  } else if (keys.length === 1) {
    const k = keys[0];
    outPos.set(k.position.x, k.position.y, k.position.z);
    outEuler.set(k.rotation.x, k.rotation.y, k.rotation.z);
    outScale.set(k.scale.x, k.scale.y, k.scale.z);
  } else {
    // Keys assumed sorted by time; handle safely even if unsorted
    const sorted = keys;
    if (time <= sorted[0].time) {
      const k = sorted[0];
      outPos.set(k.position.x, k.position.y, k.position.z);
      outEuler.set(k.rotation.x, k.rotation.y, k.rotation.z);
      outScale.set(k.scale.x, k.scale.y, k.scale.z);
    } else if (time >= sorted[sorted.length - 1].time) {
      const k = sorted[sorted.length - 1];
      outPos.set(k.position.x, k.position.y, k.position.z);
      outEuler.set(k.rotation.x, k.rotation.y, k.rotation.z);
      outScale.set(k.scale.x, k.scale.y, k.scale.z);
    } else {
      let a: Keyframe4D = sorted[0];
      let b: Keyframe4D = sorted[1];
      for (let i = 0; i < sorted.length - 1; i++) {
        if (time >= sorted[i].time && time <= sorted[i + 1].time) {
          a = sorted[i];
          b = sorted[i + 1];
          break;
        }
      }
      const span = Math.max(0.0001, b.time - a.time);
      const u = smoothstep01((time - a.time) / span);

      outPos.set(
        a.position.x + (b.position.x - a.position.x) * u,
        a.position.y + (b.position.y - a.position.y) * u,
        a.position.z + (b.position.z - a.position.z) * u
      );
      outScale.set(
        a.scale.x + (b.scale.x - a.scale.x) * u,
        a.scale.y + (b.scale.y - a.scale.y) * u,
        a.scale.z + (b.scale.z - a.scale.z) * u
      );

      _euler.set(a.rotation.x, a.rotation.y, a.rotation.z);
      _qa.setFromEuler(_euler);
      _euler.set(b.rotation.x, b.rotation.y, b.rotation.z);
      _qb.setFromEuler(_euler);
      _qOut.slerpQuaternions(_qa, _qb, u);
      outEuler.setFromQuaternion(_qOut);
    }
  }

  if (explodeFactor > 0.0001 && obj.is3D) {
    const exp = computeExplodeDelta(obj, assemblyCenter, explodeFactor, indexHint);
    outPos.x += exp.x;
    outPos.y += exp.y;
    outPos.z += exp.z;
  }
}

export function buildAutoExplodeKeyframes(objects: CadObject[]): CadObject[] {
  const center = computeAssemblyCenter(objects);
  let idx = 0;
  return objects.map((obj) => {
    if (!obj.is3D) return obj;
    const myIdx = idx++;
    const exp = computeExplodeDelta(obj, center, 1.0, myIdx);
    const rotSpin = (myIdx % 2 === 0 ? 1 : -1) * Math.PI * 0.6;
    const kf0: Keyframe4D = {
      time: 0,
      position: { ...obj.position },
      rotation: { ...obj.rotation },
      scale: { ...obj.scale },
    };
    const kfMid: Keyframe4D = {
      time: 3.0,
      position: {
        x: Number((obj.position.x + exp.x).toFixed(3)),
        y: Number((obj.position.y + exp.y).toFixed(3)),
        z: Number((obj.position.z + exp.z).toFixed(3)),
      },
      rotation: {
        x: obj.rotation.x,
        y: Number((obj.rotation.y + rotSpin).toFixed(4)),
        z: obj.rotation.z,
      },
      scale: { ...obj.scale },
    };
    const kfEnd: Keyframe4D = {
      time: 6.0,
      position: { ...obj.position },
      rotation: {
        x: obj.rotation.x,
        y: Number((obj.rotation.y + Math.PI * 2).toFixed(4)),
        z: obj.rotation.z,
      },
      scale: { ...obj.scale },
    };
    return {
      ...obj,
      keyframes: [kf0, kfMid, kfEnd],
    };
  });
}

export interface PhysicsBody4D {
  id: string;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  angVel: THREE.Vector3;
  scale: THREE.Vector3;
  halfW: number;
  halfH: number;
  halfD: number;
  bottomOffset: number; // pos.y + bottomOffset = bottom Y in world space
  topOffset: number; // pos.y + topOffset = top Y in world space
  mass: number;
  restitution: number;
  isStatic: boolean;
}

export class PhysicsWorld4D {
  public bodies: PhysicsBody4D[] = [];
  private bodyMap = new Map<string, PhysicsBody4D>();

  public initFromObjects(objects: CadObject[], initialLift = 0): void {
    this.bodies = [];
    this.bodyMap.clear();

    for (const obj of objects) {
      if (!obj.is3D || !obj.visible) continue;

      let halfW = 0.5;
      let halfH = 0.5;
      let halfD = 0.5;
      let bottomOffset = -0.5;
      let topOffset = 0.5;
      let mass = 4.0;

      if (obj.kind === 'prefab') {
        const isGroundPad =
          obj.params.prefabKind === 'foundation_slab' ||
          obj.params.prefabKind === 'tiled_patio' ||
          obj.params.prefabKind === 'paver_path' ||
          obj.params.prefabKind === 'grass_lawn' ||
          obj.params.prefabKind === 'swimming_pool' ||
          obj.params.prefabKind === 'garden_pond';
        halfW = 1.2 * obj.scale.x;
        halfH = (isGroundPad ? 0.12 : 1.0) * obj.scale.y;
        halfD = 1.2 * obj.scale.z;
        bottomOffset = 0;
        topOffset = halfH * 2;
        mass = isGroundPad ? 120 : 12;
      } else {
        const metrics = computeObjectMetrics(obj);
        halfW = Math.max(0.12, metrics.bboxSize.x * 0.5);
        halfH = Math.max(0.1, metrics.bboxSize.y * 0.5);
        halfD = Math.max(0.12, metrics.bboxSize.z * 0.5);
        bottomOffset = metrics.bboxMin.y - obj.position.y;
        topOffset = metrics.bboxMax.y - obj.position.y;
        mass = Math.max(0.8, metrics.volume * 7.8);
      }

      const restitution =
        obj.materialPreset === 'polymer' || obj.materialPreset === 'car_paint'
          ? 0.58
          : obj.materialPreset === 'copper' ||
            obj.materialPreset === 'steel' ||
            obj.materialPreset === 'aluminum' ||
            obj.materialPreset === 'titanium' ||
            obj.materialPreset === 'chrome'
          ? 0.42
          : 0.3;

      // Drop lifted non-ground parts slightly if initialLift > 0 so ground physics is immediately lively
      const isFlatBase = obj.position.y + bottomOffset <= 0.04 && halfH < 0.45 && halfW > 1.8;
      const startY = obj.position.y + (initialLift > 0 && !isFlatBase ? initialLift : 0);

      const body: PhysicsBody4D = {
        id: obj.id,
        pos: new THREE.Vector3(obj.position.x, startY, obj.position.z),
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * (initialLift > 0 && !isFlatBase ? 0.35 : 0),
          0,
          (Math.random() - 0.5) * (initialLift > 0 && !isFlatBase ? 0.35 : 0)
        ),
        rot: new THREE.Euler(obj.rotation.x, obj.rotation.y, obj.rotation.z),
        angVel: new THREE.Vector3(0, 0, 0),
        scale: new THREE.Vector3(obj.scale.x, obj.scale.y, obj.scale.z),
        halfW,
        halfH,
        halfD,
        bottomOffset,
        topOffset,
        mass,
        restitution,
        isStatic: Boolean(obj.locked),
      };
      this.bodies.push(body);
      this.bodyMap.set(obj.id, body);
    }
  }

  public getBody(id: string): PhysicsBody4D | undefined {
    return this.bodyMap.get(id);
  }

  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 0.033);
    if (dt <= 0) return;

    const substeps = 2;
    const h = dt / substeps;
    const gravity = -9.81;

    for (let s = 0; s < substeps; s++) {
      // 1. Integrate gravity & velocities
      for (const b of this.bodies) {
        if (b.isStatic) continue;
        b.vel.y += gravity * h;
        b.pos.x += b.vel.x * h;
        b.pos.y += b.vel.y * h;
        b.pos.z += b.vel.z * h;

        b.rot.x += b.angVel.x * h;
        b.rot.y += b.angVel.y * h;
        b.rot.z += b.angVel.z * h;

        // Air damping
        const airDamp = Math.exp(-0.18 * h);
        b.vel.multiplyScalar(airDamp);
        b.angVel.multiplyScalar(Math.exp(-1.4 * h));
      }

      // 2. Pairwise 3D AABB collision & stacking support
      for (let i = 0; i < this.bodies.length; i++) {
        const a = this.bodies[i];
        for (let j = i + 1; j < this.bodies.length; j++) {
          const b = this.bodies[j];
          if (a.isStatic && b.isStatic) continue;

          const overlapX = a.halfW + b.halfW - Math.abs(a.pos.x - b.pos.x);
          if (overlapX <= 0) continue;
          const overlapZ = a.halfD + b.halfD - Math.abs(a.pos.z - b.pos.z);
          if (overlapZ <= 0) continue;

          const aMinY = a.pos.y + a.bottomOffset;
          const aMaxY = a.pos.y + a.topOffset;
          const bMinY = b.pos.y + b.bottomOffset;
          const bMaxY = b.pos.y + b.topOffset;
          const overlapY = Math.min(aMaxY, bMaxY) - Math.max(aMinY, bMinY);
          if (overlapY <= 0) continue;

          // Resolve along minimum penetration axis
          const invMassA = a.isStatic ? 0 : 1 / a.mass;
          const invMassB = b.isStatic ? 0 : 1 / b.mass;
          const totalInv = invMassA + invMassB;
          if (totalInv <= 0) continue;

          const e = Math.min(a.restitution, b.restitution);

          if (overlapY <= overlapX && overlapY <= overlapZ) {
            const sign = a.pos.y + (a.bottomOffset + a.topOffset) * 0.5 >=
              b.pos.y + (b.bottomOffset + b.topOffset) * 0.5
              ? 1
              : -1;
            const corr = overlapY;
            a.pos.y += sign * corr * (invMassA / totalInv);
            b.pos.y -= sign * corr * (invMassB / totalInv);

            const relVy = a.vel.y - b.vel.y;
            if (relVy * sign < 0) {
              const jImp = (-(1 + e) * relVy) / totalInv;
              a.vel.y += jImp * invMassA;
              b.vel.y -= jImp * invMassB;
              // Surface friction
              a.vel.x *= 0.92;
              a.vel.z *= 0.92;
              b.vel.x *= 0.92;
              b.vel.z *= 0.92;
              if (Math.abs(a.vel.y) < 0.08 && sign > 0) a.vel.y = 0;
              if (Math.abs(b.vel.y) < 0.08 && sign < 0) b.vel.y = 0;
            }
          } else if (overlapX <= overlapZ) {
            const sign = a.pos.x >= b.pos.x ? 1 : -1;
            a.pos.x += sign * overlapX * (invMassA / totalInv);
            b.pos.x -= sign * overlapX * (invMassB / totalInv);
            const relVx = a.vel.x - b.vel.x;
            if (relVx * sign < 0) {
              const jImp = (-(1 + e) * relVx) / totalInv;
              a.vel.x += jImp * invMassA;
              b.vel.x -= jImp * invMassB;
              a.angVel.z -= sign * 0.4 * invMassA;
              b.angVel.z += sign * 0.4 * invMassB;
            }
          } else {
            const sign = a.pos.z >= b.pos.z ? 1 : -1;
            a.pos.z += sign * overlapZ * (invMassA / totalInv);
            b.pos.z -= sign * overlapZ * (invMassB / totalInv);
            const relVz = a.vel.z - b.vel.z;
            if (relVz * sign < 0) {
              const jImp = (-(1 + e) * relVz) / totalInv;
              a.vel.z += jImp * invMassA;
              b.vel.z -= jImp * invMassB;
              a.angVel.x += sign * 0.4 * invMassA;
              b.angVel.x -= sign * 0.4 * invMassB;
            }
          }
        }
      }

      // 3. Ground Plane Collision (y = 0)
      for (const b of this.bodies) {
        if (b.isStatic) continue;
        const worldBottom = b.pos.y + b.bottomOffset;
        if (worldBottom < 0) {
          b.pos.y = -b.bottomOffset;
          if (b.vel.y < 0) {
            const impactSpeed = -b.vel.y;
            if (impactSpeed > 0.35) {
              b.vel.y = impactSpeed * b.restitution;
              b.angVel.x += (Math.random() - 0.5) * impactSpeed * 0.12;
              b.angVel.z += (Math.random() - 0.5) * impactSpeed * 0.12;
            } else {
              b.vel.y = 0;
            }
          }
          // Floor Coulomb friction
          b.vel.x *= 0.86;
          b.vel.z *= 0.86;
          b.angVel.multiplyScalar(0.84);
          if (Math.hypot(b.vel.x, b.vel.z) < 0.015) {
            b.vel.x = 0;
            b.vel.z = 0;
          }
        }
      }
    }
  }
}
