import * as THREE from 'three';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { CadLayer, CadObject, CadProjectFile } from '../types/cad';
import { build2DCirclePoints, build2DPolygonPoints, buildSolidGeometry } from './geometry';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildExportGroup(objects: CadObject[], layers: CadLayer[]): THREE.Group {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const group = new THREE.Group();

  for (const obj of objects) {
    if (!obj.is3D || !obj.visible) continue;
    const layer = layerMap.get(obj.layerId);
    if (layer && !layer.visible) continue;

    const geo = buildSolidGeometry(obj);
    const mat = new THREE.MeshStandardMaterial({
      color: obj.color || layer?.color || '#94a3b8',
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = obj.name;
    mesh.position.set(obj.position.x, obj.position.y, obj.position.z);
    mesh.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
    mesh.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
    mesh.updateMatrixWorld(true);
    group.add(mesh);
  }

  return group;
}

export function exportSceneToSTL(objects: CadObject[], layers: CadLayer[]) {
  const group = buildExportGroup(objects, layers);
  if (group.children.length === 0) {
    throw new Error('No visible 3D solids to export as STL.');
  }
  const exporter = new STLExporter();
  const buffer = exporter.parse(group, { binary: true }) as DataView;
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  );
  const blob = new Blob([arrayBuffer as ArrayBuffer], { type: 'application/octet-stream' });
  triggerDownload(blob, `helixcad-model-${Date.now()}.stl`);

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  });
}

export function exportSceneToOBJ(objects: CadObject[], layers: CadLayer[]) {
  const group = buildExportGroup(objects, layers);
  if (group.children.length === 0) {
    throw new Error('No visible 3D solids to export as OBJ.');
  }
  const exporter = new OBJExporter();
  const objText = exporter.parse(group);
  const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `helixcad-model-${Date.now()}.obj`);

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  });
}

export function export2DToSVG(objects: CadObject[], layers: CadLayer[]) {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const visible2D = objects.filter((o) => {
    if (o.is3D || !o.visible) return false;
    const layer = layerMap.get(o.layerId);
    return layer ? layer.visible : true;
  });

  if (visible2D.length === 0) {
    throw new Error('No visible 2D drafting entities to export as SVG.');
  }

  const scale = 40; // 1 CAD unit = 40 SVG px
  let minX = -10;
  let maxX = 10;
  let minZ = -10;
  let maxZ = 10;

  for (const o of visible2D) {
    const ox = o.position.x;
    const oz = o.position.z;
    for (const p of o.params.points ?? []) {
      minX = Math.min(minX, p.x + ox - 2);
      maxX = Math.max(maxX, p.x + ox + 2);
      minZ = Math.min(minZ, p.z + oz - 2);
      maxZ = Math.max(maxZ, p.z + oz + 2);
    }
  }

  const width = (maxX - minX) * scale;
  const height = (maxZ - minZ) * scale;
  const toSvgX = (x: number) => ((x - minX) * scale).toFixed(2);
  const toSvgY = (z: number) => ((z - minZ) * scale).toFixed(2);

  const elements: string[] = [];

  for (const o of visible2D) {
    const layer = layerMap.get(o.layerId);
    const stroke = o.color || layer?.color || '#06b6d4';
    const sw = layer?.lineWeight ?? 1.5;
    const ox = o.position.x;
    const oz = o.position.z;
    const pts = o.params.points ?? [];

    if (o.kind === 'line' && pts.length >= 2) {
      elements.push(
        `<line x1="${toSvgX(pts[0].x + ox)}" y1="${toSvgY(pts[0].z + oz)}" x2="${toSvgX(pts[1].x + ox)}" y2="${toSvgY(pts[1].z + oz)}" stroke="${stroke}" stroke-width="${sw}" fill="none" />`
      );
    } else if (o.kind === 'rectangle' && pts.length >= 2) {
      const x1 = Math.min(pts[0].x, pts[1].x) + ox;
      const z1 = Math.min(pts[0].z, pts[1].z) + oz;
      const w = Math.abs(pts[1].x - pts[0].x) * scale;
      const h = Math.abs(pts[1].z - pts[0].z) * scale;
      elements.push(
        `<rect x="${toSvgX(x1)}" y="${toSvgY(z1)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" stroke="${stroke}" stroke-width="${sw}" fill="${o.params.hatched ? stroke + '22' : 'none'}" />`
      );
    } else if (o.kind === 'circle') {
      const c = pts[0] ?? { x: 0, z: 0 };
      const r = (o.params.radius ?? 1) * scale;
      elements.push(
        `<circle cx="${toSvgX(c.x + ox)}" cy="${toSvgY(c.z + oz)}" r="${r.toFixed(2)}" stroke="${stroke}" stroke-width="${sw}" fill="${o.params.hatched ? stroke + '22' : 'none'}" />`
      );
    } else if (o.kind === 'polygon') {
      const c = pts[0] ?? { x: 0, z: 0 };
      const polyPts = build2DPolygonPoints(
        { x: c.x + ox, z: c.z + oz },
        o.params.radius ?? 1,
        o.params.sides ?? 6
      );
      const attr = polyPts.map((p) => `${toSvgX(p.x)},${toSvgY(p.z)}`).join(' ');
      elements.push(
        `<polygon points="${attr}" stroke="${stroke}" stroke-width="${sw}" fill="${o.params.hatched ? stroke + '22' : 'none'}" />`
      );
    } else if (o.kind === 'arc') {
      const c = pts[0] ?? { x: 0, z: 0 };
      const r = o.params.radius ?? 1;
      const sa = o.params.startAngle ?? 0;
      const ea = o.params.endAngle ?? Math.PI;
      let sweep = ea - sa;
      if (sweep <= 0) sweep += Math.PI * 2;
      const arcPts: { x: number; z: number }[] = [];
      const steps = 32;
      for (let i = 0; i <= steps; i++) {
        const a = sa + (i / steps) * sweep;
        arcPts.push({
          x: c.x + ox + Math.cos(a) * r,
          z: c.z + oz + Math.sin(a) * r,
        });
      }
      if (arcPts.length >= 2) {
        const d = arcPts
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toSvgX(p.x)} ${toSvgY(p.z)}`)
          .join(' ');
        elements.push(`<path d="${d}" stroke="${stroke}" stroke-width="${sw}" fill="none" />`);
      }
    } else if ((o.kind === 'polyline' || o.kind === 'spline') && pts.length >= 2) {
      const d =
        pts
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toSvgX(p.x + ox)} ${toSvgY(p.z + oz)}`
          )
          .join(' ') + (o.params.closed ? ' Z' : '');
      elements.push(
        `<path d="${d}" stroke="${stroke}" stroke-width="${sw}" fill="${o.params.hatched && o.params.closed ? stroke + '22' : 'none'}" />`
      );
    } else if (o.kind === 'dimension_linear' && pts.length >= 2) {
      const p1 = { x: pts[0].x + ox, z: pts[0].z + oz };
      const p2 = { x: pts[1].x + ox, z: pts[1].z + oz };
      const dist = Math.hypot(p2.x - p1.x, p2.z - p1.z);
      const midX = (p1.x + p2.x) / 2;
      const midZ = (p1.z + p2.z) / 2;
      elements.push(
        `<line x1="${toSvgX(p1.x)}" y1="${toSvgY(p1.z)}" x2="${toSvgX(p2.x)}" y2="${toSvgY(p2.z)}" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="4 2" />`
      );
      elements.push(
        `<text x="${toSvgX(midX)}" y="${toSvgY(midZ)}" fill="#38bdf8" font-family="monospace" font-size="12" text-anchor="middle">${dist.toFixed(2)} m</text>`
      );
    } else if (o.kind === 'dimension_radial' && pts.length >= 1) {
      const c = { x: pts[0].x + ox, z: pts[0].z + oz };
      const r = o.params.radius ?? 1;
      elements.push(
        `<line x1="${toSvgX(c.x)}" y1="${toSvgY(c.z)}" x2="${toSvgX(c.x + r)}" y2="${toSvgY(c.z)}" stroke="#38bdf8" stroke-width="1.2" />`
      );
      elements.push(
        `<text x="${toSvgX(c.x + r * 0.6)}" y="${toSvgY(c.z - 0.2)}" fill="#38bdf8" font-family="monospace" font-size="12">R ${r.toFixed(2)} m</text>`
      );
    } else if (o.kind === 'text' && pts.length >= 1) {
      const p = pts[0];
      elements.push(
        `<text x="${toSvgX(p.x + ox)}" y="${toSvgY(p.z + oz)}" fill="${stroke}" font-family="sans-serif" font-size="14">${(o.params.textContent || 'Note').replace(/[<>&]/g, '')}</text>`
      );
    }
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width.toFixed(0)}" height="${height.toFixed(0)}" viewBox="0 0 ${width.toFixed(0)} ${height.toFixed(0)}">
  <rect width="100%" height="100%" fill="#18181b" />
  ${elements.join('\n  ')}
</svg>`;

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `helixcad-drawing-${Date.now()}.svg`);
}

export function exportProjectToJSON(
  objects: CadObject[],
  layers: CadLayer[],
  activeLayerId: string
) {
  const payload: CadProjectFile = {
    format: 'helixcad-project-v1',
    savedAt: new Date().toISOString(),
    layers,
    activeLayerId,
    objects,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `helixcad-project-${Date.now()}.json`);
}

export function parseProjectJSON(raw: string): CadProjectFile {
  const parsed = JSON.parse(raw) as Partial<CadProjectFile>;
  if (
    !parsed ||
    parsed.format !== 'helixcad-project-v1' ||
    !Array.isArray(parsed.layers) ||
    !Array.isArray(parsed.objects)
  ) {
    throw new Error('Invalid HelixCAD .json project file.');
  }
  return {
    format: 'helixcad-project-v1',
    savedAt: parsed.savedAt || new Date().toISOString(),
    layers: parsed.layers,
    activeLayerId: parsed.activeLayerId || parsed.layers[0]?.id || 'layer-0',
    objects: parsed.objects,
  };
}
