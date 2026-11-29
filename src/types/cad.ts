export type ViewMode = '3d' | '2d';

export type CameraNavMode = 'orbit' | 'walk' | 'turntable360' | 'panorama360';

export type GlobeOrbitAxisMode = 'dual' | 'horizontal' | 'vertical';

export interface NavPreferences {
  orbitSensitivity: number; // 0.2 .. 2.5
  zoomSpeed: number; // 0.2 .. 2.5
  panSpeed: number; // 0.2 .. 2.5
  fov: number; // 30 .. 100 degrees
}

export interface InteriorRoomAnchor {
  id: string;
  name: string;
  levelId?: string;
  center: { x: number; y: number; z: number };
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export type PrecisionUnit = 'm' | 'mm';

export type StructuralCodeStandard = 'BS8110' | 'EC2' | 'ACI318';

export type RenderMode = 'shaded' | 'wireframe' | 'xray' | 'pbr';

export type TransformMode = 'translate' | 'rotate' | 'scale';

export type LightingEnvironmentMode = 'studio' | 'outdoor' | 'showroom';

export type RenderQuality = 'draft' | 'standard' | 'ultra';

export type SimHeatmapMode =
  | 'none'
  | 'stress'
  | 'thermal'
  | 'moment'
  | 'shear'
  | 'deflection';

export type MaterialPresetId =
  | 'steel'
  | 'aluminum'
  | 'titanium'
  | 'chrome'
  | 'copper'
  | 'glass'
  | 'wood'
  | 'concrete'
  | 'car_paint'
  | 'carbon_fiber'
  | 'polymer'
  | 'brick'
  | 'stone'
  | 'rooftile'
  | 'slate'
  | 'stucco'
  | 'siding'
  | 'paver'
  | 'asphalt'
  | 'grass'
  | 'water';

export type CadPrefabKind =
  // Masonry, Walls & Roofing
  | 'brick_wall'
  | 'brick_pillar'
  | 'foundation_slab'
  | 'gable_roof'
  | 'hip_roof'
  | 'flat_roof'
  | 'tiled_patio'
  | 'paver_path'
  // Doors, Windows, Stairs & Balconies
  | 'entry_door'
  | 'garage_door'
  | 'window_unit'
  | 'bay_window'
  | 'exterior_stairs'
  | 'balcony'
  | 'pergola'
  | 'chimney'
  // Exterior Building Equipment & Utilities
  | 'solar_panel'
  | 'hvac_unit'
  | 'water_tank'
  | 'fence_panel'
  | 'driveway_gate'
  | 'wall_lamp'
  | 'bollard_light'
  | 'swimming_pool'
  | 'garden_bench'
  | 'gutter_pipe'
  // Nature, Trees, Grass & Landscaping
  | 'tree_oak'
  | 'tree_pine'
  | 'tree_palm'
  | 'hedge_bush'
  | 'flower_bed'
  | 'grass_lawn'
  | 'rock_cluster'
  | 'garden_pond';

export type ToolMode =
  | 'select'
  | 'line'
  | 'polyline'
  | 'circle'
  | 'arc'
  | 'rectangle'
  | 'polygon'
  | 'spline'
  | 'hatch'
  | 'dim_linear'
  | 'dim_radial'
  | 'text'
  | 'offset'
  | 'trim'
  | 'extend'
  | 'mirror'
  | 'array'
  | 'site_boundary';

export type CameraPreset =
  | 'iso'
  | 'top'
  | 'bottom'
  | 'front'
  | 'right'
  | 'back'
  | 'left';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CadLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  color: string;
  lineWeight: number;
  materialPreset: MaterialPresetId;
}

export interface BuildingLevel {
  id: string;
  name: string;
  elevation: number; // meters relative to datum 0.00
  height: number; // floor-to-floor height in meters
  visible: boolean;
}

export interface MepClash {
  id: string;
  aId: string;
  aName: string;
  bId: string;
  bName: string;
  point: Vec3;
  radius: number;
  severity: 'critical' | 'warning';
}

export interface GpsOrigin {
  lat: number;
  lon: number;
  elevation: number;
}

export interface RegulatoryTitleBlock {
  projectTitle: string;
  clientName: string;
  plotLrNo: string;
  county: string;
  ncaNo: string;
  ebkNo: string;
  boraqsNo: string;
  drawnBy: string;
  paperSize: 'A1' | 'A3';
}

export interface SerializedMeshData {
  positions: number[];
  normals: number[];
  indices?: number[];
}

export type CadSolidKind =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'extrusion'
  | 'csg'
  | 'prefab'
  // Architectural BIM
  | 'bim_wall'
  | 'bim_door'
  | 'bim_window'
  | 'bim_slab'
  | 'bim_roof'
  | 'bim_stair'
  | 'bim_railing'
  | 'bim_curtain_wall'
  // MEP Systems
  | 'mep_pipe'
  | 'mep_duct'
  | 'mep_conduit'
  // Structural Engineering
  | 'struct_column'
  | 'struct_beam'
  | 'struct_footing'
  | 'struct_ibeam'
  | 'struct_truss'
  | 'struct_gusset'
  // Civil Site, Drainage & Point Cloud
  | 'site_terrain'
  | 'site_boundary'
  | 'site_drainage'
  | 'site_septic'
  | 'point_cloud'
  // Interior Staging, Furniture & Vehicles
  | 'furn_sofa'
  | 'furn_bed'
  | 'furn_kitchen'
  | 'furn_bath'
  | 'furn_dining'
  | 'furn_car'
  // 5D Spatial Hypershapes
  | 'spatial_5d';

export type Cad2DKind =
  | 'line'
  | 'polyline'
  | 'circle'
  | 'arc'
  | 'rectangle'
  | 'polygon'
  | 'spline'
  | 'dimension_linear'
  | 'dimension_radial'
  | 'text';

export type CadObjectKind = CadSolidKind | Cad2DKind;

export interface TerrainGridData {
  size: number; // total square width in meters
  cells: number; // grid subdivisions per side
  elevations: number[]; // (cells + 1)^2 elevation points
  targetElevation: number; // target grading FFL
}

export interface PointCloudData {
  positions: number[];
  colors: number[];
}

export interface CadParams {
  // Box / BIM / Structural
  width?: number;
  height?: number;
  depth?: number;
  thickness?: number;
  span?: number;
  pitchDeg?: number;
  risers?: number;
  panels?: number;
  // Sphere / Cylinder / Cone / Torus / Circle / Arc / Polygon / Pipe
  radius?: number;
  radiusTop?: number;
  radiusBottom?: number;
  tube?: number;
  sides?: number;
  startAngle?: number;
  endAngle?: number;
  // 2D points in local XZ space
  points?: Vec2[];
  closed?: boolean;
  hatched?: boolean;
  // Extrude
  extrudeDepth?: number;
  // Edge modifiers
  fillet?: number;
  chamfer?: number;
  // Dimension / Text
  dimOffset?: number;
  dimValue?: number;
  textContent?: string;
  fontSize?: number;
  // CSG baked geometry
  csgData?: SerializedMeshData;
  csgOp?: 'union' | 'subtract';
  // Building Equipment & Nature Prefab
  prefabKind?: CadPrefabKind;
  // Structural & MEP metadata
  rebarBarDia?: 8 | 10 | 12 | 16 | 20;
  rebarCount?: number;
  stirrupSpacing?: number;
  boltCount?: number;
  deadLoadKnM?: number;
  liveLoadKnM?: number;
  mepSystem?: 'water' | 'drainage' | 'hvac' | 'electrical';
  // Site Terrain & Point Cloud
  terrainGrid?: TerrainGridData;
  pointCloudData?: PointCloudData;
  // 5D Spatial Engine (x, y, z, w, v)
  spatial5d?: Spatial5DParams;
}

export interface Spatial5DParams {
  shape: 'penteract' | 'simplex5';
  size?: number;
  rotations: {
    xw: number;
    yw: number;
    zw: number;
    xv: number;
    yv: number;
    zv: number;
    wv: number;
  };
  wSlice: number; // -1.5 .. 1.5
  vSlice: number; // -1.5 .. 1.5
  sliceTolerance: number; // 0.35 .. 3.0 (3.0 = full 5D projection)
  autoSpin: boolean;
}

export interface BoqUnitRates {
  cementBag50kgKes: number;
  sandTonneKes: number;
  ballastTonneKes: number;
  rebarPerKgKes: number;
  masonryPerM2Kes: number;
  roofPerM2Kes: number;
  steelPerKgKes: number;
  glazingPerM2Kes: number;
  mepPerMKes: number;
  laborDayKes: number;
}

export interface SavedProjectRecord {
  id: string;
  name: string;
  updatedAt: string;
  data: CadProjectFile;
}

export interface Keyframe4D {
  time: number; // seconds (0.0 to 30.0)
  position: Vec3;
  rotation: Vec3; // radians
  scale: Vec3;
}

export interface CadObject {
  id: string;
  name: string;
  kind: CadObjectKind;
  is3D: boolean;
  layerId: string;
  levelId?: string;
  constructionWeek?: number; // 1..16 for 4D Gantt Schedule
  mfrSku?: string; // Manufacturer BIM catalog SKU
  visible: boolean;
  locked: boolean;
  color?: string;
  materialPreset?: MaterialPresetId;
  position: Vec3;
  rotation: Vec3; // radians
  scale: Vec3;
  params: CadParams;
  keyframes?: Keyframe4D[];
}

export interface SnapSettings {
  gridSnap: boolean;
  gridStep: number;
  objectSnap: boolean; // endpoints, midpoints, centers
  ortho: boolean; // 90-degree lock
  polar: boolean; // 45-degree polar tracking
  showGrid: boolean;
}

export interface SnapPoint {
  point: Vec2;
  kind: 'endpoint' | 'midpoint' | 'center' | 'grid';
}

export interface CommandLogEntry {
  id: string;
  type: 'input' | 'output' | 'error' | 'info';
  text: string;
  timestamp: string;
}

export interface CadProjectFile {
  format: 'helixcad-project-v1';
  savedAt: string;
  layers: CadLayer[];
  activeLayerId: string;
  objects: CadObject[];
  levels?: BuildingLevel[];
  activeLevelId?: string;
  gpsOrigin?: GpsOrigin;
  titleBlock?: RegulatoryTitleBlock;
  boqRates?: BoqUnitRates;
}

export interface ObjectMetrics {
  area: number;
  volume: number;
  triangles: number;
  vertices: number;
  bboxMin: Vec3;
  bboxMax: Vec3;
  bboxSize: Vec3;
}
