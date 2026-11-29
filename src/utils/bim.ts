import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BuildingLevel,
  CadLayer,
  CadObject,
  CadObjectKind,
  MaterialPresetId,
  MepClash,
  RenderMode,
  RenderQuality,
  SimHeatmapMode,
  TerrainGridData,
} from '../types/cad';
import { buildCadMaterial, MATERIAL_PRESETS } from './materials';
import { buildSpatial5DGroup } from './spatial5d';

export interface BimCatalogItem {
  kind: CadObjectKind;
  label: string;
  category: 'bim' | 'mep' | 'structural' | 'site' | 'staging' | 'spatial5d';
  defaultMaterial: MaterialPresetId;
  defaultWeek: number;
  summary: string;
}

export const BIM_CATALOG: BimCatalogItem[] = [
  // Architectural BIM
  {
    kind: 'bim_wall',
    label: 'Smart Parametric Wall',
    category: 'bim',
    defaultMaterial: 'stucco',
    defaultWeek: 4,
    summary: 'Auto-cuts openings when doors or windows intersect wall span',
  },
  {
    kind: 'bim_door',
    label: 'BIM Door Opening',
    category: 'bim',
    defaultMaterial: 'wood',
    defaultWeek: 9,
    summary: 'Auto-perforating flush timber door with steel frame & swing arc',
  },
  {
    kind: 'bim_window',
    label: 'BIM Window Opening',
    category: 'bim',
    defaultMaterial: 'glass',
    defaultWeek: 9,
    summary: 'Auto-perforating twin casement aluminum glazed window',
  },
  {
    kind: 'bim_slab',
    label: 'Reinforced Floor Slab',
    category: 'bim',
    defaultMaterial: 'concrete',
    defaultWeek: 3,
    summary: 'Parametric suspended or ground RC slab with perimeter edge',
  },
  {
    kind: 'bim_roof',
    label: 'Pitched BIM Roof',
    category: 'bim',
    defaultMaterial: 'rooftile',
    defaultWeek: 7,
    summary: 'Parametric pitched roof with fascia, ridge cap & overhang',
  },
  {
    kind: 'bim_stair',
    label: 'RC / Steel Staircase',
    category: 'bim',
    defaultMaterial: 'concrete',
    defaultWeek: 6,
    summary: 'Code-checked riser/tread flight with waist slab & handrails',
  },
  {
    kind: 'bim_railing',
    label: 'Glass Balustrade Rail',
    category: 'bim',
    defaultMaterial: 'glass',
    defaultWeek: 10,
    summary: 'Brushed aluminum posts with laminated safety glass infill',
  },
  {
    kind: 'bim_curtain_wall',
    label: 'Glazed Curtain Wall',
    category: 'bim',
    defaultMaterial: 'glass',
    defaultWeek: 8,
    summary: 'Full-height architectural glazing with instanced aluminum mullions',
  },

  // MEP Systems
  {
    kind: 'mep_pipe',
    label: 'Water / Drainage Pipe',
    category: 'mep',
    defaultMaterial: 'copper',
    defaultWeek: 8,
    summary: 'Pressurized PPR/copper/uPVC pipe run with flanged joints',
  },
  {
    kind: 'mep_duct',
    label: 'HVAC Supply Duct',
    category: 'mep',
    defaultMaterial: 'aluminum',
    defaultWeek: 8,
    summary: 'Galvanized rectangular HVAC trunking with stiffening flanges',
  },
  {
    kind: 'mep_conduit',
    label: 'Electrical Conduit Run',
    category: 'mep',
    defaultMaterial: 'polymer',
    defaultWeek: 9,
    summary: 'EMT power conduit trunking with IP65 junction box',
  },

  // Structural Engineering (Tekla / BS 8110 / Eurocode)
  {
    kind: 'struct_footing',
    label: 'RC Pad Footing + Rebar',
    category: 'structural',
    defaultMaterial: 'concrete',
    defaultWeek: 2,
    summary: 'Reinforced concrete pad footing with bottom Y12 rebar mat',
  },
  {
    kind: 'struct_column',
    label: 'RC Column + Rebar Cage',
    category: 'structural',
    defaultMaterial: 'concrete',
    defaultWeek: 4,
    summary: 'Concrete column with 4×Y16 main bars & instanced Y8 links',
  },
  {
    kind: 'struct_beam',
    label: 'RC Beam + Rebar Cage',
    category: 'structural',
    defaultMaterial: 'concrete',
    defaultWeek: 5,
    summary: 'Reinforced concrete beam with longitudinal bars & shear links',
  },
  {
    kind: 'struct_ibeam',
    label: 'Steel I-Beam (UB)',
    category: 'structural',
    defaultMaterial: 'steel',
    defaultWeek: 5,
    summary: 'Hot-rolled Universal Beam profile with welded end-plates',
  },
  {
    kind: 'struct_truss',
    label: 'Steel Roof Truss',
    category: 'structural',
    defaultMaterial: 'steel',
    defaultWeek: 6,
    summary: 'Pratt steel truss with gussets & instanced M16 bolts',
  },
  {
    kind: 'struct_gusset',
    label: 'Gusset Plate + Bolts/Welds',
    category: 'structural',
    defaultMaterial: 'steel',
    defaultWeek: 6,
    summary: 'Structural steel splice plate with instanced bolts & weld fillets',
  },

  // Civil Site & Survey
  {
    kind: 'site_terrain',
    label: 'Site Terrain & Contours',
    category: 'site',
    defaultMaterial: 'grass',
    defaultWeek: 1,
    summary: '3D topographic elevation mesh with contour lines & FFL datum',
  },
  {
    kind: 'site_boundary',
    label: 'Property Boundary Plot',
    category: 'site',
    defaultMaterial: 'polymer',
    defaultWeek: 1,
    summary: 'Cadastral parcel boundary lines with corner survey beacons',
  },
  {
    kind: 'site_drainage',
    label: 'Storm & Sewer Drainage Run',
    category: 'site',
    defaultMaterial: 'polymer',
    defaultWeek: 2,
    summary: '150mm uPVC sloped foul/storm drain run with RC inspection manholes',
  },
  {
    kind: 'site_septic',
    label: 'Septic Tank & Soakaway Pit',
    category: 'site',
    defaultMaterial: 'concrete',
    defaultWeek: 2,
    summary: '2-chamber RC septic tank, access covers, vent & perforated soak-pit',
  },

  // Interior Staging, Furniture & Vehicles
  {
    kind: 'furn_sofa',
    label: '3-Seater Lounge Sofa',
    category: 'staging',
    defaultMaterial: 'polymer',
    defaultWeek: 10,
    summary: 'Upholstered 3-seater living sofa with timber legs & throw cushions',
  },
  {
    kind: 'furn_bed',
    label: 'Queen Bed & Headboard',
    category: 'staging',
    defaultMaterial: 'wood',
    defaultWeek: 10,
    summary: 'Hardwood bed frame, orthopedic mattress, pillows & side tables',
  },
  {
    kind: 'furn_kitchen',
    label: 'Kitchen Counter & Sink',
    category: 'staging',
    defaultMaterial: 'wood',
    defaultWeek: 10,
    summary: 'Granite-top kitchen cabinetry with stainless sink & chrome mixer',
  },
  {
    kind: 'furn_bath',
    label: 'Bathroom Suite (WC + Basin)',
    category: 'staging',
    defaultMaterial: 'stucco',
    defaultWeek: 10,
    summary: 'Ceramic WC suite, vanity basin, chrome tapware & shower tray',
  },
  {
    kind: 'furn_dining',
    label: '6-Seat Dining Table Set',
    category: 'staging',
    defaultMaterial: 'wood',
    defaultWeek: 10,
    summary: 'Hardwood dining table with 6 upholstered chairs',
  },
  {
    kind: 'furn_car',
    label: 'Sedan Car (Parking Scale)',
    category: 'staging',
    defaultMaterial: 'car_paint',
    defaultWeek: 10,
    summary: 'Realistic 4.4m sedan vehicle for driveway, garage & turning-radius checks',
  },

  // 5D Spatial Hypershapes (x, y, z, w, v)
  {
    kind: 'spatial_5d',
    label: '5D Hyper-Shape (Penteract)',
    category: 'spatial5d',
    defaultMaterial: 'titanium',
    defaultWeek: 10,
    summary: 'Interactive 5D (x,y,z,w,v) Penteract / 5-Simplex with 7-plane rotation & W/V slicing',
  },
];

export const BIM_KINDS_SET = new Set<CadObjectKind>(
  BIM_CATALOG.map((c) => c.kind).concat(['point_cloud'])
);

export function isBimOrStructKind(kind: CadObjectKind): boolean {
  return BIM_KINDS_SET.has(kind);
}

export function getBimCatalogItem(kind: CadObjectKind): BimCatalogItem | undefined {
  return BIM_CATALOG.find((c) => c.kind === kind);
}

export function getObjectConstructionWeek(obj: CadObject): number {
  if (typeof obj.constructionWeek === 'number') return obj.constructionWeek;
  if (obj.kind === 'site_terrain' || obj.kind === 'site_boundary' || obj.kind === 'point_cloud') return 1;
  if (
    obj.kind === 'struct_footing' ||
    obj.kind === 'site_drainage' ||
    obj.kind === 'site_septic' ||
    (obj.kind === 'prefab' && obj.params.prefabKind === 'foundation_slab')
  )
    return 2;
  if (obj.kind === 'bim_slab') return 3;
  if (obj.kind === 'struct_column' || obj.kind === 'bim_wall' || (obj.kind === 'prefab' && obj.params.prefabKind === 'brick_wall')) return 4;
  if (obj.kind === 'struct_beam' || obj.kind === 'struct_ibeam') return 5;
  if (obj.kind === 'bim_stair' || obj.kind === 'struct_truss' || obj.kind === 'struct_gusset') return 6;
  if (obj.kind === 'bim_roof' || (obj.kind === 'prefab' && (obj.params.prefabKind === 'gable_roof' || obj.params.prefabKind === 'hip_roof' || obj.params.prefabKind === 'flat_roof'))) return 7;
  if (obj.kind === 'mep_pipe' || obj.kind === 'mep_duct' || obj.kind === 'bim_curtain_wall') return 8;
  if (obj.kind === 'bim_door' || obj.kind === 'bim_window' || obj.kind === 'mep_conduit') return 9;
  return 10;
}

export function createDefaultTerrainGrid(size = 24, cells = 12): TerrainGridData {
  const count = (cells + 1) * (cells + 1);
  const elevations: number[] = [];
  for (let r = 0; r <= cells; r++) {
    const zNorm = r / cells - 0.5;
    for (let c = 0; c <= cells; c++) {
      const xNorm = c / cells - 0.5;
      // Gentle natural slope across site (-0.45m to +0.55m)
      const elev =
        Math.sin(xNorm * 3.1) * 0.25 +
        zNorm * 0.65 +
        Math.cos(xNorm * 2.2 + zNorm * 2.4) * 0.14;
      elevations.push(Number(elev.toFixed(3)));
    }
  }
  return {
    size,
    cells,
    elevations: elevations.slice(0, count),
    targetElevation: 0.0,
  };
}

function addCrispEdges(
  mesh: THREE.Mesh,
  geo: THREE.BufferGeometry,
  cadId: string,
  renderMode: RenderMode,
  isSelected: boolean
) {
  if (renderMode === 'wireframe') return;
  const edgesGeo = new THREE.EdgesGeometry(geo, 22);
  const edgeMat = new THREE.LineBasicMaterial({
    color: isSelected ? 0x22d3ee : renderMode === 'xray' ? 0x67e8f9 : 0x09090b,
    transparent: true,
    opacity: isSelected ? 0.92 : renderMode === 'xray' ? 0.65 : 0.36,
  });
  const lines = new THREE.LineSegments(edgesGeo, edgeMat);
  lines.userData.cadId = cadId;
  lines.userData.isEdgeOutline = true;
  mesh.add(lines);
}

interface WallOpeningRect {
  centerU: number; // local X along wall (-w/2 .. +w/2)
  bottomY: number; // local Y from wall base (0 .. h)
  width: number;
  height: number;
}

function findWallOpenings(wall: CadObject, allObjects: CadObject[]): WallOpeningRect[] {
  const openings: WallOpeningRect[] = [];
  const wallW = Math.max(0.4, wall.params.width ?? 6);
  const wallH = Math.max(0.5, wall.params.height ?? 3.0);
  const wallT = Math.max(0.08, wall.params.thickness ?? wall.params.depth ?? 0.22);

  const invRot = new THREE.Quaternion()
    .setFromEuler(new THREE.Euler(wall.rotation.x, wall.rotation.y, wall.rotation.z))
    .invert();
  const wallPos = new THREE.Vector3(wall.position.x, wall.position.y, wall.position.z);

  for (const other of allObjects) {
    if (!other.visible) continue;
    if (other.kind !== 'bim_door' && other.kind !== 'bim_window') continue;

    const p = new THREE.Vector3(other.position.x, other.position.y, other.position.z)
      .sub(wallPos)
      .applyQuaternion(invRot);

    const openW = Math.max(0.4, other.params.width ?? (other.kind === 'bim_door' ? 1.0 : 1.5));
    const openH = Math.max(0.4, other.params.height ?? (other.kind === 'bim_door' ? 2.1 : 1.2));
    const openY = other.kind === 'bim_door' ? Math.max(0, p.y) : Math.max(0.1, p.y);

    // Check lateral overlap along wall thickness (Z) and span (X)
    if (
      Math.abs(p.z) <= wallT * 1.85 + 0.35 &&
      Math.abs(p.x) <= wallW * 0.5 - openW * 0.25 &&
      openY < wallH - 0.1
    ) {
      const clampedW = Math.min(openW, wallW - 0.16);
      const clampedBottom = Math.max(0.0, Math.min(openY, wallH - 0.3));
      const clampedH = Math.min(openH, wallH - clampedBottom - 0.08);
      if (clampedW > 0.2 && clampedH > 0.2) {
        openings.push({
          centerU: THREE.MathUtils.clamp(
            p.x,
            -wallW / 2 + clampedW / 2 + 0.08,
            wallW / 2 - clampedW / 2 - 0.08
          ),
          bottomY: clampedBottom,
          width: clampedW,
          height: clampedH,
        });
      }
    }
  }
  return openings;
}

function buildSmartWallGeometry(wall: CadObject, allObjects: CadObject[]): THREE.BufferGeometry {
  const w = Math.max(0.4, wall.params.width ?? 6);
  const h = Math.max(0.5, wall.params.height ?? 3.0);
  const t = Math.max(0.08, wall.params.thickness ?? wall.params.depth ?? 0.22);
  const openings = findWallOpenings(wall, allObjects);

  if (openings.length === 0) {
    const geo = new THREE.BoxGeometry(w, h, t);
    geo.translate(0, h / 2, 0);
    return geo;
  }

  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, h);
  shape.lineTo(-w / 2, h);
  shape.closePath();

  for (const op of openings) {
    const hole = new THREE.Path();
    const x0 = op.centerU - op.width / 2;
    const x1 = op.centerU + op.width / 2;
    const y0 = Math.max(0.005, op.bottomY);
    const y1 = Math.min(h - 0.05, op.bottomY + op.height);
    if (x1 - x0 > 0.1 && y1 - y0 > 0.1) {
      hole.moveTo(x0, y0);
      hole.lineTo(x1, y0);
      hole.lineTo(x1, y1);
      hole.lineTo(x0, y1);
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: t,
    bevelEnabled: false,
    curveSegments: 4,
  });
  geo.translate(0, 0, -t / 2);
  // Normalize UVs to [0..1] across wall width/height so brick & stucco textures match solid BoxGeometry walls seamlessly
  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uvAttr = geo.attributes.uv;
  if (posAttr && uvAttr) {
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);
      const nx = normAttr ? Math.abs(normAttr.getX(i)) : 0;
      const ny = normAttr ? Math.abs(normAttr.getY(i)) : 0;
      if (nx > 0.7) {
        uvAttr.setXY(i, (pz + t / 2) / t, py / h);
      } else if (ny > 0.7) {
        uvAttr.setXY(i, (px + w / 2) / w, (pz + t / 2) / t);
      } else {
        uvAttr.setXY(i, (px + w / 2) / w, py / h);
      }
    }
    uvAttr.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

function buildIBeamGeometry(span: number, h: number, flangeW: number): THREE.BufferGeometry {
  const tf = Math.max(0.015, h * 0.08);
  const tw = Math.max(0.012, flangeW * 0.075);
  const hw = flangeW / 2;
  const hh = h / 2;
  const htw = tw / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, -hh + tf);
  shape.lineTo(htw, -hh + tf);
  shape.lineTo(htw, hh - tf);
  shape.lineTo(hw, hh - tf);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.lineTo(-hw, hh - tf);
  shape.lineTo(-htw, hh - tf);
  shape.lineTo(-htw, -hh + tf);
  shape.lineTo(-hw, -hh + tf);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: false,
  });
  // Orient span along local X axis, bottom at y=0
  geo.rotateY(Math.PI / 2);
  geo.translate(-span / 2, hh, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildTerrainGeometry(grid: TerrainGridData): THREE.BufferGeometry {
  const { size, cells, elevations } = grid;
  const geo = new THREE.PlaneGeometry(size, size, cells, cells);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const elev = elevations[i] ?? 0;
    pos.setY(i, elev);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function addBoltInstancedMesh(
  group: THREE.Group,
  positions: [number, number, number][],
  mat: THREE.Material,
  cadId: string,
  shadowsOn: boolean
) {
  if (positions.length === 0) return;
  const boltGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.055, 6);
  boltGeo.rotateX(Math.PI / 2);
  const inst = new THREE.InstancedMesh(boltGeo, mat, positions.length);
  inst.castShadow = shadowsOn;
  inst.userData.cadId = cadId;
  const dummy = new THREE.Object3D();
  positions.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  group.add(inst);
}

function addRebarCage(
  group: THREE.Group,
  dims: { w: number; h: number; d: number; horizontal?: boolean; barDia?: number; stirrupSpacing?: number },
  rebarMat: THREE.Material,
  cadId: string,
  renderMode: RenderMode
) {
  const cover = 0.035;
  const rMain = ((dims.barDia ?? 16) / 1000) * 0.65;
  const sSpacing = Math.max(0.12, dims.stirrupSpacing ?? 0.22);

  if (dims.horizontal) {
    // Beam rebar cage along X (w = span, h = depth, d = width)
    const span = dims.w - cover * 2;
    const yOff = dims.h / 2 - cover;
    const zOff = dims.d / 2 - cover;
    const barGeo = new THREE.CylinderGeometry(rMain, rMain, span, 8);
    barGeo.rotateZ(Math.PI / 2);
    for (const [yy, zz] of [
      [cover, -zOff],
      [cover, zOff],
      [dims.h - cover, -zOff],
      [dims.h - cover, zOff],
    ]) {
      const m = new THREE.Mesh(barGeo.clone(), rebarMat);
      m.position.set(0, yy, zz);
      m.userData.cadId = cadId;
      group.add(m);
    }
    barGeo.dispose();

    const count = Math.max(2, Math.floor(span / sSpacing));
    const linkGeo = new THREE.BoxGeometry(0.012, Math.max(0.08, dims.h - cover * 1.8), Math.max(0.08, dims.d - cover * 1.8));
    const linkMat = new THREE.MeshBasicMaterial({
      color: renderMode === 'xray' ? 0xf59e0b : 0xb45309,
      wireframe: true,
    });
    const inst = new THREE.InstancedMesh(linkGeo, linkMat, count);
    inst.userData.cadId = cadId;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const x = -span / 2 + (i + 0.5) * (span / count);
      dummy.position.set(x, dims.h / 2, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
    void yOff;
  } else {
    // Column vertical rebar cage (y = 0 .. h)
    const len = dims.h - cover;
    const xOff = Math.max(0.04, dims.w / 2 - cover);
    const zOff = Math.max(0.04, dims.d / 2 - cover);
    const barGeo = new THREE.CylinderGeometry(rMain, rMain, len, 8);
    for (const [xx, zz] of [
      [-xOff, -zOff],
      [xOff, -zOff],
      [xOff, zOff],
      [-xOff, zOff],
    ]) {
      const m = new THREE.Mesh(barGeo.clone(), rebarMat);
      m.position.set(xx, dims.h / 2, zz);
      m.userData.cadId = cadId;
      group.add(m);
    }
    barGeo.dispose();

    const count = Math.max(3, Math.floor(len / sSpacing));
    const linkGeo = new THREE.BoxGeometry(
      Math.max(0.08, dims.w - cover * 1.8),
      0.012,
      Math.max(0.08, dims.d - cover * 1.8)
    );
    const linkMat = new THREE.MeshBasicMaterial({
      color: renderMode === 'xray' ? 0xf59e0b : 0xb45309,
      wireframe: true,
    });
    const inst = new THREE.InstancedMesh(linkGeo, linkMat, count);
    inst.userData.cadId = cadId;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const y = cover + (i / Math.max(1, count - 1)) * (dims.h - cover * 2);
      dummy.position.set(0, y, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }
}

export function buildBimOrStructGroup(
  obj: CadObject,
  allObjects: CadObject[],
  renderMode: RenderMode,
  isSelected: boolean,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  renderQuality: RenderQuality,
  simHeatmapMode: SimHeatmapMode,
  showRebarOverlay = false
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(obj.position.x, obj.position.y, obj.position.z);
  group.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
  group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
  group.userData.cadId = obj.id;

  const shadowsOn =
    !isSoftwareGl &&
    renderQuality !== 'draft' &&
    renderMode !== 'wireframe' &&
    renderMode !== 'xray';

  const makeMat = (preset: MaterialPresetId, color?: string, forceXray = false) => {
    const effMode = forceXray && renderMode !== 'wireframe' ? 'xray' : renderMode;
    return buildCadMaterial(
      preset,
      color || MATERIAL_PRESETS[preset].defaultColor,
      effMode,
      isSelected,
      isSoftwareGl,
      maxAnisotropy,
      renderQuality,
      simHeatmapMode
    );
  };

  const putMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    skipEdges = false
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = shadowsOn;
    m.receiveShadow = !isSoftwareGl && renderQuality !== 'draft';
    m.userData.cadId = obj.id;
    if (!skipEdges) {
      addCrispEdges(m, geo, obj.id, renderMode, isSelected);
    }
    group.add(m);
    return m;
  };

  const p = obj.params;
  let rebarMat: THREE.MeshStandardMaterial | null = null;
  const getRebarMat = () => {
    if (!rebarMat) {
      rebarMat = new THREE.MeshStandardMaterial({
        color: 0xea580c,
        metalness: 0.72,
        roughness: 0.35,
      });
    }
    return rebarMat;
  };

  switch (obj.kind) {
    case 'bim_wall': {
      const geo = buildSmartWallGeometry(obj, allObjects);
      const mat = makeMat(obj.materialPreset ?? 'stucco', obj.color);
      putMesh(geo, mat);
      break;
    }

    case 'bim_door': {
      const w = Math.max(0.6, p.width ?? 1.0);
      const h = Math.max(1.6, p.height ?? 2.1);
      const t = Math.max(0.08, p.thickness ?? 0.16);
      const frameMat = makeMat('aluminum', '#334155');
      const leafMat = makeMat(obj.materialPreset ?? 'wood', obj.color);
      const handleMat = makeMat('chrome', '#e2e8f0');

      putMesh(new THREE.BoxGeometry(0.06, h, t + 0.04), frameMat, [-w / 2 + 0.03, h / 2, 0]);
      putMesh(new THREE.BoxGeometry(0.06, h, t + 0.04), frameMat, [w / 2 - 0.03, h / 2, 0]);
      putMesh(new THREE.BoxGeometry(w, 0.06, t + 0.04), frameMat, [0, h - 0.03, 0]);
      putMesh(new THREE.BoxGeometry(w - 0.12, h - 0.06, 0.05), leafMat, [0, (h - 0.06) / 2, 0]);
      putMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8), handleMat, [w / 2 - 0.16, 1.02, 0.04], [Math.PI / 2, 0, 0]);
      break;
    }

    case 'bim_window': {
      const w = Math.max(0.5, p.width ?? 1.5);
      const h = Math.max(0.5, p.height ?? 1.2);
      const t = Math.max(0.08, p.thickness ?? 0.16);
      const frameMat = makeMat('aluminum', '#1e293b');
      const glassMat = makeMat('glass', '#bae6fd');
      const sillMat = makeMat('stone', '#94a3b8');

      putMesh(new THREE.BoxGeometry(w + 0.08, 0.06, t + 0.08), sillMat, [0, 0.03, 0]);
      putMesh(new THREE.BoxGeometry(w, 0.05, t), frameMat, [0, h - 0.025, 0]);
      putMesh(new THREE.BoxGeometry(0.05, h, t), frameMat, [-w / 2 + 0.025, h / 2, 0]);
      putMesh(new THREE.BoxGeometry(0.05, h, t), frameMat, [w / 2 - 0.025, h / 2, 0]);
      putMesh(new THREE.BoxGeometry(0.04, h - 0.06, t * 0.7), frameMat, [0, h / 2, 0]);
      putMesh(new THREE.BoxGeometry(w - 0.1, h - 0.11, 0.02), glassMat, [0, h / 2, 0]);
      break;
    }

    case 'bim_slab': {
      const w = Math.max(0.5, p.width ?? 8);
      const h = Math.max(0.08, p.height ?? 0.22);
      const d = Math.max(0.5, p.depth ?? 6);
      const geo = new THREE.BoxGeometry(w, h, d);
      geo.translate(0, h / 2, 0);
      putMesh(geo, makeMat(obj.materialPreset ?? 'concrete', obj.color));
      break;
    }

    case 'bim_roof': {
      const w = Math.max(1.0, p.width ?? 8.6);
      const d = Math.max(1.0, p.depth ?? 6.6);
      const pitch = THREE.MathUtils.degToRad(p.pitchDeg ?? 24);
      const rise = Math.max(0.4, (d / 2) * Math.tan(pitch));

      const shape = new THREE.Shape();
      shape.moveTo(-d / 2, 0);
      shape.lineTo(0, rise);
      shape.lineTo(d / 2, 0);
      shape.lineTo(d / 2, 0.16);
      shape.lineTo(0, rise + 0.16);
      shape.lineTo(-d / 2, 0.16);
      shape.closePath();

      const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
      roofGeo.rotateY(Math.PI / 2);
      roofGeo.translate(-w / 2, 0, 0);
      roofGeo.computeVertexNormals();
      putMesh(roofGeo, makeMat(obj.materialPreset ?? 'rooftile', obj.color));

      // Gable end triangles
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-d / 2 + 0.1, 0);
      gableShape.lineTo(0, rise);
      gableShape.lineTo(d / 2 - 0.1, 0);
      gableShape.closePath();
      const gGeo = new THREE.ExtrudeGeometry(gableShape, { depth: w - 0.4, bevelEnabled: false });
      gGeo.rotateY(Math.PI / 2);
      gGeo.translate(-(w - 0.4) / 2, 0, 0);
      putMesh(gGeo, makeMat('stucco', '#e2dcd0'));
      break;
    }

    case 'bim_stair': {
      const w = Math.max(0.7, p.width ?? 1.2);
      const totalH = Math.max(0.6, p.height ?? 3.2);
      const totalD = Math.max(1.2, p.depth ?? 4.2);
      const risers = Math.max(4, Math.min(24, Math.round(p.risers ?? 14)));
      const stepH = totalH / risers;
      const treadD = totalD / risers;
      const stairMat = makeMat(obj.materialPreset ?? 'concrete', obj.color);
      const railMat = makeMat('steel', '#334155');

      for (let i = 0; i < risers; i++) {
        const y = (i + 0.5) * stepH;
        const z = -totalD / 2 + (i + 0.5) * treadD;
        putMesh(new THREE.BoxGeometry(w, stepH, treadD), stairMat, [0, y, z]);
      }

      // Handrail stringers
      const diagLen = Math.hypot(totalH, totalD);
      const slope = Math.atan2(totalH, totalD);
      for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) {
        putMesh(
          new THREE.CylinderGeometry(0.025, 0.025, diagLen, 8),
          railMat,
          [sx, totalH / 2 + 0.9, 0],
          [Math.PI / 2 - slope, 0, 0]
        );
        putMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8), railMat, [sx, 0.45, -totalD / 2 + 0.1]);
        putMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8), railMat, [sx, totalH + 0.45, totalD / 2 - 0.1]);
      }
      break;
    }

    case 'bim_railing': {
      const w = Math.max(0.5, p.width ?? 4.0);
      const h = Math.max(0.7, p.height ?? 1.05);
      const panels = Math.max(1, Math.round(p.panels ?? Math.max(1, Math.round(w / 1.2))));
      const metalMat = makeMat('aluminum', '#cbd5e1');
      const glassMat = makeMat('glass', '#bae6fd');

      putMesh(new THREE.BoxGeometry(w, 0.045, 0.06), metalMat, [0, h, 0]);
      putMesh(new THREE.BoxGeometry(w - 0.08, h - 0.14, 0.018), glassMat, [0, h / 2, 0]);

      const postGeo = new THREE.BoxGeometry(0.045, h, 0.045);
      const inst = new THREE.InstancedMesh(postGeo, metalMat, panels + 1);
      inst.castShadow = shadowsOn;
      inst.userData.cadId = obj.id;
      const dummy = new THREE.Object3D();
      for (let i = 0; i <= panels; i++) {
        dummy.position.set(-w / 2 + (i / panels) * w, h / 2, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
      break;
    }

    case 'bim_curtain_wall': {
      const w = Math.max(1.0, p.width ?? 6.0);
      const h = Math.max(1.5, p.height ?? 3.2);
      const panels = Math.max(2, Math.round(p.panels ?? 5));
      const frameMat = makeMat('aluminum', '#1e293b');
      const glassMat = makeMat('glass', obj.color ?? '#93c5fd');

      putMesh(new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.024), glassMat, [0, h / 2, 0]);

      // Instanced vertical mullions + horizontal transoms
      const mulGeo = new THREE.BoxGeometry(0.065, h, 0.14);
      const inst = new THREE.InstancedMesh(mulGeo, frameMat, panels + 1);
      inst.castShadow = shadowsOn;
      inst.userData.cadId = obj.id;
      const dummy = new THREE.Object3D();
      for (let i = 0; i <= panels; i++) {
        dummy.position.set(-w / 2 + (i / panels) * w, h / 2, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);

      putMesh(new THREE.BoxGeometry(w, 0.07, 0.14), frameMat, [0, 0.035, 0]);
      putMesh(new THREE.BoxGeometry(w, 0.07, 0.14), frameMat, [0, h * 0.52, 0]);
      putMesh(new THREE.BoxGeometry(w, 0.07, 0.14), frameMat, [0, h - 0.035, 0]);
      break;
    }

    case 'mep_pipe': {
      const span = Math.max(0.4, p.span ?? p.width ?? 5.0);
      const r = Math.max(0.025, p.radius ?? 0.08);
      const pipeMat = makeMat(obj.materialPreset ?? 'copper', obj.color ?? '#0284c7');
      const flangeMat = makeMat('steel', '#334155');
      putMesh(
        new THREE.CylinderGeometry(r, r, span, 16),
        pipeMat,
        [0, 0, 0],
        [0, 0, Math.PI / 2]
      );
      putMesh(
        new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.05, 16),
        flangeMat,
        [-span / 2 + 0.025, 0, 0],
        [0, 0, Math.PI / 2]
      );
      putMesh(
        new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.05, 16),
        flangeMat,
        [span / 2 - 0.025, 0, 0],
        [0, 0, Math.PI / 2]
      );
      break;
    }

    case 'mep_duct': {
      const span = Math.max(0.5, p.span ?? p.width ?? 5.5);
      const h = Math.max(0.15, p.height ?? 0.35);
      const d = Math.max(0.2, p.depth ?? 0.55);
      const ductMat = makeMat('aluminum', obj.color ?? '#94a3b8');
      const collarMat = makeMat('steel', '#475569');
      putMesh(new THREE.BoxGeometry(span, h, d), ductMat);
      for (const x of [-span / 2 + 0.04, 0, span / 2 - 0.04]) {
        putMesh(new THREE.BoxGeometry(0.04, h + 0.06, d + 0.06), collarMat, [x, 0, 0]);
      }
      break;
    }

    case 'mep_conduit': {
      const span = Math.max(0.5, p.span ?? p.width ?? 4.5);
      const r = Math.max(0.015, p.radius ?? 0.032);
      const condMat = makeMat('polymer', obj.color ?? '#eab308');
      const boxMat = makeMat('steel', '#334155');
      putMesh(
        new THREE.CylinderGeometry(r, r, span, 12),
        condMat,
        [0, 0, 0],
        [0, 0, Math.PI / 2]
      );
      putMesh(new THREE.BoxGeometry(0.18, 0.14, 0.14), boxMat, [0, 0, 0]);
      break;
    }

    case 'struct_footing': {
      const w = Math.max(0.6, p.width ?? 1.6);
      const h = Math.max(0.2, p.height ?? 0.45);
      const d = Math.max(0.6, p.depth ?? 1.6);
      const geo = new THREE.BoxGeometry(w, h, d);
      geo.translate(0, h / 2, 0);
      const forceXray = showRebarOverlay || renderMode === 'xray';
      putMesh(geo, makeMat('concrete', obj.color, forceXray));

      // Bottom rebar grid inside footing (visible in X-Ray or Rebar Overlay)
      if (forceXray) {
        const rbMat = getRebarMat();
        const bars = 5;
        for (let i = 0; i < bars; i++) {
          const off = -w * 0.4 + (i / (bars - 1)) * w * 0.8;
          const bx = new THREE.CylinderGeometry(0.01, 0.01, d - 0.1, 6);
          bx.rotateX(Math.PI / 2);
          putMesh(bx, rbMat, [off, 0.08, 0], [0, 0, 0], true);

          const bz = new THREE.CylinderGeometry(0.01, 0.01, w - 0.1, 6);
          bz.rotateZ(Math.PI / 2);
          putMesh(bz, rbMat, [0, 0.1, off * (d / w)], [0, 0, 0], true);
        }
      }
      break;
    }

    case 'struct_column': {
      const w = Math.max(0.18, p.width ?? 0.35);
      const h = Math.max(0.5, p.height ?? 3.2);
      const d = Math.max(0.18, p.depth ?? 0.35);
      const forceXray = showRebarOverlay || renderMode === 'xray';
      const geo = new THREE.BoxGeometry(w, h, d);
      geo.translate(0, h / 2, 0);
      putMesh(geo, makeMat('concrete', obj.color, forceXray));
      if (forceXray) {
        addRebarCage(
          group,
          { w, h, d, barDia: p.rebarBarDia ?? 16, stirrupSpacing: p.stirrupSpacing ?? 0.2 },
          getRebarMat(),
          obj.id,
          renderMode
        );
      }
      break;
    }

    case 'struct_beam': {
      const span = Math.max(0.6, p.span ?? p.width ?? 5.0);
      const h = Math.max(0.2, p.height ?? 0.45);
      const d = Math.max(0.15, p.depth ?? 0.25);
      const forceXray = showRebarOverlay || renderMode === 'xray';
      const geo = new THREE.BoxGeometry(span, h, d);
      geo.translate(0, h / 2, 0);
      putMesh(geo, makeMat('concrete', obj.color, forceXray));
      if (forceXray) {
        addRebarCage(
          group,
          { w: span, h, d, horizontal: true, barDia: p.rebarBarDia ?? 16, stirrupSpacing: p.stirrupSpacing ?? 0.18 },
          getRebarMat(),
          obj.id,
          renderMode
        );
      }
      break;
    }

    case 'struct_ibeam': {
      const span = Math.max(0.8, p.span ?? p.width ?? 5.5);
      const h = Math.max(0.15, p.height ?? 0.28);
      const flangeW = Math.max(0.08, p.depth ?? 0.16);
      const steelMat = makeMat(obj.materialPreset ?? 'steel', obj.color);
      putMesh(buildIBeamGeometry(span, h, flangeW), steelMat);
      // Welded end connection plates + bolts
      const plateGeo = new THREE.BoxGeometry(0.022, h + 0.04, flangeW + 0.04);
      putMesh(plateGeo, steelMat, [-span / 2 + 0.011, h / 2, 0]);
      putMesh(plateGeo.clone(), steelMat, [span / 2 - 0.011, h / 2, 0]);
      addBoltInstancedMesh(
        group,
        [
          [-span / 2 + 0.02, h * 0.25, -flangeW * 0.35],
          [-span / 2 + 0.02, h * 0.25, flangeW * 0.35],
          [-span / 2 + 0.02, h * 0.75, -flangeW * 0.35],
          [-span / 2 + 0.02, h * 0.75, flangeW * 0.35],
          [span / 2 - 0.02, h * 0.25, -flangeW * 0.35],
          [span / 2 - 0.02, h * 0.25, flangeW * 0.35],
          [span / 2 - 0.02, h * 0.75, -flangeW * 0.35],
          [span / 2 - 0.02, h * 0.75, flangeW * 0.35],
        ],
        makeMat('chrome', '#cbd5e1'),
        obj.id,
        shadowsOn
      );
      break;
    }

    case 'struct_truss': {
      const span = Math.max(2.0, p.span ?? p.width ?? 8.0);
      const h = Math.max(0.4, p.height ?? 1.1);
      const bays = Math.max(2, Math.round(p.panels ?? 6));
      const steelMat = makeMat(obj.materialPreset ?? 'steel', obj.color);
      const boltMat = makeMat('chrome', '#e2e8f0');
      const bayW = span / bays;

      // Bottom chord
      putMesh(new THREE.BoxGeometry(span, 0.075, 0.08), steelMat, [0, 0.04, 0]);

      // Pitched top chords
      const halfSpan = span / 2;
      const chordLen = Math.hypot(halfSpan, h);
      const slope = Math.atan2(h, halfSpan);
      putMesh(
        new THREE.BoxGeometry(chordLen, 0.075, 0.08),
        steelMat,
        [-halfSpan / 2, h / 2 + 0.04, 0],
        [0, 0, slope]
      );
      putMesh(
        new THREE.BoxGeometry(chordLen, 0.075, 0.08),
        steelMat,
        [halfSpan / 2, h / 2 + 0.04, 0],
        [0, 0, -slope]
      );

      // Web verticals, diagonals & gusset bolt positions
      const boltCoords: [number, number, number][] = [];
      for (let i = 1; i < bays; i++) {
        const x = -halfSpan + i * bayW;
        const topY = h * (1 - Math.abs(x) / halfSpan) + 0.04;
        putMesh(new THREE.BoxGeometry(0.055, topY, 0.06), steelMat, [x, topY / 2, 0]);
        boltCoords.push([x, 0.05, 0.045], [x, topY - 0.03, 0.045]);

        if (i < bays / 2) {
          const nx = x + bayW;
          const nTopY = h * (1 - Math.abs(nx) / halfSpan) + 0.04;
          const diagLen = Math.hypot(bayW, nTopY - 0.04);
          const dAng = Math.atan2(nTopY - 0.04, bayW);
          putMesh(
            new THREE.BoxGeometry(diagLen, 0.045, 0.05),
            steelMat,
            [(x + nx) / 2, (0.04 + nTopY) / 2, 0],
            [0, 0, dAng]
          );
        } else if (i > bays / 2) {
          const px = x - bayW;
          const pTopY = h * (1 - Math.abs(px) / halfSpan) + 0.04;
          const diagLen = Math.hypot(bayW, pTopY - 0.04);
          const dAng = Math.atan2(pTopY - 0.04, -bayW);
          putMesh(
            new THREE.BoxGeometry(diagLen, 0.045, 0.05),
            steelMat,
            [(x + px) / 2, (0.04 + pTopY) / 2, 0],
            [0, 0, dAng]
          );
        }
      }
      addBoltInstancedMesh(group, boltCoords, boltMat, obj.id, shadowsOn);
      break;
    }

    case 'struct_gusset': {
      const w = Math.max(0.2, p.width ?? 0.45);
      const h = Math.max(0.2, p.height ?? 0.35);
      const t = Math.max(0.012, p.thickness ?? 0.02);
      const steelMat = makeMat('steel', obj.color);
      const weldMat = makeMat('copper', '#f59e0b');
      const boltMat = makeMat('chrome', '#e2e8f0');

      putMesh(new THREE.BoxGeometry(w, h, t), steelMat, [0, h / 2, 0]);
      // Fillet weld beads along edges
      putMesh(new THREE.CylinderGeometry(0.012, 0.012, w * 0.9, 6), weldMat, [0, 0.012, t / 2 + 0.008], [0, 0, Math.PI / 2]);
      putMesh(new THREE.CylinderGeometry(0.012, 0.012, w * 0.9, 6), weldMat, [0, 0.012, -t / 2 - 0.008], [0, 0, Math.PI / 2]);

      const cols = Math.max(2, Math.round((p.boltCount ?? 6) / 2));
      const bolts: [number, number, number][] = [];
      for (let c = 0; c < cols; c++) {
        const bx = -w * 0.34 + (c / Math.max(1, cols - 1)) * w * 0.68;
        bolts.push([bx, h * 0.3, 0], [bx, h * 0.72, 0]);
      }
      addBoltInstancedMesh(group, bolts, boltMat, obj.id, shadowsOn);
      break;
    }

    case 'site_terrain': {
      const grid = p.terrainGrid ?? createDefaultTerrainGrid(24, 12);
      const geo = buildTerrainGeometry(grid);
      const mat = makeMat(obj.materialPreset ?? 'grass', obj.color);
      const mesh = putMesh(geo, mat, [0, 0, 0], [0, 0, 0], true);
      mesh.castShadow = false;

      // Topographic Contour Isolines (every 0.2m elevation step)
      const { size, cells, elevations, targetElevation } = grid;
      const contourPts: number[] = [];
      const step = size / cells;
      const half = size / 2;
      const elevAt = (r: number, c: number) => elevations[r * (cells + 1) + c] ?? 0;

      for (let level = -1.2; level <= 1.6; level += 0.2) {
        for (let r = 0; r < cells; r++) {
          for (let c = 0; c < cells; c++) {
            const e00 = elevAt(r, c);
            const e10 = elevAt(r, c + 1);
            const e01 = elevAt(r + 1, c);
            const e11 = elevAt(r + 1, c + 1);
            const minE = Math.min(e00, e10, e01, e11);
            const maxE = Math.max(e00, e10, e01, e11);
            if (level < minE || level > maxE) continue;
            const x0 = -half + c * step;
            const z0 = -half + r * step;
            contourPts.push(x0, level + 0.02, z0, x0 + step, level + 0.02, z0 + step);
          }
        }
      }
      if (contourPts.length > 0) {
        const cGeo = new THREE.BufferGeometry();
        cGeo.setAttribute('position', new THREE.Float32BufferAttribute(contourPts, 3));
        const cMat = new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.6 });
        const cLines = new THREE.LineSegments(cGeo, cMat);
        cLines.userData.cadId = obj.id;
        group.add(cLines);
      }

      // Target FFL Cut/Fill Reference Wireframe Plane
      const fflGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(size * 0.65, size * 0.65));
      fflGeo.rotateX(-Math.PI / 2);
      const fflLine = new THREE.LineSegments(
        fflGeo,
        new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
      );
      fflLine.position.y = targetElevation + 0.01;
      fflLine.userData.cadId = obj.id;
      group.add(fflLine);
      break;
    }

    case 'site_boundary': {
      const pts = p.points && p.points.length >= 3
        ? p.points
        : [
            { x: -10, z: -8 },
            { x: 10, z: -8 },
            { x: 10, z: 8 },
            { x: -10, z: 8 },
          ];
      const vPts = pts.map((pt) => new THREE.Vector3(pt.x, 0.05, pt.z));
      vPts.push(vPts[0].clone());
      const lineGeo = new THREE.BufferGeometry().setFromPoints(vPts);
      const lineMat = new THREE.LineBasicMaterial({
        color: isSelected ? 0x22d3ee : 0xf43f5e,
      });
      const border = new THREE.Line(lineGeo, lineMat);
      border.userData.cadId = obj.id;
      group.add(border);

      // Corner cadastral boundary beacons (InstancedMesh)
      const beaconGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.45, 10);
      const beaconMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
      const inst = new THREE.InstancedMesh(beaconGeo, beaconMat, pts.length);
      inst.userData.cadId = obj.id;
      const dummy = new THREE.Object3D();
      pts.forEach((pt, idx) => {
        dummy.position.set(pt.x, 0.225, pt.z);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
      break;
    }

    case 'point_cloud': {
      const data = p.pointCloudData;
      if (data && data.positions.length >= 3) {
        const pcGeo = new THREE.BufferGeometry();
        pcGeo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
        if (data.colors && data.colors.length === data.positions.length) {
          pcGeo.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
        }
        const pcMat = new THREE.PointsMaterial({
          size: 0.11,
          vertexColors: Boolean(data.colors && data.colors.length === data.positions.length),
          color: isSelected ? 0x22d3ee : 0x38bdf8,
        });
        const points = new THREE.Points(pcGeo, pcMat);
        points.userData.cadId = obj.id;
        group.add(points);
      }
      break;
    }

    case 'site_drainage': {
      const span = Math.max(2, p.span ?? p.width ?? 7.0);
      const upvcMat = makeMat('polymer', '#ea580c');
      const concMat = makeMat('concrete', '#94a3b8');
      const coverMat = makeMat('steel', '#334155');
      // 150mm sloped uPVC sewer run
      putMesh(
        new THREE.CylinderGeometry(0.08, 0.08, span, 14),
        upvcMat,
        [0, 0.14, 0],
        [0, 0, Math.PI / 2 - 0.025]
      );
      // Two inspection manholes (start + end)
      for (const mx of [-span / 2, span / 2]) {
        putMesh(new THREE.BoxGeometry(0.75, 0.55, 0.75), concMat, [mx, 0.275, 0]);
        putMesh(new THREE.BoxGeometry(0.62, 0.05, 0.62), coverMat, [mx, 0.57, 0]);
      }
      break;
    }

    case 'site_septic': {
      const w = Math.max(2.2, p.width ?? 3.4);
      const h = Math.max(1.0, p.height ?? 1.5);
      const d = Math.max(1.2, p.depth ?? 1.8);
      const concMat = makeMat('concrete', '#94a3b8');
      const coverMat = makeMat('steel', '#334155');
      const stoneMat = makeMat('stone', '#64748b');
      const pipeMat = makeMat('polymer', '#e2e8f0');
      // Main 2-chamber buried/semi-submerged septic tank body
      putMesh(new THREE.BoxGeometry(w * 0.62, h, d), concMat, [-w * 0.18, h * 0.35, 0]);
      // Two cast-iron inspection covers
      putMesh(new THREE.BoxGeometry(0.55, 0.06, 0.55), coverMat, [-w * 0.32, h * 0.87, 0]);
      putMesh(new THREE.BoxGeometry(0.55, 0.06, 0.55), coverMat, [-w * 0.04, h * 0.87, 0]);
      // Vent stack pipe
      putMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 10), pipeMat, [-w * 0.42, h * 0.85 + 0.7, -d * 0.3]);
      // Connected cylindrical soakaway pit
      putMesh(new THREE.CylinderGeometry(d * 0.46, d * 0.46, h * 0.85, 16), stoneMat, [w * 0.34, h * 0.3, 0]);
      putMesh(
        new THREE.CylinderGeometry(0.06, 0.06, w * 0.3, 10),
        pipeMat,
        [w * 0.12, h * 0.6, 0],
        [0, 0, Math.PI / 2]
      );
      break;
    }

    case 'furn_sofa': {
      const w = Math.max(1.4, p.width ?? 2.3);
      const h = Math.max(0.65, p.height ?? 0.85);
      const d = Math.max(0.75, p.depth ?? 0.95);
      const fabMat = makeMat('polymer', obj.color ?? '#475569');
      const woodMat = makeMat('wood', '#78350f');
      // Base frame + 4 timber legs
      for (const lx of [-w * 0.44, w * 0.44]) {
        for (const lz of [-d * 0.4, d * 0.4]) {
          putMesh(new THREE.CylinderGeometry(0.03, 0.02, 0.14, 8), woodMat, [lx, 0.07, lz]);
        }
      }
      putMesh(new THREE.BoxGeometry(w, 0.24, d), fabMat, [0, 0.26, 0]);
      putMesh(new THREE.BoxGeometry(w * 0.86, 0.14, d * 0.78), fabMat, [0, 0.45, 0.06]);
      putMesh(new THREE.BoxGeometry(w, h - 0.34, 0.18), fabMat, [0, 0.34 + (h - 0.34) / 2, -d / 2 + 0.09]);
      putMesh(new THREE.BoxGeometry(0.16, h * 0.52, d), fabMat, [-w / 2 + 0.08, 0.14 + h * 0.26, 0]);
      putMesh(new THREE.BoxGeometry(0.16, h * 0.52, d), fabMat, [w / 2 - 0.08, 0.14 + h * 0.26, 0]);
      break;
    }

    case 'furn_bed': {
      const w = Math.max(1.0, p.width ?? 1.8);
      const d = Math.max(1.6, p.depth ?? 2.1);
      const woodMat = makeMat('wood', '#7c4a2d');
      const linenMat = makeMat('stucco', '#f1f5f9');
      const blanketMat = makeMat('polymer', obj.color ?? '#0ea5e9');
      putMesh(new THREE.BoxGeometry(w, 0.24, d), woodMat, [0, 0.2, 0]);
      putMesh(new THREE.BoxGeometry(w + 0.06, 1.05, 0.1), woodMat, [0, 0.525, -d / 2 + 0.05]);
      putMesh(new THREE.BoxGeometry(w * 0.92, 0.24, d * 0.92), linenMat, [0, 0.44, 0.04]);
      putMesh(new THREE.BoxGeometry(w * 0.94, 0.06, d * 0.58), blanketMat, [0, 0.55, d * 0.16]);
      putMesh(new THREE.BoxGeometry(w * 0.38, 0.12, 0.38), linenMat, [-w * 0.24, 0.62, -d * 0.32]);
      putMesh(new THREE.BoxGeometry(w * 0.38, 0.12, 0.38), linenMat, [w * 0.24, 0.62, -d * 0.32]);
      break;
    }

    case 'furn_kitchen': {
      const w = Math.max(1.6, p.width ?? 2.8);
      const h = Math.max(0.75, p.height ?? 0.9);
      const d = Math.max(0.55, p.depth ?? 0.72);
      const cabMat = makeMat('wood', '#9a6b4c');
      const topMat = makeMat('slate', '#1e293b');
      const sinkMat = makeMat('chrome', '#e2e8f0');
      putMesh(new THREE.BoxGeometry(w, h - 0.06, d), cabMat, [0, (h - 0.06) / 2, 0]);
      putMesh(new THREE.BoxGeometry(w + 0.04, 0.06, d + 0.04), topMat, [0, h - 0.03, 0]);
      putMesh(new THREE.BoxGeometry(0.68, 0.04, 0.46), sinkMat, [-w * 0.2, h + 0.01, 0]);
      putMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), sinkMat, [-w * 0.2, h + 0.14, -d * 0.32]);
      break;
    }

    case 'furn_bath': {
      const cerMat = makeMat('stucco', '#f8fafc');
      const chromeMat = makeMat('chrome', '#e2e8f0');
      const glassMat = makeMat('glass', '#bae6fd');
      // WC pedestal + cistern
      putMesh(new THREE.CylinderGeometry(0.18, 0.15, 0.42, 14), cerMat, [-0.65, 0.21, 0.08]);
      putMesh(new THREE.BoxGeometry(0.4, 0.42, 0.2), cerMat, [-0.65, 0.62, -0.18]);
      // Vanity basin + faucet
      putMesh(new THREE.BoxGeometry(0.65, 0.82, 0.48), makeMat('wood', '#78350f'), [0.1, 0.41, -0.05]);
      putMesh(new THREE.CylinderGeometry(0.22, 0.16, 0.14, 16), cerMat, [0.1, 0.88, -0.02]);
      putMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), chromeMat, [0.1, 0.94, -0.18]);
      // Walk-in shower glass screen
      putMesh(new THREE.BoxGeometry(0.95, 0.08, 0.95), cerMat, [1.05, 0.04, 0.1]);
      putMesh(new THREE.BoxGeometry(0.03, 2.0, 0.92), glassMat, [0.58, 1.04, 0.1]);
      break;
    }

    case 'furn_dining': {
      const w = Math.max(1.2, p.width ?? 1.9);
      const d = Math.max(0.8, p.depth ?? 1.0);
      const woodMat = makeMat('wood', '#854d27');
      const seatMat = makeMat('polymer', '#475569');
      // Table top + 4 legs
      putMesh(new THREE.BoxGeometry(w, 0.06, d), woodMat, [0, 0.76, 0]);
      for (const lx of [-w * 0.42, w * 0.42]) {
        for (const lz of [-d * 0.38, d * 0.38]) {
          putMesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), woodMat, [lx, 0.37, lz]);
        }
      }
      // 6 chairs
      const chairXs = [-w * 0.32, 0, w * 0.32];
      for (const cx of chairXs) {
        for (const side of [-1, 1]) {
          const cz = side * (d * 0.64);
          putMesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), seatMat, [cx, 0.46, cz]);
          putMesh(new THREE.BoxGeometry(0.42, 0.46, 0.05), woodMat, [cx, 0.72, cz + side * 0.19]);
          putMesh(new THREE.BoxGeometry(0.36, 0.44, 0.36), woodMat, [cx, 0.22, cz]);
        }
      }
      break;
    }

    case 'furn_car': {
      const w = Math.max(3.6, p.width ?? 4.4);
      const h = Math.max(1.2, p.height ?? 1.48);
      const d = Math.max(1.5, p.depth ?? 1.85);
      const paintMat = makeMat(obj.materialPreset ?? 'car_paint', obj.color ?? '#0284c7');
      const glassMat = makeMat('glass', '#1e293b');
      const tireMat = makeMat('polymer', '#18181b');
      const rimMat = makeMat('chrome', '#e2e8f0');

      const hi = new THREE.Group();
      const addHi = (geo: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => {
        const mesh = new THREE.Mesh(geo, m);
        mesh.position.set(...pos);
        mesh.rotation.set(...rot);
        mesh.castShadow = shadowsOn;
        mesh.receiveShadow = !isSoftwareGl && renderQuality !== 'draft';
        mesh.userData.cadId = obj.id;
        addCrispEdges(mesh, geo, obj.id, renderMode, isSelected);
        hi.add(mesh);
      };

      // Lower chassis + sculpted upper cabin
      addHi(new THREE.BoxGeometry(w, h * 0.42, d), paintMat, [0, 0.26 + h * 0.21, 0]);
      addHi(new THREE.BoxGeometry(w * 0.54, h * 0.38, d * 0.86), glassMat, [-w * 0.04, 0.26 + h * 0.6, 0]);
      addHi(new THREE.BoxGeometry(w * 0.46, 0.07, d * 0.82), paintMat, [-w * 0.04, 0.26 + h * 0.8, 0]);
      // 4 wheels & alloy rims
      for (const wx of [-w * 0.31, w * 0.31]) {
        for (const wz of [-d * 0.46, d * 0.46]) {
          addHi(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 18), tireMat, [wx, 0.32, wz], [Math.PI / 2, 0, 0]);
          addHi(new THREE.CylinderGeometry(0.2, 0.2, 0.24, 12), rimMat, [wx, 0.32, wz], [Math.PI / 2, 0, 0]);
        }
      }

      // Low-detail LOD proxy beyond 35m for 60 FPS multi-vehicle sites
      const lo = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.82, d), paintMat);
      lo.position.set(0, h * 0.41, 0);
      lo.userData.cadId = obj.id;

      const lod = new THREE.LOD();
      lod.addLevel(hi, 0);
      lod.addLevel(lo, 35);
      lod.userData.cadId = obj.id;
      group.add(lod);
      break;
    }

    case 'spatial_5d': {
      return buildSpatial5DGroup(
        obj,
        renderMode,
        isSelected,
        isSoftwareGl,
        maxAnisotropy,
        renderQuality,
        simHeatmapMode,
        0
      );
    }

    default:
      break;
  }

  return group;
}

export function buildMergedBimGeometry(
  obj: CadObject,
  allObjects: CadObject[]
): THREE.BufferGeometry {
  const tempGroup = buildBimOrStructGroup(
    obj,
    allObjects,
    'shaded',
    false,
    true,
    1,
    'draft',
    'none',
    false
  );
  const geos: THREE.BufferGeometry[] = [];
  tempGroup.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4()
    .compose(
      new THREE.Vector3(obj.position.x, obj.position.y, obj.position.z),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(obj.rotation.x, obj.rotation.y, obj.rotation.z)
      ),
      new THREE.Vector3(obj.scale.x, obj.scale.y, obj.scale.z)
    )
    .invert();
  const instMat = new THREE.Matrix4();
  const combinedMat = new THREE.Matrix4();

  tempGroup.traverse((child) => {
    if (child.userData.isEdgeOutline) return;
    if (child instanceof THREE.InstancedMesh) {
      const base = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, instMat);
        combinedMat.multiplyMatrices(rootInv, child.matrixWorld).multiply(instMat);
        const g = base.clone();
        g.applyMatrix4(combinedMat);
        if (!g.attributes.normal) g.computeVertexNormals();
        for (const attr of Object.keys(g.attributes)) {
          if (attr !== 'position' && attr !== 'normal') g.deleteAttribute(attr);
        }
        geos.push(g);
      }
      if (base !== child.geometry) base.dispose();
    } else if (child instanceof THREE.Mesh) {
      const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
      const localMat = new THREE.Matrix4().multiplyMatrices(rootInv, child.matrixWorld);
      g.applyMatrix4(localMat);
      if (!g.attributes.normal) g.computeVertexNormals();
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal') g.deleteAttribute(attr);
      }
      geos.push(g);
    }
  });

  tempGroup.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.InstancedMesh ||
      child instanceof THREE.Line ||
      child instanceof THREE.LineSegments ||
      child instanceof THREE.Points
    ) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });

  if (geos.length === 0) return new THREE.BoxGeometry(1, 1, 1);
  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged || new THREE.BoxGeometry(1, 1, 1);
}

// Estimate object AABB in world space quickly for MEP Clash Detection
function estimateWorldBox3(obj: CadObject): THREE.Box3 {
  const p = obj.params;
  let w = p.span ?? p.width ?? (p.radius ? p.radius * 2 : 1.2);
  let h = p.height ?? (p.radius ? p.radius * 2 : 1.2);
  let d = p.depth ?? p.thickness ?? (p.radius ? p.radius * 2 : 1.2);

  if (obj.kind === 'mep_pipe' || obj.kind === 'mep_conduit') {
    const r = p.radius ?? (obj.kind === 'mep_pipe' ? 0.08 : 0.032);
    w = p.span ?? p.width ?? 5.0;
    h = r * 2;
    d = r * 2;
  } else if (obj.kind === 'mep_duct') {
    w = p.span ?? p.width ?? 5.5;
    h = p.height ?? 0.35;
    d = p.depth ?? 0.55;
  } else if (obj.kind === 'box') {
    w = p.width ?? 2;
    h = p.height ?? 2;
    d = p.depth ?? 2;
  }

  w *= Math.abs(obj.scale.x);
  h *= Math.abs(obj.scale.y);
  d *= Math.abs(obj.scale.z);

  // Account for Y rotation on XZ extent
  const cos = Math.abs(Math.cos(obj.rotation.y));
  const sin = Math.abs(Math.sin(obj.rotation.y));
  const rx = (w * cos + d * sin) * 0.5;
  const rz = (w * sin + d * cos) * 0.5;

  const baseCentered =
    obj.kind.startsWith('bim_') ||
    obj.kind.startsWith('furn_') ||
    obj.kind.startsWith('site_') ||
    obj.kind === 'struct_column' ||
    obj.kind === 'struct_beam' ||
    obj.kind === 'struct_footing' ||
    obj.kind === 'struct_ibeam' ||
    obj.kind === 'struct_truss' ||
    obj.kind === 'struct_gusset';

  if (obj.kind === 'spatial_5d') {
    const s = (p.spatial5d?.size ?? 1.85) * 2.2;
    w = s;
    h = s;
    d = s;
  }

  const minY = baseCentered ? obj.position.y : obj.position.y - h * 0.5;
  const maxY = baseCentered ? obj.position.y + h : obj.position.y + h * 0.5;

  return new THREE.Box3(
    new THREE.Vector3(obj.position.x - rx, minY, obj.position.z - rz),
    new THREE.Vector3(obj.position.x + rx, maxY, obj.position.z + rz)
  );
}

export function detectMepClashes(objects: CadObject[], layers: CadLayer[]): MepClash[] {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const visible3D = objects.filter((o) => {
    if (!o.is3D || !o.visible) return false;
    if (o.kind === 'site_terrain' || o.kind === 'site_boundary' || o.kind === 'point_cloud') return false;
    const l = layerMap.get(o.layerId);
    return l ? l.visible : true;
  });

  const mepItems = visible3D.filter(
    (o) =>
      o.kind === 'mep_pipe' ||
      o.kind === 'mep_duct' ||
      o.kind === 'mep_conduit' ||
      (o.kind === 'prefab' && (o.params.prefabKind === 'gutter_pipe' || o.params.prefabKind === 'hvac_unit'))
  );

  const structuralOrBim = visible3D.filter(
    (o) =>
      o.kind.startsWith('struct_') ||
      o.kind === 'bim_wall' ||
      o.kind === 'bim_slab' ||
      o.kind === 'bim_beam' as string ||
      o.kind === 'box' ||
      o.kind === 'extrusion' ||
      o.kind.startsWith('mep_')
  );

  const boxes = new Map<string, THREE.Box3>();
  for (const o of visible3D) {
    boxes.set(o.id, estimateWorldBox3(o));
  }

  const clashes: MepClash[] = [];
  const seenPairs = new Set<string>();
  const inter = new THREE.Box3();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();

  for (const mep of mepItems) {
    const bA = boxes.get(mep.id)!;
    for (const target of structuralOrBim) {
      if (target.id === mep.id) continue;
      const pairKey = mep.id < target.id ? `${mep.id}::${target.id}` : `${target.id}::${mep.id}`;
      if (seenPairs.has(pairKey)) continue;

      const bB = boxes.get(target.id);
      if (!bB) continue;

      if (bA.intersectsBox(bB)) {
        inter.copy(bA).intersect(bB);
        inter.getSize(size);
        // Ignore tiny hairline grazing (< 2cm overlap)
        if (size.x > 0.02 && size.y > 0.02 && size.z > 0.02) {
          seenPairs.add(pairKey);
          inter.getCenter(center);
          const isStruct = target.kind.startsWith('struct_') || target.kind === 'bim_slab';
          clashes.push({
            id: `clash-${pairKey}`,
            aId: mep.id,
            aName: mep.name,
            bId: target.id,
            bName: target.name,
            point: {
              x: Number(center.x.toFixed(3)),
              y: Number(center.y.toFixed(3)),
              z: Number(center.z.toFixed(3)),
            },
            radius: Math.max(0.18, Math.min(0.55, size.length() * 0.45)),
            severity: isStruct ? 'critical' : 'warning',
          });
        }
      }
    }
  }

  return clashes;
}

export const DEFAULT_LEVELS: BuildingLevel[] = [
  { id: 'lvl-found', name: 'Foundation', elevation: -0.9, height: 0.9, visible: true },
  { id: 'lvl-ground', name: 'Ground Floor', elevation: 0.0, height: 3.2, visible: true },
  { id: 'lvl-first', name: 'First Floor', elevation: 3.2, height: 3.2, visible: true },
  { id: 'lvl-roof', name: 'Roof Level', elevation: 6.4, height: 2.4, visible: true },
];
