import { BuildingLevel, CadObject, InteriorRoomAnchor } from '../types/cad';

interface Rect2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function getWallSpan2D(wall: CadObject): {
  cx: number;
  cz: number;
  halfX: number;
  halfZ: number;
  orientation: 'horizontal' | 'vertical' | 'angled';
} {
  const w = (wall.params.width ?? 4) * Math.abs(wall.scale.x || 1);
  const t = (wall.params.thickness ?? wall.params.depth ?? 0.2) * Math.abs(wall.scale.z || 1);
  const ry = ((wall.rotation.y % Math.PI) + Math.PI) % Math.PI;
  const nearZero = ry < 0.22 || Math.abs(ry - Math.PI) < 0.22;
  const nearNinety = Math.abs(ry - Math.PI / 2) < 0.22;

  if (nearZero) {
    return {
      cx: wall.position.x,
      cz: wall.position.z,
      halfX: w * 0.5,
      halfZ: t * 0.5,
      orientation: 'horizontal',
    };
  }
  if (nearNinety) {
    return {
      cx: wall.position.x,
      cz: wall.position.z,
      halfX: t * 0.5,
      halfZ: w * 0.5,
      orientation: 'vertical',
    };
  }
  const cos = Math.abs(Math.cos(wall.rotation.y));
  const sin = Math.abs(Math.sin(wall.rotation.y));
  return {
    cx: wall.position.x,
    cz: wall.position.z,
    halfX: (w * cos + t * sin) * 0.5,
    halfZ: (w * sin + t * cos) * 0.5,
    orientation: 'angled',
  };
}

function pointNearWall(x: number, z: number, walls: CadObject[], pad = 0.55): boolean {
  for (const w of walls) {
    const s = getWallSpan2D(w);
    if (
      x >= s.cx - s.halfX - pad &&
      x <= s.cx + s.halfX + pad &&
      z >= s.cz - s.halfZ - pad &&
      z <= s.cz + s.halfZ + pad
    ) {
      return true;
    }
  }
  return false;
}

function nudgeClearOfWalls(x: number, z: number, walls: CadObject[], bounds?: Rect2D): { x: number; z: number } {
  if (!pointNearWall(x, z, walls, 0.48)) return { x, z };
  const offsets = [0.7, -0.7, 1.3, -1.3, 2.0, -2.0];
  for (const ox of offsets) {
    for (const oz of offsets) {
      const nx = x + ox;
      const nz = z + oz;
      if (bounds && (nx < bounds.minX + 0.5 || nx > bounds.maxX - 0.5 || nz < bounds.minZ + 0.5 || nz > bounds.maxZ - 0.5)) {
        continue;
      }
      if (!pointNearWall(nx, nz, walls, 0.45)) {
        return { x: nx, z: nz };
      }
    }
  }
  return { x, z };
}

function splitRectByPartitions(rect: Rect2D, walls: CadObject[]): Rect2D[] {
  let rects: Rect2D[] = [rect];

  // Vertical walls split along X
  const xSplits: number[] = [];
  const zSplits: number[] = [];

  for (const w of walls) {
    const s = getWallSpan2D(w);
    if (s.orientation === 'vertical') {
      const len = s.halfZ * 2;
      if (
        len >= 2.2 &&
        s.cx > rect.minX + 1.4 &&
        s.cx < rect.maxX - 1.4
      ) {
        xSplits.push(s.cx);
      }
    } else if (s.orientation === 'horizontal') {
      const len = s.halfX * 2;
      if (
        len >= 2.2 &&
        s.cz > rect.minZ + 1.4 &&
        s.cz < rect.maxZ - 1.4
      ) {
        zSplits.push(s.cz);
      }
    }
  }

  for (const sx of xSplits) {
    const next: Rect2D[] = [];
    for (const r of rects) {
      if (sx > r.minX + 1.35 && sx < r.maxX - 1.35) {
        next.push({ minX: r.minX, maxX: sx, minZ: r.minZ, maxZ: r.maxZ });
        next.push({ minX: sx, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ });
      } else {
        next.push(r);
      }
    }
    rects = next;
  }

  for (const sz of zSplits) {
    const next: Rect2D[] = [];
    for (const r of rects) {
      if (sz > r.minZ + 1.35 && sz < r.maxZ - 1.35) {
        next.push({ minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: sz });
        next.push({ minX: r.minX, maxX: r.maxX, minZ: sz, maxZ: r.maxZ });
      } else {
        next.push(r);
      }
    }
    rects = next;
  }

  return rects;
}

function inferRoomName(
  rect: Rect2D,
  levelObjects: CadObject[],
  index: number,
  levelName?: string
): string {
  const inside = levelObjects.filter(
    (o) =>
      o.position.x >= rect.minX - 0.3 &&
      o.position.x <= rect.maxX + 0.3 &&
      o.position.z >= rect.minZ - 0.3 &&
      o.position.z <= rect.maxZ + 0.3
  );

  const hasSofa = inside.some((o) => o.kind === 'furn_sofa');
  const hasKitchen = inside.some((o) => o.kind === 'furn_kitchen');
  const hasBed = inside.some((o) => o.kind === 'furn_bed');
  const hasBath = inside.some((o) => o.kind === 'furn_bath');
  const hasDining = inside.some((o) => o.kind === 'furn_dining');
  const textNote = inside.find((o) => o.kind === 'text' && o.params.textContent);

  let base = `Room ${index + 1}`;
  if (textNote?.params.textContent) {
    base = textNote.params.textContent.trim();
  } else if (hasSofa && hasKitchen) {
    base = 'Living & Kitchen';
  } else if (hasSofa) {
    base = 'Living Room';
  } else if (hasKitchen) {
    base = 'Kitchen & Dining';
  } else if (hasBed) {
    base = 'Bedroom';
  } else if (hasBath) {
    base = 'Bathroom';
  } else if (hasDining) {
    base = 'Dining Room';
  } else if (index === 0) {
    base = 'Main Interior';
  }

  return levelName ? `${base} (${levelName})` : base;
}

export function detectInteriorRooms(
  objects: CadObject[],
  levels: BuildingLevel[],
  selectedIds: string[],
  activeLevelElevation: number
): InteriorRoomAnchor[] {
  const rooms: InteriorRoomAnchor[] = [];
  const visibleObjects = objects.filter((o) => o.visible);

  const levelList: { id?: string; name?: string; elevation: number }[] =
    levels.length > 0
      ? levels
          .filter((l) => l.visible)
          .map((l) => ({ id: l.id, name: l.name, elevation: l.elevation }))
      : [{ id: undefined, name: undefined, elevation: activeLevelElevation }];

  const selectedObj = visibleObjects.find((o) => o.id === selectedIds[0]);

  for (const lvl of levelList) {
    const lvlObjs = visibleObjects.filter((o) => {
      if (lvl.id && o.levelId) return o.levelId === lvl.id;
      return Math.abs(o.position.y - lvl.elevation) <= 2.8;
    });

    const walls = lvlObjs.filter((o) => o.kind === 'bim_wall');
    const slabs = lvlObjs.filter((o) => o.kind === 'bim_slab');
    const furniture = lvlObjs.filter((o) => o.kind.startsWith('furn_') && o.kind !== 'furn_car');
    const structuralFootprint = [...walls, ...slabs, ...furniture];

    if (structuralFootprint.length === 0) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const o of structuralFootprint) {
      if (o.kind === 'bim_slab') {
        const w = (o.params.width ?? 6) * Math.abs(o.scale.x || 1);
        const d = (o.params.depth ?? 6) * Math.abs(o.scale.z || 1);
        minX = Math.min(minX, o.position.x - w * 0.5);
        maxX = Math.max(maxX, o.position.x + w * 0.5);
        minZ = Math.min(minZ, o.position.z - d * 0.5);
        maxZ = Math.max(maxZ, o.position.z + d * 0.5);
      } else if (o.kind === 'bim_wall') {
        const s = getWallSpan2D(o);
        minX = Math.min(minX, s.cx - s.halfX);
        maxX = Math.max(maxX, s.cx + s.halfX);
        minZ = Math.min(minZ, s.cz - s.halfZ);
        maxZ = Math.max(maxZ, s.cz + s.halfZ);
      } else {
        minX = Math.min(minX, o.position.x - 1.5);
        maxX = Math.max(maxX, o.position.x + 1.5);
        minZ = Math.min(minZ, o.position.z - 1.5);
        maxZ = Math.max(maxZ, o.position.z + 1.5);
      }
    }

    if (!Number.isFinite(minX) || maxX - minX < 1.2 || maxZ - minZ < 1.2) continue;

    const footprint: Rect2D = { minX, maxX, minZ, maxZ };
    const subRects = splitRectByPartitions(footprint, walls);
    const eyeY = lvl.elevation + 1.7;

    subRects.forEach((r, idx) => {
      const rawCx = (r.minX + r.maxX) * 0.5;
      const rawCz = (r.minZ + r.maxZ) * 0.5;
      const clear = nudgeClearOfWalls(rawCx, rawCz, walls, r);
      rooms.push({
        id: `room-${lvl.id ?? 'base'}-${idx}`,
        name: inferRoomName(
          r,
          lvlObjs,
          idx,
          levelList.length > 1 ? lvl.name : undefined
        ),
        levelId: lvl.id,
        center: {
          x: Number(clear.x.toFixed(2)),
          y: Number(eyeY.toFixed(2)),
          z: Number(clear.z.toFixed(2)),
        },
        bounds: r,
      });
    });
  }

  // If the user has an object selected, prioritize the room containing it or offer its cleared center
  if (selectedObj) {
    const containingRoomIdx = rooms.findIndex(
      (r) =>
        r.bounds &&
        selectedObj.position.x >= r.bounds.minX - 0.3 &&
        selectedObj.position.x <= r.bounds.maxX + 0.3 &&
        selectedObj.position.z >= r.bounds.minZ - 0.3 &&
        selectedObj.position.z <= r.bounds.maxZ + 0.3 &&
        (!r.levelId || !selectedObj.levelId || r.levelId === selectedObj.levelId)
    );

    if (containingRoomIdx > 0) {
      const [matched] = rooms.splice(containingRoomIdx, 1);
      rooms.unshift({
        ...matched,
        name: `${matched.name} · Selected`,
      });
    } else if (containingRoomIdx === -1) {
      const walls = visibleObjects.filter((o) => o.kind === 'bim_wall');
      const baseElev =
        levels.find((l) => l.id === selectedObj.levelId)?.elevation ??
        activeLevelElevation;
      const clear = nudgeClearOfWalls(selectedObj.position.x, selectedObj.position.z, walls);
      rooms.unshift({
        id: `selected-${selectedObj.id}`,
        name: `Center: ${selectedObj.name}`,
        levelId: selectedObj.levelId,
        center: {
          x: Number(clear.x.toFixed(2)),
          y: Number((baseElev + 1.7).toFixed(2)),
          z: Number(clear.z.toFixed(2)),
        },
      });
    }
  }

  // Fallback anchor when workspace only contains solids or 2D sketches
  if (rooms.length === 0) {
    const solids = visibleObjects.filter((o) => o.is3D);
    let cx = 0;
    let cz = 0;
    if (solids.length > 0) {
      cx = solids.reduce((s, o) => s + o.position.x, 0) / solids.length;
      cz = solids.reduce((s, o) => s + o.position.z, 0) / solids.length;
    }
    rooms.push({
      id: 'room-scene-center',
      name: 'Scene Center (1.7m)',
      center: {
        x: Number(cx.toFixed(2)),
        y: Number((activeLevelElevation + 1.7).toFixed(2)),
        z: Number(cz.toFixed(2)),
      },
    });
  }

  return rooms;
}
