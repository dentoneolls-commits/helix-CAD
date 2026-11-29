import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  Footprints,
  Orbit,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  BuildingLevel,
  CadLayer,
  CadObject,
  CameraNavMode,
  CameraPreset,
  GlobeOrbitAxisMode,
  LightingEnvironmentMode,
  MepClash,
  NavPreferences,
  PrecisionUnit,
  RenderMode,
  RenderQuality,
  SimHeatmapMode,
  SnapPoint,
  SnapSettings,
  ToolMode,
  TransformMode,
  Vec2,
  ViewMode,
} from '../types/cad';
import {
  buildBimOrStructGroup,
  getObjectConstructionWeek,
  isBimOrStructKind,
} from '../utils/bim';
import {
  build2DCirclePoints,
  build2DPolygonPoints,
  buildSolidGeometry,
  computeObjectMetrics,
  extract2DShapePoints,
} from '../utils/geometry';
import {
  buildCadMaterial,
  clearMaterialTextureCache,
  createProceduralTexture,
  simHeatmapUniforms,
} from '../utils/materials';
import {
  computeAssemblyCenter,
  evaluateObject4DTransform,
  PhysicsWorld4D,
  TIMELINE_DURATION_SEC,
} from '../utils/physics4d';
import { buildPrefabGroup } from '../utils/prefabs';
import { detectInteriorRooms } from '../utils/roomDetection';
import { resolveCursorPoint } from '../utils/snapping';
import { DEFAULT_NAV_PREFERENCES } from './NavPreferencesPopover';
import { ViewCube } from './ViewCube';

export interface CadViewportHandle {
  applyCameraPreset: (preset: CameraPreset) => void;
  zoomFit: () => void;
  capturePNG: () => void;
  getSnapshotDataURL: () => string | null;
  resetPhysics: () => void;
}

interface CadViewportProps {
  objects: CadObject[];
  layers: CadLayer[];
  levels?: BuildingLevel[];
  mepClashes?: MepClash[];
  showRebarOverlay?: boolean;
  showSunPath?: boolean;
  showCfdWind?: boolean;
  ganttSyncEnabled?: boolean;
  activeLayerId: string;
  selectedIds: string[];
  viewMode: ViewMode;
  cameraNavMode?: CameraNavMode;
  onChangeCameraNavMode?: (mode: CameraNavMode) => void;
  navPreferences?: NavPreferences;
  onChangeNavPreferences?: (patch: Partial<NavPreferences>) => void;
  onResetNavPreferences?: () => void;
  precisionUnit?: PrecisionUnit;
  previewSpinning?: boolean;
  activeLevelElevation?: number;
  renderMode: RenderMode;
  lightingEnv: LightingEnvironmentMode;
  sunElevation: number;
  sunAzimuth: number;
  shadowIntensity: number;
  renderQuality: RenderQuality;
  timelineTime: number;
  isPlaying4D: boolean;
  playbackSpeed: 0.5 | 1 | 2;
  loop4D: boolean;
  explodeFactor: number;
  physicsActive: boolean;
  simHeatmapMode: SimHeatmapMode;
  onTimelineTick: (t: number, stopPlayback?: boolean) => void;
  toolMode: ToolMode;
  transformMode: TransformMode;
  snapSettings: SnapSettings;
  onSelectObject: (id: string | null, multi: boolean) => void;
  onTransformCommit: (
    id: string,
    pos: { x: number; y: number; z: number },
    rot: { x: number; y: number; z: number },
    scale: { x: number; y: number; z: number }
  ) => void;
  onCreate2DObject: (obj: Omit<CadObject, 'id'>) => void;
  onToggleHatch: (id: string) => void;
  onCreateRadialDim: (circleObj: CadObject) => void;
  onOffsetEntity?: (id: string) => void;
  onTrimLineEntity?: (id: string, clickPt: Vec2) => void;
  onExtendLineEntity?: (id: string, clickPt: Vec2) => void;
  onMirrorEntity?: (id: string) => void;
  onArrayEntity?: (id: string) => void;
  onDropCatalogItem?: (category: 'bim' | 'prefab', kind: string, pt: Vec2) => void;
  onCancelTool: () => void;
  onStatusMessage: (msg: string) => void;
  onRequestViewMode?: (mode: ViewMode) => void;
  onRequestExportPNG?: () => void;
}

interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  text: string;
  kind: 'dim' | 'text';
  color: string;
}

interface DynamicHudState {
  screenX: number;
  screenY: number;
  worldX: number;
  worldZ: number;
  primaryLabel: string;
  secondaryLabel: string;
  snapScreenX: number | null;
  snapScreenY: number | null;
  snapKind: SnapPoint['kind'] | null;
}

const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _tmpPos4D = new THREE.Vector3();
const _tmpEuler4D = new THREE.Euler();
const _tmpScale4D = new THREE.Vector3();
const _globeFwd = new THREE.Vector3();
const _globeRight = new THREE.Vector3();
const _globeQuatYaw = new THREE.Quaternion();
const _globeQuatPitch = new THREE.Quaternion();
const _globeQuatTotal = new THREE.Quaternion();
const _globePanVec = new THREE.Vector3();

function applyGlobeRotation(
  offset: THREE.Vector3,
  up: THREE.Vector3,
  dYaw: number,
  dPitch: number
) {
  _globeFwd.copy(offset).normalize().negate();
  _globeRight.crossVectors(_globeFwd, up);
  if (_globeRight.lengthSq() < 1e-8) {
    _globeRight.set(1, 0, 0);
  } else {
    _globeRight.normalize();
  }
  up.crossVectors(_globeRight, _globeFwd).normalize();

  _globeQuatYaw.setFromAxisAngle(up, dYaw);
  _globeQuatPitch.setFromAxisAngle(_globeRight, dPitch);
  _globeQuatTotal.multiplyQuaternions(_globeQuatYaw, _globeQuatPitch);

  offset.applyQuaternion(_globeQuatTotal);
  up.applyQuaternion(_globeQuatTotal).normalize();
}

let _primitiveContactTex: THREE.CanvasTexture | null = null;
function getPrimitiveContactTexture(): THREE.CanvasTexture {
  if (_primitiveContactTex) return _primitiveContactTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(10,12,16,0.48)');
    grad.addColorStop(0.55, 'rgba(10,12,16,0.18)');
    grad.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  _primitiveContactTex = new THREE.CanvasTexture(canvas);
  return _primitiveContactTex;
}

let _sharedContactUnitPlaneGeo: THREE.PlaneGeometry | null = null;
function getSharedContactUnitPlane(): THREE.PlaneGeometry {
  if (!_sharedContactUnitPlaneGeo) {
    _sharedContactUnitPlaneGeo = new THREE.PlaneGeometry(1, 1);
    _sharedContactUnitPlaneGeo.rotateX(-Math.PI / 2);
  }
  return _sharedContactUnitPlaneGeo;
}

function createFloorRadialTexture(innerHex: string, outerHex: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.5
    );
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.7, innerHex);
    grad.addColorStop(1, outerHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function pointInPolygon2D(pt: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect =
      zi > pt.z !== zj > pt.z &&
      pt.x < ((xj - xi) * (pt.z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildHatchSegments(poly: Vec2[], spacing = 0.28): number[] {
  if (poly.length < 3) return [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  // Diagonal lines x - z = c
  const minC = minX - maxZ;
  const maxC = maxX - minZ;
  const verts: number[] = [];

  for (let c = minC; c <= maxC; c += spacing) {
    const hits: Vec2[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const fa = a.x - a.z - c;
      const fb = b.x - b.z - c;
      if ((fa <= 0 && fb > 0) || (fa >= 0 && fb < 0)) {
        const t = fa / (fa - fb);
        hits.push({
          x: a.x + t * (b.x - a.x),
          z: a.z + t * (b.z - a.z),
        });
      }
    }
    hits.sort((u, v) => u.x - v.x);
    for (let k = 0; k + 1 < hits.length; k += 2) {
      verts.push(hits[k].x, 0.015, hits[k].z, hits[k + 1].x, 0.015, hits[k + 1].z);
    }
  }
  return verts;
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.InstancedMesh ||
      child instanceof THREE.Line ||
      child instanceof THREE.LineSegments ||
      child instanceof THREE.Points
    ) {
      if (!child.userData.sharedGeometry) {
        child.geometry?.dispose();
      }
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material?.dispose();
      }
    }
  });
}

export const CadViewport = forwardRef<CadViewportHandle, CadViewportProps>(
  (
    {
      objects,
      layers,
      levels = [],
      mepClashes = [],
      showRebarOverlay = false,
      showSunPath = false,
      showCfdWind = false,
      ganttSyncEnabled = false,
      activeLayerId,
      selectedIds,
      viewMode,
      cameraNavMode = 'orbit',
      onChangeCameraNavMode,
      navPreferences = DEFAULT_NAV_PREFERENCES,
      onChangeNavPreferences,
      onResetNavPreferences,
      precisionUnit = 'm',
      previewSpinning = false,
      activeLevelElevation = 0,
      renderMode,
      lightingEnv,
      sunElevation,
      sunAzimuth,
      shadowIntensity,
      renderQuality,
      timelineTime,
      isPlaying4D,
      playbackSpeed,
      loop4D,
      explodeFactor,
      physicsActive,
      simHeatmapMode,
      onTimelineTick,
      toolMode,
      transformMode,
      snapSettings,
      onSelectObject,
      onTransformCommit,
      onCreate2DObject,
      onToggleHatch,
      onCreateRadialDim,
      onOffsetEntity,
      onTrimLineEntity,
      onExtendLineEntity,
      onMirrorEntity,
      onArrayEntity,
      onDropCatalogItem,
      onCancelTool,
      onStatusMessage,
      onRequestViewMode,
      onRequestExportPNG,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasMountRef = useRef<HTMLDivElement>(null);

    const [contextLost, setContextLost] = useState(false);
    const [cubeMatrixCss, setCubeMatrixCss] = useState('matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)');
    const [azimuthDeg, setAzimuthDeg] = useState(0);
    const [spinPaused, setSpinPaused] = useState(false);
    const [spinSpeed, setSpinSpeed] = useState<0.5 | 1 | 2>(1);
    const [globeAxisMode, setGlobeAxisMode] = useState<GlobeOrbitAxisMode>('dual');
    const [activeRoomIdx, setActiveRoomIdx] = useState(0);
    const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
    const [hud, setHud] = useState<DynamicHudState | null>(null);
    const [typedLength, setTypedLength] = useState('');
    const [textPromptPos, setTextPromptPos] = useState<{
      world: Vec2;
      screenX: number;
      screenY: number;
    } | null>(null);
    const [textDraft, setTextDraft] = useState('');

    const detectedRooms = useMemo(
      () =>
        detectInteriorRooms(
          objects,
          levels,
          selectedIds,
          activeLevelElevation
        ),
      [objects, levels, selectedIds, activeLevelElevation]
    );
    const safeRoomIdx =
      detectedRooms.length > 0
        ? Math.min(activeRoomIdx, detectedRooms.length - 1)
        : 0;
    const activeRoom = detectedRooms[safeRoomIdx] ?? null;

    const physicsWorldRef = useRef<PhysicsWorld4D>(new PhysicsWorld4D());
    const simClockRef = useRef(0);
    const activeTimeRef = useRef(timelineTime);
    const spinPausedRef = useRef(spinPaused);
    spinPausedRef.current = spinPaused;
    const spinSpeedRef = useRef(spinSpeed);
    spinSpeedRef.current = spinSpeed;
    const globeAxisModeRef = useRef(globeAxisMode);
    globeAxisModeRef.current = globeAxisMode;
    const navPrefsRef = useRef(navPreferences);
    navPrefsRef.current = navPreferences;
    const lastAzimuthRef = useRef(-1);
    const outdoorBakeTimerRef = useRef<number | null>(null);
    const lastBakedSunKeyRef = useRef('');
    const walkStateRef = useRef<{
      keys: Set<string>;
      yaw: number;
      pitch: number;
      dragging: boolean;
      lastX: number;
      lastY: number;
    }>({ keys: new Set(), yaw: 0, pitch: 0, dragging: false, lastX: 0, lastY: 0 });
    const globeStateRef = useRef<{
      target: THREE.Vector3;
      offset: THREE.Vector3;
      up: THREE.Vector3;
      dragging: boolean;
      panning: boolean;
      lastX: number;
      lastY: number;
    }>({
      target: new THREE.Vector3(0, 0.5, 0),
      offset: new THREE.Vector3(8.5, 6.0, 9.5),
      up: new THREE.Vector3(0, 1, 0),
      dragging: false,
      panning: false,
      lastX: 0,
      lastY: 0,
    });

    // Mutable refs for Three.js engine
    const engineRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      perspCam: THREE.PerspectiveCamera;
      orthoCam: THREE.OrthographicCamera;
      activeCam: THREE.Camera;
      controls: OrbitControls;
      transformControls: TransformControls;
      cadGroup: THREE.Group;
      overlayGroup: THREE.Group;
      previewGroup: THREE.Group;
      gridGroup: THREE.Group;
      majorGrid: THREE.GridHelper;
      sky: Sky;
      terrainMesh: THREE.Mesh;
      studioFloor: THREE.Mesh;
      showroomFloor: THREE.Mesh;
      shadowGround: THREE.Mesh;
      hemiLight: THREE.HemisphereLight;
      keyLight: THREE.DirectionalLight;
      rimLight: THREE.DirectionalLight;
      rectLightLeft: THREE.RectAreaLight;
      rectLightRight: THREE.RectAreaLight;
      showroomSpot: THREE.SpotLight;
      studioEnvTex: THREE.Texture;
      outdoorEnvTex: THREE.Texture;
      sunDir: THREE.Vector3;
      meshById: Map<string, THREE.Object3D>;
      cfdRibbons: {
        line: THREE.Line;
        baseY: number;
        baseZ: number;
        obstacleTop: number;
        halfSpanX: number;
      }[];
      activeBoxHelper: THREE.BoxHelper | null;
      isSoftwareGl: boolean;
      maxAnisotropy: number;
      requestRender: () => void;
      renderNow: () => void;
      afterDraw: (cb: () => void) => void;
      syncViewCubeAndLabels: () => void;
      fitShadowsToScene: () => void;
      rebakeOutdoorEnv: () => void;
      applyPresetInternal: (preset: CameraPreset) => void;
      camTransition: {
        active: boolean;
        targetPos: THREE.Vector3;
        targetLook: THREE.Vector3;
        orthoZoom?: number;
      } | null;
      orthoFrustumHalf: number;
    } | null>(null);

    // Drawing state ref
    const drawRef = useRef<{
      points: Vec2[];
      cursor: Vec2 | null;
      snapped: SnapPoint | null;
      polarAngleDeg: number | null;
    }>({
      points: [],
      cursor: null,
      snapped: null,
      polarAngleDeg: null,
    });

    // Latest props refs so event handlers & 4D loop never go stale
    const propsRef = useRef({
      objects,
      layers,
      levels,
      mepClashes,
      showRebarOverlay,
      showSunPath,
      showCfdWind,
      ganttSyncEnabled,
      activeLayerId,
      selectedIds,
      viewMode,
      cameraNavMode,
      onChangeCameraNavMode,
      navPreferences,
      onChangeNavPreferences,
      precisionUnit,
      previewSpinning,
      activeLevelElevation,
      renderMode,
      lightingEnv,
      sunElevation,
      sunAzimuth,
      shadowIntensity,
      renderQuality,
      timelineTime,
      isPlaying4D,
      playbackSpeed,
      loop4D,
      explodeFactor,
      physicsActive,
      simHeatmapMode,
      onTimelineTick,
      toolMode,
      transformMode,
      snapSettings,
      onSelectObject,
      onTransformCommit,
      onCreate2DObject,
      onToggleHatch,
      onCreateRadialDim,
      onOffsetEntity,
      onTrimLineEntity,
      onExtendLineEntity,
      onMirrorEntity,
      onArrayEntity,
      onDropCatalogItem,
      onCancelTool,
      onStatusMessage,
      onRequestViewMode,
    });
    propsRef.current = {
      objects,
      layers,
      levels,
      mepClashes,
      showRebarOverlay,
      showSunPath,
      showCfdWind,
      ganttSyncEnabled,
      activeLayerId,
      selectedIds,
      viewMode,
      cameraNavMode,
      onChangeCameraNavMode,
      navPreferences,
      onChangeNavPreferences,
      precisionUnit,
      previewSpinning,
      activeLevelElevation,
      renderMode,
      lightingEnv,
      sunElevation,
      sunAzimuth,
      shadowIntensity,
      renderQuality,
      timelineTime,
      isPlaying4D,
      playbackSpeed,
      loop4D,
      explodeFactor,
      physicsActive,
      simHeatmapMode,
      onTimelineTick,
      toolMode,
      transformMode,
      snapSettings,
      onSelectObject,
      onTransformCommit,
      onCreate2DObject,
      onToggleHatch,
      onCreateRadialDim,
      onOffsetEntity,
      onTrimLineEntity,
      onExtendLineEntity,
      onMirrorEntity,
      onArrayEntity,
      onDropCatalogItem,
      onCancelTool,
      onStatusMessage,
      onRequestViewMode,
    };

    const typedLengthRef = useRef(typedLength);
    typedLengthRef.current = typedLength;

    // Initialize Three.js once
    useEffect(() => {
      const mount = canvasMountRef.current;
      const container = containerRef.current;
      if (!mount || !container) return;

      const isSoftwareGl = (() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const width = container.clientWidth || 800;
      const height = container.clientHeight || 600;
      const aspect = width / height;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
      );
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      mount.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
      }

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const scene = new THREE.Scene();
      const isInitialPhotoreal =
        propsRef.current.viewMode === '3d' && propsRef.current.renderMode === 'pbr';
      const initEnv = propsRef.current.lightingEnv;

      // Sun direction from live elevation & azimuth
      const sunDir = new THREE.Vector3().setFromSphericalCoords(
        1,
        THREE.MathUtils.degToRad(90 - propsRef.current.sunElevation),
        THREE.MathUtils.degToRad(propsRef.current.sunAzimuth)
      );

      // Physical Preetham Atmospheric Sky + Volumetric Clouds
      const sky = new Sky();
      sky.scale.setScalar(1500);
      const skyUniforms = sky.material.uniforms;
      skyUniforms.turbidity.value = 4.2;
      skyUniforms.rayleigh.value = 1.65;
      skyUniforms.mieCoefficient.value = 0.0045;
      skyUniforms.mieDirectionalG.value = 0.82;
      skyUniforms.cloudCoverage.value = 0.38;
      skyUniforms.cloudDensity.value = 0.34;
      skyUniforms.cloudElevation.value = 0.55;
      skyUniforms.showSunDisc.value = 1;
      skyUniforms.sunPosition.value.copy(sunDir);
      sky.visible = isInitialPhotoreal && initEnv === 'outdoor';
      scene.add(sky);

      const buildOutdoorEnvTexture = (dir: THREE.Vector3): THREE.Texture => {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const skyEnvScene = new THREE.Scene();
        const envSky = new Sky();
        envSky.scale.setScalar(100);
        envSky.material.uniforms.turbidity.value = 4.2;
        envSky.material.uniforms.rayleigh.value = 1.65;
        envSky.material.uniforms.mieCoefficient.value = 0.0045;
        envSky.material.uniforms.mieDirectionalG.value = 0.82;
        envSky.material.uniforms.cloudCoverage.value = 0.38;
        envSky.material.uniforms.cloudDensity.value = 0.34;
        envSky.material.uniforms.cloudElevation.value = 0.55;
        envSky.material.uniforms.showSunDisc.value = 0;
        envSky.material.uniforms.sunPosition.value.copy(dir);
        skyEnvScene.add(envSky);

        const envGroundGeo = new THREE.CircleGeometry(60, 24);
        const envGroundMat = new THREE.MeshBasicMaterial({
          color: 0x4b5a3f,
          side: THREE.DoubleSide,
        });
        const envGround = new THREE.Mesh(envGroundGeo, envGroundMat);
        envGround.rotation.x = -Math.PI / 2;
        envGround.position.y = -1;
        skyEnvScene.add(envGround);

        const tex = pmrem.fromScene(skyEnvScene, 0.04).texture;
        envSky.geometry.dispose();
        (envSky.material as THREE.Material).dispose();
        envGroundGeo.dispose();
        envGroundMat.dispose();
        pmrem.dispose();
        return tex;
      };

      // Studio & Outdoor PMREM Environments
      const studioPmrem = new THREE.PMREMGenerator(renderer);
      const studioEnvTex = studioPmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      studioPmrem.dispose();

      const outdoorEnvTex = buildOutdoorEnvTexture(sunDir);
      lastBakedSunKeyRef.current = `${Math.round(propsRef.current.sunElevation)}-${Math.round(propsRef.current.sunAzimuth)}`;

      scene.background =
        isInitialPhotoreal && initEnv === 'outdoor'
          ? null
          : isInitialPhotoreal && initEnv === 'studio'
          ? new THREE.Color(0xdbe1e8)
          : isInitialPhotoreal && initEnv === 'showroom'
          ? new THREE.Color(0x0b0c10)
          : new THREE.Color(0x18181b);
      scene.fog = null;
      scene.environment =
        isInitialPhotoreal && initEnv === 'outdoor' ? outdoorEnvTex : studioEnvTex;
      scene.environmentIntensity = isInitialPhotoreal ? 0.92 : 0.82;

      // Sky-to-Earth Hemisphere + Sun / Studio Key + Rim + Softboxes + Showroom Spot
      const hemiLight = new THREE.HemisphereLight(
        isInitialPhotoreal && initEnv === 'outdoor' ? 0xc8e0ff : 0xffffff,
        isInitialPhotoreal && initEnv === 'outdoor' ? 0x4c583e : 0x64748b,
        isInitialPhotoreal ? 0.50 : 0.56
      );
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.35);
      keyLight.position.set(10, 16, 12);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 110;
      const d = 22;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.00035;
      keyLight.shadow.normalBias = 0.016;
      keyLight.shadow.radius = 2.2;
      scene.add(keyLight);
      scene.add(keyLight.target);

      const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
      rimLight.position.set(-12, 9, -14);
      scene.add(rimLight);

      // Studio / Showroom Softbox RectAreaLights (GPU Ultra only; toggled via intensity = 0)
      const rectLightLeft = new THREE.RectAreaLight(0xf8fafc, 0, 11, 6.5);
      rectLightLeft.position.set(-8.5, 7.2, 6.5);
      rectLightLeft.lookAt(0, 0.9, 0);
      scene.add(rectLightLeft);

      const rectLightRight = new THREE.RectAreaLight(0xe0f2fe, 0, 10, 5.5);
      rectLightRight.position.set(9.0, 6.2, -5.5);
      rectLightRight.lookAt(0, 0.9, 0);
      scene.add(rectLightRight);

      // Dark Showroom Dramatic Overhead Spotlight
      const showroomSpot = new THREE.SpotLight(0xfff4e2, 0, 50, Math.PI / 5.2, 0.52, 1.35);
      showroomSpot.position.set(3.8, 13.5, 4.5);
      showroomSpot.target.position.set(0, 0.4, 0);
      showroomSpot.castShadow = false;
      showroomSpot.shadow.mapSize.set(2048, 2048);
      showroomSpot.shadow.bias = -0.0004;
      showroomSpot.shadow.normalBias = 0.018;
      showroomSpot.shadow.radius = 3.0;
      scene.add(showroomSpot);
      scene.add(showroomSpot.target);

      // Engineering Grid, Origin Axes & Natural Outdoor Terrain
      const gridGroup = new THREE.Group();
      const majorGrid = new THREE.GridHelper(40, 40, 0x3f3f46, 0x27272a);
      const gridMats = Array.isArray(majorGrid.material)
        ? majorGrid.material
        : [majorGrid.material];
      for (const gm of gridMats) {
        gm.polygonOffset = true;
        gm.polygonOffsetFactor = 1;
        gm.polygonOffsetUnits = 1;
        gm.transparent = true;
        gm.opacity = isInitialPhotoreal ? 0.16 : 0.92;
      }
      gridGroup.add(majorGrid);

      // X axis (red) and Z axis (cyan) datum lines
      const xAxisGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-20, 0.005, 0),
        new THREE.Vector3(20, 0.005, 0),
      ]);
      const xAxisMat = new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.45 });
      gridGroup.add(new THREE.Line(xAxisGeo, xAxisMat));

      const zAxisGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.005, -20),
        new THREE.Vector3(0, 0.005, 20),
      ]);
      const zAxisMat = new THREE.LineBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.45 });
      gridGroup.add(new THREE.Line(zAxisGeo, zAxisMat));

      // Ground shadow catcher for dark engineering modes
      const groundMat = new THREE.ShadowMaterial({ opacity: 0.28 });
      const shadowGround = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), groundMat);
      shadowGround.rotation.x = -Math.PI / 2;
      shadowGround.position.y = -0.005;
      shadowGround.receiveShadow = true;
      shadowGround.visible = !isInitialPhotoreal;
      gridGroup.add(shadowGround);

      // Clean Engineering Studio Floor Stage with soft cyclorama vignette
      const studioFloorTex = createFloorRadialTexture('#e1e7ef', '#dbe1e8');
      const studioFloorMat = new THREE.MeshStandardMaterial({
        map: studioFloorTex,
        color: 0xffffff,
        roughness: 0.84,
        metalness: 0.03,
        envMapIntensity: 0.48,
      });
      const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(68, 64), studioFloorMat);
      studioFloor.rotation.x = -Math.PI / 2;
      studioFloor.position.y = -0.012;
      studioFloor.receiveShadow = !isSoftwareGl;
      studioFloor.visible = isInitialPhotoreal && initEnv === 'studio';
      scene.add(studioFloor);

      // Dark Showroom Satin Reflective Floor with spotlight stage gradient
      const showroomFloorTex = createFloorRadialTexture('#171b22', '#0b0c10');
      const showroomFloorMat = new THREE.MeshStandardMaterial({
        map: showroomFloorTex,
        color: 0xffffff,
        roughness: 0.24,
        metalness: 0.18,
        envMapIntensity: 0.92,
      });
      const showroomFloor = new THREE.Mesh(new THREE.CircleGeometry(68, 64), showroomFloorMat);
      showroomFloor.rotation.x = -Math.PI / 2;
      showroomFloor.position.y = -0.012;
      showroomFloor.receiveShadow = !isSoftwareGl;
      showroomFloor.visible = isInitialPhotoreal && initEnv === 'showroom';
      scene.add(showroomFloor);

      // Textured seamless outdoor ground terrain for Outdoor Natural Sunlight mode
      const terrainMat = new THREE.MeshStandardMaterial({
        map: createProceduralTexture('terrain', maxAnisotropy, 'color', 36, 36),
        normalMap: createProceduralTexture('terrain', maxAnisotropy, 'normal', 36, 36),
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: createProceduralTexture('terrain', maxAnisotropy, 'roughness', 36, 36),
        roughness: 0.93,
        metalness: 0.0,
        envMapIntensity: 0.65,
      });
      const terrainMesh = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), terrainMat);
      terrainMesh.rotation.x = -Math.PI / 2;
      terrainMesh.position.y = -0.018;
      terrainMesh.receiveShadow = !isSoftwareGl;
      terrainMesh.visible = isInitialPhotoreal && initEnv === 'outdoor';
      scene.add(terrainMesh);

      scene.add(gridGroup);

      const cadGroup = new THREE.Group();
      scene.add(cadGroup);

      const overlayGroup = new THREE.Group();
      scene.add(overlayGroup);

      const previewGroup = new THREE.Group();
      scene.add(previewGroup);

      // Cameras
      const perspCam = new THREE.PerspectiveCamera(45, aspect, 0.1, 3000);
      perspCam.position.set(8.5, 6.5, 9.5);
      perspCam.lookAt(0, 0.5, 0);

      const orthoHalf = 6.5;
      const orthoCam = new THREE.OrthographicCamera(
        -orthoHalf * aspect,
        orthoHalf * aspect,
        orthoHalf,
        -orthoHalf,
        0.1,
        300
      );
      orthoCam.up.set(0, 1, 0);
      orthoCam.position.set(0, 25, 0.001);
      orthoCam.lookAt(0, 0, 0);

      const activeCam: THREE.Camera =
        propsRef.current.viewMode === '2d' ? orthoCam : perspCam;

      const controls = new OrbitControls(activeCam, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minPolarAngle = 0;
      controls.maxPolarAngle = Math.PI;
      controls.enablePan = true;
      controls.screenSpacePanning = true;
      controls.enableZoom = true;
      controls.target.set(0, 0.4, 0);
      controls.maxDistance = 140;
      controls.minDistance = 0.8;

      const transformControls = new TransformControls(activeCam, renderer.domElement);
      transformControls.setSize(0.85);
      const gizmoHelper = transformControls.getHelper();
      scene.add(gizmoHelper);

      let rafId = 0;
      let timerId = 0;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      const clock = new THREE.Clock();

      function syncViewCubeAndLabels() {
        const engine = engineRef.current;
        if (!engine) return;
        const cam = engine.activeCam;
        _mat4.makeRotationFromQuaternion(cam.quaternion).invert();
        const e = _mat4.elements;
        // Map WebGL rotation into CSS 3D matrix (flip Y for CSS screen coordinates)
        const css = `matrix3d(${e[0].toFixed(4)},${(-e[1]).toFixed(4)},${e[2].toFixed(4)},0,${(-e[4]).toFixed(4)},${e[5].toFixed(4)},${(-e[6]).toFixed(4)},0,${e[8].toFixed(4)},${(-e[9]).toFixed(4)},${e[10].toFixed(4)},0,0,0,0,1)`;
        setCubeMatrixCss(css);

        // Update compass azimuth heading cleanly only when whole-degree changes
        _vec3.set(0, 0, -1).applyQuaternion(cam.quaternion);
        const deg = Math.round(((Math.atan2(_vec3.x, -_vec3.z) * 180) / Math.PI + 360) % 360);
        if (deg !== lastAzimuthRef.current) {
          lastAzimuthRef.current = deg;
          setAzimuthDeg(deg);
        }

        // Project 2D dimensions and text annotations to screen coordinates
        const w = container?.clientWidth || 800;
        const h = container?.clientHeight || 600;
        const layerMap = new Map(propsRef.current.layers.map((l) => [l.id, l]));
        const labels: ProjectedLabel[] = [];

        for (const obj of propsRef.current.objects) {
          if (!obj.visible) continue;
          const layer = layerMap.get(obj.layerId);
          if (layer && !layer.visible) continue;

          if (obj.kind === 'dimension_linear' && (obj.params.points?.length ?? 0) >= 2) {
            const p1 = obj.params.points![0];
            const p2 = obj.params.points![1];
            const offset = obj.params.dimOffset ?? 0.9;
            const dx = p2.x - p1.x;
            const dz = p2.z - p1.z;
            const len = Math.hypot(dx, dz) || 1;
            const nx = -dz / len;
            const nz = dx / len;
            const mx = (p1.x + p2.x) / 2 + obj.position.x + nx * offset;
            const mz = (p1.z + p2.z) / 2 + obj.position.z + nz * offset;
            _vec3.set(mx, 0.04 + obj.position.y, mz).project(cam);
            if (_vec3.z <= 1) {
              labels.push({
                id: obj.id,
                x: ((_vec3.x + 1) / 2) * w,
                y: ((-_vec3.y + 1) / 2) * h,
                text: `${len.toFixed(2)} m`,
                kind: 'dim',
                color: obj.color || '#38bdf8',
              });
            }
          } else if (obj.kind === 'dimension_radial' && (obj.params.points?.length ?? 0) >= 1) {
            const c = obj.params.points![0];
            const r = obj.params.radius ?? 1;
            _vec3
              .set(c.x + obj.position.x + r * 0.55, 0.04 + obj.position.y, c.z + obj.position.z - r * 0.45)
              .project(cam);
            if (_vec3.z <= 1) {
              labels.push({
                id: obj.id,
                x: ((_vec3.x + 1) / 2) * w,
                y: ((-_vec3.y + 1) / 2) * h,
                text: `R ${r.toFixed(2)} m`,
                kind: 'dim',
                color: obj.color || '#38bdf8',
              });
            }
          } else if (obj.kind === 'text' && (obj.params.points?.length ?? 0) >= 1) {
            const p = obj.params.points![0];
            _vec3
              .set(p.x + obj.position.x, 0.04 + obj.position.y, p.z + obj.position.z)
              .project(cam);
            if (_vec3.z <= 1) {
              labels.push({
                id: obj.id,
                x: ((_vec3.x + 1) / 2) * w,
                y: ((-_vec3.y + 1) / 2) * h,
                text: obj.params.textContent || 'Note',
                kind: 'text',
                color: obj.color || '#e4e4e7',
              });
            }
          }
        }
        setProjectedLabels(labels);
      }

      function afterDraw(cb: () => void) {
        if (disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 80);
          }
        };
        timerId = window.setTimeout(poll, 5);
      }

      function renderNow() {
        const engine = engineRef.current;
        if (!engine) return;
        // Direct hardware MSAA render for razor-sharp CAD geometry & EdgesGeometry without bloom haze
        engine.renderer.render(engine.scene, engine.activeCam);
      }

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        rafId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const engine = engineRef.current;
          if (!engine) {
            renderBusy = false;
            return;
          }

          const delta = Math.min(clock.getDelta(), 0.1);
          const cam = engine.activeCam;

          if (engine.camTransition?.active) {
            const tr = engine.camTransition;
            const k = isSoftwareGl ? 20 : 10;
            cam.position.x = THREE.MathUtils.damp(cam.position.x, tr.targetPos.x, k, delta);
            cam.position.y = THREE.MathUtils.damp(cam.position.y, tr.targetPos.y, k, delta);
            cam.position.z = THREE.MathUtils.damp(cam.position.z, tr.targetPos.z, k, delta);

            engine.controls.target.x = THREE.MathUtils.damp(
              engine.controls.target.x,
              tr.targetLook.x,
              k,
              delta
            );
            engine.controls.target.y = THREE.MathUtils.damp(
              engine.controls.target.y,
              tr.targetLook.y,
              k,
              delta
            );
            engine.controls.target.z = THREE.MathUtils.damp(
              engine.controls.target.z,
              tr.targetLook.z,
              k,
              delta
            );

            if (
              cam.position.distanceTo(tr.targetPos) < 0.03 &&
              engine.controls.target.distanceTo(tr.targetLook) < 0.03
            ) {
              cam.position.copy(tr.targetPos);
              engine.controls.target.copy(tr.targetLook);
              engine.camTransition = null;
            } else {
              renderDirty = true;
            }
          }

          engine.controls.update();
          renderNow();
          syncViewCubeAndLabels();

          const done = () => {
            renderBusy = false;
            if (!disposed && renderDirty) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      controls.addEventListener('change', () => requestRender());
      controls.addEventListener('start', () => {
        if (engineRef.current) {
          engineRef.current.camTransition = null;
        }
      });

      transformControls.addEventListener('dragging-changed', (event) => {
        controls.enabled = !event.value;
        if (!event.value) {
          const attached = transformControls.object;
          if (attached && attached.userData.cadId) {
            propsRef.current.onTransformCommit(
              attached.userData.cadId,
              {
                x: Number(attached.position.x.toFixed(3)),
                y: Number(attached.position.y.toFixed(3)),
                z: Number(attached.position.z.toFixed(3)),
              },
              {
                x: Number(attached.rotation.x.toFixed(4)),
                y: Number(attached.rotation.y.toFixed(4)),
                z: Number(attached.rotation.z.toFixed(4)),
              },
              {
                x: Number(attached.scale.x.toFixed(3)),
                y: Number(attached.scale.y.toFixed(3)),
                z: Number(attached.scale.z.toFixed(3)),
              }
            );
          }
        }
      });

      transformControls.addEventListener('change', () => {
        engineRef.current?.activeBoxHelper?.update();
        requestRender();
      });

      const applyPresetInternal = (preset: CameraPreset) => {
        const eng = engineRef.current;
        if (!eng) return;

        if (propsRef.current.viewMode === '2d' && preset !== 'top') {
          propsRef.current.onRequestViewMode?.('3d');
        }
        if (propsRef.current.cameraNavMode && propsRef.current.cameraNavMode !== 'orbit') {
          propsRef.current.onChangeCameraNavMode?.('orbit');
        }
        eng.perspCam.up.set(0, 1, 0);
        globeStateRef.current.up.set(0, 1, 0);

        const box = new THREE.Box3().setFromObject(eng.cadGroup);
        const center = new THREE.Vector3(0, 0.5, 0);
        let maxDim = 8;
        if (!box.isEmpty()) {
          const size = new THREE.Vector3();
          box.getCenter(center);
          box.getSize(size);
          maxDim = Math.max(size.x, size.y, size.z, 4);
        }
        const dist = Math.max(12, maxDim * 1.65);

        const targetLook = center.clone();
        let targetPos = new THREE.Vector3(
          center.x + dist * 0.68,
          center.y + dist * 0.52,
          center.z + dist * 0.72
        );

        if (preset === 'top') {
          targetPos = new THREE.Vector3(center.x, center.y + dist * 1.4, center.z + 0.001);
        } else if (preset === 'bottom') {
          targetPos = new THREE.Vector3(center.x, center.y - dist * 1.2, center.z + 0.001);
        } else if (preset === 'front') {
          targetPos = new THREE.Vector3(center.x, center.y + maxDim * 0.14, center.z + dist);
        } else if (preset === 'back') {
          targetPos = new THREE.Vector3(center.x, center.y + maxDim * 0.14, center.z - dist);
        } else if (preset === 'right') {
          targetPos = new THREE.Vector3(center.x + dist, center.y + maxDim * 0.14, center.z);
        } else if (preset === 'left') {
          targetPos = new THREE.Vector3(center.x - dist, center.y + maxDim * 0.14, center.z);
        }

        eng.camTransition = {
          active: true,
          targetPos,
          targetLook,
        };
        eng.requestRender();
      };

      const fitShadowsToScene = () => {
        const eng = engineRef.current;
        if (!eng) return;
        const box = new THREE.Box3().setFromObject(eng.cadGroup);
        const center = new THREE.Vector3(0, 0, 0);
        let radius = 18;
        if (!box.isEmpty()) {
          const size = new THREE.Vector3();
          box.getCenter(center);
          box.getSize(size);
          radius = THREE.MathUtils.clamp(Math.max(size.x, size.z) * 0.65 + 6, 16, 42);
        }
        eng.keyLight.target.position.set(center.x, 0, center.z);
        eng.keyLight.target.updateMatrixWorld();
        if (propsRef.current.renderMode === 'pbr' && propsRef.current.lightingEnv === 'outdoor') {
          eng.keyLight.position.copy(eng.sunDir).multiplyScalar(Math.max(32, radius * 1.45)).add(new THREE.Vector3(center.x, 0, center.z));
        } else {
          eng.keyLight.position.set(center.x + 12, 20, center.z + 14);
        }
        eng.showroomSpot.position.set(center.x + 3.8, Math.max(13.5, radius * 0.8), center.z + 4.5);
        eng.showroomSpot.target.position.set(center.x, 0.4, center.z);
        eng.showroomSpot.target.updateMatrixWorld();

        const sc = eng.keyLight.shadow.camera;
        sc.left = -radius;
        sc.right = radius;
        sc.top = radius;
        sc.bottom = -radius;
        sc.far = Math.max(95, radius * 3.5);
        sc.updateProjectionMatrix();
      };

      const rebakeOutdoorEnv = () => {
        const eng = engineRef.current;
        if (!eng || eng.isSoftwareGl || disposed) return;
        const nextTex = buildOutdoorEnvTexture(eng.sunDir);
        const prevTex = eng.outdoorEnvTex;
        eng.outdoorEnvTex = nextTex;
        if (
          propsRef.current.viewMode === '3d' &&
          propsRef.current.renderMode === 'pbr' &&
          propsRef.current.lightingEnv === 'outdoor'
        ) {
          eng.scene.environment = nextTex;
          eng.requestRender();
        }
        prevTex.dispose();
      };

      engineRef.current = {
        renderer,
        scene,
        perspCam,
        orthoCam,
        activeCam,
        controls,
        transformControls,
        cadGroup,
        overlayGroup,
        previewGroup,
        gridGroup,
        majorGrid,
        sky,
        terrainMesh,
        studioFloor,
        showroomFloor,
        shadowGround,
        hemiLight,
        keyLight,
        rimLight,
        rectLightLeft,
        rectLightRight,
        showroomSpot,
        studioEnvTex,
        outdoorEnvTex,
        sunDir,
        meshById: new Map(),
        cfdRibbons: [],
        activeBoxHelper: null,
        isSoftwareGl,
        maxAnisotropy,
        requestRender,
        renderNow,
        afterDraw,
        syncViewCubeAndLabels,
        fitShadowsToScene,
        rebakeOutdoorEnv,
        applyPresetInternal,
        camTransition: null,
        orthoFrustumHalf: orthoHalf,
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, activeCam);
      }

      const resizeObserver = new ResizeObserver(() => {
        const eng = engineRef.current;
        if (!eng || !container) return;
        const w = Math.max(100, container.clientWidth);
        const h = Math.max(100, container.clientHeight);
        const asp = w / h;

        eng.perspCam.aspect = asp;
        eng.perspCam.updateProjectionMatrix();

        const half = eng.orthoFrustumHalf;
        eng.orthoCam.left = -half * asp;
        eng.orthoCam.right = half * asp;
        eng.orthoCam.top = half;
        eng.orthoCam.bottom = -half;
        eng.orthoCam.updateProjectionMatrix();

        eng.renderer.setSize(w, h);
        eng.requestRender();
      });
      resizeObserver.observe(container);

      requestRender();

      return () => {
        disposed = true;
        if (outdoorBakeTimerRef.current !== null) {
          clearTimeout(outdoorBakeTimerRef.current);
          outdoorBakeTimerRef.current = null;
        }
        resizeObserver.disconnect();
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        transformControls.dispose();
        controls.dispose();
        disposeObject3D(scene);
        clearMaterialTextureCache();
        if (_primitiveContactTex) {
          _primitiveContactTex.dispose();
          _primitiveContactTex = null;
        }
        if (_sharedContactUnitPlaneGeo) {
          _sharedContactUnitPlaneGeo.dispose();
          _sharedContactUnitPlaneGeo = null;
        }
        studioFloorTex.dispose();
        showroomFloorTex.dispose();
        studioEnvTex.dispose();
        engineRef.current?.outdoorEnvTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
        engineRef.current = null;
      };
    }, []);

    // Sync viewMode, lightingEnv (Studio / Outdoor / Showroom), Sun Angle, Shadow & RenderQuality
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      const isPhotoreal = viewMode === '3d' && renderMode === 'pbr';
      const isUltra = renderQuality === 'ultra';
      const isDraft = renderQuality === 'draft';

      if (viewMode === '2d') {
        eng.activeCam = eng.orthoCam;
        eng.orthoCam.up.set(0, 1, 0);
        eng.orthoCam.position.set(eng.controls.target.x, 25, eng.controls.target.z + 0.001);
        eng.orthoCam.lookAt(eng.controls.target.x, 0, eng.controls.target.z);
        eng.orthoCam.updateProjectionMatrix();

        eng.controls.object = eng.orthoCam;
        eng.controls.enableRotate = false;
        eng.controls.screenSpacePanning = true;
        eng.controls.target.y = 0;
        eng.controls.update();
      } else {
        eng.activeCam = eng.perspCam;
        eng.controls.object = eng.perspCam;
        eng.controls.enableRotate = true;
        eng.controls.minPolarAngle = 0;
        eng.controls.maxPolarAngle = Math.PI;
        eng.controls.screenSpacePanning = true;
        eng.controls.update();
      }

      // Render Quality pixel ratio & shadow resolution (up to 4096px on Ultra GPU)
      const targetPixelRatio = eng.isSoftwareGl
        ? 1
        : isDraft
        ? 1
        : renderQuality === 'standard'
        ? Math.min(window.devicePixelRatio, 1.5)
        : Math.min(window.devicePixelRatio, 2);
      eng.renderer.setPixelRatio(targetPixelRatio);

      const shadowsAllowed = !eng.isSoftwareGl && !isDraft && shadowIntensity > 0.02;
      eng.renderer.shadowMap.enabled = shadowsAllowed;
      const maxTex = eng.renderer.capabilities.maxTextureSize || 2048;
      const desiredShadowRes = isUltra ? (maxTex >= 4096 ? 4096 : 2048) : 1024;
      if (eng.keyLight.shadow.mapSize.width !== desiredShadowRes) {
        eng.keyLight.shadow.mapSize.set(desiredShadowRes, desiredShadowRes);
        eng.keyLight.shadow.map?.dispose();
        eng.keyLight.shadow.map = null;
      }
      const spotRes = isUltra ? 2048 : 1024;
      if (eng.showroomSpot.shadow.mapSize.width !== spotRes) {
        eng.showroomSpot.shadow.mapSize.set(spotRes, spotRes);
        eng.showroomSpot.shadow.map?.dispose();
        eng.showroomSpot.shadow.map = null;
      }

      // Compute dynamic Sun direction & elevation warmth
      eng.sunDir.setFromSphericalCoords(
        1,
        THREE.MathUtils.degToRad(90 - sunElevation),
        THREE.MathUtils.degToRad(sunAzimuth)
      );
      eng.sky.material.uniforms.sunPosition.value.copy(eng.sunDir);
      const lowSunMix = THREE.MathUtils.clamp((sunElevation - 8) / 28, 0, 1);

      const gridMats = Array.isArray(eng.majorGrid.material)
        ? eng.majorGrid.material
        : [eng.majorGrid.material];

      // Always keep fog disabled for razor-sharp CAD inspection
      eng.scene.fog = null;

      if (!isPhotoreal) {
        // Dark engineering 2D/Shaded/Wireframe/X-Ray mode
        eng.sky.visible = false;
        eng.terrainMesh.visible = false;
        eng.studioFloor.visible = false;
        eng.showroomFloor.visible = false;
        eng.shadowGround.visible = true;
        eng.scene.background = new THREE.Color(0x18181b);
        eng.scene.environment = eng.studioEnvTex;
        eng.scene.environmentIntensity = 0.82;

        eng.hemiLight.color.setHex(0xdbeafe);
        eng.hemiLight.groundColor.setHex(0x27272a);
        eng.hemiLight.intensity = 0.56;

        eng.keyLight.position.set(10, 16, 12);
        eng.keyLight.color.setHex(0xfff5e4);
        eng.keyLight.intensity = 1.35 * Math.max(0.35, shadowIntensity);
        eng.keyLight.castShadow = shadowsAllowed;
        eng.rimLight.intensity = 0.58;

        eng.rectLightLeft.intensity = 0;
        eng.rectLightRight.intensity = 0;
        eng.showroomSpot.intensity = 0;
        eng.showroomSpot.castShadow = false;
        eng.renderer.toneMappingExposure = 0.94;

        for (const gm of gridMats) {
          gm.transparent = true;
          gm.opacity = 0.92;
        }
      } else if (lightingEnv === 'outdoor') {
        // Outdoor Natural Sunlight with Sky & live Sun Angle
        eng.sky.visible = true;
        eng.terrainMesh.visible = true;
        eng.studioFloor.visible = false;
        eng.showroomFloor.visible = false;
        eng.shadowGround.visible = false;
        eng.scene.background = null;
        eng.scene.environment = eng.outdoorEnvTex;
        eng.scene.environmentIntensity = THREE.MathUtils.lerp(0.75, 0.92, lowSunMix);

        eng.hemiLight.color.setHex(0xc8e0ff);
        eng.hemiLight.groundColor.setHex(0x4c583e);
        eng.hemiLight.intensity = THREE.MathUtils.lerp(0.45, 0.62, lowSunMix);

        eng.keyLight.position.copy(eng.sunDir).multiplyScalar(28);
        const sunColor = new THREE.Color(0xffb470).lerp(new THREE.Color(0xfff5e6), lowSunMix);
        eng.keyLight.color.copy(sunColor);
        eng.keyLight.intensity =
          THREE.MathUtils.lerp(1.25, 1.75, lowSunMix) * Math.max(0.15, shadowIntensity);
        eng.keyLight.castShadow = shadowsAllowed;
        eng.rimLight.intensity = 0.42;

        eng.rectLightLeft.intensity = 0;
        eng.rectLightRight.intensity = 0;
        eng.showroomSpot.intensity = 0;
        eng.showroomSpot.castShadow = false;
        eng.renderer.toneMappingExposure = 0.92;

        for (const gm of gridMats) {
          gm.transparent = true;
          gm.opacity = 0.14;
        }
      } else if (lightingEnv === 'showroom') {
        // Dark Showroom Spotlight + Crisp Reflections
        eng.sky.visible = false;
        eng.terrainMesh.visible = false;
        eng.studioFloor.visible = false;
        eng.showroomFloor.visible = true;
        eng.shadowGround.visible = false;
        eng.scene.background = new THREE.Color(0x0b0c10);
        eng.scene.environment = eng.studioEnvTex;
        eng.scene.environmentIntensity = 0.85;

        eng.hemiLight.color.setHex(0x93c5fd);
        eng.hemiLight.groundColor.setHex(0x09090b);
        eng.hemiLight.intensity = 0.30;

        eng.keyLight.position.set(10, 14, 10);
        eng.keyLight.color.setHex(0xf8fafc);
        eng.keyLight.intensity = 0.62 * Math.max(0.2, shadowIntensity);
        eng.keyLight.castShadow = false;
        eng.rimLight.intensity = 0.85;

        eng.showroomSpot.intensity = 82 * Math.max(0.25, shadowIntensity);
        eng.showroomSpot.castShadow = shadowsAllowed;
        const softboxOn = !eng.isSoftwareGl && isUltra;
        eng.rectLightLeft.intensity = softboxOn ? 1.15 : 0;
        eng.rectLightRight.intensity = softboxOn ? 0.80 : 0;
        eng.renderer.toneMappingExposure = 0.95;

        for (const gm of gridMats) {
          gm.transparent = true;
          gm.opacity = 0.25;
        }
      } else {
        // Clean Engineering Studio (Softboxes + Neutral Cyclorama)
        eng.sky.visible = false;
        eng.terrainMesh.visible = false;
        eng.studioFloor.visible = true;
        eng.showroomFloor.visible = false;
        eng.shadowGround.visible = false;
        eng.scene.background = new THREE.Color(0xdbe1e8);
        eng.scene.environment = eng.studioEnvTex;
        eng.scene.environmentIntensity = 0.88;

        eng.hemiLight.color.setHex(0xffffff);
        eng.hemiLight.groundColor.setHex(0x94a3b8);
        eng.hemiLight.intensity = 0.48;

        eng.keyLight.position.set(10, 16, 12);
        eng.keyLight.color.setHex(0xfff9f0);
        eng.keyLight.intensity = 1.35 * Math.max(0.2, shadowIntensity);
        eng.keyLight.castShadow = shadowsAllowed;
        eng.rimLight.intensity = 0.55;

        eng.showroomSpot.intensity = 0;
        eng.showroomSpot.castShadow = false;
        const softboxOn = !eng.isSoftwareGl && isUltra;
        eng.rectLightLeft.intensity = softboxOn ? 1.45 : 0;
        eng.rectLightRight.intensity = softboxOn ? 1.05 : 0;
        eng.renderer.toneMappingExposure = 0.90;

        for (const gm of gridMats) {
          gm.transparent = true;
          gm.opacity = 0.22;
        }
      }

      // Debounced dynamic IBL outdoor environment rebake when sun slider changes
      if (isPhotoreal && lightingEnv === 'outdoor' && !eng.isSoftwareGl) {
        const sunKey = `${Math.round(sunElevation)}-${Math.round(sunAzimuth)}`;
        if (sunKey !== lastBakedSunKeyRef.current) {
          if (outdoorBakeTimerRef.current !== null) {
            clearTimeout(outdoorBakeTimerRef.current);
          }
          outdoorBakeTimerRef.current = window.setTimeout(() => {
            lastBakedSunKeyRef.current = sunKey;
            engineRef.current?.rebakeOutdoorEnv();
          }, 120);
        }
      }

      eng.fitShadowsToScene();
      eng.transformControls.camera = eng.activeCam;
      eng.requestRender();
    }, [viewMode, renderMode, lightingEnv, sunElevation, sunAzimuth, shadowIntensity, renderQuality]);

    // Sync Navigation Preferences (Orbit Sensitivity, Zoom Speed, Pan Speed, FOV)
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.controls.rotateSpeed = navPreferences.orbitSensitivity;
      eng.controls.zoomSpeed = navPreferences.zoomSpeed;
      eng.controls.panSpeed = navPreferences.panSpeed;
      if (Math.abs(eng.perspCam.fov - navPreferences.fov) > 0.05) {
        eng.perspCam.fov = navPreferences.fov;
        eng.perspCam.updateProjectionMatrix();
      }
      eng.requestRender();
    }, [navPreferences]);

    // Sync toolMode & OrbitControls interaction
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      const isDrawingTool = toolMode !== 'select';
      const isCustomNav =
        (cameraNavMode === 'walk' ||
          cameraNavMode === 'panorama360' ||
          cameraNavMode === 'turntable360') &&
        viewMode === '3d';
      if (isDrawingTool) {
        eng.controls.enabled = true;
        eng.controls.enableRotate = false;
        eng.controls.mouseButtons = {
          LEFT: null as unknown as THREE.MOUSE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN,
        };
      } else if (isCustomNav) {
        eng.controls.enabled = false;
      } else {
        eng.controls.enabled = true;
        eng.controls.enableRotate = viewMode === '3d';
        eng.controls.mouseButtons = {
          LEFT: viewMode === '2d' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN,
        };
      }

      // Reset active drawing points when switching tools
      drawRef.current.points = [];
      drawRef.current.cursor = null;
      setHud(null);
      setTypedLength('');
      setTextPromptPos(null);
      disposeObject3D(eng.previewGroup);
      eng.previewGroup.clear();
      eng.requestRender();
    }, [toolMode, viewMode, cameraNavMode]);

    // Sync 360° Globe Turntable, 360° Room Panorama, 5s Spin Preview & 1.7m First-Person Walk
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      const turntableOn =
        viewMode === '3d' && (cameraNavMode === 'turntable360' || previewSpinning);
      const walkOn = viewMode === '3d' && cameraNavMode === 'walk';
      const panoOn = viewMode === '3d' && cameraNavMode === 'panorama360';

      if (walkOn || panoOn) {
        eng.controls.autoRotate = false;
        eng.controls.enabled = false;
        eng.transformControls.detach();
        eng.camTransition = null;
        eng.perspCam.up.set(0, 1, 0);

        if (panoOn) {
          const anchor = activeRoom?.center ?? {
            x: 0,
            y: (activeLevelElevation ?? 0) + 1.7,
            z: 0,
          };
          eng.perspCam.position.set(anchor.x, anchor.y, anchor.z);
          walkStateRef.current.pitch = THREE.MathUtils.clamp(
            walkStateRef.current.pitch,
            -1.42,
            1.42
          );
          eng.perspCam.rotation.set(
            walkStateRef.current.pitch,
            walkStateRef.current.yaw,
            0,
            'YXZ'
          );
        } else {
          const eyeY = (activeLevelElevation ?? 0) + 1.7;
          eng.perspCam.position.y = eyeY;
          if (Math.hypot(eng.perspCam.position.x, eng.perspCam.position.z) > 35) {
            eng.perspCam.position.set(0, eyeY, 10.5);
          }
          const eul = new THREE.Euler().setFromQuaternion(eng.perspCam.quaternion, 'YXZ');
          walkStateRef.current.yaw = eul.y;
          walkStateRef.current.pitch = THREE.MathUtils.clamp(eul.x, -0.85, 0.85);
          eng.perspCam.rotation.set(
            walkStateRef.current.pitch,
            walkStateRef.current.yaw,
            0,
            'YXZ'
          );
        }
        eng.syncViewCubeAndLabels();
        eng.requestRender();
      } else if (turntableOn) {
        eng.controls.autoRotate = false;
        eng.controls.enabled = false;
        eng.camTransition = null;
        walkStateRef.current.keys.clear();
        walkStateRef.current.dragging = false;

        const box = new THREE.Box3().setFromObject(eng.cadGroup);
        const center = new THREE.Vector3(0, 0.5, 0);
        let maxDim = 8;
        if (!box.isEmpty()) {
          const size = new THREE.Vector3();
          box.getCenter(center);
          box.getSize(size);
          maxDim = Math.max(size.x, size.y, size.z, 4);
        }
        const gs = globeStateRef.current;
        gs.target.copy(center);
        gs.offset.copy(eng.perspCam.position).sub(center);
        const dist = gs.offset.length();
        if (dist < maxDim * 1.1 || dist > maxDim * 4.0) {
          const idealDist = maxDim * 1.7;
          gs.offset.set(idealDist * 0.72, idealDist * 0.48, idealDist * 0.72);
          gs.up.set(0, 1, 0);
        } else {
          gs.up.copy(eng.perspCam.up).normalize();
          if (gs.up.lengthSq() < 0.5) gs.up.set(0, 1, 0);
        }
        eng.perspCam.position.copy(gs.target).add(gs.offset);
        eng.perspCam.up.copy(gs.up);
        eng.perspCam.lookAt(gs.target);
        eng.controls.target.copy(gs.target);
        eng.syncViewCubeAndLabels();
        eng.requestRender();
      } else {
        walkStateRef.current.keys.clear();
        walkStateRef.current.dragging = false;
        globeStateRef.current.dragging = false;
        globeStateRef.current.panning = false;
        eng.perspCam.up.set(0, 1, 0);
        globeStateRef.current.up.set(0, 1, 0);
        eng.controls.autoRotate = false;
        eng.controls.enabled = toolMode === 'select' || viewMode === '2d';
        eng.controls.update();
        eng.syncViewCubeAndLabels();
        eng.requestRender();
      }
    }, [
      cameraNavMode,
      previewSpinning,
      viewMode,
      activeLevelElevation,
      activeRoom?.id,
      activeRoom?.center.x,
      activeRoom?.center.y,
      activeRoom?.center.z,
      toolMode,
    ]);

    // Keyboard & Scroll Wheel Listener for Walk, Room Panorama & Gimbal-Free 360° Globe
    useEffect(() => {
      if (
        (cameraNavMode !== 'walk' &&
          cameraNavMode !== 'panorama360' &&
          cameraNavMode !== 'turntable360') ||
        viewMode !== '3d'
      ) {
        return;
      }
      const down = (e: KeyboardEvent) => {
        const el = document.activeElement;
        if (
          el &&
          (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')
        ) {
          return;
        }
        walkStateRef.current.keys.add(e.key.toLowerCase());
      };
      const up = (e: KeyboardEvent) => {
        walkStateRef.current.keys.delete(e.key.toLowerCase());
      };
      const onWheel = (e: WheelEvent) => {
        const mode = propsRef.current.cameraNavMode;
        const eng = engineRef.current;
        if (!eng) return;

        if (mode === 'panorama360') {
          e.preventDefault();
          const zoomSpd = navPrefsRef.current.zoomSpeed;
          const nextFov = Math.round(
            THREE.MathUtils.clamp(eng.perspCam.fov + e.deltaY * 0.03 * zoomSpd, 30, 100)
          );
          eng.perspCam.fov = nextFov;
          eng.perspCam.updateProjectionMatrix();
          propsRef.current.onChangeNavPreferences?.({ fov: nextFov });
          eng.requestRender();
        } else if (mode === 'turntable360') {
          e.preventDefault();
          const gs = globeStateRef.current;
          const zoomSpd = navPrefsRef.current.zoomSpeed;
          const factor = Math.pow(0.95, (-e.deltaY / 100) * 1.6 * zoomSpd);
          const nextLen = THREE.MathUtils.clamp(gs.offset.length() * factor, 1.4, 140);
          gs.offset.setLength(nextLen);
          eng.perspCam.position.copy(gs.target).add(gs.offset);
          eng.perspCam.up.copy(gs.up);
          eng.perspCam.lookAt(gs.target);
          eng.syncViewCubeAndLabels();
          eng.requestRender();
        }
      };
      const cont = containerRef.current;
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
      cont?.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
        cont?.removeEventListener('wheel', onWheel);
        walkStateRef.current.keys.clear();
      };
    }, [cameraNavMode, viewMode]);

    // Sync TransformControls mode & snap
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.transformControls.setMode(transformMode);
      eng.transformControls.setTranslationSnap(
        snapSettings.gridSnap ? snapSettings.gridStep : null
      );
      eng.transformControls.setRotationSnap(
        snapSettings.ortho || snapSettings.polar ? THREE.MathUtils.degToRad(15) : null
      );
      eng.gridGroup.visible = snapSettings.showGrid;
      eng.requestRender();
    }, [transformMode, snapSettings]);

    // Rebuild CAD scene objects whenever objects, layers, levels, selectedIds, renderMode, renderQuality, simHeatmapMode, or showRebarOverlay change
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      disposeObject3D(eng.cadGroup);
      eng.cadGroup.clear();
      eng.meshById.clear();
      eng.activeBoxHelper = null;
      eng.transformControls.detach();

      const layerMap = new Map(layers.map((l) => [l.id, l]));
      const levelMap = new Map(levels.map((l) => [l.id, l]));
      const shadowsOn =
        !eng.isSoftwareGl &&
        renderQuality !== 'draft' &&
        renderMode !== 'wireframe' &&
        renderMode !== 'xray';

      for (const obj of objects) {
        const layer = layerMap.get(obj.layerId);
        const lvl = obj.levelId ? levelMap.get(obj.levelId) : undefined;
        const isVisible =
          obj.visible &&
          (layer ? layer.visible : true) &&
          (lvl ? lvl.visible : true);
        if (!isVisible) continue;

        const isSelected = selectedIds.includes(obj.id);
        const colorHex = obj.color || layer?.color || '#06b6d4';

        if (obj.is3D && obj.kind === 'prefab') {
          const prefabGroup = buildPrefabGroup(
            obj,
            renderMode,
            isSelected,
            eng.isSoftwareGl,
            eng.maxAnisotropy,
            renderQuality,
            simHeatmapMode
          );
          eng.cadGroup.add(prefabGroup);
          eng.meshById.set(obj.id, prefabGroup);

          if (isSelected) {
            const boxHelper = new THREE.BoxHelper(prefabGroup, 0x22d3ee);
            boxHelper.userData.cadId = obj.id;
            eng.cadGroup.add(boxHelper);
            if (selectedIds[0] === obj.id) {
              eng.activeBoxHelper = boxHelper;
            }
          }
        } else if (obj.is3D && isBimOrStructKind(obj.kind)) {
          const bimGroup = buildBimOrStructGroup(
            obj,
            objects,
            renderMode,
            isSelected,
            eng.isSoftwareGl,
            eng.maxAnisotropy,
            renderQuality,
            simHeatmapMode,
            showRebarOverlay
          );
          eng.cadGroup.add(bimGroup);
          eng.meshById.set(obj.id, bimGroup);

          if (isSelected) {
            const boxHelper = new THREE.BoxHelper(bimGroup, 0x22d3ee);
            boxHelper.userData.cadId = obj.id;
            eng.cadGroup.add(boxHelper);
            if (selectedIds[0] === obj.id) {
              eng.activeBoxHelper = boxHelper;
            }
          }
        } else if (obj.is3D) {
          const geo = buildSolidGeometry(obj);
          const preset = obj.materialPreset || layer?.materialPreset || 'steel';
          const mat = buildCadMaterial(
            preset,
            colorHex,
            renderMode,
            isSelected,
            eng.isSoftwareGl,
            eng.maxAnisotropy,
            renderQuality,
            simHeatmapMode
          );
          const mesh = new THREE.Mesh(geo, mat);
          mesh.castShadow = shadowsOn;
          mesh.receiveShadow = !eng.isSoftwareGl && renderQuality !== 'draft';
          mesh.position.set(obj.position.x, obj.position.y, obj.position.z);
          mesh.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
          mesh.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
          mesh.userData.cadId = obj.id;

          if (renderMode !== 'wireframe') {
            const edgesGeo = new THREE.EdgesGeometry(geo, 22);
            const edgeMat = new THREE.LineBasicMaterial({
              color: isSelected ? 0x22d3ee : renderMode === 'xray' ? 0x67e8f9 : 0x09090b,
              transparent: true,
              opacity: isSelected ? 0.95 : renderMode === 'pbr' ? 0.28 : 0.55,
            });
            const edgeLines = new THREE.LineSegments(edgesGeo, edgeMat);
            edgeLines.userData.cadId = obj.id;
            mesh.add(edgeLines);
          }

          eng.cadGroup.add(mesh);
          eng.meshById.set(obj.id, mesh);

          // Ground contact AO shadow disc under grounded 3D primitives
          if (renderMode === 'pbr' && renderQuality !== 'draft') {
            const metrics = computeObjectMetrics(obj);
            if (metrics.bboxMin.y <= 0.14) {
              const shadowW = Math.max(0.8, metrics.bboxSize.x * 1.38);
              const shadowD = Math.max(0.8, metrics.bboxSize.z * 1.38);
              const contactMat = new THREE.MeshBasicMaterial({
                map: getPrimitiveContactTexture(),
                transparent: true,
                opacity: 0.64,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -1,
              });
              const contactPlane = new THREE.Mesh(
                getSharedContactUnitPlane(),
                contactMat
              );
              contactPlane.scale.set(shadowW, 1, shadowD);
              contactPlane.userData.sharedGeometry = true;
              contactPlane.position.set(
                (metrics.bboxMin.x + metrics.bboxMax.x) * 0.5,
                0.003,
                (metrics.bboxMin.z + metrics.bboxMax.z) * 0.5
              );
              eng.cadGroup.add(contactPlane);
            }
          }
        } else {
          // 2D Entity Group
          const group = new THREE.Group();
          group.position.set(obj.position.x, obj.position.y, obj.position.z);
          group.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
          group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
          group.userData.cadId = obj.id;

          const lineColor = isSelected ? 0x22d3ee : new THREE.Color(colorHex).getHex();
          const lineMat = new THREE.LineBasicMaterial({ color: lineColor });
          const p = obj.params;
          const pts = p.points ?? [];
          const yLift = 0.02;

          if (obj.kind === 'line' && pts.length >= 2) {
            const geo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(pts[0].x, yLift, pts[0].z),
              new THREE.Vector3(pts[1].x, yLift, pts[1].z),
            ]);
            const line = new THREE.Line(geo, lineMat);
            line.userData.cadId = obj.id;
            group.add(line);
          } else if (obj.kind === 'rectangle' && pts.length >= 2) {
            const [a, b] = pts;
            const rectPts = [
              new THREE.Vector3(a.x, yLift, a.z),
              new THREE.Vector3(b.x, yLift, a.z),
              new THREE.Vector3(b.x, yLift, b.z),
              new THREE.Vector3(a.x, yLift, b.z),
              new THREE.Vector3(a.x, yLift, a.z),
            ];
            const geo = new THREE.BufferGeometry().setFromPoints(rectPts);
            const line = new THREE.Line(geo, lineMat);
            line.userData.cadId = obj.id;
            group.add(line);
          } else if (obj.kind === 'circle') {
            const c = pts[0] ?? { x: 0, z: 0 };
            const r = p.radius ?? 1;
            const cPts = build2DCirclePoints(c, r, 64).map(
              (pt) => new THREE.Vector3(pt.x, yLift, pt.z)
            );
            cPts.push(cPts[0].clone());
            const geo = new THREE.BufferGeometry().setFromPoints(cPts);
            const line = new THREE.Line(geo, lineMat);
            line.userData.cadId = obj.id;
            group.add(line);
          } else if (obj.kind === 'arc') {
            const c = pts[0] ?? { x: 0, z: 0 };
            const r = p.radius ?? 1;
            const sa = p.startAngle ?? 0;
            const ea = p.endAngle ?? Math.PI;
            let sweep = ea - sa;
            if (sweep <= 0) sweep += Math.PI * 2;
            const arcPts: THREE.Vector3[] = [];
            const steps = 36;
            for (let i = 0; i <= steps; i++) {
              const a = sa + (i / steps) * sweep;
              arcPts.push(
                new THREE.Vector3(c.x + Math.cos(a) * r, yLift, c.z + Math.sin(a) * r)
              );
            }
            const geo = new THREE.BufferGeometry().setFromPoints(arcPts);
            const line = new THREE.Line(geo, lineMat);
            line.userData.cadId = obj.id;
            group.add(line);
          } else if (obj.kind === 'polygon') {
            const c = pts[0] ?? { x: 0, z: 0 };
            const polyPts = build2DPolygonPoints(c, p.radius ?? 1, p.sides ?? 6).map(
              (pt) => new THREE.Vector3(pt.x, yLift, pt.z)
            );
            polyPts.push(polyPts[0].clone());
            const geo = new THREE.BufferGeometry().setFromPoints(polyPts);
            const line = new THREE.Line(geo, lineMat);
            line.userData.cadId = obj.id;
            group.add(line);
          } else if (obj.kind === 'polyline' && pts.length >= 2) {
            const vPts = pts.map((pt) => new THREE.Vector3(pt.x, yLift, pt.z));
            if (p.closed) vPts.push(vPts[0].clone());
            const geo = new THREE.BufferGeometry().setFromPoints(vPts);
            const line = new THREE.Line(geo, lineMat);
            line.userData.cadId = obj.id;
            group.add(line);
          } else if (obj.kind === 'spline' && pts.length >= 2) {
            const curve = new THREE.CatmullRomCurve3(
              pts.map((pt) => new THREE.Vector3(pt.x, yLift, pt.z)),
              Boolean(p.closed)
            );
            const sampled = curve.getPoints(Math.max(24, pts.length * 12));
            const geo = new THREE.BufferGeometry().setFromPoints(sampled);
            const line = new THREE.Line(geo, lineMat);
            line.userData.cadId = obj.id;
            group.add(line);
          } else if (obj.kind === 'dimension_linear' && pts.length >= 2) {
            const [p1, p2] = pts;
            const offset = p.dimOffset ?? 0.9;
            const dx = p2.x - p1.x;
            const dz = p2.z - p1.z;
            const len = Math.hypot(dx, dz) || 1;
            const nx = -dz / len;
            const nz = dx / len;

            const d1 = new THREE.Vector3(p1.x + nx * offset, yLift, p1.z + nz * offset);
            const d2 = new THREE.Vector3(p2.x + nx * offset, yLift, p2.z + nz * offset);
            const segs = [
              new THREE.Vector3(p1.x, yLift, p1.z),
              d1,
              new THREE.Vector3(p2.x, yLift, p2.z),
              d2,
              d1,
              d2,
            ];
            const geo = new THREE.BufferGeometry().setFromPoints(segs);
            const dimMat = new THREE.LineBasicMaterial({
              color: isSelected ? 0x22d3ee : 0x38bdf8,
            });
            const lines = new THREE.LineSegments(geo, dimMat);
            lines.userData.cadId = obj.id;
            group.add(lines);
          } else if (obj.kind === 'dimension_radial' && pts.length >= 1) {
            const c = pts[0];
            const r = p.radius ?? 1;
            const rim = new THREE.Vector3(
              c.x + Math.cos(-Math.PI / 4) * r,
              yLift,
              c.z + Math.sin(-Math.PI / 4) * r
            );
            const geo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(c.x, yLift, c.z),
              rim,
            ]);
            const dimMat = new THREE.LineBasicMaterial({
              color: isSelected ? 0x22d3ee : 0x38bdf8,
            });
            const line = new THREE.Line(geo, dimMat);
            line.userData.cadId = obj.id;
            group.add(line);
          } else if (obj.kind === 'text' && pts.length >= 1) {
            const pt = pts[0];
            const cross = [
              new THREE.Vector3(pt.x - 0.12, yLift, pt.z),
              new THREE.Vector3(pt.x + 0.12, yLift, pt.z),
              new THREE.Vector3(pt.x, yLift, pt.z - 0.12),
              new THREE.Vector3(pt.x, yLift, pt.z + 0.12),
            ];
            const geo = new THREE.BufferGeometry().setFromPoints(cross);
            const marker = new THREE.LineSegments(geo, lineMat);
            marker.userData.cadId = obj.id;
            group.add(marker);
          }

          // Hatch fill if enabled
          if (p.hatched) {
            const shapePts = extract2DShapePoints(obj);
            const hatchCoords = buildHatchSegments(shapePts);
            if (hatchCoords.length > 0) {
              const hGeo = new THREE.BufferGeometry();
              hGeo.setAttribute(
                'position',
                new THREE.Float32BufferAttribute(hatchCoords, 3)
              );
              const hMat = new THREE.LineBasicMaterial({
                color: lineColor,
                transparent: true,
                opacity: 0.55,
              });
              const hLines = new THREE.LineSegments(hGeo, hMat);
              hLines.userData.cadId = obj.id;
              group.add(hLines);
            }
          }

          eng.cadGroup.add(group);
          eng.meshById.set(obj.id, group);
        }
      }

      // Attach TransformControls to primary selected object if unlocked, in select mode & physics is off
      if (toolMode === 'select' && selectedIds.length >= 1 && !physicsActive) {
        const primaryObj = objects.find((o) => o.id === selectedIds[0]);
        const primaryLayer = primaryObj ? layerMap.get(primaryObj.layerId) : null;
        const locked = Boolean(primaryObj?.locked || primaryLayer?.locked);
        const mesh = eng.meshById.get(selectedIds[0]);
        if (mesh && !locked) {
          eng.transformControls.attach(mesh);
        }
      }

      eng.fitShadowsToScene();
      eng.requestRender();
    }, [objects, layers, levels, selectedIds, renderMode, renderQuality, simHeatmapMode, toolMode, physicsActive, showRebarOverlay]);

    // Rebuild 3D Engineering Overlays: Red MEP Clash Spheres, Sun-Path Arc, CFD Wind Streamlines
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      disposeObject3D(eng.overlayGroup);
      eng.overlayGroup.clear();
      eng.cfdRibbons = [];

      // 1. Red 3D MEP Clash Detection Markers
      if (mepClashes.length > 0) {
        const clashMat = new THREE.MeshBasicMaterial({
          color: 0xff2a3a,
          transparent: true,
          opacity: 0.85,
        });
        const haloMat = new THREE.MeshBasicMaterial({
          color: 0xff5a67,
          wireframe: true,
        });
        for (const c of mepClashes) {
          const core = new THREE.Mesh(new THREE.SphereGeometry(c.radius * 0.55, 14, 14), clashMat.clone());
          core.position.set(c.point.x, c.point.y, c.point.z);
          core.userData.cadId = c.aId;
          eng.overlayGroup.add(core);

          const halo = new THREE.Mesh(new THREE.SphereGeometry(c.radius, 12, 12), haloMat.clone());
          halo.position.set(c.point.x, c.point.y, c.point.z);
          halo.userData.cadId = c.aId;
          eng.overlayGroup.add(halo);
        }
        clashMat.dispose();
        haloMat.dispose();
      }

      // 2. Solar Sun-Path Arc & Active Sun Orb
      if (showSunPath) {
        const radius = 15;
        const arcPts: THREE.Vector3[] = [];
        const azRad = THREE.MathUtils.degToRad(sunAzimuth);
        for (let i = 0; i <= 36; i++) {
          const elev = (i / 36) * Math.PI;
          arcPts.push(
            new THREE.Vector3(
              Math.sin(azRad) * Math.cos(elev) * radius,
              Math.sin(elev) * radius,
              Math.cos(azRad) * Math.cos(elev) * radius
            )
          );
        }
        const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
        const arcLine = new THREE.Line(
          arcGeo,
          new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.75 })
        );
        eng.overlayGroup.add(arcLine);

        const sunPos = eng.sunDir.clone().multiplyScalar(radius);
        const sunSphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0xfde047 })
        );
        sunSphere.position.copy(sunPos);
        eng.overlayGroup.add(sunSphere);

        const rayLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([sunPos, new THREE.Vector3(0, 0, 0)]),
          new THREE.LineDashedMaterial({ color: 0xfef08a, dashSize: 0.4, gapSize: 0.25 })
        );
        rayLine.computeLineDistances();
        eng.overlayGroup.add(rayLine);
      }

      // 3. CFD Aerodynamic Wind Streamlines
      if (showCfdWind) {
        const b = new THREE.Box3().setFromObject(eng.cadGroup);
        const topY = b.isEmpty() ? 3.5 : Math.max(2.5, b.max.y + 0.6);
        const halfSpanX = b.isEmpty() ? 10 : Math.max(9, (b.max.x - b.min.x) * 0.95);
        const segs = 40;

        for (let r = 0; r < 7; r++) {
          const baseZ = -4.5 + r * 1.5;
          const baseY = 1.2 + (r % 3) * 1.1;
          const pts = new Float32Array((segs + 1) * 3);
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const x = -halfSpanX + u * halfSpanX * 2;
            const bell = Math.exp(-(x * x) / 14);
            pts[i * 3] = x;
            pts[i * 3 + 1] = baseY + bell * (topY - baseY + 0.8);
            pts[i * 3 + 2] = baseZ;
          }
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
          const mat = new THREE.LineBasicMaterial({
            color: r % 2 === 0 ? 0x22d3ee : 0x38bdf8,
            transparent: true,
            opacity: 0.78,
          });
          const line = new THREE.Line(geo, mat);
          eng.overlayGroup.add(line);
          eng.cfdRibbons.push({
            line,
            baseY,
            baseZ,
            obstacleTop: topY,
            halfSpanX,
          });
        }
      }

      eng.requestRender();
    }, [mepClashes, showSunPath, showCfdWind, sunElevation, sunAzimuth, objects]);

    // Helper: Apply 4D Keyframe / Explode / Physics / Gantt Week visibility (zero-GC)
    const apply4DSceneTransforms = (timeSec: number, explodeVal: number) => {
      const eng = engineRef.current;
      if (!eng) return;
      const objs = propsRef.current.objects;
      const usePhys = propsRef.current.physicsActive;
      const ganttSync = propsRef.current.ganttSyncEnabled;
      const currentWeek = Math.max(
        1,
        Math.min(10, Math.floor((timeSec / TIMELINE_DURATION_SEC) * 10) + 1)
      );
      const center = computeAssemblyCenter(objs);
      let idx3D = 0;

      for (const obj of objs) {
        const mesh = eng.meshById.get(obj.id);
        if (!mesh) continue;
        if (!obj.is3D) continue;
        const myIdx = idx3D++;

        if (ganttSync) {
          mesh.visible = getObjectConstructionWeek(obj) <= currentWeek;
        } else {
          mesh.visible = true;
        }

        if (usePhys) {
          const body = physicsWorldRef.current.getBody(obj.id);
          if (body) {
            mesh.position.copy(body.pos);
            mesh.rotation.copy(body.rot);
            mesh.scale.copy(body.scale);
          }
        } else {
          evaluateObject4DTransform(
            obj,
            timeSec,
            explodeVal,
            center,
            myIdx,
            _tmpPos4D,
            _tmpEuler4D,
            _tmpScale4D
          );
          if (obj.kind === 'spatial_5d' && (obj.params.spatial5d?.autoSpin ?? true)) {
            _tmpEuler4D.y += simClockRef.current * 0.48;
          }
          mesh.position.copy(_tmpPos4D);
          mesh.rotation.copy(_tmpEuler4D);
          mesh.scale.copy(_tmpScale4D);
        }
      }
      eng.activeBoxHelper?.update();
    };

    // Initialize / teardown PhysicsWorld4D when physicsActive toggles
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      if (physicsActive) {
        physicsWorldRef.current.initFromObjects(propsRef.current.objects, 0.25);
        eng.transformControls.detach();
        apply4DSceneTransforms(activeTimeRef.current, propsRef.current.explodeFactor);
        eng.requestRender();
      } else {
        apply4DSceneTransforms(propsRef.current.timelineTime, propsRef.current.explodeFactor);
        const layerMap = new Map(propsRef.current.layers.map((l) => [l.id, l]));
        if (propsRef.current.toolMode === 'select' && propsRef.current.selectedIds.length >= 1) {
          const primaryObj = propsRef.current.objects.find(
            (o) => o.id === propsRef.current.selectedIds[0]
          );
          const primaryLayer = primaryObj ? layerMap.get(primaryObj.layerId) : null;
          const locked = Boolean(primaryObj?.locked || primaryLayer?.locked);
          const mesh = eng.meshById.get(propsRef.current.selectedIds[0]);
          if (mesh && !locked) {
            eng.transformControls.attach(mesh);
          }
        }
        eng.requestRender();
      }
    }, [physicsActive]);

    // Sync timeline scrub, explode slider, Gantt sync & heatmap shader uniforms when paused
    useEffect(() => {
      activeTimeRef.current = timelineTime;
      simHeatmapUniforms.uSimMode.value =
        simHeatmapMode === 'stress'
          ? 1
          : simHeatmapMode === 'thermal'
          ? 2
          : simHeatmapMode === 'moment'
          ? 3
          : simHeatmapMode === 'shear'
          ? 4
          : simHeatmapMode === 'deflection'
          ? 5
          : 0;
      simHeatmapUniforms.uSimTime.value = timelineTime + simClockRef.current;

      if (!physicsActive) {
        apply4DSceneTransforms(timelineTime, explodeFactor);
        engineRef.current?.requestRender();
      }
    }, [timelineTime, explodeFactor, objects, simHeatmapMode, physicsActive, ganttSyncEnabled]);

    const hasAutoSpin5D = objects.some(
      (o) => o.kind === 'spatial_5d' && o.visible && (o.params.spatial5d?.autoSpin ?? true)
    );

    // Continuous 4D Playback, Physics, 360° Turntable, 360° Panorama, 1.7m Walk, 5D Spin & CFD Wind Loop
    useEffect(() => {
      if (
        !isPlaying4D &&
        !physicsActive &&
        simHeatmapMode === 'none' &&
        !showCfdWind &&
        cameraNavMode !== 'turntable360' &&
        cameraNavMode !== 'panorama360' &&
        cameraNavMode !== 'walk' &&
        !previewSpinning &&
        !hasAutoSpin5D
      ) {
        return;
      }
      const eng = engineRef.current;
      if (!eng) return;

      let active = true;
      let loopRaf = 0;
      let lastTs = performance.now();
      let uiSyncAcc = 0;
      let cubeSyncAcc = 0;

      if (isPlaying4D) {
        eng.transformControls.detach();
      }

      const tick = () => {
        if (!active || !engineRef.current) return;
        const now = performance.now();
        const dt = Math.min(Math.max((now - lastTs) / 1000, 0.001), 0.05);
        lastTs = now;

        simClockRef.current += dt;
        const p = propsRef.current;

        if (p.isPlaying4D && !p.physicsActive) {
          let nextT = activeTimeRef.current + dt * p.playbackSpeed;
          let hitEnd = false;
          if (nextT >= TIMELINE_DURATION_SEC) {
            if (p.loop4D) {
              nextT = 0;
            } else {
              nextT = TIMELINE_DURATION_SEC;
              hitEnd = true;
            }
          }
          activeTimeRef.current = nextT;
          uiSyncAcc += dt;
          if (hitEnd || uiSyncAcc >= 0.06) {
            uiSyncAcc = 0;
            p.onTimelineTick(Number(nextT.toFixed(2)), hitEnd);
          }
        }

        if (p.physicsActive) {
          physicsWorldRef.current.step(dt);
        }

        // Zero-GC CFD Wind Streamline Wave Animation
        if (p.showCfdWind && eng.cfdRibbons.length > 0) {
          const tPhase = simClockRef.current * 4.5;
          for (let r = 0; r < eng.cfdRibbons.length; r++) {
            const rib = eng.cfdRibbons[r];
            const posAttr = rib.line.geometry.getAttribute('position') as THREE.BufferAttribute;
            const arr = posAttr.array as Float32Array;
            const count = posAttr.count;
            for (let i = 0; i < count; i++) {
              const u = i / (count - 1);
              const x = -rib.halfSpanX + u * rib.halfSpanX * 2;
              const bell = Math.exp(-(x * x) / 14);
              const wave = Math.sin(x * 0.9 - tPhase + r * 0.7) * 0.16;
              arr[i * 3 + 1] = rib.baseY + bell * (rib.obstacleTop - rib.baseY + 0.7) + wave;
              arr[i * 3 + 2] = rib.baseZ + Math.cos(x * 0.6 - tPhase + r) * 0.14;
            }
            posAttr.needsUpdate = true;
          }
        }

        // 1.7m First-Person WASD Walk, 360° Room Panorama, & Gimbal-Lock-Free 360° Globe Turntable
        if (p.cameraNavMode === 'walk' && p.viewMode === '3d') {
          const ws = walkStateRef.current;
          const panMul = navPrefsRef.current.panSpeed;
          const speed = (ws.keys.has('shift') ? 6.5 : 3.2) * panMul * dt;
          const fwdX = -Math.sin(ws.yaw);
          const fwdZ = -Math.cos(ws.yaw);
          const rightX = Math.cos(ws.yaw);
          const rightZ = -Math.sin(ws.yaw);
          let moveF = 0;
          let moveR = 0;
          if (ws.keys.has('w') || ws.keys.has('arrowup')) moveF += 1;
          if (ws.keys.has('s') || ws.keys.has('arrowdown')) moveF -= 1;
          if (ws.keys.has('d') || ws.keys.has('arrowright')) moveR += 1;
          if (ws.keys.has('a') || ws.keys.has('arrowleft')) moveR -= 1;
          if (moveF !== 0 || moveR !== 0) {
            eng.perspCam.position.x += (fwdX * moveF + rightX * moveR) * speed;
            eng.perspCam.position.z += (fwdZ * moveF + rightZ * moveR) * speed;
          }
          eng.perspCam.position.y = (p.activeLevelElevation ?? 0) + 1.7;
          eng.perspCam.rotation.set(ws.pitch, ws.yaw, 0, 'YXZ');
        } else if (p.cameraNavMode === 'panorama360' && p.viewMode === '3d') {
          const ws = walkStateRef.current;
          const sens = navPrefsRef.current.orbitSensitivity;
          if (ws.keys.has('arrowleft') || ws.keys.has('a')) ws.yaw += dt * 1.25 * sens;
          if (ws.keys.has('arrowright') || ws.keys.has('d')) ws.yaw -= dt * 1.25 * sens;
          if (ws.keys.has('arrowup') || ws.keys.has('w')) {
            ws.pitch = THREE.MathUtils.clamp(ws.pitch + dt * 0.9 * sens, -1.42, 1.42);
          }
          if (ws.keys.has('arrowdown') || ws.keys.has('s')) {
            ws.pitch = THREE.MathUtils.clamp(ws.pitch - dt * 0.9 * sens, -1.42, 1.42);
          }
          if (!spinPausedRef.current && !ws.dragging) {
            ws.yaw -= dt * 0.28 * spinSpeedRef.current;
          }
          eng.perspCam.rotation.set(ws.pitch, ws.yaw, 0, 'YXZ');
        } else if ((p.cameraNavMode === 'turntable360' || p.previewSpinning) && p.viewMode === '3d') {
          const gs = globeStateRef.current;
          if (!spinPausedRef.current && !gs.dragging) {
            const spd = (p.previewSpinning ? 1.55 : spinSpeedRef.current) * dt;
            const axisMode = globeAxisModeRef.current;
            const dYaw =
              axisMode === 'vertical' ? 0 : -0.44 * spd;
            const dPitch =
              axisMode === 'horizontal' ? 0 : 0.24 * spd;
            applyGlobeRotation(gs.offset, gs.up, dYaw, dPitch);
          }
          eng.perspCam.position.copy(gs.target).add(gs.offset);
          eng.perspCam.up.copy(gs.up);
          eng.perspCam.lookAt(gs.target);
        } else {
          eng.controls.update();
        }

        simHeatmapUniforms.uSimTime.value = activeTimeRef.current + simClockRef.current;
        apply4DSceneTransforms(activeTimeRef.current, p.explodeFactor);
        eng.renderNow();

        cubeSyncAcc += dt;
        if (cubeSyncAcc >= 0.065) {
          cubeSyncAcc = 0;
          eng.syncViewCubeAndLabels();
        }

        if (!active) return;
        if (eng.isSoftwareGl) {
          eng.afterDraw(tick);
        } else {
          loopRaf = requestAnimationFrame(tick);
        }
      };

      if (eng.isSoftwareGl) {
        eng.afterDraw(tick);
      } else {
        loopRaf = requestAnimationFrame(tick);
      }

      return () => {
        active = false;
        cancelAnimationFrame(loopRaf);
        // Re-attach gizmo when playback pauses
        const e = engineRef.current;
        if (e && !propsRef.current.physicsActive && propsRef.current.toolMode === 'select') {
          const selId = propsRef.current.selectedIds[0];
          const primaryObj = propsRef.current.objects.find((o) => o.id === selId);
          const layerMap = new Map(propsRef.current.layers.map((l) => [l.id, l]));
          const primaryLayer = primaryObj ? layerMap.get(primaryObj.layerId) : null;
          const locked = Boolean(primaryObj?.locked || primaryLayer?.locked);
          const mesh = selId ? e.meshById.get(selId) : undefined;
          if (mesh && !locked) {
            e.transformControls.attach(mesh);
          }
        }
      };
    }, [
      isPlaying4D,
      physicsActive,
      simHeatmapMode,
      showCfdWind,
      cameraNavMode,
      previewSpinning,
      hasAutoSpin5D,
    ]);

    // Imperative methods for parent App
    useImperativeHandle(ref, () => ({
      applyCameraPreset: (preset: CameraPreset) => {
        engineRef.current?.applyPresetInternal(preset);
      },
      zoomFit: () => {
        const eng = engineRef.current;
        if (!eng) return;
        if (propsRef.current.cameraNavMode && propsRef.current.cameraNavMode !== 'orbit') {
          propsRef.current.onChangeCameraNavMode?.('orbit');
        }
        eng.perspCam.up.set(0, 1, 0);
        globeStateRef.current.up.set(0, 1, 0);
        const box = new THREE.Box3().setFromObject(eng.cadGroup);
        if (box.isEmpty()) {
          box.set(new THREE.Vector3(-4, 0, -4), new THREE.Vector3(4, 2, 4));
        }
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 3);

        if (propsRef.current.viewMode === '2d') {
          const asp = eng.perspCam.aspect || 1.5;
          const half = Math.max(maxDim * 0.75, 4);
          eng.orthoFrustumHalf = half;
          eng.orthoCam.left = -half * asp;
          eng.orthoCam.right = half * asp;
          eng.orthoCam.top = half;
          eng.orthoCam.bottom = -half;
          eng.orthoCam.updateProjectionMatrix();
          eng.camTransition = {
            active: true,
            targetPos: new THREE.Vector3(center.x, 25, center.z + 0.001),
            targetLook: new THREE.Vector3(center.x, 0, center.z),
          };
        } else {
          const dist = maxDim * 1.85;
          eng.camTransition = {
            active: true,
            targetPos: new THREE.Vector3(
              center.x + dist * 0.7,
              center.y + dist * 0.55,
              center.z + dist * 0.75
            ),
            targetLook: center,
          };
        }
        eng.requestRender();
      },
      capturePNG: () => {
        const eng = engineRef.current;
        if (!eng) return;
        const prevRatio = eng.renderer.getPixelRatio();
        if (!eng.isSoftwareGl) {
          eng.renderer.setPixelRatio(Math.min(3, Math.max(window.devicePixelRatio || 1, 2)));
        }
        eng.renderNow();
        const dataUrl = eng.renderer.domElement.toDataURL('image/png');
        if (!eng.isSoftwareGl) {
          eng.renderer.setPixelRatio(prevRatio);
          eng.renderNow();
        }
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `helixcad-render-${Date.now()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      },
      getSnapshotDataURL: () => {
        const eng = engineRef.current;
        if (!eng) return null;
        eng.renderNow();
        const src = eng.renderer.domElement;
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(src.width, src.height, 1));
        const w = Math.max(1, Math.round(src.width * scale));
        const h = Math.max(1, Math.round(src.height * scale));
        const tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        const ctx = tmp.getContext('2d');
        if (!ctx) return src.toDataURL('image/jpeg', 0.72);
        ctx.drawImage(src, 0, 0, w, h);
        return tmp.toDataURL('image/jpeg', 0.72);
      },
      resetPhysics: () => {
        physicsWorldRef.current.bodies = [];
        apply4DSceneTransforms(propsRef.current.timelineTime, propsRef.current.explodeFactor);
        engineRef.current?.requestRender();
      },
    }));

    // Update live 2D drawing preview in Three.js
    const updateDrawingPreview = (pts: Vec2[], cursor: Vec2 | null, polarDeg: number | null) => {
      const eng = engineRef.current;
      if (!eng) return;

      disposeObject3D(eng.previewGroup);
      eng.previewGroup.clear();

      if (!cursor) {
        eng.requestRender();
        return;
      }

      const t = propsRef.current.toolMode;
      const previewMat = new THREE.LineBasicMaterial({ color: 0x22d3ee });
      const y = 0.03;

      if (t === 'line' && pts.length === 1) {
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(pts[0].x, y, pts[0].z),
          new THREE.Vector3(cursor.x, y, cursor.z),
        ]);
        eng.previewGroup.add(new THREE.Line(geo, previewMat));
      } else if ((t === 'polyline' || t === 'spline' || t === 'site_boundary') && pts.length >= 1) {
        const all = [...pts, cursor].map((p) => new THREE.Vector3(p.x, y, p.z));
        if (t === 'spline' && all.length >= 2) {
          const curve = new THREE.CatmullRomCurve3(all);
          const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(32));
          eng.previewGroup.add(new THREE.Line(geo, previewMat));
        } else {
          const geo = new THREE.BufferGeometry().setFromPoints(all);
          eng.previewGroup.add(
            new THREE.Line(
              geo,
              t === 'site_boundary'
                ? new THREE.LineBasicMaterial({ color: 0xf43f5e })
                : previewMat
            )
          );
        }
      } else if (t === 'rectangle' && pts.length === 1) {
        const a = pts[0];
        const b = cursor;
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(a.x, y, a.z),
          new THREE.Vector3(b.x, y, a.z),
          new THREE.Vector3(b.x, y, b.z),
          new THREE.Vector3(a.x, y, b.z),
          new THREE.Vector3(a.x, y, a.z),
        ]);
        eng.previewGroup.add(new THREE.Line(geo, previewMat));
      } else if ((t === 'circle' || t === 'polygon') && pts.length === 1) {
        const c = pts[0];
        const r = Math.max(0.05, Math.hypot(cursor.x - c.x, cursor.z - c.z));
        const loop =
          t === 'circle'
            ? build2DCirclePoints(c, r, 48)
            : build2DPolygonPoints(c, r, 6);
        const vPts = loop.map((p) => new THREE.Vector3(p.x, y, p.z));
        vPts.push(vPts[0].clone());
        const geo = new THREE.BufferGeometry().setFromPoints(vPts);
        eng.previewGroup.add(new THREE.Line(geo, previewMat));
      } else if (t === 'arc' && pts.length >= 1) {
        const c = pts[0];
        const p1 = pts[1] ?? cursor;
        const r = Math.max(0.05, Math.hypot(p1.x - c.x, p1.z - c.z));
        if (pts.length === 1) {
          const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(c.x, y, c.z),
            new THREE.Vector3(cursor.x, y, cursor.z),
          ]);
          eng.previewGroup.add(new THREE.Line(geo, previewMat));
        } else {
          const sa = Math.atan2(pts[1].z - c.z, pts[1].x - c.x);
          const ea = Math.atan2(cursor.z - c.z, cursor.x - c.x);
          let sweep = ea - sa;
          if (sweep <= 0) sweep += Math.PI * 2;
          const arcPts: THREE.Vector3[] = [];
          for (let i = 0; i <= 32; i++) {
            const a = sa + (i / 32) * sweep;
            arcPts.push(
              new THREE.Vector3(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r)
            );
          }
          const geo = new THREE.BufferGeometry().setFromPoints(arcPts);
          eng.previewGroup.add(new THREE.Line(geo, previewMat));
        }
      } else if (t === 'dim_linear' && pts.length >= 1) {
        if (pts.length === 1) {
          const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(pts[0].x, y, pts[0].z),
            new THREE.Vector3(cursor.x, y, cursor.z),
          ]);
          eng.previewGroup.add(new THREE.Line(geo, previewMat));
        } else if (pts.length === 2) {
          const [p1, p2] = pts;
          const dx = p2.x - p1.x;
          const dz = p2.z - p1.z;
          const len = Math.hypot(dx, dz) || 1;
          const nx = -dz / len;
          const nz = dx / len;
          const mx = (p1.x + p2.x) / 2;
          const mz = (p1.z + p2.z) / 2;
          const offset = (cursor.x - mx) * nx + (cursor.z - mz) * nz;
          const d1 = new THREE.Vector3(p1.x + nx * offset, y, p1.z + nz * offset);
          const d2 = new THREE.Vector3(p2.x + nx * offset, y, p2.z + nz * offset);
          const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(p1.x, y, p1.z),
            d1,
            new THREE.Vector3(p2.x, y, p2.z),
            d2,
            d1,
            d2,
          ]);
          eng.previewGroup.add(new THREE.LineSegments(geo, previewMat));
        }
      }

      // Polar / Ortho Tracking Ray
      if (polarDeg !== null && pts.length > 0) {
        const anchor = pts[pts.length - 1];
        const rad = (polarDeg * Math.PI) / 180;
        const rayMat = new THREE.LineDashedMaterial({
          color: 0x06b6d4,
          dashSize: 0.25,
          gapSize: 0.15,
          transparent: true,
          opacity: 0.7,
        });
        const rayGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(anchor.x, y, anchor.z),
          new THREE.Vector3(anchor.x + Math.cos(rad) * 20, y, anchor.z + Math.sin(rad) * 20),
        ]);
        const rayLine = new THREE.Line(rayGeo, rayMat);
        rayLine.computeLineDistances();
        eng.previewGroup.add(rayLine);
      }

      eng.requestRender();
    };

    const getGroundIntersection = (clientX: number, clientY: number): Vec2 | null => {
      const eng = engineRef.current;
      const container = containerRef.current;
      if (!eng || !container) return null;
      const rect = container.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, eng.activeCam);
      const hit = new THREE.Vector3();
      const ok = raycaster.ray.intersectPlane(_groundPlane, hit);
      if (!ok) return null;
      return { x: hit.x, z: hit.z };
    };

    const projectWorldToScreen = (x: number, y: number, z: number) => {
      const eng = engineRef.current;
      const container = containerRef.current;
      if (!eng || !container) return null;
      _vec3.set(x, y, z).project(eng.activeCam);
      return {
        x: ((_vec3.x + 1) / 2) * container.clientWidth,
        y: ((-_vec3.y + 1) / 2) * container.clientHeight,
      };
    };

    const commitPoint = (pt: Vec2, screenX: number, screenY: number) => {
      const t = propsRef.current.toolMode;
      const layer = propsRef.current.layers.find(
        (l) => l.id === propsRef.current.activeLayerId
      );
      const baseColor = layer?.color || '#06b6d4';
      const pts = drawRef.current.points;

      if (t === 'line') {
        if (pts.length === 0) {
          drawRef.current.points = [pt];
        } else {
          propsRef.current.onCreate2DObject({
            name: 'Line',
            kind: 'line',
            is3D: false,
            layerId: propsRef.current.activeLayerId,
            visible: true,
            locked: false,
            color: baseColor,
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: { points: [pts[0], pt] },
          });
          drawRef.current.points = [];
          setTypedLength('');
          updateDrawingPreview([], null, null);
        }
      } else if (t === 'polyline' || t === 'spline' || t === 'site_boundary') {
        // Check if clicking start point to close polyline/boundary
        if (
          pts.length >= 3 &&
          Math.hypot(pt.x - pts[0].x, pt.z - pts[0].z) < 0.45
        ) {
          propsRef.current.onCreate2DObject({
            name:
              t === 'site_boundary'
                ? 'Property Boundary Plot'
                : t === 'polyline'
                ? 'Closed Polyline'
                : 'Closed Spline',
            kind: t === 'site_boundary' ? 'site_boundary' : t,
            is3D: t === 'site_boundary',
            layerId: propsRef.current.activeLayerId,
            visible: true,
            locked: false,
            color: t === 'site_boundary' ? '#f43f5e' : baseColor,
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: { points: [...pts], closed: true },
          });
          drawRef.current.points = [];
          setTypedLength('');
          updateDrawingPreview([], null, null);
        } else {
          drawRef.current.points = [...pts, pt];
          setTypedLength('');
        }
      } else if (t === 'rectangle') {
        if (pts.length === 0) {
          drawRef.current.points = [pt];
        } else {
          propsRef.current.onCreate2DObject({
            name: 'Rectangle',
            kind: 'rectangle',
            is3D: false,
            layerId: propsRef.current.activeLayerId,
            visible: true,
            locked: false,
            color: baseColor,
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: { points: [pts[0], pt], hatched: false },
          });
          drawRef.current.points = [];
          setTypedLength('');
          updateDrawingPreview([], null, null);
        }
      } else if (t === 'circle' || t === 'polygon') {
        if (pts.length === 0) {
          drawRef.current.points = [pt];
        } else {
          const r = Math.max(0.1, Math.hypot(pt.x - pts[0].x, pt.z - pts[0].z));
          propsRef.current.onCreate2DObject({
            name: t === 'circle' ? 'Circle' : 'Hexagon',
            kind: t,
            is3D: false,
            layerId: propsRef.current.activeLayerId,
            visible: true,
            locked: false,
            color: baseColor,
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: {
              points: [pts[0]],
              radius: Number(r.toFixed(3)),
              sides: 6,
              hatched: false,
            },
          });
          drawRef.current.points = [];
          setTypedLength('');
          updateDrawingPreview([], null, null);
        }
      } else if (t === 'arc') {
        if (pts.length < 2) {
          drawRef.current.points = [...pts, pt];
        } else {
          const c = pts[0];
          const r = Math.max(0.1, Math.hypot(pts[1].x - c.x, pts[1].z - c.z));
          const sa = Math.atan2(pts[1].z - c.z, pts[1].x - c.x);
          const ea = Math.atan2(pt.z - c.z, pt.x - c.x);
          propsRef.current.onCreate2DObject({
            name: 'Arc',
            kind: 'arc',
            is3D: false,
            layerId: propsRef.current.activeLayerId,
            visible: true,
            locked: false,
            color: baseColor,
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: {
              points: [c],
              radius: Number(r.toFixed(3)),
              startAngle: sa,
              endAngle: ea,
            },
          });
          drawRef.current.points = [];
          setTypedLength('');
          updateDrawingPreview([], null, null);
        }
      } else if (t === 'dim_linear') {
        if (pts.length < 2) {
          drawRef.current.points = [...pts, pt];
        } else {
          const [p1, p2] = pts;
          const dx = p2.x - p1.x;
          const dz = p2.z - p1.z;
          const len = Math.hypot(dx, dz) || 1;
          const nx = -dz / len;
          const nz = dx / len;
          const mx = (p1.x + p2.x) / 2;
          const mz = (p1.z + p2.z) / 2;
          const offset = (pt.x - mx) * nx + (pt.z - mz) * nz;
          propsRef.current.onCreate2DObject({
            name: `Dim ${len.toFixed(2)}m`,
            kind: 'dimension_linear',
            is3D: false,
            layerId: propsRef.current.activeLayerId,
            visible: true,
            locked: false,
            color: '#38bdf8',
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: {
              points: [p1, p2],
              dimOffset: Number(offset.toFixed(3)),
            },
          });
          drawRef.current.points = [];
          updateDrawingPreview([], null, null);
        }
      } else if (t === 'text') {
        setTextPromptPos({ world: pt, screenX, screenY });
        setTextDraft('');
      }
    };

    const finishOpenPolyline = (closed = false) => {
      const t = propsRef.current.toolMode;
      if (t !== 'polyline' && t !== 'spline' && t !== 'site_boundary') return;
      const pts = drawRef.current.points;
      if (pts.length < (t === 'site_boundary' ? 3 : 2)) {
        drawRef.current.points = [];
        updateDrawingPreview([], null, null);
        return;
      }
      const layer = propsRef.current.layers.find(
        (l) => l.id === propsRef.current.activeLayerId
      );
      propsRef.current.onCreate2DObject({
        name:
          t === 'site_boundary'
            ? 'Property Boundary Plot'
            : t === 'polyline'
            ? 'Polyline'
            : 'Spline',
        kind: t === 'site_boundary' ? 'site_boundary' : t,
        is3D: t === 'site_boundary',
        layerId: propsRef.current.activeLayerId,
        visible: true,
        locked: false,
        color: t === 'site_boundary' ? '#f43f5e' : layer?.color || '#06b6d4',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        params: { points: [...pts], closed: t === 'site_boundary' ? true : closed },
      });
      drawRef.current.points = [];
      setTypedLength('');
      updateDrawingPreview([], null, null);
    };

    // Keyboard handler for Dynamic Input exact length entry & Polyline finish
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        const activeEl = document.activeElement;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT')
        ) {
          return;
        }

        const t = propsRef.current.toolMode;
        if (t === 'select') return;

        if (e.key === 'Escape') {
          drawRef.current.points = [];
          setTypedLength('');
          updateDrawingPreview([], null, null);
          propsRef.current.onCancelTool();
          return;
        }

        if (e.key === 'Enter') {
          const val = parseFloat(typedLengthRef.current);
          if (
            !Number.isNaN(val) &&
            val > 0 &&
            drawRef.current.points.length >= 1 &&
            drawRef.current.cursor
          ) {
            const anchor = drawRef.current.points[drawRef.current.points.length - 1];
            const cur = drawRef.current.cursor;
            const angle = Math.atan2(cur.z - anchor.z, cur.x - anchor.x);
            const exactPt = {
              x: anchor.x + Math.cos(angle) * val,
              z: anchor.z + Math.sin(angle) * val,
            };
            const scr = projectWorldToScreen(exactPt.x, 0, exactPt.z);
            commitPoint(exactPt, scr?.x ?? 200, scr?.y ?? 200);
            setTypedLength('');
          } else if (t === 'polyline' || t === 'spline') {
            finishOpenPolyline(false);
          }
          return;
        }

        if (/^[0-9.]$/.test(e.key) && drawRef.current.points.length >= 1) {
          setTypedLength((prev) => prev + e.key);
        } else if (e.key === 'Backspace' && typedLengthRef.current.length > 0) {
          setTypedLength((prev) => prev.slice(0, -1));
        }
      };

      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // Pointer Events on Viewport
    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (
        (propsRef.current.cameraNavMode === 'walk' ||
          propsRef.current.cameraNavMode === 'panorama360') &&
        propsRef.current.viewMode === '3d' &&
        walkStateRef.current.dragging
      ) {
        const dx = e.clientX - walkStateRef.current.lastX;
        const dy = e.clientY - walkStateRef.current.lastY;
        walkStateRef.current.lastX = e.clientX;
        walkStateRef.current.lastY = e.clientY;
        const sens = navPrefsRef.current.orbitSensitivity;
        walkStateRef.current.yaw -= dx * 0.0045 * sens;
        walkStateRef.current.pitch = THREE.MathUtils.clamp(
          walkStateRef.current.pitch - dy * 0.0038 * sens,
          -1.42,
          1.42
        );
      } else if (
        propsRef.current.cameraNavMode === 'turntable360' &&
        propsRef.current.viewMode === '3d' &&
        globeStateRef.current.dragging
      ) {
        const gs = globeStateRef.current;
        const dx = e.clientX - gs.lastX;
        const dy = e.clientY - gs.lastY;
        gs.lastX = e.clientX;
        gs.lastY = e.clientY;
        const eng = engineRef.current;
        if (eng) {
          if (gs.panning) {
            const dist = gs.offset.length();
            const panScale = dist * 0.0014 * navPrefsRef.current.panSpeed;
            _globeFwd.copy(gs.offset).normalize().negate();
            _globeRight.crossVectors(_globeFwd, gs.up).normalize();
            _globePanVec
              .copy(_globeRight)
              .multiplyScalar(-dx * panScale)
              .addScaledVector(gs.up, dy * panScale);
            gs.target.add(_globePanVec);
          } else {
            const sens = navPrefsRef.current.orbitSensitivity;
            applyGlobeRotation(gs.offset, gs.up, -dx * 0.0055 * sens, dy * 0.0055 * sens);
          }
          eng.perspCam.position.copy(gs.target).add(gs.offset);
          eng.perspCam.up.copy(gs.up);
          eng.perspCam.lookAt(gs.target);
          eng.syncViewCubeAndLabels();
          eng.requestRender();
        }
      }

      const eng = engineRef.current;
      const container = containerRef.current;
      if (!eng || !container) return;

      const raw = getGroundIntersection(e.clientX, e.clientY);
      if (!raw) return;

      const rect = container.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;

      const pts = drawRef.current.points;
      const anchor = pts.length > 0 ? pts[pts.length - 1] : null;
      const resolved = resolveCursorPoint(
        raw,
        anchor,
        propsRef.current.snapSettings,
        propsRef.current.objects
      );

      drawRef.current.cursor = resolved.point;
      drawRef.current.snapped = resolved.snapped;
      drawRef.current.polarAngleDeg = resolved.polarAngleDeg;

      if (propsRef.current.toolMode !== 'select') {
        updateDrawingPreview(pts, resolved.point, resolved.polarAngleDeg);
      }

      const isMm = propsRef.current.precisionUnit === 'mm';
      const fmtDist = (m: number) =>
        isMm ? `${(m * 1000).toFixed(3)} mm` : `${m.toFixed(2)} m`;

      let primaryLabel = isMm
        ? `X ${(resolved.point.x * 1000).toFixed(3)} · Z ${(resolved.point.z * 1000).toFixed(3)} mm`
        : `X ${resolved.point.x.toFixed(2)} · Z ${resolved.point.z.toFixed(2)}`;
      let secondaryLabel = propsRef.current.toolMode.toUpperCase();

      if (anchor) {
        const dx = resolved.point.x - anchor.x;
        const dz = resolved.point.z - anchor.z;
        const dist = Math.hypot(dx, dz);
        const deg = ((Math.atan2(dz, dx) * 180) / Math.PI + 360) % 360;
        if (
          propsRef.current.toolMode === 'circle' ||
          propsRef.current.toolMode === 'polygon'
        ) {
          primaryLabel = `R ${fmtDist(dist)}`;
          secondaryLabel = `Ø ${fmtDist(dist * 2)}`;
        } else if (propsRef.current.toolMode === 'rectangle') {
          primaryLabel = `${fmtDist(Math.abs(dx))} × ${fmtDist(Math.abs(dz))}`;
          secondaryLabel = `Area ${(Math.abs(dx) * Math.abs(dz)).toFixed(2)} m²`;
        } else {
          primaryLabel = `L ${fmtDist(dist)}`;
          secondaryLabel = `∠ ${deg.toFixed(1)}°`;
        }
      }

      let snapScr: { x: number; y: number } | null = null;
      if (resolved.snapped && resolved.snapped.kind !== 'grid') {
        snapScr = projectWorldToScreen(
          resolved.snapped.point.x,
          0.03,
          resolved.snapped.point.z
        );
      }

      setHud({
        screenX,
        screenY,
        worldX: resolved.point.x,
        worldZ: resolved.point.z,
        primaryLabel,
        secondaryLabel,
        snapScreenX: snapScr?.x ?? null,
        snapScreenY: snapScr?.y ?? null,
        snapKind:
          resolved.snapped && resolved.snapped.kind !== 'grid'
            ? resolved.snapped.kind
            : null,
      });
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button === 2) {
        // Right click drags/pans in 360 Globe mode or finishes polyline/spline
        if (
          propsRef.current.cameraNavMode === 'turntable360' &&
          propsRef.current.viewMode === '3d' &&
          propsRef.current.toolMode === 'select'
        ) {
          globeStateRef.current.dragging = true;
          globeStateRef.current.panning = true;
          globeStateRef.current.lastX = e.clientX;
          globeStateRef.current.lastY = e.clientY;
          return;
        }
        if (
          propsRef.current.toolMode === 'polyline' ||
          propsRef.current.toolMode === 'spline' ||
          propsRef.current.toolMode === 'site_boundary'
        ) {
          finishOpenPolyline(false);
        }
        return;
      }
      if (e.button !== 0) return;

      const eng = engineRef.current;
      const container = containerRef.current;
      if (!eng || !container) return;

      // Ignore if clicking TransformControls gizmo
      if (eng.transformControls.dragging) return;

      const t = propsRef.current.toolMode;
      const rect = container.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;

      if (
        (propsRef.current.cameraNavMode === 'walk' ||
          propsRef.current.cameraNavMode === 'panorama360') &&
        propsRef.current.viewMode === '3d' &&
        t === 'select'
      ) {
        walkStateRef.current.dragging = true;
        walkStateRef.current.lastX = e.clientX;
        walkStateRef.current.lastY = e.clientY;
      } else if (
        propsRef.current.cameraNavMode === 'turntable360' &&
        propsRef.current.viewMode === '3d' &&
        t === 'select'
      ) {
        globeStateRef.current.dragging = true;
        globeStateRef.current.panning = false;
        globeStateRef.current.lastX = e.clientX;
        globeStateRef.current.lastY = e.clientY;
      }

      if (
        t === 'select' ||
        t === 'hatch' ||
        t === 'dim_radial' ||
        t === 'offset' ||
        t === 'trim' ||
        t === 'extend' ||
        t === 'mirror' ||
        t === 'array'
      ) {
        const ndc = new THREE.Vector2(
          (screenX / rect.width) * 2 - 1,
          -(screenY / rect.height) * 2 + 1
        );
        const raycaster = new THREE.Raycaster();
        raycaster.params.Line.threshold = 0.25;
        raycaster.setFromCamera(ndc, eng.activeCam);
        const hits = raycaster.intersectObjects(
          [...eng.cadGroup.children, ...eng.overlayGroup.children],
          true
        );

        let hitId: string | null = null;
        for (const h of hits) {
          let cur: THREE.Object3D | null = h.object;
          while (cur && !cur.userData.cadId) {
            cur = cur.parent;
          }
          if (cur?.userData.cadId) {
            hitId = cur.userData.cadId;
            break;
          }
        }

        // Also check 2D closed shapes by ground point containment for Hatch or 2D Click
        const ground = getGroundIntersection(e.clientX, e.clientY);
        if (!hitId || t === 'hatch' || t === 'dim_radial') {
          if (ground) {
            for (const o of propsRef.current.objects) {
              if (o.is3D || !o.visible) continue;
              if (t === 'dim_radial' && (o.kind === 'circle' || o.kind === 'arc')) {
                const c = o.params.points?.[0] ?? { x: 0, z: 0 };
                const r = o.params.radius ?? 1;
                const d = Math.hypot(
                  ground.x - (c.x + o.position.x),
                  ground.z - (c.z + o.position.z)
                );
                if (Math.abs(d - r) < 0.45 || d < r) {
                  propsRef.current.onCreateRadialDim(o);
                  return;
                }
              }
              if (t === 'hatch') {
                if (o.kind === 'circle') {
                  const c = o.params.points?.[0] ?? { x: 0, z: 0 };
                  const r = o.params.radius ?? 1;
                  if (
                    Math.hypot(
                      ground.x - (c.x + o.position.x),
                      ground.z - (c.z + o.position.z)
                    ) <= r
                  ) {
                    propsRef.current.onToggleHatch(o.id);
                    return;
                  }
                } else {
                  const poly = extract2DShapePoints(o).map((p) => ({
                    x: p.x + o.position.x,
                    z: p.z + o.position.z,
                  }));
                  if (poly.length >= 3 && pointInPolygon2D(ground, poly)) {
                    propsRef.current.onToggleHatch(o.id);
                    return;
                  }
                }
              }
            }
          }
        }

        if (t === 'select') {
          propsRef.current.onSelectObject(
            hitId,
            e.shiftKey || e.ctrlKey || e.metaKey
          );
        } else if (t === 'hatch' && hitId) {
          propsRef.current.onToggleHatch(hitId);
        } else if (t === 'dim_radial' && hitId) {
          const targetObj = propsRef.current.objects.find((o) => o.id === hitId);
          if (targetObj && (targetObj.kind === 'circle' || targetObj.kind === 'arc')) {
            propsRef.current.onCreateRadialDim(targetObj);
          } else {
            propsRef.current.onStatusMessage('Radial Dim: click a 2D Circle or Arc.');
          }
        } else if (t === 'offset' && hitId) {
          propsRef.current.onOffsetEntity?.(hitId);
        } else if (t === 'trim' && hitId && ground) {
          propsRef.current.onTrimLineEntity?.(hitId, ground);
        } else if (t === 'extend' && hitId && ground) {
          propsRef.current.onExtendLineEntity?.(hitId, ground);
        } else if (t === 'mirror' && hitId) {
          propsRef.current.onMirrorEntity?.(hitId);
        } else if (t === 'array' && hitId) {
          propsRef.current.onArrayEntity?.(hitId);
        }
        return;
      }

      // 2D Drafting tools
      const raw = getGroundIntersection(e.clientX, e.clientY);
      if (!raw) return;
      const pts = drawRef.current.points;
      const anchor = pts.length > 0 ? pts[pts.length - 1] : null;
      const resolved = resolveCursorPoint(
        raw,
        anchor,
        propsRef.current.snapSettings,
        propsRef.current.objects
      );
      commitPoint(resolved.point, screenX, screenY);
    };

    const handleDoubleClick = () => {
      if (
        toolMode === 'polyline' ||
        toolMode === 'spline' ||
        toolMode === 'site_boundary'
      ) {
        finishOpenPolyline(false);
      }
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const raw = e.dataTransfer.getData('application/x-helixcad-item');
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as { category?: 'bim' | 'prefab'; kind?: string };
        if (!parsed.category || !parsed.kind) return;
        const ground = getGroundIntersection(e.clientX, e.clientY) ?? { x: 0, z: 0 };
        propsRef.current.onDropCatalogItem?.(parsed.category, parsed.kind, {
          x: Number(ground.x.toFixed(2)),
          z: Number(ground.z.toFixed(2)),
        });
      } catch {
        // Ignore malformed drag payload
      }
    };

    return (
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={() => {
          walkStateRef.current.dragging = false;
          globeStateRef.current.dragging = false;
          globeStateRef.current.panning = false;
        }}
        onPointerLeave={() => {
          walkStateRef.current.dragging = false;
          globeStateRef.current.dragging = false;
          globeStateRef.current.panning = false;
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onDoubleClick={handleDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative flex-1 overflow-hidden bg-[#18181b] ${
          toolMode === 'select'
            ? cameraNavMode === 'walk' ||
              cameraNavMode === 'panorama360' ||
              cameraNavMode === 'turntable360'
              ? 'cursor-grab active:cursor-grabbing'
              : 'cursor-default'
            : 'cursor-crosshair'
        }`}
      >
        {/* Dedicated Three.js Canvas Mount */}
        <div ref={canvasMountRef} className="absolute inset-0" />

        {/* WebGL Fallback Notice */}
        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/90 text-xs text-zinc-300">
            WebGL rendering context paused. Restoring GPU pipeline...
          </div>
        )}

        {/* Projected 2D Dimensions & Text Labels */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {projectedLabels.map((lbl) => (
            <div
              key={lbl.id}
              style={{
                transform: `translate(${lbl.x.toFixed(1)}px, ${lbl.y.toFixed(1)}px) translate(-50%, -50%)`,
                color: lbl.color,
              }}
              className={`absolute left-0 top-0 whitespace-nowrap rounded px-1.5 py-0.5 ${
                lbl.kind === 'dim'
                  ? 'border border-sky-500/40 bg-[#18181b]/95 font-mono text-[11px] font-medium tabular-nums'
                  : 'bg-[#18181b]/90 font-sans text-xs font-medium'
              }`}
            >
              {lbl.text}
            </div>
          ))}
        </div>

        {/* OSNAP Visual Marker */}
        {hud && hud.snapKind && hud.snapScreenX !== null && hud.snapScreenY !== null && (
          <div
            className="pointer-events-none absolute left-0 top-0 z-10"
            style={{
              transform: `translate(${hud.snapScreenX}px, ${hud.snapScreenY}px) translate(-50%, -50%)`,
            }}
          >
            {hud.snapKind === 'endpoint' && (
              <div className="h-3.5 w-3.5 border-2 border-cyan-400 bg-cyan-400/20" />
            )}
            {hud.snapKind === 'midpoint' && (
              <svg width="16" height="16" viewBox="0 0 16 16" className="text-amber-400">
                <polygon
                  points="8,2 14,13 2,13"
                  fill="rgba(251,191,36,0.2)"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            )}
            {hud.snapKind === 'center' && (
              <div className="h-3.5 w-3.5 rounded-full border-2 border-emerald-400 bg-emerald-400/20" />
            )}
          </div>
        )}

        {/* Dynamic Input Floating HUD */}
        {hud && toolMode !== 'select' && (
          <div
            className="pointer-events-none absolute left-0 top-0 z-10 rounded border border-cyan-500/50 bg-[#18181b]/95 px-2 py-1 font-mono text-[11px] tabular-nums shadow-md"
            style={{
              transform: `translate(${Math.min(
                (containerRef.current?.clientWidth || 800) - 165,
                hud.screenX + 16
              )}px, ${Math.max(10, hud.screenY - 38)}px)`,
            }}
          >
            <div className="flex items-center gap-2 text-cyan-300">
              <span>{hud.primaryLabel}</span>
              <span className="text-zinc-500">|</span>
              <span className="text-zinc-300">{hud.secondaryLabel}</span>
            </div>
            {typedLength && (
              <div className="mt-0.5 text-[10px] text-amber-300">
                Exact Input: {typedLength} m (Enter)
              </div>
            )}
          </div>
        )}

        {/* Inline Text Annotation Popover */}
        {textPromptPos && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = textDraft.trim();
              if (val) {
                const layer = layers.find((l) => l.id === activeLayerId);
                onCreate2DObject({
                  name: `Note: ${val.slice(0, 14)}`,
                  kind: 'text',
                  is3D: false,
                  layerId: activeLayerId,
                  visible: true,
                  locked: false,
                  color: layer?.color || '#e4e4e7',
                  position: { x: 0, y: 0, z: 0 },
                  rotation: { x: 0, y: 0, z: 0 },
                  scale: { x: 1, y: 1, z: 1 },
                  params: { points: [textPromptPos.world], textContent: val },
                });
              }
              setTextPromptPos(null);
              setTextDraft('');
            }}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: Math.min((containerRef.current?.clientWidth || 800) - 220, textPromptPos.screenX),
              top: Math.max(12, textPromptPos.screenY - 20),
            }}
            className="absolute z-30 flex items-center gap-1.5 rounded border border-cyan-500/60 bg-[#18181b] p-1.5 shadow-xl"
          >
            <input
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setTextPromptPos(null);
                  setTextDraft('');
                }
              }}
              placeholder="Enter CAD annotation..."
              autoFocus
              className="w-40 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-cyan-500 px-2 py-1 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
            >
              Add
            </button>
          </form>
        )}

        {/* Top-Right ViewCube & XYZ Orientation Gizmo */}
        <div
          className="pointer-events-none absolute right-3 top-3 z-10"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <ViewCube
            viewMode={viewMode}
            cameraNavMode={cameraNavMode}
            onChangeCameraNavMode={onChangeCameraNavMode}
            rotationMatrixCss={cubeMatrixCss}
            azimuthDeg={azimuthDeg}
            navPreferences={navPreferences}
            onChangeNavPreferences={onChangeNavPreferences}
            onResetNavPreferences={onResetNavPreferences}
            onSelectPreset={(preset) => {
              engineRef.current?.applyPresetInternal(preset);
            }}
            onFitAll={() => {
              const eng = engineRef.current;
              if (!eng) return;
              if (cameraNavMode !== 'orbit') {
                onChangeCameraNavMode?.('orbit');
              }
              eng.perspCam.up.set(0, 1, 0);
              globeStateRef.current.up.set(0, 1, 0);
              const box = new THREE.Box3().setFromObject(eng.cadGroup);
              if (box.isEmpty()) {
                box.set(new THREE.Vector3(-4, 0, -4), new THREE.Vector3(4, 2, 4));
              }
              const center = new THREE.Vector3();
              const size = new THREE.Vector3();
              box.getCenter(center);
              box.getSize(size);
              const maxDim = Math.max(size.x, size.y, size.z, 3);
              if (viewMode === '2d') {
                const asp = eng.perspCam.aspect || 1.5;
                const half = Math.max(maxDim * 0.75, 4);
                eng.orthoFrustumHalf = half;
                eng.orthoCam.left = -half * asp;
                eng.orthoCam.right = half * asp;
                eng.orthoCam.top = half;
                eng.orthoCam.bottom = -half;
                eng.orthoCam.updateProjectionMatrix();
                eng.camTransition = {
                  active: true,
                  targetPos: new THREE.Vector3(center.x, 25, center.z + 0.001),
                  targetLook: new THREE.Vector3(center.x, 0, center.z),
                };
              } else {
                const dist = maxDim * 1.85;
                eng.camTransition = {
                  active: true,
                  targetPos: new THREE.Vector3(
                    center.x + dist * 0.7,
                    center.y + dist * 0.55,
                    center.z + dist * 0.75
                  ),
                  targetLook: center,
                };
              }
              eng.requestRender();
            }}
          />
        </div>

        {/* Complete 360° Globe Turntable & 360° Room Panorama Interactive Control Bar */}
        {(cameraNavMode === 'turntable360' || cameraNavMode === 'panorama360') &&
          viewMode === '3d' &&
          !previewSpinning && (
            <div
              className="absolute bottom-12 left-1/2 z-20 flex max-w-[94vw] flex-wrap items-center justify-center gap-2 -translate-x-1/2 rounded-lg border border-cyan-500/40 bg-zinc-950/92 px-3 py-1.5 font-mono text-[11px] text-zinc-100 shadow-2xl"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => onChangeCameraNavMode?.('turntable360')}
                  className={`flex items-center gap-1 rounded px-2 py-0.5 font-semibold transition-colors ${
                    cameraNavMode === 'turntable360'
                      ? 'bg-cyan-500 text-zinc-950'
                      : 'text-zinc-300 hover:text-cyan-300'
                  }`}
                >
                  <Orbit className="h-3 w-3" />
                  <span>360° Globe</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCameraNavMode?.('panorama360')}
                  className={`flex items-center gap-1 rounded px-2 py-0.5 font-semibold transition-colors ${
                    cameraNavMode === 'panorama360'
                      ? 'bg-sky-400 text-zinc-950'
                      : 'text-zinc-300 hover:text-sky-300'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  <span>360° Room</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCameraNavMode?.('walk')}
                  className="flex items-center gap-1 rounded px-2 py-0.5 font-semibold text-zinc-300 hover:text-emerald-300"
                >
                  <Footprints className="h-3 w-3" />
                  <span>Walk</span>
                </button>
              </div>

              {cameraNavMode === 'turntable360' && (
                <div className="flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5 text-[10px]">
                  {(
                    [
                      ['dual', 'Dual 360°'],
                      ['horizontal', 'Horiz'],
                      ['vertical', 'Vert'],
                    ] as [GlobeOrbitAxisMode, string][]
                  ).map(([axis, label]) => (
                    <button
                      key={axis}
                      type="button"
                      onClick={() => setGlobeAxisMode(axis)}
                      title={`Globe Orbit Axis: ${label}`}
                      className={`rounded px-1.5 py-0.5 ${
                        globeAxisMode === axis
                          ? 'bg-cyan-500/25 text-cyan-300 font-semibold'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const gs = globeStateRef.current;
                      const len = Math.max(4, gs.offset.length());
                      gs.up.set(0, 1, 0);
                      gs.offset.set(len * 0.65, len * 0.42, len * 0.65);
                      const eng = engineRef.current;
                      if (eng) {
                        eng.perspCam.position.copy(gs.target).add(gs.offset);
                        eng.perspCam.up.copy(gs.up);
                        eng.perspCam.lookAt(gs.target);
                        eng.syncViewCubeAndLabels();
                        eng.requestRender();
                      }
                    }}
                    title="Re-level Horizon Up"
                    className="ml-0.5 flex items-center gap-0.5 rounded px-1.5 py-0.5 text-zinc-300 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>Level</span>
                  </button>
                </div>
              )}

              {cameraNavMode === 'panorama360' && detectedRooms.length > 0 && (
                <div className="flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveRoomIdx(
                        (safeRoomIdx - 1 + detectedRooms.length) %
                          detectedRooms.length
                      )
                    }
                    title="Previous Room"
                    className="rounded p-0.5 text-zinc-300 hover:bg-zinc-800 hover:text-sky-300"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <select
                    value={safeRoomIdx}
                    onChange={(e) => setActiveRoomIdx(Number(e.target.value))}
                    title="Jump to Detected Interior Room Center"
                    className="max-w-36 bg-transparent text-[10px] font-semibold text-sky-300 focus:outline-none"
                  >
                    {detectedRooms.map((r, i) => (
                      <option
                        key={r.id}
                        value={i}
                        className="bg-zinc-900 text-zinc-100"
                      >
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveRoomIdx((safeRoomIdx + 1) % detectedRooms.length)
                    }
                    title="Next Room"
                    className="rounded p-0.5 text-zinc-300 hover:bg-zinc-800 hover:text-sky-300"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setSpinPaused((p) => !p)}
                title={spinPaused ? 'Resume 360° Spin' : 'Pause 360° Spin'}
                className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-cyan-300 hover:border-cyan-500/60"
              >
                {spinPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                <span>{spinPaused ? 'Play' : 'Pause'}</span>
              </button>

              <div className="flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5 text-[10px]">
                {([0.5, 1, 2] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpinSpeed(sp)}
                    className={`rounded px-1.5 py-0.5 ${
                      spinSpeed === sp
                        ? 'bg-cyan-500/25 text-cyan-300 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1.5 text-[10px] text-zinc-300 tabular-nums">
                <span className="w-8 text-right text-cyan-300">{azimuthDeg}°</span>
                <input
                  type="range"
                  min={0}
                  max={359}
                  step={1}
                  value={azimuthDeg}
                  onChange={(e) => {
                    const deg = Number(e.target.value);
                    const eng = engineRef.current;
                    if (!eng) return;
                    setSpinPaused(true);
                    spinPausedRef.current = true;
                    if (cameraNavMode === 'panorama360') {
                      walkStateRef.current.yaw = -THREE.MathUtils.degToRad(deg);
                      eng.perspCam.rotation.set(
                        walkStateRef.current.pitch,
                        walkStateRef.current.yaw,
                        0,
                        'YXZ'
                      );
                    } else {
                      const gs = globeStateRef.current;
                      const dist = Math.max(2, gs.offset.length());
                      const sph = new THREE.Spherical().setFromVector3(gs.offset);
                      sph.radius = dist;
                      sph.theta = -THREE.MathUtils.degToRad(deg);
                      gs.offset.setFromSpherical(sph);
                      gs.up.set(0, 1, 0);
                      eng.perspCam.position.copy(gs.target).add(gs.offset);
                      eng.perspCam.up.copy(gs.up);
                      eng.perspCam.lookAt(gs.target);
                    }
                    eng.syncViewCubeAndLabels();
                    eng.requestRender();
                  }}
                  className="h-1.5 w-24 cursor-pointer accent-cyan-400"
                  title="Scrub 360° camera angle"
                />
              </label>

              {cameraNavMode === 'panorama360' && (
                <span
                  className="text-[10px] text-sky-300 tabular-nums"
                  title="Scroll wheel to zoom lens FOV"
                >
                  FOV {Math.round(navPreferences.fov)}°
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  if (onRequestExportPNG) {
                    onRequestExportPNG();
                    return;
                  }
                  const eng = engineRef.current;
                  if (!eng) return;
                  const prevRatio = eng.renderer.getPixelRatio();
                  if (!eng.isSoftwareGl) {
                    eng.renderer.setPixelRatio(Math.min(3, Math.max(window.devicePixelRatio || 1, 2)));
                  }
                  eng.renderNow();
                  const dataUrl = eng.renderer.domElement.toDataURL('image/png');
                  if (!eng.isSoftwareGl) {
                    eng.renderer.setPixelRatio(prevRatio);
                    eng.renderNow();
                  }
                  const a = document.createElement('a');
                  a.href = dataUrl;
                  a.download = `helixcad-360-${azimuthDeg}deg-${Date.now()}.png`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                }}
                title="Capture Ultra-HD 360° Render Snapshot"
                className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-200 hover:border-cyan-500/60 hover:text-cyan-300"
              >
                <Camera className="h-3 w-3" />
                <span>Snap</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeCameraNavMode?.('orbit')}
                className="rounded border border-cyan-500/40 bg-cyan-500/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                Exit
              </button>
            </div>
          )}

        {/* 1.7m First-Person Walkthrough HUD */}
        {cameraNavMode === 'walk' && viewMode === '3d' && (
          <div
            className="absolute bottom-12 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-emerald-500/40 bg-zinc-950/92 px-3 py-1.5 font-mono text-[11px] text-emerald-200 shadow-lg"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <span>
              {(activeLevelElevation + 1.7).toFixed(2)}m Eye-Level · WASD / Arrows Move · Drag Look
            </span>
            <button
              type="button"
              onClick={() => onChangeCameraNavMode?.('orbit')}
              className="rounded border border-emerald-500/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
            >
              Exit Walk
            </button>
          </div>
        )}

        {/* Bottom-Left Live Coordinate Readout */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-center gap-3 rounded border border-zinc-800 bg-[#141418]/92 px-2.5 py-1 font-mono text-[11px] tabular-nums text-zinc-400">
          <span>
            X{' '}
            <span className="text-zinc-200">
              {hud
                ? precisionUnit === 'mm'
                  ? `${(hud.worldX * 1000).toFixed(3)}mm`
                  : `${hud.worldX.toFixed(2)}m`
                : precisionUnit === 'mm'
                ? '0.000mm'
                : '0.00m'}
            </span>
          </span>
          <span>
            Z{' '}
            <span className="text-zinc-200">
              {hud
                ? precisionUnit === 'mm'
                  ? `${(hud.worldZ * 1000).toFixed(3)}mm`
                  : `${hud.worldZ.toFixed(2)}m`
                : precisionUnit === 'mm'
                ? '0.000mm'
                : '0.00m'}
            </span>
          </span>
          <span className="text-zinc-600">|</span>
          <span className="text-cyan-400">
            {viewMode === '2d'
              ? '2D ORTHO'
              : cameraNavMode === 'turntable360'
              ? '360° GLOBE'
              : cameraNavMode === 'panorama360'
              ? `360° ROOM · ${activeRoom?.name ?? 'CENTER'}`
              : cameraNavMode === 'walk'
              ? '1.7m WALK'
              : '3D PERSP'}
          </span>
          {toolMode !== 'select' && (
            <>
              <span className="text-zinc-600">|</span>
              <span className="text-zinc-200">
                Tool: {toolMode.toUpperCase()} (Esc to exit)
              </span>
            </>
          )}
        </div>
      </div>
    );
  }
);

CadViewport.displayName = 'CadViewport';
