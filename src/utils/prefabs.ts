import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CadObject,
  CadPrefabKind,
  MaterialPresetId,
  RenderMode,
  RenderQuality,
  SimHeatmapMode,
} from '../types/cad';
import {
  applySimHeatmapShader,
  createProceduralTexture,
  ProceduralTextureKind,
} from './materials';

export type PrefabCategory = 'envelope' | 'facade' | 'equipment' | 'nature';

export interface PrefabCatalogItem {
  kind: CadPrefabKind;
  label: string;
  category: PrefabCategory;
  defaultMaterial: MaterialPresetId;
  summary: string;
}

export const PREFAB_CATALOG: PrefabCatalogItem[] = [
  // Envelope: Masonry, Walls & Roofing
  { kind: 'brick_wall', label: 'Brick Wall', category: 'envelope', defaultMaterial: 'brick', summary: 'Running-bond brick wall with plinth & stone coping' },
  { kind: 'brick_pillar', label: 'Brick Pillar', category: 'envelope', defaultMaterial: 'brick', summary: 'Masonry column with stepped base & cap' },
  { kind: 'foundation_slab', label: 'Foundation Slab', category: 'envelope', defaultMaterial: 'concrete', summary: 'Chamfered concrete foundation pad' },
  { kind: 'gable_roof', label: 'Gable Tile Roof', category: 'envelope', defaultMaterial: 'rooftile', summary: 'Pitched clay-tile roof with ridge cap & rafters' },
  { kind: 'hip_roof', label: 'Hip Slate Roof', category: 'envelope', defaultMaterial: 'slate', summary: '4-slope hipped roof with ridge & soffit trim' },
  { kind: 'flat_roof', label: 'Flat Parapet Roof', category: 'envelope', defaultMaterial: 'concrete', summary: 'Coping parapet roof with skylight' },
  { kind: 'tiled_patio', label: 'Tiled Patio Deck', category: 'envelope', defaultMaterial: 'paver', summary: 'Porcelain & stone tiled patio with border' },
  { kind: 'paver_path', label: 'Stone Walkway', category: 'envelope', defaultMaterial: 'paver', summary: 'Interlocking paver path with granite curbs' },

  // Facade: Doors, Windows, Stairs & Balconies
  { kind: 'entry_door', label: 'Double Entry Door', category: 'facade', defaultMaterial: 'wood', summary: 'Timber paneled entry doors, frame, handles & step' },
  { kind: 'garage_door', label: 'Garage Roll Door', category: 'facade', defaultMaterial: 'aluminum', summary: 'Sectional slatted garage door & concrete portal' },
  { kind: 'window_unit', label: 'Casement Window', category: 'facade', defaultMaterial: 'glass', summary: 'Framed twin-pane window with mullions & sill' },
  { kind: 'bay_window', label: 'Bay Window', category: 'facade', defaultMaterial: 'glass', summary: 'Projecting 3-pane bay window with roof hood' },
  { kind: 'exterior_stairs', label: 'Exterior Stairs', category: 'facade', defaultMaterial: 'concrete', summary: '5-step entry stair flight with steel handrails' },
  { kind: 'balcony', label: 'Glass Balcony', category: 'facade', defaultMaterial: 'glass', summary: 'Cantilevered slab deck with aluminum & glass rail' },
  { kind: 'pergola', label: 'Porch Pergola', category: 'facade', defaultMaterial: 'wood', summary: '4-post timber & steel louvered patio canopy' },
  { kind: 'chimney', label: 'Brick Chimney', category: 'facade', defaultMaterial: 'brick', summary: 'Stepped brick flue stack with terracotta pots' },

  // Equipment: Building Utilities & Outdoor Gear
  { kind: 'solar_panel', label: 'Solar Panel Array', category: 'equipment', defaultMaterial: 'aluminum', summary: 'Tilted PV solar array on aluminum rack' },
  { kind: 'hvac_unit', label: 'HVAC Condenser', category: 'equipment', defaultMaterial: 'steel', summary: 'Outdoor AC compressor unit with fan grille' },
  { kind: 'water_tank', label: 'Elevated Water Tank', category: 'equipment', defaultMaterial: 'polymer', summary: 'Ribbed tank on braced steel tower stand' },
  { kind: 'fence_panel', label: 'Perimeter Fence', category: 'equipment', defaultMaterial: 'wood', summary: 'Slatted timber/steel fence bay with posts' },
  { kind: 'driveway_gate', label: 'Driveway Gate', category: 'equipment', defaultMaterial: 'steel', summary: 'Brick piers with wrought-iron double gates & lamps' },
  { kind: 'wall_lamp', label: 'Exterior Wall Lamp', category: 'equipment', defaultMaterial: 'copper', summary: 'Architectural outdoor lantern sconce' },
  { kind: 'bollard_light', label: 'Path Bollard Light', category: 'equipment', defaultMaterial: 'aluminum', summary: 'Cylindrical walkway light with glowing lens' },
  { kind: 'swimming_pool', label: 'Swimming Pool', category: 'equipment', defaultMaterial: 'water', summary: 'Tiled pool basin, stone coping & steel ladder' },
  { kind: 'garden_bench', label: 'Park / Patio Bench', category: 'equipment', defaultMaterial: 'wood', summary: 'Slatted timber bench on steel frame' },
  { kind: 'gutter_pipe', label: 'Gutter & Downspout', category: 'equipment', defaultMaterial: 'aluminum', summary: 'Eave gutter trough, elbow & vertical pipe' },

  // Nature: Trees, Grass & Landscaping
  { kind: 'tree_oak', label: 'Oak Shade Tree', category: 'nature', defaultMaterial: 'wood', summary: 'Buttressed bark trunk, limbs & organic leafy canopy' },
  { kind: 'tree_pine', label: 'Pine / Cypress Tree', category: 'nature', defaultMaterial: 'wood', summary: 'Layered ruffled evergreen pine foliage tiers' },
  { kind: 'tree_palm', label: 'Palm Tree', category: 'nature', defaultMaterial: 'wood', summary: 'Curved ringed trunk, coconuts & arched fronds' },
  { kind: 'hedge_bush', label: 'Garden Hedge / Bush', category: 'nature', defaultMaterial: 'grass', summary: 'Organic multi-lobe shrub with mulch bed' },
  { kind: 'flower_bed', label: 'Flower Planter Bed', category: 'nature', defaultMaterial: 'brick', summary: 'Brick planter box with humus soil & blooms' },
  { kind: 'grass_lawn', label: 'Grass Lawn Patch', category: 'nature', defaultMaterial: 'grass', summary: 'Lush turf patch with 180 instanced grass tufts' },
  { kind: 'rock_cluster', label: 'Landscape Boulders', category: 'nature', defaultMaterial: 'stone', summary: 'Sculpted granite boulder & pebble cluster' },
  { kind: 'garden_pond', label: 'Garden Pond', category: 'nature', defaultMaterial: 'water', summary: 'Cobble-rimmed reflective pond with water lilies' },
];

export function getPrefabCatalogItem(kind?: CadPrefabKind): PrefabCatalogItem {
  return PREFAB_CATALOG.find((p) => p.kind === kind) ?? PREFAB_CATALOG[0];
}

let contactShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (contactShadowTex) return contactShadowTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      2,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, 'rgba(10,12,14,0.52)');
    grad.addColorStop(0.5, 'rgba(10,12,14,0.24)');
    grad.addColorStop(1, 'rgba(10,12,14,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  contactShadowTex = new THREE.CanvasTexture(canvas);
  return contactShadowTex;
}

let sharedContactPlaneGeo: THREE.PlaneGeometry | null = null;
function getSharedContactPlaneGeometry(): THREE.PlaneGeometry {
  if (!sharedContactPlaneGeo) {
    sharedContactPlaneGeo = new THREE.PlaneGeometry(1, 1);
    sharedContactPlaneGeo.rotateX(-Math.PI / 2);
  }
  return sharedContactPlaneGeo;
}

// Deterministic organic 3D perturbation for natural foliage, pine boughs, and boulders
function perturbOrganicGeometry(
  geo: THREE.BufferGeometry,
  amplitude: number,
  freq: number,
  seed: number,
  keepFlatBottom = false
): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  if (nonIdx !== geo) geo.dispose();
  const pos = nonIdx.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (keepFlatBottom && y < -0.15) continue;
    const len = Math.hypot(x, y, z) || 1;
    const n1 =
      Math.sin(x * freq + seed * 1.7) *
      Math.cos(y * freq * 1.15 - seed) *
      Math.sin(z * freq * 0.95 + seed * 0.5);
    const n2 =
      Math.cos(x * freq * 2.1 - seed * 0.6) *
      Math.sin(z * freq * 2.3 + y * freq * 1.7);
    const disp = (n1 * 0.68 + n2 * 0.32) * amplitude;
    pos.setXYZ(
      i,
      x + (x / len) * disp,
      y + (y / len) * disp * 0.72,
      z + (z / len) * disp
    );
  }
  pos.needsUpdate = true;
  nonIdx.computeVertexNormals();
  return nonIdx;
}

// Curved drooping arched palm frond geometry
function createPalmFrondGeometry(length = 1.95, width = 0.32): THREE.BufferGeometry {
  const segs = 7;
  const geo = new THREE.PlaneGeometry(width, length, 2, segs);
  geo.translate(0, length / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // 0 .. length
    const t = y / length;
    // Taper tip & pinch base, droop arch downward along +Z
    const taper = Math.sin(Math.min(1, t * 0.92 + 0.08) * Math.PI);
    const archY = Math.sin(t * Math.PI * 0.72) * 0.52 - t * t * 0.55;
    const vPinch = Math.abs(x) * 0.25; // V-fold leaf cross section
    pos.setXYZ(i, x * (0.25 + taper * 0.95), archY - vPinch, t * length);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeMat(
  opts: {
    color: number | string;
    roughness: number;
    metalness?: number;
    tex?: Exclude<ProceduralTextureKind, 'none'>;
    repeat?: [number, number];
    transparent?: boolean;
    opacity?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    sheen?: number;
    sheenColor?: number | string;
    ior?: number;
    transmission?: number;
    attenuationColor?: number | string;
    normalScale?: number;
    emissive?: number | string;
    emissiveIntensity?: number;
    side?: THREE.Side;
  },
  renderMode: RenderMode,
  isSelected: boolean,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  renderQuality: RenderQuality = 'ultra',
  simHeatmapMode: SimHeatmapMode = 'none'
): THREE.Material {
  const baseColor = new THREE.Color(opts.color);
  if (renderMode === 'wireframe') {
    return new THREE.MeshBasicMaterial({
      color: isSelected ? 0x22d3ee : baseColor,
      wireframe: true,
    });
  }
  if (renderMode === 'xray') {
    return new THREE.MeshPhysicalMaterial({
      color: isSelected ? 0x22d3ee : baseColor,
      roughness: 0.3,
      metalness: 0.1,
      transparent: true,
      opacity: isSelected ? 0.42 : 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  const isPbr = renderMode === 'pbr';
  const isDraft = renderQuality === 'draft';
  const params: THREE.MeshPhysicalMaterialParameters = {
    color: opts.tex ? new THREE.Color(0xffffff) : baseColor,
    roughness: opts.roughness,
    metalness: opts.metalness ?? 0.02,
    emissive: isSelected
      ? new THREE.Color(0x083344)
      : opts.emissive
      ? new THREE.Color(opts.emissive)
      : new THREE.Color(0x000000),
    emissiveIntensity: isSelected ? 0.45 : opts.emissiveIntensity ?? 0,
    envMapIntensity: isDraft ? 0.85 : isPbr ? 1.25 : 1.0,
  };

  if (opts.side !== undefined) params.side = opts.side;
  if (opts.clearcoat && !isDraft) {
    params.clearcoat = opts.clearcoat;
    params.clearcoatRoughness = opts.clearcoatRoughness ?? 0.15;
  }
  if (opts.ior) params.ior = opts.ior;
  if (opts.sheen && !isDraft) {
    params.sheen = opts.sheen;
    params.sheenRoughness = 0.8;
    if (opts.sheenColor) {
      params.sheenColor = new THREE.Color(opts.sheenColor);
    }
  }

  if (opts.transmission && !isSoftwareGl && !isDraft) {
    params.transmission = opts.transmission;
    params.thickness = 0.75;
    params.ior = opts.ior ?? 1.52;
    params.attenuationColor = new THREE.Color(opts.attenuationColor ?? 0xdbeafe);
    params.attenuationDistance = 2.6;
    params.transparent = true;
    params.opacity = opts.tex === 'water' ? 0.94 : 1;
  } else if (opts.transparent) {
    params.transparent = true;
    params.opacity = opts.opacity ?? 0.65;
    if (opts.transmission) {
      params.depthWrite = false;
    }
  }

  if (opts.tex) {
    const rep = opts.repeat ?? [2, 2];
    if (opts.tex === 'brushed') {
      params.roughnessMap = createProceduralTexture('brushed', maxAnisotropy, 'roughness', rep[0], rep[1]);
      params.normalMap = createProceduralTexture('brushed', maxAnisotropy, 'normal', rep[0], rep[1]);
      params.color = baseColor;
      if (!isSoftwareGl && !isDraft) params.anisotropy = 0.78;
    } else if (opts.tex === 'water') {
      params.map = createProceduralTexture('water', maxAnisotropy, 'color', rep[0], rep[1]);
      params.normalMap = createProceduralTexture('water', maxAnisotropy, 'normal', rep[0], rep[1]);
      params.color = new THREE.Color(0xffffff);
    } else {
      params.map = createProceduralTexture(opts.tex, maxAnisotropy, 'color', rep[0], rep[1]);
      params.normalMap = createProceduralTexture(opts.tex, maxAnisotropy, 'normal', rep[0], rep[1]);
      params.roughnessMap = createProceduralTexture(opts.tex, maxAnisotropy, 'roughness', rep[0], rep[1]);
      if (opts.tex === 'solar') {
        params.roughness = 0.14;
        params.metalness = 0.35;
        if (!isDraft) {
          params.clearcoat = 0.92;
          params.clearcoatRoughness = 0.06;
        }
      } else if (opts.color) {
        params.color = baseColor;
      }
    }

    if (params.normalMap) {
      const ns = opts.normalScale ?? (opts.tex === 'brushed' ? 0.24 : 0.85);
      params.normalScale = new THREE.Vector2(ns, ns);
    }
  }

  const mat = new THREE.MeshPhysicalMaterial(params);
  if (simHeatmapMode !== 'none') {
    applySimHeatmapShader(mat, simHeatmapMode);
  }
  return mat;
}

function addPart(
  group: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
  cadId: string,
  isSoftwareGl: boolean,
  renderMode: RenderMode,
  renderQuality: RenderQuality = 'ultra'
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  const shadowsOn =
    !isSoftwareGl &&
    renderQuality !== 'draft' &&
    renderMode !== 'wireframe' &&
    renderMode !== 'xray';
  mesh.castShadow = shadowsOn;
  mesh.receiveShadow = !isSoftwareGl && renderQuality !== 'draft';
  mesh.userData.cadId = cadId;
  if (renderMode !== 'wireframe' && !mat.transparent) {
    const edgesGeo = new THREE.EdgesGeometry(geo, 22);
    const edgeMat = new THREE.LineBasicMaterial({
      color: renderMode === 'xray' ? 0x67e8f9 : 0x09090b,
      transparent: true,
      opacity: renderMode === 'xray' ? 0.5 : 0.24,
    });
    const edgeLines = new THREE.LineSegments(edgesGeo, edgeMat);
    edgeLines.userData.cadId = cadId;
    mesh.add(edgeLines);
  }
  group.add(mesh);
  return mesh;
}

function addContactShadow(
  group: THREE.Group,
  rx: number,
  rz: number,
  cadId: string,
  renderMode: RenderMode
) {
  if (renderMode === 'wireframe' || renderMode === 'xray') return;
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const plane = new THREE.Mesh(getSharedContactPlaneGeometry(), mat);
  plane.scale.set(rx * 2, 1, rz * 2);
  plane.position.y = 0.004;
  plane.userData.cadId = cadId;
  plane.userData.isContactShadow = true;
  plane.userData.sharedGeometry = true;
  group.add(plane);
}

export function buildPrefabGroup(
  obj: CadObject,
  renderMode: RenderMode,
  isSelected: boolean,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  renderQuality: RenderQuality = 'ultra',
  simHeatmapMode: SimHeatmapMode = 'none'
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(obj.position.x, obj.position.y, obj.position.z);
  group.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
  group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
  group.userData.cadId = obj.id;

  const kind: CadPrefabKind = obj.params.prefabKind ?? 'brick_wall';
  const id = obj.id;

  const m = (opts: Parameters<typeof makeMat>[0]) =>
    makeMat(opts, renderMode, isSelected, isSoftwareGl, maxAnisotropy, renderQuality, simHeatmapMode);
  const put = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1]
  ) => addPart(group, geo, mat, pos, rot, scale, id, isSoftwareGl, renderMode, renderQuality);

  const brickMat = m({ color: 0xffffff, roughness: 0.86, tex: 'brick', repeat: [3, 2], normalScale: 1.15 });
  const stoneMat = m({ color: 0xebe8e3, roughness: 0.84, tex: 'stone', repeat: [2, 2], normalScale: 1.0 });
  const concreteMat = m({ color: 0xd8d8dc, roughness: 0.88, tex: 'concrete', repeat: [2, 2], normalScale: 0.72 });
  const woodMat = m({ color: 0xf4dec6, roughness: 0.52, clearcoat: 0.24, clearcoatRoughness: 0.34, tex: 'wood', repeat: [2, 2], normalScale: 0.55 });
  const darkWoodMat = m({ color: 0x9c7252, roughness: 0.58, clearcoat: 0.18, tex: 'wood', repeat: [2, 2], normalScale: 0.55 });
  const steelMat = m({ color: 0x64748b, roughness: 0.24, metalness: 0.94, tex: 'brushed', repeat: [2, 2], normalScale: 0.24 });
  const alumMat = m({ color: 0xd4dbe4, roughness: 0.19, metalness: 0.92, tex: 'brushed', repeat: [2, 2], normalScale: 0.18 });
  const glassMat = m({ color: 0xd8f1ff, roughness: 0.02, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.02, ior: 1.52, transmission: 0.9, transparent: true, opacity: 0.35 });
  const interiorDarkMat = m({ color: 0x1e293b, roughness: 0.85, metalness: 0.0 });
  const roofTileMat = m({ color: 0xffffff, roughness: 0.46, clearcoat: 0.26, clearcoatRoughness: 0.32, tex: 'rooftile', repeat: [4, 2], normalScale: 1.2 });
  const slateMat = m({ color: 0xffffff, roughness: 0.54, tex: 'slate', repeat: [4, 2], normalScale: 0.95 });
  const paverMat = m({ color: 0xffffff, roughness: 0.84, tex: 'paver', repeat: [3, 3], normalScale: 1.05 });
  const grassMat = m({ color: 0xffffff, roughness: 0.86, sheen: 0.4, sheenColor: 0x84c96b, tex: 'grass', repeat: [3, 3], normalScale: 0.9 });
  const waterMat = m({ color: 0x12a5de, roughness: 0.04, metalness: 0.02, clearcoat: 1.0, clearcoatRoughness: 0.03, ior: 1.333, transmission: 0.72, attenuationColor: 0x0284c7, transparent: true, opacity: 0.86, tex: 'water', repeat: [3, 3], normalScale: 0.55 });

  switch (kind) {
    case 'brick_wall': {
      addContactShadow(group, 2.3, 0.55, id, renderMode);
      put(new THREE.BoxGeometry(4.04, 0.22, 0.44), concreteMat, [0, 0.11, 0]);
      put(new THREE.BoxGeometry(4.0, 2.36, 0.32), brickMat, [0, 1.4, 0]);
      put(new THREE.BoxGeometry(4.02, 0.12, 0.35), brickMat, [0, 2.64, 0]);
      put(new THREE.BoxGeometry(4.18, 0.12, 0.44), stoneMat, [0, 2.76, 0]);
      break;
    }

    case 'brick_pillar': {
      addContactShadow(group, 0.65, 0.65, id, renderMode);
      put(new THREE.BoxGeometry(0.76, 0.2, 0.76), concreteMat, [0, 0.1, 0]);
      put(new THREE.BoxGeometry(0.56, 2.5, 0.56), brickMat, [0, 1.45, 0]);
      put(new THREE.BoxGeometry(0.72, 0.14, 0.72), stoneMat, [0, 2.77, 0]);
      put(new THREE.ConeGeometry(0.42, 0.24, 4), stoneMat, [0, 2.96, 0], [0, Math.PI / 4, 0]);
      break;
    }

    case 'foundation_slab': {
      addContactShadow(group, 3.3, 2.8, id, renderMode);
      put(new THREE.BoxGeometry(6.24, 0.18, 5.24), stoneMat, [0, 0.09, 0]);
      put(new THREE.BoxGeometry(6.0, 0.24, 5.0), concreteMat, [0, 0.3, 0]);
      break;
    }

    case 'gable_roof': {
      const shape = new THREE.Shape();
      shape.moveTo(-2.6, 0);
      shape.lineTo(2.6, 0);
      shape.lineTo(0, 1.45);
      shape.closePath();
      const coreGeo = new THREE.ExtrudeGeometry(shape, { depth: 4.4, bevelEnabled: false });
      coreGeo.translate(0, 0, -2.2);
      coreGeo.computeVertexNormals();
      put(coreGeo, m({ color: 0xe2e8f0, roughness: 0.9, tex: 'stucco', repeat: [3, 2] }), [0, 0, 0]);
      // Left & Right tiled roof slopes
      put(new THREE.BoxGeometry(3.08, 0.12, 4.74), roofTileMat, [-1.42, 0.78, 0], [0, 0, 0.51]);
      put(new THREE.BoxGeometry(3.08, 0.12, 4.74), roofTileMat, [1.42, 0.78, 0], [0, 0, -0.51]);
      // Exposed timber rafter tails under eaves
      for (let z = -2.0; z <= 2.01; z += 0.66) {
        put(new THREE.BoxGeometry(0.32, 0.11, 0.07), darkWoodMat, [-2.58, 0.04, z], [0, 0, 0.51]);
        put(new THREE.BoxGeometry(0.32, 0.11, 0.07), darkWoodMat, [2.58, 0.04, z], [0, 0, -0.51]);
      }
      // Ridge cap & timber fascia
      put(new THREE.CylinderGeometry(0.12, 0.12, 4.8, 14), roofTileMat, [0, 1.5, 0], [Math.PI / 2, 0, 0]);
      put(new THREE.BoxGeometry(0.08, 0.16, 4.76), darkWoodMat, [-2.77, 0.06, 0]);
      put(new THREE.BoxGeometry(0.08, 0.16, 4.76), darkWoodMat, [2.77, 0.06, 0]);
      break;
    }

    case 'hip_roof': {
      put(new THREE.ConeGeometry(3.65, 1.68, 4), slateMat, [0, 0.86, 0], [0, Math.PI / 4, 0]);
      put(new THREE.BoxGeometry(5.24, 0.13, 5.24), darkWoodMat, [0, 0.065, 0]);
      put(new THREE.SphereGeometry(0.14, 16, 16), m({ color: 0xd47451, roughness: 0.22, metalness: 0.94, tex: 'brushed' }), [0, 1.74, 0]);
      break;
    }

    case 'flat_roof': {
      put(new THREE.BoxGeometry(5.6, 0.22, 4.6), concreteMat, [0, 0.11, 0]);
      put(new THREE.BoxGeometry(5.6, 0.35, 0.2), stoneMat, [0, 0.39, 2.2]);
      put(new THREE.BoxGeometry(5.6, 0.35, 0.2), stoneMat, [0, 0.39, -2.2]);
      put(new THREE.BoxGeometry(0.2, 0.35, 4.2), stoneMat, [-2.7, 0.39, 0]);
      put(new THREE.BoxGeometry(0.2, 0.35, 4.2), stoneMat, [2.7, 0.39, 0]);
      put(new THREE.BoxGeometry(1.4, 0.18, 1.1), alumMat, [0, 0.31, 0]);
      put(new THREE.BoxGeometry(1.24, 0.06, 0.94), glassMat, [0, 0.42, 0]);
      break;
    }

    case 'tiled_patio': {
      addContactShadow(group, 2.4, 1.9, id, renderMode);
      put(new THREE.BoxGeometry(4.42, 0.1, 3.42), stoneMat, [0, 0.05, 0]);
      put(new THREE.BoxGeometry(4.1, 0.14, 3.1), paverMat, [0, 0.07, 0]);
      break;
    }

    case 'paver_path': {
      put(new THREE.BoxGeometry(1.8, 0.08, 4.8), paverMat, [0, 0.04, 0]);
      put(new THREE.BoxGeometry(0.14, 0.12, 4.8), stoneMat, [-0.95, 0.06, 0]);
      put(new THREE.BoxGeometry(0.14, 0.12, 4.8), stoneMat, [0.95, 0.06, 0]);
      break;
    }

    case 'entry_door': {
      addContactShadow(group, 1.25, 0.55, id, renderMode);
      put(new THREE.BoxGeometry(2.14, 0.14, 0.58), stoneMat, [0, 0.07, 0.12]);
      put(new THREE.BoxGeometry(0.14, 2.34, 0.24), darkWoodMat, [-0.9, 1.31, 0]);
      put(new THREE.BoxGeometry(0.14, 2.34, 0.24), darkWoodMat, [0.9, 1.31, 0]);
      put(new THREE.BoxGeometry(1.98, 0.18, 0.26), darkWoodMat, [0, 2.5, 0]);
      // Door leaves + raised architectural panels
      put(new THREE.BoxGeometry(0.8, 2.2, 0.09), woodMat, [-0.42, 1.24, 0]);
      put(new THREE.BoxGeometry(0.8, 2.2, 0.09), woodMat, [0.42, 1.24, 0]);
      put(new THREE.BoxGeometry(0.56, 0.72, 0.11), darkWoodMat, [-0.42, 1.56, 0]);
      put(new THREE.BoxGeometry(0.56, 0.72, 0.11), darkWoodMat, [0.42, 1.56, 0]);
      put(new THREE.BoxGeometry(0.56, 0.65, 0.11), darkWoodMat, [-0.42, 0.68, 0]);
      put(new THREE.BoxGeometry(0.56, 0.65, 0.11), darkWoodMat, [0.42, 0.68, 0]);
      const brass = m({ color: 0xf59e0b, roughness: 0.2, metalness: 0.94, tex: 'brushed' });
      put(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 12), brass, [-0.08, 1.15, 0.07]);
      put(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 12), brass, [0.08, 1.15, 0.07]);
      put(new THREE.BoxGeometry(1.64, 0.34, 0.04), interiorDarkMat, [0, 2.2, -0.02]);
      put(new THREE.BoxGeometry(1.64, 0.34, 0.04), glassMat, [0, 2.2, 0.02]);
      break;
    }

    case 'garage_door': {
      addContactShadow(group, 2.0, 0.45, id, renderMode);
      put(new THREE.BoxGeometry(0.24, 2.4, 0.36), concreteMat, [-1.72, 1.2, 0]);
      put(new THREE.BoxGeometry(0.24, 2.4, 0.36), concreteMat, [1.72, 1.2, 0]);
      put(new THREE.BoxGeometry(3.68, 0.26, 0.4), concreteMat, [0, 2.53, 0]);
      for (let i = 0; i < 5; i++) {
        put(new THREE.BoxGeometry(3.16, 0.42, 0.09), alumMat, [0, 0.24 + i * 0.45, 0]);
      }
      put(new THREE.BoxGeometry(0.55, 0.2, 0.04), interiorDarkMat, [-0.9, 2.04, -0.03]);
      put(new THREE.BoxGeometry(0.55, 0.2, 0.04), interiorDarkMat, [0, 2.04, -0.03]);
      put(new THREE.BoxGeometry(0.55, 0.2, 0.04), interiorDarkMat, [0.9, 2.04, -0.03]);
      put(new THREE.BoxGeometry(0.55, 0.2, 0.08), glassMat, [-0.9, 2.04, 0.02]);
      put(new THREE.BoxGeometry(0.55, 0.2, 0.08), glassMat, [0, 2.04, 0.02]);
      put(new THREE.BoxGeometry(0.55, 0.2, 0.08), glassMat, [0.9, 2.04, 0.02]);
      break;
    }

    case 'window_unit': {
      put(new THREE.BoxGeometry(1.78, 0.12, 0.34), stoneMat, [0, 0.06, 0.06]);
      put(new THREE.BoxGeometry(1.6, 0.1, 0.18), alumMat, [0, 1.48, 0]);
      put(new THREE.BoxGeometry(0.1, 1.4, 0.18), alumMat, [-0.75, 0.78, 0]);
      put(new THREE.BoxGeometry(0.1, 1.4, 0.18), alumMat, [0.75, 0.78, 0]);
      put(new THREE.BoxGeometry(0.06, 1.32, 0.14), alumMat, [0, 0.78, 0]);
      put(new THREE.BoxGeometry(1.4, 1.3, 0.03), interiorDarkMat, [0, 0.78, -0.04]);
      put(new THREE.BoxGeometry(1.42, 1.3, 0.04), glassMat, [0, 0.78, 0.02]);
      break;
    }

    case 'bay_window': {
      put(new THREE.BoxGeometry(2.2, 0.14, 0.75), stoneMat, [0, 0.07, 0.25]);
      put(new THREE.BoxGeometry(1.08, 1.35, 0.03), interiorDarkMat, [0, 0.82, 0.46]);
      put(new THREE.BoxGeometry(1.1, 1.35, 0.05), glassMat, [0, 0.82, 0.52]);
      put(new THREE.BoxGeometry(0.65, 1.35, 0.05), glassMat, [-0.78, 0.82, 0.26], [0, 0.7, 0]);
      put(new THREE.BoxGeometry(0.65, 1.35, 0.05), glassMat, [0.78, 0.82, 0.26], [0, -0.7, 0]);
      put(new THREE.BoxGeometry(0.08, 1.38, 0.08), darkWoodMat, [-0.54, 0.82, 0.52]);
      put(new THREE.BoxGeometry(0.08, 1.38, 0.08), darkWoodMat, [0.54, 0.82, 0.52]);
      put(new THREE.ConeGeometry(1.45, 0.45, 4), roofTileMat, [0, 1.72, 0.22], [0, Math.PI / 4, 0]);
      break;
    }

    case 'exterior_stairs': {
      addContactShadow(group, 1.0, 1.15, id, renderMode);
      const steps = 5;
      for (let i = 0; i < steps; i++) {
        const h = (i + 1) * 0.22;
        put(new THREE.BoxGeometry(1.6, h, 0.38), concreteMat, [0, h / 2, -0.76 + i * 0.38]);
      }
      for (const sx of [-0.76, 0.76]) {
        put(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 10), steelMat, [sx, 0.65, -0.76]);
        put(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 10), steelMat, [sx, 1.5, 0.76]);
        put(new THREE.CylinderGeometry(0.032, 0.032, 1.85, 10), steelMat, [sx, 1.48, 0], [1.08, 0, 0]);
      }
      break;
    }

    case 'balcony': {
      put(new THREE.BoxGeometry(3.2, 0.2, 1.4), concreteMat, [0, 0.1, 0]);
      for (const px of [-1.52, -0.5, 0.5, 1.52]) {
        put(new THREE.BoxGeometry(0.06, 0.98, 0.06), alumMat, [px, 0.68, 0.64]);
      }
      put(new THREE.BoxGeometry(0.06, 0.98, 0.06), alumMat, [-1.52, 0.68, -0.64]);
      put(new THREE.BoxGeometry(0.06, 0.98, 0.06), alumMat, [1.52, 0.68, -0.64]);
      put(new THREE.BoxGeometry(3.12, 0.06, 0.08), alumMat, [0, 1.18, 0.64]);
      put(new THREE.BoxGeometry(3.0, 0.88, 0.04), glassMat, [0, 0.68, 0.64]);
      put(new THREE.BoxGeometry(0.04, 0.88, 1.24), glassMat, [-1.52, 0.68, 0]);
      put(new THREE.BoxGeometry(0.04, 0.88, 1.24), glassMat, [1.52, 0.68, 0]);
      break;
    }

    case 'pergola': {
      addContactShadow(group, 2.2, 1.7, id, renderMode);
      for (const [px, pz] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]]) {
        put(new THREE.BoxGeometry(0.24, 0.16, 0.24), stoneMat, [px, 0.08, pz]);
        put(new THREE.BoxGeometry(0.16, 2.5, 0.16), woodMat, [px, 1.41, pz]);
      }
      put(new THREE.BoxGeometry(3.8, 0.18, 0.14), darkWoodMat, [0, 2.72, -1.3]);
      put(new THREE.BoxGeometry(3.8, 0.18, 0.14), darkWoodMat, [0, 2.72, 1.3]);
      for (let i = -3; i <= 3; i++) {
        put(new THREE.BoxGeometry(0.09, 0.14, 3.0), woodMat, [i * 0.54, 2.86, 0]);
      }
      break;
    }

    case 'chimney': {
      addContactShadow(group, 0.7, 0.7, id, renderMode);
      put(new THREE.BoxGeometry(0.92, 1.4, 0.92), brickMat, [0, 0.7, 0]);
      put(new THREE.BoxGeometry(0.68, 1.8, 0.68), brickMat, [0, 2.3, 0]);
      put(new THREE.BoxGeometry(0.86, 0.14, 0.86), stoneMat, [0, 3.27, 0]);
      put(new THREE.CylinderGeometry(0.12, 0.15, 0.42, 14), roofTileMat, [-0.15, 3.55, 0]);
      put(new THREE.CylinderGeometry(0.12, 0.15, 0.42, 14), roofTileMat, [0.15, 3.55, 0]);
      break;
    }

    case 'solar_panel': {
      addContactShadow(group, 1.25, 0.75, id, renderMode);
      const solarMat = m({ color: 0xffffff, roughness: 0.14, metalness: 0.35, clearcoat: 0.95, tex: 'solar', repeat: [1, 1] });
      put(new THREE.BoxGeometry(2.1, 0.06, 0.1), alumMat, [0, 0.03, -0.5]);
      put(new THREE.BoxGeometry(2.1, 0.06, 0.1), alumMat, [0, 0.03, 0.5]);
      put(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 8), alumMat, [-0.8, 0.34, -0.45]);
      put(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 8), alumMat, [0.8, 0.34, -0.45]);
      put(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), alumMat, [-0.8, 0.12, 0.45]);
      put(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), alumMat, [0.8, 0.12, 0.45]);
      put(new THREE.BoxGeometry(2.2, 0.06, 1.35), alumMat, [0, 0.42, 0], [0.42, 0, 0]);
      put(new THREE.BoxGeometry(2.08, 0.07, 1.24), solarMat, [0, 0.43, 0], [0.42, 0, 0]);
      break;
    }

    case 'hvac_unit': {
      addContactShadow(group, 0.7, 0.5, id, renderMode);
      put(new THREE.BoxGeometry(1.12, 0.1, 0.66), concreteMat, [0, 0.05, 0]);
      put(new THREE.BoxGeometry(0.96, 0.78, 0.48), alumMat, [0, 0.49, 0]);
      put(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 20), steelMat, [-0.14, 0.5, 0.25], [Math.PI / 2, 0, 0]);
      put(new THREE.BoxGeometry(0.18, 0.55, 0.06), m({ color: 0x27272a, roughness: 0.6 }), [0.3, 0.48, 0.24]);
      const copper = m({ color: 0xd47451, roughness: 0.2, metalness: 0.96, tex: 'brushed' });
      put(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), copper, [0.52, 0.28, -0.1], [0, 0, Math.PI / 2]);
      break;
    }

    case 'water_tank': {
      addContactShadow(group, 0.85, 0.85, id, renderMode);
      for (const [lx, lz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
        put(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 10), steelMat, [lx, 0.9, lz]);
      }
      put(new THREE.BoxGeometry(1.2, 0.08, 1.2), steelMat, [0, 1.8, 0]);
      const tankMat = m({ color: 0x0e7490, roughness: 0.34, clearcoat: 0.45, tex: 'polymer' });
      put(new THREE.CylinderGeometry(0.58, 0.58, 1.35, 28), tankMat, [0, 2.52, 0]);
      put(new THREE.TorusGeometry(0.59, 0.025, 8, 28), tankMat, [0, 2.15, 0], [Math.PI / 2, 0, 0]);
      put(new THREE.TorusGeometry(0.59, 0.025, 8, 28), tankMat, [0, 2.85, 0], [Math.PI / 2, 0, 0]);
      put(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 18), m({ color: 0x18181b, roughness: 0.5 }), [0, 3.24, 0]);
      break;
    }

    case 'fence_panel': {
      addContactShadow(group, 1.4, 0.35, id, renderMode);
      put(new THREE.BoxGeometry(0.14, 1.6, 0.14), darkWoodMat, [-1.2, 0.8, 0]);
      put(new THREE.BoxGeometry(0.14, 1.6, 0.14), darkWoodMat, [1.2, 0.8, 0]);
      put(new THREE.BoxGeometry(2.3, 0.07, 0.06), darkWoodMat, [0, 0.38, 0]);
      put(new THREE.BoxGeometry(2.3, 0.07, 0.06), darkWoodMat, [0, 1.28, 0]);
      for (let i = -5; i <= 5; i++) {
        put(new THREE.BoxGeometry(0.14, 1.38, 0.03), woodMat, [i * 0.21, 0.78, 0.03]);
      }
      break;
    }

    case 'driveway_gate': {
      addContactShadow(group, 2.2, 0.6, id, renderMode);
      for (const px of [-1.8, 1.8]) {
        put(new THREE.BoxGeometry(0.52, 2.0, 0.52), brickMat, [px, 1.0, 0]);
        put(new THREE.BoxGeometry(0.62, 0.12, 0.62), stoneMat, [px, 2.06, 0]);
        put(
          new THREE.SphereGeometry(0.14, 14, 14),
          m({ color: 0xfef3c7, roughness: 0.18, emissive: 0xf59e0b, emissiveIntensity: 0.85 }),
          [px, 2.26, 0]
        );
      }
      for (const side of [-1, 1]) {
        const cx = side * 0.82;
        put(new THREE.BoxGeometry(1.48, 0.06, 0.06), steelMat, [cx, 0.25, 0]);
        put(new THREE.BoxGeometry(1.48, 0.06, 0.06), steelMat, [cx, 1.55, 0]);
        for (let b = -3; b <= 3; b++) {
          put(new THREE.CylinderGeometry(0.02, 0.02, 1.45, 8), steelMat, [cx + b * 0.21, 0.92, 0]);
        }
      }
      break;
    }

    case 'wall_lamp': {
      put(new THREE.BoxGeometry(0.16, 0.24, 0.05), steelMat, [0, 0.2, -0.1]);
      put(new THREE.BoxGeometry(0.05, 0.05, 0.2), steelMat, [0, 0.24, 0]);
      put(new THREE.CylinderGeometry(0.095, 0.075, 0.22, 14), glassMat, [0, 0.12, 0.08]);
      put(
        new THREE.SphereGeometry(0.045, 10, 10),
        m({ color: 0xfef08a, roughness: 0.1, emissive: 0xfbbf24, emissiveIntensity: 1.6 }),
        [0, 0.13, 0.08]
      );
      put(new THREE.ConeGeometry(0.13, 0.1, 14), steelMat, [0, 0.27, 0.08]);
      break;
    }

    case 'bollard_light': {
      addContactShadow(group, 0.28, 0.28, id, renderMode);
      put(new THREE.CylinderGeometry(0.12, 0.14, 0.06, 16), concreteMat, [0, 0.03, 0]);
      put(new THREE.CylinderGeometry(0.08, 0.08, 0.62, 16), steelMat, [0, 0.37, 0]);
      put(
        new THREE.CylinderGeometry(0.06, 0.06, 0.13, 16),
        m({ color: 0xfef08a, roughness: 0.1, emissive: 0xfde047, emissiveIntensity: 1.5 }),
        [0, 0.75, 0]
      );
      put(new THREE.CylinderGeometry(0.078, 0.078, 0.14, 16), glassMat, [0, 0.75, 0]);
      put(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 16), steelMat, [0, 0.84, 0]);
      break;
    }

    case 'swimming_pool': {
      addContactShadow(group, 2.75, 1.85, id, renderMode);
      const poolTileMat = m({ color: 0x38bdf8, roughness: 0.25, clearcoat: 0.6, tex: 'paver', repeat: [6, 4], normalScale: 0.35 });
      put(new THREE.BoxGeometry(4.1, 0.08, 2.5), poolTileMat, [0, 0.04, 0]);
      put(new THREE.BoxGeometry(4.0, 0.08, 2.4), waterMat, [0, 0.12, 0]);
      put(new THREE.BoxGeometry(4.8, 0.2, 0.35), stoneMat, [0, 0.1, 1.425]);
      put(new THREE.BoxGeometry(4.8, 0.2, 0.35), stoneMat, [0, 0.1, -1.425]);
      put(new THREE.BoxGeometry(0.35, 0.2, 2.5), stoneMat, [-2.225, 0.1, 0]);
      put(new THREE.BoxGeometry(0.35, 0.2, 2.5), stoneMat, [2.225, 0.1, 0]);
      put(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 10), alumMat, [-1.75, 0.42, 1.15]);
      put(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 10), alumMat, [-1.35, 0.42, 1.15]);
      put(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 10), alumMat, [-1.55, 0.68, 1.15], [0, 0, Math.PI / 2]);
      break;
    }

    case 'garden_bench': {
      addContactShadow(group, 1.05, 0.45, id, renderMode);
      for (const lx of [-0.68, 0.68]) {
        put(new THREE.BoxGeometry(0.08, 0.42, 0.48), steelMat, [lx, 0.21, 0]);
        put(new THREE.BoxGeometry(0.06, 0.48, 0.06), steelMat, [lx, 0.64, -0.22], [-0.15, 0, 0]);
      }
      put(new THREE.BoxGeometry(1.65, 0.06, 0.48), woodMat, [0, 0.44, 0.02]);
      put(new THREE.BoxGeometry(1.65, 0.28, 0.05), woodMat, [0, 0.72, -0.22], [-0.15, 0, 0]);
      break;
    }

    case 'gutter_pipe': {
      put(new THREE.BoxGeometry(3.6, 0.09, 0.12), alumMat, [0, 2.65, 0]);
      put(new THREE.CylinderGeometry(0.045, 0.045, 2.65, 12), alumMat, [1.65, 1.325, -0.05]);
      put(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 12), alumMat, [1.65, 0.08, 0.05], [Math.PI / 3, 0, 0]);
      break;
    }

    case 'tree_oak': {
      addContactShadow(group, 1.85, 1.85, id, renderMode);
      const barkMat = m({ color: 0xffffff, roughness: 0.92, tex: 'bark', repeat: [2, 3], normalScale: 1.05 });
      const leafCore = m({ color: 0x86efac, roughness: 0.86, sheen: 0.28, sheenColor: 0x4ade80, tex: 'foliage', repeat: [2, 2], normalScale: 0.78 });
      const leafMid = m({ color: 0xc2f5c8, roughness: 0.8, sheen: 0.35, sheenColor: 0x86efac, tex: 'foliage', repeat: [2, 2], normalScale: 0.78 });
      const leafSun = m({ color: 0xe6fcc5, roughness: 0.76, sheen: 0.4, sheenColor: 0xd9f99d, tex: 'foliage', repeat: [2, 2], normalScale: 0.78 });

      // Buttressed trunk flare + main trunk + 4 secondary limbs
      put(new THREE.CylinderGeometry(0.24, 0.44, 0.45, 12), barkMat, [0, 0.22, 0]);
      put(new THREE.CylinderGeometry(0.16, 0.26, 1.85, 12), barkMat, [0, 1.05, 0]);
      put(new THREE.CylinderGeometry(0.08, 0.14, 1.05, 9), barkMat, [-0.32, 1.98, 0.14], [0.22, 0, 0.56]);
      put(new THREE.CylinderGeometry(0.08, 0.14, 1.05, 9), barkMat, [0.32, 1.98, -0.12], [-0.2, 0, -0.52]);
      put(new THREE.CylinderGeometry(0.07, 0.12, 0.9, 8), barkMat, [0.08, 2.08, 0.34], [0.58, 0, -0.15]);
      put(new THREE.CylinderGeometry(0.07, 0.12, 0.9, 8), barkMat, [-0.1, 2.1, -0.32], [-0.55, 0, 0.14]);

      // 9 organically perturbed leaf crown clusters for photoreal silhouette
      const crownSpecs: [number, [number, number, number], THREE.Material, number][] = [
        [0.92, [0, 2.85, 0], leafCore, 1.1],
        [0.74, [-0.66, 2.52, 0.32], leafMid, 2.3],
        [0.72, [0.68, 2.56, -0.26], leafMid, 3.7],
        [0.66, [0.16, 2.58, 0.68], leafSun, 4.9],
        [0.64, [-0.18, 2.62, -0.66], leafCore, 5.4],
        [0.68, [-0.28, 3.28, -0.16], leafSun, 6.2],
        [0.58, [0.42, 3.18, 0.34], leafSun, 7.8],
        [0.54, [-0.58, 2.95, -0.4], leafMid, 8.6],
        [0.52, [0.58, 2.92, 0.48], leafSun, 9.5],
      ];
      for (const [r, pos, mat, seed] of crownSpecs) {
        const g = perturbOrganicGeometry(new THREE.IcosahedronGeometry(r, 2), r * 0.22, 2.8, seed);
        put(g, mat, pos);
      }
      break;
    }

    case 'tree_pine': {
      addContactShadow(group, 1.45, 1.45, id, renderMode);
      const barkMat = m({ color: 0xe2cfc0, roughness: 0.92, tex: 'bark', repeat: [2, 3], normalScale: 0.95 });
      const pine1 = m({ color: 0x8de2b3, roughness: 0.84, sheen: 0.28, sheenColor: 0x6ee7b7, tex: 'foliage', repeat: [3, 2], normalScale: 0.72 });
      const pine2 = m({ color: 0xc2f5d6, roughness: 0.78, sheen: 0.34, sheenColor: 0x86efac, tex: 'foliage', repeat: [3, 2], normalScale: 0.72 });
      put(new THREE.CylinderGeometry(0.11, 0.22, 1.35, 12), barkMat, [0, 0.675, 0]);
      const tiers: [number, number, number, THREE.Material, number][] = [
        [1.24, 1.15, 1.38, pine1, 1.2],
        [1.06, 1.05, 1.88, pine2, 2.6],
        [0.88, 0.98, 2.38, pine1, 3.9],
        [0.7, 0.9, 2.86, pine2, 5.1],
        [0.52, 0.82, 3.3, pine1, 6.4],
        [0.34, 0.72, 3.72, pine2, 7.7],
      ];
      for (const [r, h, y, mat, seed] of tiers) {
        const cone = perturbOrganicGeometry(
          new THREE.ConeGeometry(r, h, 14, 2),
          r * 0.14,
          4.2,
          seed,
          false
        );
        put(cone, mat, [0, y, 0]);
      }
      break;
    }

    case 'tree_palm': {
      addContactShadow(group, 1.35, 1.35, id, renderMode);
      const palmTrunk = m({ color: 0xead8c8, roughness: 0.9, tex: 'bark', repeat: [2, 2], normalScale: 0.92 });
      const frondMat = m({ color: 0xe6fcc5, roughness: 0.68, sheen: 0.34, sheenColor: 0xa3e635, tex: 'foliage', repeat: [2, 2], normalScale: 0.65, side: THREE.DoubleSide });
      for (let i = 0; i < 7; i++) {
        const y = 0.28 + i * 0.48;
        const xOff = Math.sin(i * 0.24) * 0.22;
        put(
          new THREE.CylinderGeometry(0.15 - i * 0.01, 0.18 - i * 0.01, 0.52, 12),
          palmTrunk,
          [xOff, y, 0],
          [0, 0, -i * 0.045]
        );
      }
      const crownX = Math.sin(6 * 0.24) * 0.22;
      const crownY = 3.38;
      const cocoMat = m({ color: 0xc29b7a, roughness: 0.8, tex: 'bark', repeat: [1, 1], normalScale: 0.5 });
      for (const [dx, dz] of [[0.14, 0.1], [-0.12, 0.11], [0.02, -0.14]]) {
        put(new THREE.SphereGeometry(0.095, 10, 10), cocoMat, [crownX + dx, crownY - 0.16, dz]);
      }
      // 11 gracefully arched drooping fronds
      for (let f = 0; f < 11; f++) {
        const angle = (f / 11) * Math.PI * 2 + (f % 2) * 0.15;
        const tilt = f % 2 === 0 ? 0.18 : -0.12;
        const len = 1.65 + (f % 3) * 0.18;
        put(createPalmFrondGeometry(len, 0.34), frondMat, [crownX, crownY, 0], [tilt, angle, 0]);
      }
      break;
    }

    case 'hedge_bush': {
      addContactShadow(group, 1.0, 0.9, id, renderMode);
      const mulch = m({ color: 0x9c7b63, roughness: 0.94, tex: 'bark', repeat: [2, 2], normalScale: 0.85 });
      const bush1 = m({ color: 0xbef5c4, roughness: 0.84, sheen: 0.32, sheenColor: 0x86efac, tex: 'foliage', repeat: [2, 2], normalScale: 0.72 });
      const bush2 = m({ color: 0xe6fcc5, roughness: 0.78, sheen: 0.38, sheenColor: 0xbef264, tex: 'foliage', repeat: [2, 2], normalScale: 0.72 });
      put(new THREE.CylinderGeometry(0.84, 0.88, 0.06, 20), mulch, [0, 0.03, 0]);
      const lobes: [number, [number, number, number], THREE.Material, number][] = [
        [0.48, [0, 0.44, 0], bush1, 1.5],
        [0.36, [-0.38, 0.34, 0.18], bush2, 2.8],
        [0.35, [0.36, 0.34, -0.16], bush2, 4.1],
        [0.32, [0.18, 0.36, 0.34], bush1, 5.3],
        [0.3, [-0.22, 0.33, -0.3], bush1, 6.7],
      ];
      for (const [r, pos, mat, seed] of lobes) {
        put(perturbOrganicGeometry(new THREE.IcosahedronGeometry(r, 2), r * 0.2, 3.5, seed), mat, pos);
      }
      break;
    }

    case 'flower_bed': {
      addContactShadow(group, 1.25, 0.6, id, renderMode);
      put(new THREE.BoxGeometry(2.2, 0.36, 0.9), brickMat, [0, 0.18, 0]);
      put(new THREE.BoxGeometry(2.26, 0.06, 0.96), stoneMat, [0, 0.38, 0]);
      put(
        new THREE.BoxGeometry(1.96, 0.32, 0.66),
        m({ color: 0x735642, roughness: 0.95, tex: 'bark', repeat: [2, 1], normalScale: 0.78 }),
        [0, 0.24, 0]
      );
      const leaf = m({ color: 0xc2f5c8, roughness: 0.8, sheen: 0.3, tex: 'foliage', repeat: [1, 1], normalScale: 0.55 });
      const flowerColors = [0xf43f5e, 0xfbbf24, 0xc084fc, 0xfb7185, 0xf97316];
      const stamenMat = m({ color: 0xfef08a, roughness: 0.4 });
      for (let i = -2; i <= 2; i++) {
        const bx = i * 0.38;
        put(perturbOrganicGeometry(new THREE.IcosahedronGeometry(0.19, 1), 0.04, 5, i + 4), leaf, [bx, 0.45, 0]);
        const petalMat = m({ color: flowerColors[(i + 2) % flowerColors.length], roughness: 0.45, sheen: 0.45 });
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          put(new THREE.SphereGeometry(0.042, 8, 6), petalMat, [bx + Math.cos(a) * 0.048, 0.59, 0.05 + Math.sin(a) * 0.048], [0, 0, 0], [1.1, 0.55, 1.1]);
        }
        put(new THREE.SphereGeometry(0.03, 8, 6), stamenMat, [bx, 0.605, 0.05]);
      }
      break;
    }

    case 'grass_lawn': {
      put(new THREE.BoxGeometry(6.0, 0.05, 6.0), grassMat, [0, 0.025, 0]);
      const bladeGeo = new THREE.ConeGeometry(0.032, 0.16, 4);
      bladeGeo.translate(0, 0.08, 0);
      const bladeMat = m({ color: 0xd9f99d, roughness: 0.82, sheen: 0.4, tex: 'grass', repeat: [1, 1] });
      const count = 180;
      const inst = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
      inst.castShadow = false;
      inst.receiveShadow = !isSoftwareGl;
      inst.userData.cadId = id;
      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      for (let i = 0; i < count; i++) {
        // Golden-ratio quasi-random lush turf distribution
        const fx = ((i * 0.6180339887) % 1) * 5.6 - 2.8;
        const fz = (((i * 0.381966011) + Math.sin(i * 1.7) * 0.13 + 1) % 1) * 5.6 - 2.8;
        const hScale = 0.75 + ((i * 17) % 10) * 0.06;
        dummy.position.set(fx, 0.048, fz);
        dummy.rotation.set(
          Math.sin(i * 2.1) * 0.22,
          (i * 1.37) % (Math.PI * 2),
          Math.cos(i * 1.9) * 0.22
        );
        dummy.scale.set(1, hScale, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.26 + ((i % 7) - 3) * 0.012, 0.52, 0.44 + (i % 5) * 0.04);
        inst.setColorAt(i, tint);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
      break;
    }

    case 'rock_cluster': {
      addContactShadow(group, 1.0, 0.85, id, renderMode);
      const rock1 = m({ color: 0xd6d3d1, roughness: 0.88, tex: 'stone', repeat: [2, 2], normalScale: 1.0 });
      const rock2 = m({ color: 0xb0aba4, roughness: 0.92, tex: 'stone', repeat: [2, 2], normalScale: 1.0 });
      put(perturbOrganicGeometry(new THREE.IcosahedronGeometry(0.55, 2), 0.11, 3.2, 1.1), rock1, [0, 0.28, 0], [0.2, 0.4, 0.1], [1.22, 0.72, 1.02]);
      put(perturbOrganicGeometry(new THREE.IcosahedronGeometry(0.36, 2), 0.08, 3.8, 2.4), rock2, [-0.52, 0.18, 0.24], [0.5, 0.1, 0.3], [1.05, 0.68, 0.92]);
      put(perturbOrganicGeometry(new THREE.IcosahedronGeometry(0.28, 2), 0.06, 4.1, 3.9), rock1, [0.46, 0.14, -0.22], [0.1, 0.7, 0.4]);
      break;
    }

    case 'garden_pond': {
      addContactShadow(group, 2.05, 2.05, id, renderMode);
      const pondBed = m({ color: 0x0f2933, roughness: 0.92, tex: 'stone', repeat: [3, 3] });
      put(new THREE.CylinderGeometry(1.68, 1.82, 0.12, 32), pondBed, [0, 0.06, 0]);
      put(new THREE.CylinderGeometry(1.52, 1.52, 0.14, 32), waterMat, [0, 0.09, 0]);
      // Organic perimeter boulders
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rx = 1.66 + Math.sin(i * 2.3) * 0.08;
        const r = 0.22 + (i % 3) * 0.05;
        put(
          perturbOrganicGeometry(new THREE.IcosahedronGeometry(r, 1), 0.05, 4.5, i + 1),
          stoneMat,
          [Math.cos(a) * rx, 0.12, Math.sin(a) * rx],
          [i * 0.4, a, i * 0.2],
          [1.2, 0.65, 1.0]
        );
      }
      const padMat = m({ color: 0x22c55e, roughness: 0.58, clearcoat: 0.25 });
      const bloomMat = m({ color: 0xf9a8d4, roughness: 0.45, sheen: 0.4 });
      put(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 16), padMat, [-0.45, 0.165, 0.3]);
      put(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16), padMat, [0.5, 0.165, -0.35]);
      put(new THREE.SphereGeometry(0.06, 8, 6), bloomMat, [-0.42, 0.2, 0.28], [0, 0, 0], [1, 0.6, 1]);
      break;
    }
  }

  return group;
}

export function buildMergedPrefabGeometry(obj: CadObject): THREE.BufferGeometry {
  const tempGroup = buildPrefabGroup(obj, 'shaded', false, true, 1);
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
    if (child.userData.isContactShadow) return;
    if (child instanceof THREE.InstancedMesh) {
      const base = child.geometry.index
        ? child.geometry.toNonIndexed()
        : child.geometry;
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
        if (attr !== 'position' && attr !== 'normal') {
          g.deleteAttribute(attr);
        }
      }
      geos.push(g);
    }
  });

  // Dispose temporary resources
  tempGroup.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.InstancedMesh ||
      child instanceof THREE.LineSegments
    ) {
      if (!child.userData.sharedGeometry) {
        child.geometry.dispose();
      }
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });

  if (geos.length === 0) return new THREE.BoxGeometry(1, 1, 1);
  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged || new THREE.BoxGeometry(1, 1, 1);
}
