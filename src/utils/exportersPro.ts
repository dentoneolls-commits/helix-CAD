import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { jsPDF } from 'jspdf';
import {
  BuildingLevel,
  CadLayer,
  CadObject,
  GpsOrigin,
  RegulatoryTitleBlock,
} from '../types/cad';
import { computeProjectBOQ, computeRebarSchedule } from './engineering';
import { buildSolidGeometry, computeObjectMetrics } from './geometry';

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

// 1. AutoCAD ASCII .DXF Export (2D drafting + 3D footprint outlines)
export function exportSceneToDXF(objects: CadObject[], layers: CadLayer[]) {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const lines: string[] = [
    '0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
  ];

  const pushLine = (x1: number, y1: number, x2: number, y2: number, layerName: string) => {
    lines.push(
      '0', 'LINE',
      '8', layerName,
      '10', x1.toFixed(4), '20', (-y1).toFixed(4), '30', '0.0',
      '11', x2.toFixed(4), '21', (-y2).toFixed(4), '31', '0.0'
    );
  };

  let count = 0;
  for (const obj of objects) {
    if (!obj.visible) continue;
    const layer = layerMap.get(obj.layerId);
    if (layer && !layer.visible) continue;
    const layerTag = (layer?.name || '0').replace(/[^A-Za-z0-9_-]/g, '_');

    if (!obj.is3D) {
      const pts = obj.params.points ?? [];
      const ox = obj.position.x;
      const oz = obj.position.z;
      if (obj.kind === 'line' && pts.length >= 2) {
        pushLine(pts[0].x + ox, pts[0].z + oz, pts[1].x + ox, pts[1].z + oz, layerTag);
        count++;
      } else if (obj.kind === 'rectangle' && pts.length >= 2) {
        const [a, b] = pts;
        pushLine(a.x + ox, a.z + oz, b.x + ox, a.z + oz, layerTag);
        pushLine(b.x + ox, a.z + oz, b.x + ox, b.z + oz, layerTag);
        pushLine(b.x + ox, b.z + oz, a.x + ox, b.z + oz, layerTag);
        pushLine(a.x + ox, b.z + oz, a.x + ox, a.z + oz, layerTag);
        count++;
      } else if (obj.kind === 'circle') {
        const c = pts[0] ?? { x: 0, z: 0 };
        lines.push(
          '0', 'CIRCLE',
          '8', layerTag,
          '10', (c.x + ox).toFixed(4), '20', (-(c.z + oz)).toFixed(4), '30', '0.0',
          '40', (obj.params.radius ?? 1).toFixed(4)
        );
        count++;
      } else if (pts.length >= 2) {
        for (let i = 0; i < pts.length - 1; i++) {
          pushLine(pts[i].x + ox, pts[i].z + oz, pts[i + 1].x + ox, pts[i + 1].z + oz, layerTag);
        }
        if (obj.params.closed && pts.length >= 3) {
          pushLine(pts[pts.length - 1].x + ox, pts[pts.length - 1].z + oz, pts[0].x + ox, pts[0].z + oz, layerTag);
        }
        count++;
      }
    } else if (obj.kind !== 'site_terrain' && obj.kind !== 'point_cloud') {
      const m = computeObjectMetrics(obj);
      pushLine(m.bboxMin.x, m.bboxMin.z, m.bboxMax.x, m.bboxMin.z, layerTag);
      pushLine(m.bboxMax.x, m.bboxMin.z, m.bboxMax.x, m.bboxMax.z, layerTag);
      pushLine(m.bboxMax.x, m.bboxMax.z, m.bboxMin.x, m.bboxMax.z, layerTag);
      pushLine(m.bboxMin.x, m.bboxMax.z, m.bboxMin.x, m.bboxMin.z, layerTag);
      count++;
    }
  }

  if (count === 0) {
    throw new Error('No visible entities to export to .DXF.');
  }
  lines.push('0', 'ENDSEC', '0', 'EOF');
  const blob = new Blob([lines.join('\n')], { type: 'application/dxf' });
  triggerDownload(blob, `helixcad-drawing-${Date.now()}.dxf`);
}

// 2. BIM IFC2X3 STEP Export
export function exportSceneToIFC(
  objects: CadObject[],
  levels: BuildingLevel[],
  titleBlock: RegulatoryTitleBlock
) {
  const visible3D = objects.filter((o) => o.is3D && o.visible);
  if (visible3D.length === 0) {
    throw new Error('No visible 3D BIM/Structural elements to export to .IFC.');
  }

  const now = new Date().toISOString().split('.')[0];
  let nextId = 100;
  const lines: string[] = [
    'ISO-10303-21;',
    'HEADER;',
    "FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');",
    `FILE_NAME('${titleBlock.projectTitle.replace(/'/g, '')}.ifc','${now}',('${titleBlock.drawnBy}'),('HelixCAD BIM'),'HelixCAD','HelixCAD 2026','');`,
    "FILE_SCHEMA(('IFC2X3'));",
    'ENDSEC;',
    'DATA;',
    '#1=IFCPROJECT(\'001\',$,\'' + titleBlock.projectTitle.replace(/'/g, '') + '\',$,$,$,$,$,#2);',
    '#2=IFCUNITASSIGNMENT((#3));',
    '#3=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);',
    '#10=IFCSITE(\'010\',$,\'' + titleBlock.plotLrNo.replace(/'/g, '') + '\',$,$,$,$,$,.ELEMENT.,$,$,$,$,$);',
    '#11=IFCBUILDING(\'011\',$,\'' + titleBlock.projectTitle.replace(/'/g, '') + '\',$,$,$,$,$,.ELEMENT.,$,$,$);',
    '#12=IFCRELAGGREGATES(\'012\',$,$,$,#1,(#10));',
    '#13=IFCRELAGGREGATES(\'013\',$,$,$,#10,(#11));',
  ];

  const storeyRefs: string[] = [];
  const levelToId = new Map<string, number>();
  levels.forEach((lvl, idx) => {
    const eid = 20 + idx;
    levelToId.set(lvl.id, eid);
    storeyRefs.push(`#${eid}`);
    lines.push(
      `#${eid}=IFCBUILDINGSTOREY('LVL_${idx}',$,'${lvl.name.replace(/'/g, '')}',$,$,$,$,$,.ELEMENT.,${lvl.elevation.toFixed(3)});`
    );
  });
  lines.push(`#40=IFCRELAGGREGATES('040',$,$,$,#11,(${storeyRefs.join(',')}));`);

  const byStorey = new Map<number, string[]>();
  for (const obj of visible3D) {
    const eid = nextId++;
    const ifcEntity =
      obj.kind === 'bim_wall'
        ? 'IFCWALLSTANDARDCASE'
        : obj.kind === 'bim_slab'
        ? 'IFCSLAB'
        : obj.kind === 'bim_roof'
        ? 'IFCROOF'
        : obj.kind === 'bim_door'
        ? 'IFCDOOR'
        : obj.kind === 'bim_window'
        ? 'IFCWINDOW'
        : obj.kind === 'bim_stair'
        ? 'IFCSTAIR'
        : obj.kind === 'struct_column'
        ? 'IFCCOLUMN'
        : obj.kind === 'struct_beam' || obj.kind === 'struct_ibeam'
        ? 'IFCBEAM'
        : obj.kind === 'struct_footing'
        ? 'IFCFOOTING'
        : obj.kind.startsWith('mep_')
        ? 'IFCFLOWSEGMENT'
        : 'IFCBUILDINGELEMENTPROXY';

    const guid = obj.id.slice(0, 22).padEnd(22, '0');
    const cleanName = obj.name.replace(/'/g, '');
    const p = obj.params;
    const desc = `pos(${obj.position.x.toFixed(2)},${obj.position.y.toFixed(2)},${obj.position.z.toFixed(2)}) size(${(p.width ?? p.span ?? 1).toFixed(2)}x${(p.height ?? 1).toFixed(2)}x${(p.depth ?? p.thickness ?? 1).toFixed(2)})`;
    lines.push(`#${eid}=${ifcEntity}('${guid}',$,'${cleanName}','${desc}',$,$,$,$);`);

    const storeyEid = (obj.levelId && levelToId.get(obj.levelId)) || 21;
    const arr = byStorey.get(storeyEid) ?? [];
    arr.push(`#${eid}`);
    byStorey.set(storeyEid, arr);
  }

  for (const [storeyEid, refs] of byStorey.entries()) {
    const relId = nextId++;
    lines.push(
      `#${relId}=IFCRELCONTAINEDINSPATIALSTRUCTURE('REL_${relId}',$,$,$,(${refs.join(',')}),#${storeyEid});`
    );
  }

  lines.push('ENDSEC;', 'END-ISO-10303-21;');
  const blob = new Blob([lines.join('\n')], { type: 'application/x-step' });
  triggerDownload(blob, `helixcad-bim-${Date.now()}.ifc`);
}

// 3. GLTF / GLB Binary Export
export function exportSceneToGLTF(objects: CadObject[], layers: CadLayer[], binary = true) {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const group = new THREE.Group();
  for (const obj of objects) {
    if (!obj.is3D || !obj.visible) continue;
    const layer = layerMap.get(obj.layerId);
    if (layer && !layer.visible) continue;
    const geo = buildSolidGeometry(obj, objects);
    const mat = new THREE.MeshStandardMaterial({
      color: obj.color || layer?.color || '#94a3b8',
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = obj.name;
    mesh.position.set(obj.position.x, obj.position.y, obj.position.z);
    mesh.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
    mesh.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
    group.add(mesh);
  }
  if (group.children.length === 0) {
    throw new Error('No visible 3D solids to export as GLTF.');
  }

  const exporter = new GLTFExporter();
  exporter.parse(
    group,
    (result) => {
      if (result instanceof ArrayBuffer) {
        triggerDownload(
          new Blob([result], { type: 'model/gltf-binary' }),
          `helixcad-model-${Date.now()}.glb`
        );
      } else {
        triggerDownload(
          new Blob([JSON.stringify(result, null, 2)], { type: 'model/gltf+json' }),
          `helixcad-model-${Date.now()}.gltf`
        );
      }
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          (child.material as THREE.Material).dispose();
        }
      });
    },
    (err) => {
      console.error('GLTF export failed', err);
    },
    { binary }
  );
}

// 4. CNC Cut-List & Drill Coordinates .CSV
export function exportCncCSV(objects: CadObject[]) {
  const rows = [
    'PartID,Name,Type,Length_mm,Width_mm,Thickness_mm,PosX_mm,PosY_mm,PosZ_mm,RotY_deg,BoltCount,Material',
  ];
  for (const obj of objects) {
    if (!obj.is3D || !obj.visible) continue;
    const m = computeObjectMetrics(obj);
    rows.push(
      [
        obj.id,
        `"${obj.name.replace(/"/g, '""')}"`,
        obj.kind,
        Math.round(m.bboxSize.x * 1000),
        Math.round(m.bboxSize.z * 1000),
        Math.round(m.bboxSize.y * 1000),
        Math.round(obj.position.x * 1000),
        Math.round(obj.position.y * 1000),
        Math.round(obj.position.z * 1000),
        ((obj.rotation.y * 180) / Math.PI).toFixed(1),
        obj.params.boltCount ?? 0,
        obj.materialPreset ?? 'steel',
      ].join(',')
    );
  }
  if (rows.length <= 1) {
    throw new Error('No visible 3D components for CNC .CSV export.');
  }
  triggerDownload(
    new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }),
    `helixcad-cnc-cutlist-${Date.now()}.csv`
  );
}

// 5. Total Station Stakeout Coordinates .CSV
export function exportTotalStationCSV(objects: CadObject[], gpsOrigin: GpsOrigin) {
  const latRad = (gpsOrigin.lat * Math.PI) / 180;
  const metersPerLat = 111132;
  const metersPerLon = 111320 * Math.cos(latRad);

  const rows = ['PointID,Code,Northing_m,Easting_m,Elevation_m,Latitude,Longitude,Description'];
  let idx = 1;
  for (const obj of objects) {
    if (!obj.visible) continue;
    const pts =
      obj.kind === 'site_boundary' && obj.params.points && obj.params.points.length >= 3
        ? obj.params.points.map((p, i) => ({
            x: p.x + obj.position.x,
            y: obj.position.y,
            z: p.z + obj.position.z,
            tag: `BNDY-${i + 1}`,
          }))
        : obj.kind === 'struct_footing' || obj.kind === 'struct_column' || obj.kind === 'bim_wall'
        ? [{ x: obj.position.x, y: obj.position.y, z: obj.position.z, tag: obj.kind.toUpperCase() }]
        : [];

    for (const pt of pts) {
      const northing = -pt.z;
      const easting = pt.x;
      const elev = gpsOrigin.elevation + pt.y;
      const lat = gpsOrigin.lat + northing / metersPerLat;
      const lon = gpsOrigin.lon + easting / metersPerLon;
      rows.push(
        `TP${String(idx++).padStart(3, '0')},${pt.tag},${northing.toFixed(3)},${easting.toFixed(3)},${elev.toFixed(3)},${lat.toFixed(6)},${lon.toFixed(6)},"${obj.name.replace(/"/g, '""')}"`
      );
    }
  }
  if (rows.length <= 1) {
    throw new Error('Place structural columns, footings, walls, or a site boundary for Total Station stakeout.');
  }
  triggerDownload(
    new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }),
    `helixcad-total-station-${Date.now()}.csv`
  );
}

// 6. A1 / A3 Blueprint PDF with Regulatory Approval Title Block & Mandatory Appendix
export function exportBlueprintPDF(
  objects: CadObject[],
  layers: CadLayer[],
  titleBlock: RegulatoryTitleBlock,
  viewportSnapshotDataUrl: string | null
) {
  const isA1 = titleBlock.paperSize === 'A1';
  // jsPDF sizes in mm (landscape)
  const wMm = isA1 ? 841 : 420;
  const hMm = isA1 ? 594 : 297;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [wMm, hMm],
  });

  const margin = isA1 ? 14 : 10;
  const titleBlockW = isA1 ? 190 : 120;

  // Outer blueprint border & crisp drafting frame
  doc.setDrawColor(25, 35, 50);
  doc.setLineWidth(0.7);
  doc.rect(margin, margin, wMm - margin * 2, hMm - margin * 2);
  doc.setLineWidth(0.3);
  doc.rect(margin + 2, margin + 2, wMm - margin * 2 - 4, hMm - margin * 2 - 4);

  // Header Banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA1 ? 16 : 11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `HELIXCAD ARCHITECTURAL & STRUCTURAL WORKING DRAWING (${titleBlock.paperSize})`,
    margin + 6,
    margin + (isA1 ? 11 : 8)
  );

  // Compute plan bounding box for crisp vector floorplan
  const planAreaX = margin + 8;
  const planAreaY = margin + (isA1 ? 18 : 13);
  const planAreaW = wMm - margin * 2 - titleBlockW - 14;
  const planAreaH = (hMm - margin * 2) * 0.62;

  doc.setDrawColor(200, 210, 220);
  doc.rect(planAreaX, planAreaY, planAreaW, planAreaH);

  let minX = -8, maxX = 8, minZ = -8, maxZ = 8;
  for (const o of objects) {
    if (!o.visible) continue;
    const m = computeObjectMetrics(o);
    minX = Math.min(minX, m.bboxMin.x - 1);
    maxX = Math.max(maxX, m.bboxMax.x + 1);
    minZ = Math.min(minZ, m.bboxMin.z - 1);
    maxZ = Math.max(maxZ, m.bboxMax.z + 1);
  }
  const spanX = Math.max(4, maxX - minX);
  const spanZ = Math.max(4, maxZ - minZ);
  const scale = Math.min((planAreaW - 20) / spanX, (planAreaH - 20) / spanZ);
  const offX = planAreaX + (planAreaW - spanX * scale) * 0.5;
  const offY = planAreaY + (planAreaH - spanZ * scale) * 0.5;
  const mapX = (x: number) => offX + (x - minX) * scale;
  const mapY = (z: number) => offY + (z - minZ) * scale;

  const layerMap = new Map(layers.map((l) => [l.id, l]));
  for (const o of objects) {
    if (!o.visible || o.kind === 'site_terrain' || o.kind === 'point_cloud') continue;
    const layer = layerMap.get(o.layerId);
    if (layer && !layer.visible) continue;

    if (o.kind.startsWith('struct_')) doc.setDrawColor(180, 45, 25);
    else if (o.kind.startsWith('mep_')) doc.setDrawColor(8, 145, 178);
    else if (o.kind === 'site_boundary') doc.setDrawColor(225, 29, 72);
    else doc.setDrawColor(15, 23, 42);

    doc.setLineWidth(o.kind === 'bim_wall' ? 0.5 : 0.25);

    if (!o.is3D) {
      const pts = o.params.points ?? [];
      if (o.kind === 'line' && pts.length >= 2) {
        doc.line(
          mapX(pts[0].x + o.position.x),
          mapY(pts[0].z + o.position.z),
          mapX(pts[1].x + o.position.x),
          mapY(pts[1].z + o.position.z)
        );
      } else if (o.kind === 'circle') {
        const c = pts[0] ?? { x: 0, z: 0 };
        doc.circle(mapX(c.x + o.position.x), mapY(c.z + o.position.z), (o.params.radius ?? 1) * scale);
      } else if (o.kind === 'rectangle' && pts.length >= 2) {
        const x0 = Math.min(pts[0].x, pts[1].x) + o.position.x;
        const z0 = Math.min(pts[0].z, pts[1].z) + o.position.z;
        doc.rect(mapX(x0), mapY(z0), Math.abs(pts[1].x - pts[0].x) * scale, Math.abs(pts[1].z - pts[0].z) * scale);
      }
    } else {
      const m = computeObjectMetrics(o);
      doc.rect(mapX(m.bboxMin.x), mapY(m.bboxMin.z), m.bboxSize.x * scale, m.bboxSize.z * scale);
    }
  }

  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('SCALE 1:100 PLAN PROJECTION (METERS)', planAreaX + 3, planAreaY + planAreaH - 3);

  // 3D Render Preview Box below plan
  const renderBoxY = planAreaY + planAreaH + 6;
  const renderBoxH = hMm - margin - renderBoxY - 6;
  const renderBoxW = planAreaW * 0.48;
  doc.setDrawColor(180, 190, 200);
  doc.rect(planAreaX, renderBoxY, renderBoxW, renderBoxH);
  if (viewportSnapshotDataUrl) {
    try {
      doc.addImage(viewportSnapshotDataUrl, 'JPEG', planAreaX + 1, renderBoxY + 1, renderBoxW - 2, renderBoxH - 2);
    } catch {
      // ignore invalid dataUrl
    }
  }

  // Schedule Summary Box next to 3D Render
  const schedX = planAreaX + renderBoxW + 6;
  const schedW = planAreaW - renderBoxW - 6;
  const boq = computeProjectBOQ(objects);
  const rebar = computeRebarSchedule(objects);
  doc.rect(schedX, renderBoxY, schedW, renderBoxH);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA1 ? 10 : 8);
  doc.setTextColor(15, 23, 42);
  doc.text('QUANTITIES & BS 8666 REBAR SCHEDULE SUMMARY', schedX + 3, renderBoxY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA1 ? 9 : 7);
  doc.text(`Concrete Net / +5% Waste: ${boq.concreteM3Net} / ${boq.concreteM3Billed} m3`, schedX + 3, renderBoxY + 12);
  doc.text(`Masonry Net / +10% Waste: ${boq.masonryM2Net} / ${boq.masonryM2Billed} m2`, schedX + 3, renderBoxY + 17);
  doc.text(`Rebar Steel Net / +7.5%: ${rebar.totalSteelKg} / ${rebar.totalWithWastageKg} kg`, schedX + 3, renderBoxY + 22);
  doc.text(
    `Y8:${rebar.weightsByBarKg.Y8}kg | Y10:${rebar.weightsByBarKg.Y10}kg | Y12:${rebar.weightsByBarKg.Y12}kg | Y16:${rebar.weightsByBarKg.Y16}kg | Y20:${rebar.weightsByBarKg.Y20}kg`,
    schedX + 3,
    renderBoxY + 27
  );
  doc.text(`Estimated Project BOQ: KES ${boq.totalKes.toLocaleString()} ($${boq.totalUsd.toLocaleString()})`, schedX + 3, renderBoxY + 33);

  // Right-Hand Regulatory Approval Title Block (NCA / EBK / BORAQS + Stamp Box)
  const tbX = wMm - margin - titleBlockW - 2;
  const tbY = margin + 4;
  const tbH = hMm - margin * 2 - 8;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.rect(tbX, tbY, titleBlockW, tbH);

  let cy = tbY + 8;
  const lineH = isA1 ? 12 : 8;
  const field = (label: string, val: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA1 ? 8 : 6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, tbX + 4, cy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isA1 ? 10 : 7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(val || '—', tbX + 4, cy + (isA1 ? 4.5 : 3.5));
    cy += lineH;
    doc.setLineWidth(0.2);
    doc.line(tbX, cy - 2, tbX + titleBlockW, cy - 2);
  };

  field('PROJECT TITLE', titleBlock.projectTitle);
  field('CLIENT / DEVELOPER', titleBlock.clientName);
  field('PLOT / LR NUMBER', `${titleBlock.plotLrNo} · ${titleBlock.county}`);
  field('NCA CONTRACTOR / REG NO.', titleBlock.ncaNo);
  field('EBK STRUCTURAL ENG. REG NO.', titleBlock.ebkNo);
  field('BORAQS ARCHITECT REG NO.', titleBlock.boraqsNo);
  field('DRAWN BY & DATE', `${titleBlock.drawnBy} · ${new Date().toISOString().slice(0, 10)}`);

  // Official Approval Stamp Box
  const stampH = isA1 ? 70 : 40;
  doc.setDrawColor(51, 65, 85);
  doc.rect(tbX + 4, cy + 2, titleBlockW - 8, stampH);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA1 ? 8 : 6.5);
  doc.text('REGULATORY APPROVAL STAMP BOX (COUNTY / NCA / EBK)', tbX + 7, cy + 8);
  doc.setFont('helvetica', 'normal');
  doc.text('Signature: ________________________  Date: __________', tbX + 7, cy + stampH - 6);

  // Mandatory Disclaimer Box inside Title Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA1 ? 9 : 7);
  doc.setTextColor(185, 28, 28);
  doc.text('PRELIMINARY DESIGN - REQUIRES LICENSED ENGINEER STAMP', tbX + 4, tbY + tbH - 5);

  // Appendix Page 2: Code Compliance & Full Engineering Schedule Appendix
  doc.addPage([wMm, hMm], 'landscape');
  doc.setDrawColor(25, 35, 50);
  doc.setLineWidth(0.6);
  doc.rect(margin, margin, wMm - margin * 2, hMm - margin * 2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('APPENDIX A: BILL OF QUANTITIES, BS 8666 REBAR SCHEDULE & STATUTORY NOTICE', margin + 8, margin + 12);

  doc.setFontSize(11);
  doc.setTextColor(185, 28, 28);
  doc.text('NOTICE: Preliminary Design - Requires Licensed Engineer Stamp before County / NCA construction submission.', margin + 8, margin + 21);

  let ay = margin + 32;
  const ensureAppendixPage = (needed = 6) => {
    if (ay + needed > hMm - margin - 8) {
      doc.addPage([wMm, hMm], 'landscape');
      doc.setDrawColor(25, 35, 50);
      doc.setLineWidth(0.6);
      doc.rect(margin, margin, wMm - margin * 2, hMm - margin * 2);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(185, 28, 28);
      doc.text('APPENDIX A (CONT.) - PRELIMINARY DESIGN - REQUIRES LICENSED ENGINEER STAMP', margin + 8, margin + 10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      ay = margin + 18;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Section | Item Description | Unit | Net Qty | Wastage | Billed Qty | Amount (KES)', margin + 8, ay);
  ay += 6;
  doc.setFont('helvetica', 'normal');
  for (const row of boq.items) {
    ensureAppendixPage(6);
    doc.text(
      `${row.section} | ${row.item} | ${row.unit} | ${row.netQty} | +${row.wastagePct}% | ${row.billedQty} | KES ${row.amountKes.toLocaleString()}`,
      margin + 8,
      ay
    );
    ay += 5.5;
  }

  ay += 6;
  ensureAppendixPage(12);
  doc.setFont('helvetica', 'bold');
  doc.text('BS 8666 REBAR BENDING SCHEDULE', margin + 8, ay);
  ay += 6;
  doc.setFont('helvetica', 'normal');
  for (const r of rebar.rows) {
    ensureAppendixPage(5.5);
    doc.text(
      `${r.barMark} | ${r.memberName} | ${r.barSize} | ${r.shapeCode} | Qty ${r.totalBars} | Cut ${r.cutLengthM}m | Total ${r.totalLengthM}m | ${r.totalWeightKg} kg`,
      margin + 8,
      ay
    );
    ay += 5;
  }

  doc.save(`helixcad-${titleBlock.paperSize}-blueprint-${Date.now()}.pdf`);
}

// 7. Client Quotation PDF (5D Cost BOQ + Concrete Mix & Labor Schedule)
export function exportClientQuotePDF(
  objects: CadObject[],
  titleBlock: RegulatoryTitleBlock,
  customRates?: Partial<import('../types/cad').BoqUnitRates>,
  usdToKes = 129
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const boq = computeProjectBOQ(objects, usdToKes, customRates);

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(6, 182, 212);
  doc.text('HELIXCAD 5D CONSTRUCTION QUOTATION & BOQ', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  doc.text(`Project: ${titleBlock.projectTitle}  |  Client: ${titleBlock.clientName || 'Valued Client'}`, 14, 22);
  doc.text(`Plot/LR: ${titleBlock.plotLrNo} (${titleBlock.county})  |  Date: ${new Date().toISOString().slice(0, 10)}`, 14, 28);

  // Executive Cost Summary Cards
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('EXECUTIVE COST SUMMARY', 14, 44);
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, 47, 58, 18);
  doc.rect(76, 47, 58, 18);
  doc.rect(138, 47, 58, 18);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('SUBSTRUCTURE', 17, 53);
  doc.text('SUPERSTRUCTURE & LABOR', 79, 53);
  doc.text('GRAND TOTAL QUOTE', 141, 53);

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`KES ${boq.substructureKes.toLocaleString()}`, 17, 61);
  doc.text(`KES ${boq.superstructureKes.toLocaleString()}`, 79, 61);
  doc.setTextColor(8, 145, 178);
  doc.text(`KES ${boq.totalKes.toLocaleString()}`, 141, 59);
  doc.setFontSize(8);
  doc.text(`($${boq.totalUsd.toLocaleString()} USD)`, 141, 63);

  // Table header
  let y = 76;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, 182, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('Wk', 16, y);
  doc.text('Description (incl. Wastage)', 26, y);
  doc.text('Qty', 118, y);
  doc.text('Unit', 134, y);
  doc.text('Rate (KES)', 148, y);
  doc.text('Amount (KES)', 172, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  for (const row of boq.items) {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    doc.setTextColor(15, 23, 42);
    doc.text(`W${row.ganttWeek}`, 16, y);
    doc.text(row.item.slice(0, 48), 26, y);
    doc.text(String(row.billedQty), 118, y);
    doc.text(row.unit, 134, y);
    doc.text(row.rateKes.toLocaleString(), 148, y);
    doc.text(row.amountKes.toLocaleString(), 172, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 2, 196, y + 2);
    y += 7;
  }

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`Concrete Required (+5% waste): ${boq.concreteM3Billed} m3  |  Masonry (+10% waste): ${boq.masonryM2Billed} m2  |  Rebar (+7.5%): ${boq.rebarKgBilled} kg`, 14, y);
  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(185, 28, 28);
  doc.text('PRELIMINARY ESTIMATE - Final site contract subject to geotechnical & licensed structural engineer sign-off.', 14, y);

  doc.save(`helixcad-client-quote-${Date.now()}.pdf`);
}

// 8. ISO-10303-21 AP214 Mechanical / CAD .STEP Export
export function exportSceneToSTEP(
  objects: CadObject[],
  layers: CadLayer[],
  projectTitle = 'HelixCAD Assembly'
) {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const visible3D = objects.filter((o) => {
    if (!o.is3D || !o.visible) return false;
    const layer = layerMap.get(o.layerId);
    return !layer || layer.visible;
  });

  if (visible3D.length === 0) {
    throw new Error('No visible 3D CAD solids to export to .STEP.');
  }

  const now = new Date().toISOString().split('.')[0];
  const safeTitle = projectTitle.replace(/'/g, '') || 'HelixCAD Assembly';

  const lines: string[] = [
    'ISO-10303-21;',
    'HEADER;',
    "FILE_DESCRIPTION(('HelixCAD AP214 3D CAD Model'),'2;1');",
    `FILE_NAME('${safeTitle}.step','${now}',('HelixCAD User'),('HelixCAD Studio'),'HelixCAD STEP Exporter','HelixCAD 2026','');`,
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));",
    'ENDSEC;',
    'DATA;',
    "#1=APPLICATION_CONTEXT('automotive design');",
    "#2=APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#1);",
    "#3=PRODUCT_CONTEXT('',#1,'mechanical');",
    `#4=PRODUCT('${safeTitle}','${safeTitle}','',(#3));`,
    "#5=PRODUCT_DEFINITION_FORMATION('','',#4);",
    "#6=PRODUCT_DEFINITION_CONTEXT('part definition',#1,'design');",
    "#7=PRODUCT_DEFINITION('design','',#5,#6);",
    "#8=PRODUCT_DEFINITION_SHAPE('','',#7);",
    "#9=(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.));",
    "#10=(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.));",
    "#11=(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#12))GLOBAL_UNIT_ASSIGNED_CONTEXT((#9,#10))REPRESENTATION_CONTEXT('3D','Context'));",
    "#12=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(0.001),#9,'distance_accuracy_value','Precision');",
    "#13=CARTESIAN_POINT('',(0.,0.,0.));",
    "#14=DIRECTION('',(0.,0.,1.));",
    "#15=DIRECTION('',(1.,0.,0.));",
    "#16=AXIS2_PLACEMENT_3D('',#13,#14,#15);",
  ];

  let eid = 20;
  const solidRefs: string[] = [];

  for (const obj of visible3D) {
    const geo = buildSolidGeometry(obj, objects);
    const posAttr = geo.getAttribute('position');
    if (!posAttr || posAttr.count === 0) {
      geo.dispose();
      continue;
    }

    const pos = geo.getAttribute('position');
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(obj.position.x * 1000, obj.position.y * 1000, obj.position.z * 1000),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(obj.rotation.x, obj.rotation.y, obj.rotation.z)
      ),
      new THREE.Vector3(obj.scale.x, obj.scale.y, obj.scale.z)
    );

    const triCount = Math.min(pos.count / 3, 240);
    const faceIds: string[] = [];
    const v = new THREE.Vector3();

    for (let t = 0; t < triCount; t++) {
      const idxBase = t * 3;
      const vertIds: number[] = [];
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(pos, idxBase + k).applyMatrix4(matrix);
        const ptId = eid++;
        lines.push(
          `#${ptId}=CARTESIAN_POINT('',(${v.x.toFixed(3)},${v.z.toFixed(3)},${v.y.toFixed(3)}));`
        );
        const vpId = eid++;
        lines.push(`#${vpId}=VERTEX_POINT('',#${ptId});`);
        vertIds.push(vpId);
      }

      const loopId = eid++;
      const edgeIds: string[] = [];
      for (let k = 0; k < 3; k++) {
        const a = vertIds[k];
        const b = vertIds[(k + 1) % 3];
        const ecId = eid++;
        lines.push(`#${ecId}=EDGE_CURVE('',#${a},#${b},$,.T.);`);
        const oeId = eid++;
        lines.push(`#${oeId}=ORIENTED_EDGE('',*,*,#${ecId},.T.);`);
        edgeIds.push(`#${oeId}`);
      }
      lines.push(`#${loopId}=EDGE_LOOP('',(${edgeIds.join(',')}));`);
      const fbId = eid++;
      lines.push(`#${fbId}=FACE_OUTER_BOUND('',#${loopId},.T.);`);
      const afId = eid++;
      const cleanName = obj.name.replace(/'/g, '');
      lines.push(`#${afId}=ADVANCED_FACE('${cleanName}',(#${fbId}),$,.T.);`);
      faceIds.push(`#${afId}`);
    }

    const shellId = eid++;
    lines.push(`#${shellId}=CLOSED_SHELL('${obj.name.replace(/'/g, '')}',(${faceIds.join(',')}));`);
    const brepId = eid++;
    lines.push(`#${brepId}=MANIFOLD_SOLID_BREP('${obj.name.replace(/'/g, '')}',#${shellId});`);
    solidRefs.push(`#${brepId}`);
    geo.dispose();
  }

  const shapeId = eid++;
  lines.push(
    `#${shapeId}=ADVANCED_BREP_SHAPE_REPRESENTATION('${safeTitle}',(#16,${solidRefs.join(',')}),#11);`
  );
  lines.push(`#${eid++}=SHAPE_DEFINITION_REPRESENTATION(#8,#${shapeId});`);
  lines.push('ENDSEC;', 'END-ISO-10303-21;');

  const blob = new Blob([lines.join('\n')], { type: 'application/step' });
  triggerDownload(blob, `helixcad-model-${Date.now()}.step`);
}


