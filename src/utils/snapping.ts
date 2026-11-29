import { CadObject, SnapPoint, SnapSettings, Vec2 } from '../types/cad';

export function collectObjectSnapPoints(objects: CadObject[]): SnapPoint[] {
  const snaps: SnapPoint[] = [];

  for (const obj of objects) {
    if (!obj.visible) continue;

    if (!obj.is3D) {
      const p = obj.params;
      const ox = obj.position.x;
      const oz = obj.position.z;

      if (obj.kind === 'rectangle' && p.points && p.points.length >= 2) {
        const [a, b] = p.points;
        const corners: Vec2[] = [
          { x: a.x + ox, z: a.z + oz },
          { x: b.x + ox, z: a.z + oz },
          { x: b.x + ox, z: b.z + oz },
          { x: a.x + ox, z: b.z + oz },
        ];
        for (let i = 0; i < corners.length; i++) {
          const c1 = corners[i];
          const c2 = corners[(i + 1) % corners.length];
          snaps.push({ point: c1, kind: 'endpoint' });
          snaps.push({
            point: { x: (c1.x + c2.x) / 2, z: (c1.z + c2.z) / 2 },
            kind: 'midpoint',
          });
        }
        snaps.push({
          point: { x: (a.x + b.x) / 2 + ox, z: (a.z + b.z) / 2 + oz },
          kind: 'center',
        });
      } else if (obj.kind === 'circle' || obj.kind === 'arc' || obj.kind === 'polygon') {
        const c = p.points?.[0] ?? { x: 0, z: 0 };
        const cx = c.x + ox;
        const cz = c.z + oz;
        const r = p.radius ?? 1;
        snaps.push({ point: { x: cx, z: cz }, kind: 'center' });
        if (obj.kind === 'circle') {
          snaps.push({ point: { x: cx + r, z: cz }, kind: 'endpoint' });
          snaps.push({ point: { x: cx - r, z: cz }, kind: 'endpoint' });
          snaps.push({ point: { x: cx, z: cz + r }, kind: 'endpoint' });
          snaps.push({ point: { x: cx, z: cz - r }, kind: 'endpoint' });
        }
      } else if (p.points && p.points.length > 0) {
        for (let i = 0; i < p.points.length; i++) {
          const pt = { x: p.points[i].x + ox, z: p.points[i].z + oz };
          snaps.push({ point: pt, kind: 'endpoint' });
          if (i < p.points.length - 1 || p.closed) {
            const next = p.points[(i + 1) % p.points.length];
            snaps.push({
              point: {
                x: (pt.x + next.x + ox) / 2,
                z: (pt.z + next.z + oz) / 2,
              },
              kind: 'midpoint',
            });
          }
        }
      }
    } else {
      // Center of 3D objects projected onto XZ
      snaps.push({
        point: { x: obj.position.x, z: obj.position.z },
        kind: 'center',
      });
    }
  }

  return snaps;
}

export function resolveCursorPoint(
  raw: Vec2,
  anchor: Vec2 | null,
  snapSettings: SnapSettings,
  objects: CadObject[],
  snapThreshold = 0.45
): { point: Vec2; snapped: SnapPoint | null; polarAngleDeg: number | null } {
  let pt: Vec2 = { ...raw };
  let polarAngleDeg: number | null = null;

  // 1. Object Snap check first (highest priority)
  if (snapSettings.objectSnap) {
    const candidates = collectObjectSnapPoints(objects);
    let best: SnapPoint | null = null;
    let bestDist = snapThreshold;
    for (const c of candidates) {
      const d = Math.hypot(c.point.x - raw.x, c.point.z - raw.z);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    if (best) {
      return { point: { ...best.point }, snapped: best, polarAngleDeg: null };
    }
  }

  // 2. Ortho Lock (90 deg) relative to anchor
  if (anchor && snapSettings.ortho) {
    const dx = pt.x - anchor.x;
    const dz = pt.z - anchor.z;
    if (Math.abs(dx) >= Math.abs(dz)) {
      pt = { x: pt.x, z: anchor.z };
      polarAngleDeg = dx >= 0 ? 0 : 180;
    } else {
      pt = { x: anchor.x, z: pt.z };
      polarAngleDeg = dz >= 0 ? 90 : 270;
    }
  } else if (anchor && snapSettings.polar) {
    // 3. Polar Tracking (45-deg increments within 6 degrees)
    const dx = pt.x - anchor.x;
    const dz = pt.z - anchor.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.05) {
      const angle = Math.atan2(dz, dx);
      const step = Math.PI / 4; // 45 degrees
      const nearest = Math.round(angle / step) * step;
      const diff = Math.abs(angle - nearest);
      if (diff < (6 * Math.PI) / 180) {
        pt = {
          x: anchor.x + Math.cos(nearest) * dist,
          z: anchor.z + Math.sin(nearest) * dist,
        };
        polarAngleDeg = Math.round((nearest * 180) / Math.PI);
      }
    }
  }

  // 4. Grid Snap
  if (snapSettings.gridSnap) {
    const step = Math.max(0.1, snapSettings.gridStep);
    pt = {
      x: Math.round(pt.x / step) * step,
      z: Math.round(pt.z / step) * step,
    };
    return {
      point: pt,
      snapped: { point: pt, kind: 'grid' },
      polarAngleDeg,
    };
  }

  return { point: pt, snapped: null, polarAngleDeg };
}
