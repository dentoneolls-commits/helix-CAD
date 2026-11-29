import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AiAssistantDrawer,
  AiChatMessage,
  AiSpeedMode,
} from './components/AiAssistantDrawer';
import { CadViewport, CadViewportHandle } from './components/CadViewport';
import { CommandLine } from './components/CommandLine';
import {
  EngineeringStudioModal,
  StudioTabId,
} from './components/EngineeringStudioModal';
import { LeftOutliner } from './components/LeftOutliner';
import {
  DEFAULT_NAV_PREFERENCES,
} from './components/NavPreferencesPopover';
import { PaywallModal } from './components/PaywallModal';
import { RightInspector } from './components/RightInspector';
import { Timeline4DBar } from './components/Timeline4DBar';
import { TopToolbar } from './components/TopToolbar';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useGlobalCurrency } from './utils/currency';
import {
  BoqUnitRates,
  BuildingLevel,
  CadLayer,
  CadObject,
  CadObjectKind,
  CadPrefabKind,
  CameraNavMode,
  CommandLogEntry,
  GpsOrigin,
  Keyframe4D,
  LightingEnvironmentMode,
  NavPreferences,
  PrecisionUnit,
  RegulatoryTitleBlock,
  RenderMode,
  RenderQuality,
  SavedProjectRecord,
  SimHeatmapMode,
  SnapSettings,
  ToolMode,
  TransformMode,
  Vec2,
  ViewMode,
} from './types/cad';
import {
  createDefaultTerrainGrid,
  DEFAULT_LEVELS,
  detectMepClashes,
  getBimCatalogItem,
} from './utils/bim';
import {
  computeProjectBOQ,
  createMirroredObject,
  createOffset2DObject,
  createRectangularArrayObjects,
  DEFAULT_BOQ_UNIT_RATES,
  extendLineEntity,
  trimLineWithPoint,
} from './utils/engineering';
import {
  export2DToSVG,
  exportProjectToJSON,
  exportSceneToOBJ,
  exportSceneToSTL,
  parseProjectJSON,
} from './utils/exporters';
import {
  exportBlueprintPDF,
  exportClientQuotePDF,
  exportCncCSV,
  exportSceneToDXF,
  exportSceneToGLTF,
  exportSceneToIFC,
  exportSceneToSTEP,
  exportTotalStationCSV,
} from './utils/exportersPro';
import {
  extract2DShapePoints,
  isExtrudable2D,
  performBooleanOp,
} from './utils/geometry';
import { MATERIAL_PRESETS } from './utils/materials';
import { buildAutoExplodeKeyframes } from './utils/physics4d';
import { getPrefabCatalogItem, PREFAB_CATALOG } from './utils/prefabs';
import { DEFAULT_SPATIAL_5D_PARAMS } from './utils/spatial5d';
import { createStarterProject, DEFAULT_LAYERS } from './utils/starterProject';
import {
  buildArchitecturalTemplate,
  BUILDING_TEMPLATES,
  BuildingTemplateId,
} from './utils/templates';
import {
  buildCompactSceneContext,
  CadActionsBridge,
  executeAiToolCall,
  LiveCadState,
} from './utils/aiToolExecutor';

const STORAGE_UNLOCKED_KEY = 'helixcad_unlocked';
const STORAGE_TX_KEY = 'helixcad_mpesa_tx';
const STORAGE_PLAN_KEY = 'helixcad_plan_id';
const STORAGE_PROJECTS_KEY = 'helixcad_saved_projects_v1';
const STORAGE_AUTOSAVE_KEY = 'helixcad_autosave_v1';
const TEAMWORK_CHANNEL_NAME = 'helixcad_teamwork';
const ADMIN_SECRET_PIN = '7150';

interface SeoRouteConfig {
  title: string;
  description: string;
  viewMode: ViewMode;
  toolMode: ToolMode;
  projectTitle: string;
}

const SEO_ROUTE_MAP: Record<string, SeoRouteConfig> = {
  '/2d-floor-plan-cad': {
    title: '2D Floor Plan CAD | Helix CAD',
    description: 'Draft precision architectural 2D floor plans with smart walls, dimensions, hatch, and DXF/PDF export in Helix CAD.',
    viewMode: '2d',
    toolMode: 'rectangle',
    projectTitle: '2D Architectural Floor Plan',
  },
  '/3d-stl-model-maker': {
    title: '3D STL Model Maker | Helix CAD',
    description: 'Design solid 3D assemblies with booleans, fillets, and PBR materials ready for STL 3D printing export.',
    viewMode: '3d',
    toolMode: 'select',
    projectTitle: '3D Printable STL Assembly',
  },
  '/online-dxf-editor': {
    title: 'Online DXF Editor | Helix CAD',
    description: 'Create and modify 2D CAD layers, polylines, arcs, offsets, and export clean AutoCAD DXF drawings.',
    viewMode: '2d',
    toolMode: 'polyline',
    projectTitle: '2D CAD DXF Drawing',
  },
  '/mechanical-part-designer': {
    title: 'Mechanical Part Designer | Helix CAD',
    description: 'Model mechanical brackets, shafts, extrusions, and tolerances with ISO STEP and STL export.',
    viewMode: '3d',
    toolMode: 'select',
    projectTitle: 'Mechanical Assembly Part',
  },
  '/electrical-schematic-cad': {
    title: 'Electrical Schematic CAD | Helix CAD',
    description: 'Draft electrical conduit layouts, symbols, wiring schematics, and MEP clash-checked plans.',
    viewMode: '2d',
    toolMode: 'line',
    projectTitle: 'Electrical & Conduit Schematic',
  },
  '/cnc-laser-cutting-cad': {
    title: 'CNC & Laser Cutting CAD | Helix CAD',
    description: 'Create 2D laser cutting profiles and CNC cut-lists with SVG, DXF, and CAM CSV export.',
    viewMode: '2d',
    toolMode: 'rectangle',
    projectTitle: 'CNC & Laser Cut Profile',
  },
};

const uid = (prefix = 'cad') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const nowTime = () =>
  new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

export default function App() {
  const isOnline = useOnlineStatus();
  const {
    selectedCurrency,
    setSelectedCurrency,
    currencies,
    rates,
    rateSource,
  } = useGlobalCurrency();

  const routePreset = useMemo(() => {
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    return SEO_ROUTE_MAP[cleanPath] ?? null;
  }, []);

  useEffect(() => {
    if (!routePreset) return;
    document.title = routePreset.title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', routePreset.description);
  }, [routePreset]);

  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      const flag = localStorage.getItem(STORAGE_UNLOCKED_KEY);
      const tx = localStorage.getItem(STORAGE_TX_KEY);
      const plan = localStorage.getItem(STORAGE_PLAN_KEY);
      return (
        flag === 'true' &&
        plan === 'pro' &&
        Boolean(tx && (/^[A-Z0-9]{10}$/.test(tx) || tx.startsWith('CARD-') || tx === 'ADMIN-7150'))
      );
    } catch {
      return false;
    }
  });
  const [unlockedPlan, setUnlockedPlan] = useState<'none' | 'single' | 'pro'>(() =>
    unlocked ? 'pro' : 'none'
  );
  const [paywallOpen, setPaywallOpen] = useState<boolean>(false);
  const [pendingExportLabel, setPendingExportLabel] = useState<string | null>(null);
  const pendingExportRef = useRef<{ label: string; run: () => void } | null>(null);

  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(false);
  const [adminPinInput, setAdminPinInput] = useState<string>('');
  const [adminPinError, setAdminPinError] = useState<string | null>(null);

  const initialBoot = useMemo(() => {
    const starter = createStarterProject();
    // 1. Check shared teamwork URL hash #project=
    try {
      const hash = window.location.hash;
      if (hash && hash.startsWith('#project=')) {
        const encoded = hash.slice('#project='.length);
        const json = decodeURIComponent(escape(atob(encoded)));
        const parsed = JSON.parse(json) as {
          objects?: CadObject[];
          layers?: CadLayer[];
          activeLayerId?: string;
          levels?: BuildingLevel[];
          title?: string;
        };
        if (Array.isArray(parsed.objects) && parsed.objects.length > 0) {
          return {
            layers: Array.isArray(parsed.layers) ? parsed.layers : starter.layers,
            activeLayerId: parsed.activeLayerId || starter.activeLayerId,
            objects: parsed.objects,
            levels: Array.isArray(parsed.levels)
              ? parsed.levels
              : DEFAULT_LEVELS.map((l) => ({ ...l })),
            sharedTitle: parsed.title,
          };
        }
      }
    } catch {
      // Fall through cleanly on malformed hash
    }

    // 2. Restore offline auto-saved project if available (and not on a specific SEO tool route)
    if (!routePreset) {
      try {
        const rawAuto = localStorage.getItem(STORAGE_AUTOSAVE_KEY);
        if (rawAuto) {
          const parsed = JSON.parse(rawAuto) as {
            objects?: CadObject[];
            layers?: CadLayer[];
            activeLayerId?: string;
            levels?: BuildingLevel[];
            titleBlock?: RegulatoryTitleBlock;
          };
          if (Array.isArray(parsed.objects) && Array.isArray(parsed.layers) && parsed.layers.length > 0) {
            return {
              layers: parsed.layers,
              activeLayerId: parsed.activeLayerId || parsed.layers[0].id,
              objects: parsed.objects,
              levels: Array.isArray(parsed.levels)
                ? parsed.levels
                : DEFAULT_LEVELS.map((l) => ({ ...l })),
              sharedTitle: parsed.titleBlock?.projectTitle,
              savedTitleBlock: parsed.titleBlock,
            };
          }
        }
      } catch {
        // Ignore corrupted autosave
      }
    }

    return {
      layers: starter.layers,
      activeLayerId: starter.activeLayerId,
      objects: starter.objects,
      levels: DEFAULT_LEVELS.map((l) => ({ ...l })),
      sharedTitle: routePreset?.projectTitle,
    };
  }, [routePreset]);

  const [layers, setLayers] = useState<CadLayer[]>(initialBoot.layers);
  const [activeLayerId, setActiveLayerId] = useState<string>(initialBoot.activeLayerId);
  const [objects, setObjects] = useState<CadObject[]>(initialBoot.objects);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialBoot.objects[0] ? [initialBoot.objects[0].id] : []
  );

  const [history, setHistory] = useState<CadObject[][]>([]);
  const [future, setFuture] = useState<CadObject[][]>([]);

  const [viewMode, setViewMode] = useState<ViewMode>(() => routePreset?.viewMode ?? '3d');
  const [cameraNavMode, setCameraNavMode] = useState<CameraNavMode>('orbit');
  const [navPreferences, setNavPreferences] = useState<NavPreferences>(() => ({
    ...DEFAULT_NAV_PREFERENCES,
  }));
  const [precisionUnit, setPrecisionUnit] = useState<PrecisionUnit>('m');
  const [renderMode, setRenderMode] = useState<RenderMode>('pbr');
  const [lightingEnv, setLightingEnv] = useState<LightingEnvironmentMode>('studio');
  const [sunElevation, setSunElevation] = useState<number>(32);
  const [sunAzimuth, setSunAzimuth] = useState<number>(142);
  const [shadowIntensity, setShadowIntensity] = useState<number>(1.0);
  const [renderQuality, setRenderQuality] = useState<RenderQuality>('ultra');

  // 4D Time, Motion, Physics & Thermal/Stress Simulation State
  const [timelineTime, setTimelineTime] = useState<number>(0);
  const [isPlaying4D, setIsPlaying4D] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.5 | 1 | 2>(1);
  const [loop4D, setLoop4D] = useState<boolean>(true);
  const [explodeFactor, setExplodeFactor] = useState<number>(0);
  const [physicsActive, setPhysicsActive] = useState<boolean>(false);
  const [simHeatmapMode, setSimHeatmapMode] = useState<SimHeatmapMode>('none');

  const [toolMode, setToolMode] = useState<ToolMode>(() => routePreset?.toolMode ?? 'select');
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [snapSettings, setSnapSettings] = useState<SnapSettings>({
    gridSnap: false,
    gridStep: 0.5,
    objectSnap: true,
    ortho: false,
    polar: true,
    showGrid: true,
  });

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  // BIM, Levels, Structural FEA, Site Civil & Regulatory State
  const [levels, setLevels] = useState<BuildingLevel[]>(initialBoot.levels);
  const [activeLevelId, setActiveLevelId] = useState<string>('lvl-ground');
  const [gpsOrigin, setGpsOrigin] = useState<GpsOrigin>({
    lat: -1.2921,
    lon: 36.8219,
    elevation: 1661,
  });
  const [titleBlock, setTitleBlock] = useState<RegulatoryTitleBlock>(() =>
    initialBoot.savedTitleBlock ?? {
      projectTitle: initialBoot.sharedTitle || 'Proposed Commercial & Residential Building',
      clientName: 'Helix Client Ltd',
      plotLrNo: 'LR 209/14882',
      county: 'Nairobi City County',
      ncaNo: 'NCA/REG/BLD/2026',
      ebkNo: 'EBK/A-4418',
      boraqsNo: 'BORAQS/A-1920',
      drawnBy: 'HelixCAD Studio',
      paperSize: 'A1',
    }
  );
  const [boqRates, setBoqRates] = useState<BoqUnitRates>(DEFAULT_BOQ_UNIT_RATES);
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PROJECTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTabId>('bim');
  const [showRebarOverlay, setShowRebarOverlay] = useState(true);
  const [showSunPath, setShowSunPath] = useState(false);
  const [showCfdWind, setShowCfdWind] = useState(false);
  const [ganttSyncEnabled, setGanttSyncEnabled] = useState(false);

  const [aiOpen, setAiOpen] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStreamingText, setAiStreamingText] = useState('');
  const [aiSpeedMode, setAiSpeedMode] = useState<AiSpeedMode>('fast');
  const [aiIncludeSnapshot, setAiIncludeSnapshot] = useState(false);
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([]);
  const aiContentsRef = useRef<unknown[]>([]);

  const [logs, setLogs] = useState<CommandLogEntry[]>([
    {
      id: 'init-1',
      type: 'info',
      text: 'HelixCAD initialized. Type HELP for supported AutoCAD commands.',
      timestamp: nowTime(),
    },
  ]);

  const viewportRef = useRef<CadViewportHandle>(null);

  const liveStateRef = useRef<LiveCadState>({
    objects,
    layers,
    activeLayerId,
    selectedIds,
    viewMode,
    renderMode,
    transformMode,
    snapSettings,
  });
  liveStateRef.current = {
    objects,
    layers,
    activeLayerId,
    selectedIds,
    viewMode,
    renderMode,
    transformMode,
    snapSettings,
  };

  const pushLog = useCallback(
    (text: string, type: CommandLogEntry['type'] = 'output') => {
      setLogs((prev) => [
        ...prev.slice(-80),
        { id: uid('log'), type, text, timestamp: nowTime() },
      ]);
    },
    []
  );

  const objectsRef = useRef<CadObject[]>(objects);
  objectsRef.current = objects;
  const historyRef = useRef<CadObject[][]>(history);
  historyRef.current = history;
  const futureRef = useRef<CadObject[][]>(future);
  futureRef.current = future;

  // Multi-tab live teamwork sync via BroadcastChannel
  const bcRef = useRef<BroadcastChannel | null>(null);
  const tabIdRef = useRef<string>(uid('tab'));
  const skipNextBroadcastRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(TEAMWORK_CHANNEL_NAME);
    bcRef.current = ch;
    ch.onmessage = (ev: MessageEvent<{ sender?: string; objects?: CadObject[] }>) => {
      if (!ev.data || ev.data.sender === tabIdRef.current) return;
      if (Array.isArray(ev.data.objects)) {
        skipNextBroadcastRef.current = true;
        objectsRef.current = ev.data.objects;
        setObjects(ev.data.objects);
      }
    };
    return () => {
      ch.close();
      bcRef.current = null;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(savedProjects));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedProjects]);

  // Offline auto-save of live CAD workspace to localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          STORAGE_AUTOSAVE_KEY,
          JSON.stringify({
            savedAt: Date.now(),
            activeLayerId,
            objects,
            layers,
            levels,
            titleBlock,
          })
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeLayerId, layers, levels, objects, titleBlock]);

  const commitObjects = useCallback(
    (updater: (prev: CadObject[]) => CadObject[]) => {
      const prev = objectsRef.current;
      const next = updater(prev);
      objectsRef.current = next;
      const nextHist = [...historyRef.current.slice(-49), prev];
      historyRef.current = nextHist;
      futureRef.current = [];
      setHistory(nextHist);
      setFuture([]);
      setObjects(next);
      if (!skipNextBroadcastRef.current && bcRef.current) {
        bcRef.current.postMessage({ sender: tabIdRef.current, objects: next });
      }
      skipNextBroadcastRef.current = false;
    },
    []
  );

  const handleUndo = useCallback(() => {
    const h = historyRef.current;
    if (h.length === 0) return;
    const previous = h[h.length - 1];
    const current = objectsRef.current;
    const nextHist = h.slice(0, -1);
    const nextFuture = [current, ...futureRef.current.slice(0, 49)];
    historyRef.current = nextHist;
    futureRef.current = nextFuture;
    objectsRef.current = previous;
    setHistory(nextHist);
    setFuture(nextFuture);
    setObjects(previous);
    pushLog('Undo last action.', 'info');
  }, [pushLog]);

  const handleRedo = useCallback(() => {
    const f = futureRef.current;
    if (f.length === 0) return;
    const next = f[0];
    const current = objectsRef.current;
    const nextHist = [...historyRef.current.slice(-49), current];
    const nextFuture = f.slice(1);
    historyRef.current = nextHist;
    futureRef.current = nextFuture;
    objectsRef.current = next;
    setHistory(nextHist);
    setFuture(nextFuture);
    setObjects(next);
    pushLog('Redo action.', 'info');
  }, [pushLog]);

  const handleUnlock = useCallback(
    (txCode: string, planId: 'single' | 'pro') => {
      if (planId === 'pro') {
        try {
          localStorage.setItem(STORAGE_UNLOCKED_KEY, 'true');
          localStorage.setItem(STORAGE_TX_KEY, txCode);
          localStorage.setItem(STORAGE_PLAN_KEY, 'pro');
        } catch {
          // Ignore storage quota errors
        }
      }
      setUnlocked(true);
      setUnlockedPlan(planId);
      setPaywallOpen(false);
      pushLog(`Export access activated (${planId === 'pro' ? 'Helix CAD Pro' : 'Single Project Export'}) · ref ${txCode}.`, 'info');

      const pending = pendingExportRef.current;
      pendingExportRef.current = null;
      setPendingExportLabel(null);
      if (pending) {
        window.setTimeout(() => pending.run(), 50);
      }
    },
    [pushLog]
  );

  const handleLockExports = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_UNLOCKED_KEY);
      localStorage.removeItem(STORAGE_TX_KEY);
      localStorage.removeItem(STORAGE_PLAN_KEY);
    } catch {
      // ignore
    }
    setUnlocked(false);
    setUnlockedPlan('none');
    setAdminModalOpen(false);
    pushLog('File exports locked.', 'info');
  }, [pushLog]);

  const runOrPromptUnlock = useCallback(
    (exportLabel: string, exportFn: () => void) => {
      if (unlocked) {
        exportFn();
        return;
      }
      pendingExportRef.current = { label: exportLabel, run: exportFn };
      setPendingExportLabel(exportLabel);
      setPaywallOpen(true);
      pushLog(`Export locked (${exportLabel}): complete checkout to download.`, 'info');
    },
    [pushLog, unlocked]
  );

  const selectedObjects = useMemo(
    () => objects.filter((o) => selectedIds.includes(o.id)),
    [objects, selectedIds]
  );

  const mepClashes = useMemo(
    () => detectMepClashes(objects, layers),
    [objects, layers]
  );

  const weeklyCumulativeKes = useMemo(
    () => computeProjectBOQ(objects, 129, boqRates).weeklyCumulativeKes,
    [objects, boqRates]
  );

  const activeLevelElevation = useMemo(
    () => levels.find((l) => l.id === activeLevelId)?.elevation ?? 0,
    [levels, activeLevelId]
  );

  const canExtrude = useMemo(
    () => selectedObjects.length === 1 && isExtrudable2D(selectedObjects[0]),
    [selectedObjects]
  );

  const canBoolean = useMemo(
    () =>
      selectedObjects.length === 2 &&
      selectedObjects[0].is3D &&
      selectedObjects[1].is3D,
    [selectedObjects]
  );

  const canFillet = useMemo(
    () =>
      selectedObjects.length === 1 &&
      (selectedObjects[0].kind === 'box' ||
        selectedObjects[0].kind === 'cylinder' ||
        selectedObjects[0].kind === 'extrusion'),
    [selectedObjects]
  );

  const handleSelectObject = useCallback((id: string | null, multi: boolean) => {
    if (!id) {
      setSelectedIds([]);
      return;
    }
    if (multi) {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    } else {
      setSelectedIds([id]);
    }
  }, []);

  const handleAddPrimitive = useCallback(
    (
      kind: 'box' | 'cylinder' | 'sphere' | 'cone' | 'torus',
      customParams?: Partial<CadObject['params']>
    ) => {
      const layer = layers.find((l) => l.id === activeLayerId) ?? layers[0];
      const preset = layer?.materialPreset ?? 'steel';
      const defaultColor = MATERIAL_PRESETS[preset].defaultColor;

      const labelMap = {
        box: 'Box',
        cylinder: 'Cylinder',
        sphere: 'Sphere',
        cone: 'Cone',
        torus: 'Torus',
      };

      let defaultParams: CadObject['params'] = {};
      let yPos = 1;

      if (kind === 'box') {
        const h = customParams?.height ?? 2;
        defaultParams = { width: 2, height: h, depth: 2, ...customParams };
        yPos = h / 2;
      } else if (kind === 'cylinder') {
        const h = customParams?.height ?? 2;
        defaultParams = {
          radiusTop: customParams?.radius ?? 0.9,
          radiusBottom: customParams?.radius ?? 0.9,
          height: h,
          ...customParams,
        };
        yPos = h / 2;
      } else if (kind === 'sphere') {
        const r = customParams?.radius ?? 1;
        defaultParams = { radius: r, ...customParams };
        yPos = r;
      } else if (kind === 'cone') {
        const h = customParams?.height ?? 2;
        defaultParams = { radius: 1, height: h, ...customParams };
        yPos = h / 2;
      } else if (kind === 'torus') {
        defaultParams = { radius: 1.2, tube: 0.32, ...customParams };
        yPos = 0.35;
      }

      const id = uid(kind);
      const offset = (objects.filter((o) => o.is3D).length % 5) * 0.6 - 1.2;

      const newObj: CadObject = {
        id,
        name: `${labelMap[kind]} ${objects.filter((o) => o.kind === kind).length + 1}`,
        kind,
        is3D: true,
        layerId: activeLayerId,
        visible: true,
        locked: false,
        color: defaultColor,
        materialPreset: preset,
        position: { x: Number(offset.toFixed(2)), y: yPos, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        params: defaultParams,
      };

      commitObjects((prev) => [...prev, newObj]);
      setSelectedIds([id]);
      setToolMode('select');
      pushLog(`Created 3D ${labelMap[kind]} (${id}).`);
    },
    [activeLayerId, commitObjects, layers, objects, pushLog]
  );

  const handleAddPrefab = useCallback(
    (prefabKind: CadPrefabKind) => {
      const info = getPrefabCatalogItem(prefabKind);
      const count = objects.filter((o) => o.params.prefabKind === prefabKind).length + 1;
      const prefabCount = objects.filter((o) => o.kind === 'prefab').length;
      const ringOffset = (prefabCount % 6) * 0.9 - 2.2;
      const zOffset = Math.floor(prefabCount / 6) * 0.9;
      const id = uid(prefabKind);

      const newObj: CadObject = {
        id,
        name: count > 1 ? `${info.label} ${count}` : info.label,
        kind: 'prefab',
        is3D: true,
        layerId: activeLayerId,
        visible: true,
        locked: false,
        color: MATERIAL_PRESETS[info.defaultMaterial].defaultColor,
        materialPreset: info.defaultMaterial,
        position: { x: Number(ringOffset.toFixed(2)), y: 0, z: Number(zOffset.toFixed(2)) },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        params: { prefabKind },
      };

      commitObjects((prev) => [...prev, newObj]);
      setSelectedIds([id]);
      setToolMode('select');
      if (viewMode === '2d') setViewMode('3d');
      pushLog(`Placed ${info.label} (${id}).`);
    },
    [activeLayerId, commitObjects, objects, pushLog, viewMode]
  );

  const handleAddBimObject = useCallback(
    (
      kind: CadObjectKind,
      customParams?: Partial<CadObject['params']>,
      customPos?: { x: number; y: number; z: number },
      customName?: string,
      mfrSku?: string
    ) => {
      const info = getBimCatalogItem(kind);
      const level = levels.find((l) => l.id === activeLevelId) ?? levels[1] ?? levels[0];
      const levelElev = level?.elevation ?? 0;
      const preset = info?.defaultMaterial ?? 'concrete';

      let defaultParams: CadObject['params'] = {};
      let defaultY = levelElev;

      if (kind === 'bim_wall') {
        defaultParams = { width: 5, height: 3, thickness: 0.2 };
      } else if (kind === 'bim_door') {
        defaultParams = { width: 0.9, height: 2.1, thickness: 0.22 };
      } else if (kind === 'bim_window') {
        defaultParams = { width: 1.5, height: 1.2, thickness: 0.22 };
        defaultY = levelElev + 0.9;
      } else if (kind === 'bim_slab') {
        defaultParams = { width: 8, height: 0.22, depth: 6 };
      } else if (kind === 'bim_roof') {
        defaultParams = { width: 8.6, depth: 6.6, pitchDeg: 22 };
      } else if (kind === 'bim_stair') {
        defaultParams = { width: 1.2, height: 3.0, depth: 3.6, risers: 14 };
      } else if (kind === 'bim_railing') {
        defaultParams = { span: 4.0, height: 1.1 };
      } else if (kind === 'bim_curtain_wall') {
        defaultParams = { width: 6.0, height: 3.2, panels: 5 };
      } else if (kind === 'mep_pipe') {
        defaultParams = { span: 5.5, radius: 0.08, mepSystem: 'water' };
        defaultY = levelElev + 2.4;
      } else if (kind === 'mep_duct') {
        defaultParams = { span: 6.0, width: 0.5, height: 0.35, mepSystem: 'hvac' };
        defaultY = levelElev + 2.65;
      } else if (kind === 'mep_conduit') {
        defaultParams = { span: 5.0, radius: 0.04, mepSystem: 'electrical' };
        defaultY = levelElev + 2.55;
      } else if (kind === 'struct_footing') {
        defaultParams = { width: 1.6, height: 0.45, depth: 1.6, rebarBarDia: 12 };
        defaultY = -0.9;
      } else if (kind === 'struct_column') {
        defaultParams = { width: 0.35, height: 3.0, depth: 0.35, rebarBarDia: 16 };
      } else if (kind === 'struct_beam') {
        defaultParams = {
          span: 5.5,
          width: 0.3,
          height: 0.5,
          rebarBarDia: 16,
          deadLoadKnM: 14,
          liveLoadKnM: 8,
        };
        defaultY = levelElev + 2.7;
      } else if (kind === 'struct_ibeam') {
        defaultParams = {
          span: 6.0,
          height: 0.3,
          depth: 0.16,
          deadLoadKnM: 10,
          liveLoadKnM: 6,
        };
        defaultY = levelElev + 2.8;
      } else if (kind === 'struct_truss') {
        defaultParams = { span: 8.0, height: 1.4, depth: 0.2 };
        defaultY = levelElev + 3.0;
      } else if (kind === 'struct_gusset') {
        defaultParams = { width: 0.5, height: 0.45, thickness: 0.02, boltCount: 6 };
        defaultY = levelElev + 2.8;
      } else if (kind === 'site_terrain') {
        defaultParams = { terrainGrid: createDefaultTerrainGrid(24, 12) };
        defaultY = 0;
      } else if (kind === 'site_boundary') {
        defaultParams = {
          points: [
            { x: -10, z: -8 },
            { x: 10, z: -8 },
            { x: 10, z: 8 },
            { x: -10, z: 8 },
          ],
          closed: true,
        };
        defaultY = 0;
      } else if (kind === 'site_drainage') {
        defaultParams = { span: 8.0 };
        defaultY = 0;
      } else if (kind === 'site_septic') {
        defaultParams = { width: 2.8, height: 1.6, depth: 1.8 };
        defaultY = -0.8;
      } else if (kind === 'furn_sofa') {
        defaultParams = { width: 2.3, height: 0.85, depth: 0.95 };
      } else if (kind === 'furn_bed') {
        defaultParams = { width: 1.9, height: 1.0, depth: 2.1 };
      } else if (kind === 'furn_kitchen') {
        defaultParams = { width: 3.0, height: 0.9, depth: 0.7 };
      } else if (kind === 'furn_bath') {
        defaultParams = { width: 1.7, height: 0.85, depth: 0.8 };
      } else if (kind === 'furn_dining') {
        defaultParams = { width: 1.8, height: 0.76, depth: 1.0 };
      } else if (kind === 'furn_car') {
        defaultParams = { width: 4.5, height: 1.48, depth: 1.9 };
      } else if (kind === 'spatial_5d') {
        defaultParams = {
          spatial5d: {
            ...DEFAULT_SPATIAL_5D_PARAMS,
            rotations: { ...DEFAULT_SPATIAL_5D_PARAMS.rotations },
          },
        };
        defaultY = 2.4;
      }

      const id = uid(kind);
      const count = objectsRef.current.filter((o) => o.kind === kind).length + 1;
      const spread = (count - 1) * 0.6;
      const pos = customPos ?? {
        x:
          kind === 'site_terrain' || kind === 'site_boundary' || kind === 'spatial_5d'
            ? 0
            : Number((spread % 4).toFixed(2)),
        y: defaultY,
        z: 0,
      };

      const newObj: CadObject = {
        id,
        name: customName || (info ? `${info.label} ${count}` : `${kind} ${count}`),
        kind,
        is3D: true,
        layerId: activeLayerId,
        levelId:
          kind.startsWith('site_') || kind === 'struct_footing' || kind === 'spatial_5d'
            ? undefined
            : activeLevelId,
        constructionWeek: info?.defaultWeek ?? 4,
        mfrSku,
        visible: true,
        locked: false,
        color: MATERIAL_PRESETS[preset].defaultColor,
        materialPreset: preset,
        position: pos,
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        params: { ...defaultParams, ...customParams },
      };

      commitObjects((prev) => [...prev, newObj]);
      setSelectedIds([id]);
      setToolMode('select');
      if (viewMode === '2d') setViewMode('3d');
      pushLog(`Placed ${newObj.name} (${id}).`);
    },
    [activeLayerId, activeLevelId, commitObjects, levels, pushLog, viewMode]
  );

  const handleAddBatchObjects = useCallback(
    (items: Omit<CadObject, 'id'>[]) => {
      if (items.length === 0) return;
      const built: CadObject[] = items.map((item) => ({
        ...item,
        id: uid(item.kind),
      }));
      commitObjects((prev) => [...prev, ...built]);
      setSelectedIds([built[built.length - 1].id]);
      if (viewMode === '2d') setViewMode('3d');
      pushLog(`Generated ${built.length} parametric assembly component(s).`);
    },
    [commitObjects, pushLog, viewMode]
  );

  const handleUpdateTerrainTarget = useCallback(
    (targetElev: number) => {
      const hasTerrain = objectsRef.current.some((o) => o.kind === 'site_terrain');
      if (!hasTerrain) {
        handleAddBimObject('site_terrain', {
          terrainGrid: { ...createDefaultTerrainGrid(24, 12), targetElevation: targetElev },
        });
        return;
      }
      commitObjects((prev) =>
        prev.map((o) =>
          o.kind === 'site_terrain' && o.params.terrainGrid
            ? {
                ...o,
                params: {
                  ...o.params,
                  terrainGrid: {
                    ...o.params.terrainGrid,
                    targetElevation: targetElev,
                  },
                },
              }
            : o
        )
      );
      pushLog(`Updated site grading FFL datum to ${targetElev >= 0 ? '+' : ''}${targetElev.toFixed(2)} m.`);
    },
    [commitObjects, handleAddBimObject, pushLog]
  );

  const handleExtrudeSelected = useCallback(
    (depthOverride?: number) => {
      const target = selectedObjects[0];
      if (!target || !isExtrudable2D(target)) {
        pushLog('Select a closed 2D shape (Rect, Circle, Polygon, or closed Polyline) to extrude.', 'error');
        return;
      }
      const pts = extract2DShapePoints(target);
      if (pts.length < 3) return;

      const layer = layers.find((l) => l.id === activeLayerId) ?? layers[0];
      const preset = layer?.materialPreset ?? 'aluminum';
      const depth = depthOverride ?? 1.5;
      const newId = uid('ext');

      const extruded: CadObject = {
        id: newId,
        name: `${target.name} Extrusion`,
        kind: 'extrusion',
        is3D: true,
        layerId: activeLayerId,
        visible: true,
        locked: false,
        color: MATERIAL_PRESETS[preset].defaultColor,
        materialPreset: preset,
        position: {
          x: target.position.x,
          y: 0,
          z: target.position.z,
        },
        rotation: { ...target.rotation },
        scale: { ...target.scale },
        params: {
          points: pts,
          extrudeDepth: depth,
        },
      };

      commitObjects((prev) => [...prev, extruded]);
      setSelectedIds([newId]);
      if (viewMode === '2d') setViewMode('3d');
      pushLog(`Extruded "${target.name}" by ${depth.toFixed(2)} m.`);
    },
    [activeLayerId, commitObjects, layers, pushLog, selectedObjects, viewMode]
  );

  const handleBooleanOp = useCallback(
    (op: 'union' | 'subtract') => {
      if (selectedObjects.length !== 2 || !selectedObjects[0].is3D || !selectedObjects[1].is3D) {
        pushLog('Select exactly 2 3D solids (Shift+Click in Outliner) for Boolean operations.', 'error');
        return;
      }
      const [objA, objB] = selectedObjects;
      try {
        const res = performBooleanOp(objA, objB, op);
        const newId = uid('csg');
        const csgObj: CadObject = {
          id: newId,
          name: `${op === 'union' ? 'Union' : 'Subtract'} (${objA.name})`,
          kind: 'csg',
          is3D: true,
          layerId: objA.layerId,
          visible: true,
          locked: false,
          color: objA.color,
          materialPreset: objA.materialPreset ?? 'steel',
          position: res.position,
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          params: {
            csgData: res.csgData,
            csgOp: op,
          },
        };
        commitObjects((prev) => [
          ...prev.filter((o) => o.id !== objA.id && o.id !== objB.id),
          csgObj,
        ]);
        setSelectedIds([newId]);
        pushLog(`Boolean ${op.toUpperCase()} completed.`);
      } catch (err) {
        pushLog(
          `Boolean ${op} failed: ${err instanceof Error ? err.message : 'invalid mesh overlap'}`,
          'error'
        );
      }
    },
    [commitObjects, pushLog, selectedObjects]
  );

  const handleApplyEdgeOp = useCallback(
    (op: 'fillet' | 'chamfer', amount = 0.12) => {
      const target = selectedObjects[0];
      if (!target) return;
      if (
        target.kind !== 'box' &&
        target.kind !== 'cylinder' &&
        target.kind !== 'extrusion'
      ) {
        pushLog('Fillet/Chamfer applies to Box, Cylinder, and Extrusion solids.', 'error');
        return;
      }
      commitObjects((prev) =>
        prev.map((o) =>
          o.id === target.id
            ? {
                ...o,
                params: {
                  ...o.params,
                  fillet: op === 'fillet' ? amount : 0,
                  chamfer: op === 'chamfer' ? amount : 0,
                },
              }
            : o
        )
      );
      pushLog(`Applied ${op} (${amount.toFixed(2)} m) to "${target.name}".`);
    },
    [commitObjects, pushLog, selectedObjects]
  );

  const handleUpdateObject = useCallback(
    (id: string, patch: Partial<CadObject>) => {
      commitObjects((prev) =>
        prev.map((o) => (o.id === id ? { ...o, ...patch } : o))
      );
    },
    [commitObjects]
  );

  const handleTransformCommit = useCallback(
    (
      id: string,
      pos: { x: number; y: number; z: number },
      rot: { x: number; y: number; z: number },
      scale: { x: number; y: number; z: number }
    ) => {
      commitObjects((prev) =>
        prev.map((o) =>
          o.id === id ? { ...o, position: pos, rotation: rot, scale } : o
        )
      );
    },
    [commitObjects]
  );

  const handleDeleteIds = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      commitObjects((prev) => prev.filter((o) => !ids.includes(o.id)));
      setSelectedIds([]);
      pushLog(`Deleted ${ids.length} object(s).`);
    },
    [commitObjects, pushLog]
  );

  const handleDuplicateObject = useCallback(
    (id: string) => {
      const src = objects.find((o) => o.id === id);
      if (!src) return;
      const copyId = uid(src.kind);
      const clone: CadObject = {
        ...JSON.parse(JSON.stringify(src)),
        id: copyId,
        name: `${src.name} Copy`,
        position: {
          x: src.position.x + 1,
          y: src.position.y,
          z: src.position.z + 1,
        },
      };
      commitObjects((prev) => [...prev, clone]);
      setSelectedIds([copyId]);
      pushLog(`Duplicated "${src.name}".`);
    },
    [commitObjects, objects, pushLog]
  );

  const handleCreate2DObject = useCallback(
    (obj: Omit<CadObject, 'id'>) => {
      const id = uid(obj.kind);
      commitObjects((prev) => [...prev, { ...obj, id }]);
      setSelectedIds([id]);
      pushLog(`Created 2D ${obj.kind} (${id}).`);
    },
    [commitObjects, pushLog]
  );

  const handleToggleHatch = useCallback(
    (id: string) => {
      const target = objects.find((o) => o.id === id);
      if (!target || target.is3D) return;
      commitObjects((prev) =>
        prev.map((o) =>
          o.id === id
            ? { ...o, params: { ...o.params, hatched: !o.params.hatched } }
            : o
        )
      );
      pushLog(`Toggled hatch fill on "${target.name}".`);
    },
    [commitObjects, objects, pushLog]
  );

  const handleCreateRadialDim = useCallback(
    (circleObj: CadObject) => {
      const c = circleObj.params.points?.[0] ?? { x: 0, z: 0 };
      const r = circleObj.params.radius ?? 1;
      const id = uid('dim_rad');
      const dimObj: CadObject = {
        id,
        name: `Radial Dim R${r.toFixed(2)}`,
        kind: 'dimension_radial',
        is3D: false,
        layerId: activeLayerId,
        visible: true,
        locked: false,
        color: '#38bdf8',
        position: { ...circleObj.position },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        params: {
          points: [c],
          radius: r,
        },
      };
      commitObjects((prev) => [...prev, dimObj]);
      setSelectedIds([id]);
      pushLog(`Added radial dimension R ${r.toFixed(2)} m.`);
    },
    [activeLayerId, commitObjects, pushLog]
  );

  const handleOffsetEntity = useCallback(
    (id: string) => {
      const target = objectsRef.current.find((o) => o.id === id);
      if (!target) return;
      const offsetObj = createOffset2DObject(target, 0.5);
      if (!offsetObj) {
        pushLog('Offset applies to 2D Line, Circle, Arc, Rectangle, Polygon, or Polyline.', 'error');
        return;
      }
      commitObjects((prev) => [...prev, offsetObj]);
      setSelectedIds([offsetObj.id]);
      pushLog(`Offset "${target.name}" by +0.50 m.`);
    },
    [commitObjects, pushLog]
  );

  const handleTrimLineEntity = useCallback(
    (id: string, clickPt: Vec2) => {
      const target = objectsRef.current.find((o) => o.id === id);
      if (!target) return;
      const trimmed = trimLineWithPoint(target, clickPt);
      if (!trimmed) {
        pushLog('Trim requires clicking on a 2D Line entity.', 'error');
        return;
      }
      commitObjects((prev) => prev.map((o) => (o.id === id ? trimmed : o)));
      pushLog(`Trimmed "${target.name}" at click point.`);
    },
    [commitObjects, pushLog]
  );

  const handleExtendLineEntity = useCallback(
    (id: string, clickPt: Vec2) => {
      const target = objectsRef.current.find((o) => o.id === id);
      if (!target) return;
      const extended = extendLineEntity(target, clickPt, objectsRef.current);
      if (!extended) {
        pushLog('Extend requires clicking on a 2D Line entity.', 'error');
        return;
      }
      commitObjects((prev) => prev.map((o) => (o.id === id ? extended : o)));
      pushLog(`Extended "${target.name}" toward boundary.`);
    },
    [commitObjects, pushLog]
  );

  const handleDropCatalogItem = useCallback(
    (category: 'bim' | 'prefab', kind: string, pt: Vec2) => {
      if (category === 'bim') {
        handleAddBimObject(kind as CadObjectKind, undefined, {
          x: pt.x,
          y: kind === 'spatial_5d' ? 2.4 : kind === 'site_septic' ? -0.8 : activeLevelElevation,
          z: pt.z,
        });
      } else {
        const prefabKind = kind as CadPrefabKind;
        const info = getPrefabCatalogItem(prefabKind);
        const id = uid(prefabKind);
        const newObj: CadObject = {
          id,
          name: info.label,
          kind: 'prefab',
          is3D: true,
          layerId: activeLayerId,
          levelId: activeLevelId,
          visible: true,
          locked: false,
          color: MATERIAL_PRESETS[info.defaultMaterial].defaultColor,
          materialPreset: info.defaultMaterial,
          position: { x: pt.x, y: 0, z: pt.z },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          params: { prefabKind },
        };
        commitObjects((prev) => [...prev, newObj]);
        setSelectedIds([id]);
        if (viewMode === '2d') setViewMode('3d');
        pushLog(`Dropped ${info.label} at (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)}).`);
      }
    },
    [activeLayerId, activeLevelElevation, activeLevelId, commitObjects, handleAddBimObject, pushLog, viewMode]
  );

  const handleLoadTemplate = useCallback(
    (templateId: BuildingTemplateId, replaceScene: boolean) => {
      const items = buildArchitecturalTemplate(templateId, activeLayerId);
      const built: CadObject[] = items.map((item) => ({
        ...item,
        id: uid(item.kind),
      }));
      commitObjects((prev) => (replaceScene ? built : [...prev, ...built]));
      if (built[0]) setSelectedIds([built[0].id]);
      if (viewMode === '2d') setViewMode('3d');
      const meta = BUILDING_TEMPLATES.find((t) => t.id === templateId);
      if (replaceScene && meta) {
        setTitleBlock((prev) => ({ ...prev, projectTitle: meta.name }));
      }
      setStudioOpen(false);
      window.setTimeout(() => viewportRef.current?.zoomFit(), 80);
      pushLog(`Loaded architectural template "${meta?.name || templateId}" (${built.length} components).`);
    },
    [activeLayerId, commitObjects, pushLog, viewMode]
  );

  const handleMirrorEntity = useCallback(
    (id: string) => {
      const target = objectsRef.current.find((o) => o.id === id);
      if (!target) return;
      const mirrored = createMirroredObject(target, 'x');
      commitObjects((prev) => [...prev, mirrored]);
      setSelectedIds([mirrored.id]);
      pushLog(`Mirrored "${target.name}" across X=0 plane.`);
    },
    [commitObjects, pushLog]
  );

  const handleArrayEntity = useCallback(
    (id: string) => {
      const target = objectsRef.current.find((o) => o.id === id);
      if (!target) return;
      const clones = createRectangularArrayObjects(target, 3, 2, 2.5, 2.5);
      commitObjects((prev) => [...prev, ...clones]);
      pushLog(`Created 3×2 rectangular array (${clones.length} new instances) from "${target.name}".`);
    },
    [commitObjects, pushLog]
  );

  const handleExportDXF = useCallback(() => {
    runOrPromptUnlock('AutoCAD .DXF', () => {
      try {
        exportSceneToDXF(objectsRef.current, layers);
        pushLog('Exported AutoCAD ASCII .DXF drawing.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'DXF export failed.', 'error');
      }
    });
  }, [layers, pushLog, runOrPromptUnlock]);

  const handleExportSTEP = useCallback(() => {
    runOrPromptUnlock('3D Solid .STEP', () => {
      try {
        exportSceneToSTEP(objectsRef.current, layers, titleBlock.projectTitle);
        pushLog('Exported ISO-10303-21 .STEP CAD model.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'STEP export failed.', 'error');
      }
    });
  }, [layers, pushLog, runOrPromptUnlock, titleBlock.projectTitle]);

  const handleExportSTL = useCallback(() => {
    runOrPromptUnlock('3D Mesh .STL', () => {
      try {
        exportSceneToSTL(objectsRef.current, layers);
        pushLog('Exported 3D scene as .STL.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'STL export failed.', 'error');
      }
    });
  }, [layers, pushLog, runOrPromptUnlock]);

  const handleExportOBJ = useCallback(() => {
    runOrPromptUnlock('3D Geometry .OBJ', () => {
      try {
        exportSceneToOBJ(objectsRef.current, layers);
        pushLog('Exported 3D scene as .OBJ.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'OBJ export failed.', 'error');
      }
    });
  }, [layers, pushLog, runOrPromptUnlock]);

  const handleExportSVG = useCallback(() => {
    runOrPromptUnlock('2D Vector .SVG', () => {
      try {
        export2DToSVG(objectsRef.current, layers);
        pushLog('Exported 2D drawings as .SVG.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'SVG export failed.', 'error');
      }
    });
  }, [layers, pushLog, runOrPromptUnlock]);

  const handleExportPNG = useCallback(() => {
    runOrPromptUnlock('Viewport Snapshot .PNG', () => {
      viewportRef.current?.capturePNG();
      pushLog('Captured viewport .PNG snapshot.');
    });
  }, [pushLog, runOrPromptUnlock]);

  const handleExportIFC = useCallback(() => {
    runOrPromptUnlock('BIM Model .IFC', () => {
      try {
        exportSceneToIFC(objectsRef.current, levels, titleBlock);
        pushLog('Exported BIM IFC2X3 STEP (.IFC) model.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'IFC export failed.', 'error');
      }
    });
  }, [levels, pushLog, runOrPromptUnlock, titleBlock]);

  const handleExportGLB = useCallback(() => {
    runOrPromptUnlock('3D Binary .GLB', () => {
      try {
        exportSceneToGLTF(objectsRef.current, layers, true);
        pushLog('Exported binary 3D glTF (.GLB) model.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'GLB export failed.', 'error');
      }
    });
  }, [layers, pushLog, runOrPromptUnlock]);

  const handleExportCncCSV = useCallback(() => {
    runOrPromptUnlock('CNC Cut-List .CSV', () => {
      try {
        exportCncCSV(objectsRef.current);
        pushLog('Exported CNC Cut-List & Drill Coordinates .CSV.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'CNC CSV export failed.', 'error');
      }
    });
  }, [pushLog, runOrPromptUnlock]);

  const handleExportTotalStation = useCallback(() => {
    runOrPromptUnlock('Total Station .CSV', () => {
      try {
        exportTotalStationCSV(objectsRef.current, gpsOrigin);
        pushLog('Exported Total Station Survey Stakeout .CSV.');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'Total Station export failed.', 'error');
      }
    });
  }, [gpsOrigin, pushLog, runOrPromptUnlock]);

  const handleExportBlueprintPDF = useCallback(() => {
    runOrPromptUnlock('Blueprint .PDF', () => {
      try {
        const snap = viewportRef.current?.getSnapshotDataURL() ?? null;
        exportBlueprintPDF(objectsRef.current, layers, titleBlock, snap);
        pushLog(`Generated ${titleBlock.paperSize} Regulatory Blueprint .PDF (with Engineer Stamp Appendix).`);
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'PDF export failed.', 'error');
      }
    });
  }, [layers, pushLog, runOrPromptUnlock, titleBlock]);

  const handleExportClientQuotePDF = useCallback(() => {
    runOrPromptUnlock('5D Client Quote .PDF', () => {
      try {
        exportClientQuotePDF(objectsRef.current, titleBlock, boqRates);
        pushLog('Exported 5D Client Construction Quotation & BOQ (.PDF).');
      } catch (e) {
        pushLog(e instanceof Error ? e.message : 'Client quote export failed.', 'error');
      }
    });
  }, [boqRates, pushLog, runOrPromptUnlock, titleBlock]);

  const handleSaveNamedProject = useCallback(
    (name: string) => {
      const now = new Date().toISOString();
      const rec: SavedProjectRecord = {
        id: uid('proj'),
        name: name.trim() || titleBlock.projectTitle || 'Untitled Project',
        updatedAt: now,
        data: {
          format: 'helixcad-project-v1',
          savedAt: now,
          activeLayerId,
          objects: JSON.parse(JSON.stringify(objectsRef.current)),
          layers: JSON.parse(JSON.stringify(layers)),
          levels: JSON.parse(JSON.stringify(levels)),
          titleBlock: { ...titleBlock },
          boqRates: { ...boqRates },
        },
      };
      setSavedProjects((prev) => [rec, ...prev.slice(0, 29)]);
      pushLog(`Saved project "${rec.name}" to My Projects.`);
    },
    [activeLayerId, boqRates, layers, levels, pushLog, titleBlock]
  );

  const handleLoadSavedProject = useCallback(
    (id: string) => {
      const rec = savedProjects.find((p) => p.id === id);
      if (!rec) return;
      setLayers(rec.data.layers);
      setActiveLayerId(rec.data.activeLayerId || rec.data.layers[0]?.id || activeLayerId);
      if (rec.data.levels) setLevels(rec.data.levels);
      if (rec.data.titleBlock) setTitleBlock(rec.data.titleBlock);
      if (rec.data.boqRates) setBoqRates(rec.data.boqRates);
      commitObjects(() => rec.data.objects);
      setSelectedIds(rec.data.objects[0] ? [rec.data.objects[0].id] : []);
      if (unlockedPlan === 'single') {
        setUnlocked(false);
        setUnlockedPlan('none');
      }
      setStudioOpen(false);
      window.setTimeout(() => viewportRef.current?.zoomFit(), 60);
      pushLog(`Loaded saved project "${rec.name}".`);
    },
    [activeLayerId, commitObjects, pushLog, savedProjects, unlockedPlan]
  );

  const handleRenameSavedProject = useCallback(
    (id: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      setSavedProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, name: clean, updatedAt: new Date().toISOString() } : p))
      );
      pushLog(`Renamed saved project to "${clean}".`);
    },
    [pushLog]
  );

  const handleDuplicateSavedProject = useCallback(
    (id: string) => {
      const src = savedProjects.find((p) => p.id === id);
      if (!src) return;
      const dup: SavedProjectRecord = {
        ...JSON.parse(JSON.stringify(src)),
        id: uid('proj'),
        name: `${src.name} Copy`,
        updatedAt: new Date().toISOString(),
      };
      setSavedProjects((prev) => [dup, ...prev]);
      pushLog(`Duplicated project "${src.name}".`);
    },
    [pushLog, savedProjects]
  );

  const handleDeleteSavedProject = useCallback(
    (id: string) => {
      setSavedProjects((prev) => prev.filter((p) => p.id !== id));
      pushLog('Deleted saved project.');
    },
    [pushLog]
  );

  const handleCopyShareLink = useCallback(() => {
    try {
      const payload = {
        title: titleBlock.projectTitle,
        activeLayerId,
        layers,
        levels,
        objects: objectsRef.current.slice(0, 120),
      };
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
      const shareUrl = `${window.location.origin}${window.location.pathname}#project=${encoded}`;
      window.history.replaceState(null, '', `#project=${encoded}`);
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
      pushLog('Copied live teamwork share URL to clipboard.', 'info');
    } catch (e) {
      pushLog(e instanceof Error ? e.message : 'Unable to encode share link.', 'error');
    }
  }, [activeLayerId, layers, levels, pushLog, titleBlock.projectTitle]);

  // 4D Keyframe, Explode & Physics Handlers
  const handleRecordKeyframe = useCallback(
    (targetId?: string) => {
      const id = targetId ?? selectedIds[0];
      const target = objectsRef.current.find((o) => o.id === id);
      if (!target || !target.is3D) {
        pushLog('Select a 3D object to record a 4D keyframe.', 'error');
        return;
      }
      const t = Number(timelineTime.toFixed(1));
      const newKf: Keyframe4D = {
        time: t,
        position: { ...target.position },
        rotation: { ...target.rotation },
        scale: { ...target.scale },
      };
      commitObjects((prev) =>
        prev.map((o) => {
          if (o.id !== target.id) return o;
          const existing = (o.keyframes ?? []).filter((k) => Math.abs(k.time - t) >= 0.05);
          const merged = [...existing, newKf].sort((a, b) => a.time - b.time);
          return { ...o, keyframes: merged };
        })
      );
      pushLog(`Recorded 4D keyframe on "${target.name}" at ${t.toFixed(1)}s.`);
    },
    [commitObjects, pushLog, selectedIds, timelineTime]
  );

  const handleDeleteKeyframe = useCallback(
    (id: string, time: number) => {
      commitObjects((prev) =>
        prev.map((o) => {
          if (o.id !== id || !o.keyframes) return o;
          return {
            ...o,
            keyframes: o.keyframes.filter((k) => Math.abs(k.time - time) >= 0.01),
          };
        })
      );
      pushLog(`Removed keyframe at ${time.toFixed(1)}s.`);
    },
    [commitObjects, pushLog]
  );

  const handleAutoExplodeAnimate = useCallback(() => {
    const solids = objectsRef.current.filter((o) => o.is3D);
    if (solids.length === 0) {
      pushLog('Add 3D objects to generate an exploded assembly animation.', 'error');
      return;
    }
    setPhysicsActive(false);
    setExplodeFactor(0);
    setTimelineTime(0);
    commitObjects((prev) => buildAutoExplodeKeyframes(prev));
    setIsPlaying4D(true);
    if (viewMode === '2d') setViewMode('3d');
    pushLog('Generated 4D Exploded Assembly & Reassemble sequence (0.0s–6.0s).');
  }, [commitObjects, pushLog, viewMode]);

  const handleStop4D = useCallback(() => {
    setIsPlaying4D(false);
    setTimelineTime(0);
  }, []);

  const handleResetPhysics = useCallback(() => {
    setPhysicsActive(false);
    setIsPlaying4D(false);
    setTimelineTime(0);
    setExplodeFactor(0);
    requestAnimationFrame(() => viewportRef.current?.resetPhysics());
    pushLog('Reset 4D physics & transforms back to CAD coordinates.');
  }, [pushLog]);

  const handleTimelineTick = useCallback((t: number, stopPlayback?: boolean) => {
    setTimelineTime(t);
    if (stopPlayback) setIsPlaying4D(false);
  }, []);

  // AutoCAD Command Line Parser
  const handleCommand = useCallback(
    (rawCmd: string) => {
      pushLog(`> ${rawCmd}`, 'input');
      const parts = rawCmd.trim().split(/\s+/);
      const cmd = parts[0].toUpperCase();
      const args = parts.slice(1);

      switch (cmd) {
        case 'HELP':
          pushLog(
            'Commands: 360 | PANO | WALK | ORBIT | ULTRA | STUDIO | OUTDOOR | SHOWROOM | BOX [w h d] | SPHERE [r] | CYLINDER [r h] | CONE [r h] | TORUS [r tube] | PREFAB [kind] | BRICK | ROOF | DOOR | WINDOW | SOLAR | POOL | TREE | GRASS | LINE | CIRCLE | RECT | EXTRUDE [h] | UNION | SUBTRACT | FILLET [r] | CHAMFER [d] | MOVE [dx dy dz] | ROTATE [ax ay az] | SCALE [sx sy sz] | DELETE | GRID [on|off] | ZOOM [fit|2d|3d] | CLEAR',
            'info'
          );
          break;
        case 'CLEAR':
          setLogs([]);
          break;
        case 'BOX': {
          const w = parseFloat(args[0]) || 2;
          const h = parseFloat(args[1]) || 2;
          const d = parseFloat(args[2]) || 2;
          handleAddPrimitive('box', { width: w, height: h, depth: d });
          break;
        }
        case 'SPHERE': {
          const r = parseFloat(args[0]) || 1;
          handleAddPrimitive('sphere', { radius: r });
          break;
        }
        case 'CYLINDER': {
          const r = parseFloat(args[0]) || 0.9;
          const h = parseFloat(args[1]) || 2;
          handleAddPrimitive('cylinder', { radiusTop: r, radiusBottom: r, height: h });
          break;
        }
        case 'CONE': {
          const r = parseFloat(args[0]) || 1;
          const h = parseFloat(args[1]) || 2;
          handleAddPrimitive('cone', { radius: r, height: h });
          break;
        }
        case 'TORUS': {
          const r = parseFloat(args[0]) || 1.2;
          const tube = parseFloat(args[1]) || 0.32;
          handleAddPrimitive('torus', { radius: r, tube });
          break;
        }
        case 'LINE': {
          if (args.length >= 2 && args[0].includes(',') && args[1].includes(',')) {
            const [x1, z1] = args[0].split(',').map(Number);
            const [x2, z2] = args[1].split(',').map(Number);
            if ([x1, z1, x2, z2].every((n) => !Number.isNaN(n))) {
              handleCreate2DObject({
                name: 'Line',
                kind: 'line',
                is3D: false,
                layerId: activeLayerId,
                visible: true,
                locked: false,
                color: '#06b6d4',
                position: { x: 0, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                params: { points: [{ x: x1, z: z1 }, { x: x2, z: z2 }] },
              });
              break;
            }
          }
          setToolMode('line');
          pushLog('2D Line tool active. Click start and end points in viewport.', 'info');
          break;
        }
        case 'CIRCLE': {
          if (args.length >= 2 && args[0].includes(',')) {
            const [cx, cz] = args[0].split(',').map(Number);
            const r = parseFloat(args[1]) || 1;
            if (!Number.isNaN(cx) && !Number.isNaN(cz)) {
              handleCreate2DObject({
                name: 'Circle',
                kind: 'circle',
                is3D: false,
                layerId: activeLayerId,
                visible: true,
                locked: false,
                color: '#06b6d4',
                position: { x: 0, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                params: { points: [{ x: cx, z: cz }], radius: r },
              });
              break;
            }
          }
          setToolMode('circle');
          pushLog('2D Circle tool active. Click center and radius.', 'info');
          break;
        }
        case 'RECT':
        case 'RECTANGLE':
          setToolMode('rectangle');
          pushLog('2D Rectangle tool active.', 'info');
          break;
        case 'EXTRUDE': {
          const depth = parseFloat(args[0]) || 1.5;
          handleExtrudeSelected(depth);
          break;
        }
        case 'UNION':
          handleBooleanOp('union');
          break;
        case 'SUBTRACT':
          handleBooleanOp('subtract');
          break;
        case 'FILLET':
          handleApplyEdgeOp('fillet', parseFloat(args[0]) || 0.12);
          break;
        case 'CHAMFER':
          handleApplyEdgeOp('chamfer', parseFloat(args[0]) || 0.12);
          break;
        case 'MOVE': {
          if (args.length >= 3 && selectedIds.length > 0) {
            const dx = parseFloat(args[0]) || 0;
            const dy = parseFloat(args[1]) || 0;
            const dz = parseFloat(args[2]) || 0;
            commitObjects((prev) =>
              prev.map((o) =>
                selectedIds.includes(o.id)
                  ? {
                      ...o,
                      position: {
                        x: o.position.x + dx,
                        y: o.position.y + dy,
                        z: o.position.z + dz,
                      },
                    }
                  : o
              )
            );
            pushLog(`Moved selected object(s) by (${dx}, ${dy}, ${dz}).`);
          } else {
            setToolMode('select');
            setTransformMode('translate');
            pushLog('Move gizmo active (W).', 'info');
          }
          break;
        }
        case 'ROTATE': {
          if (args.length >= 3 && selectedIds.length > 0) {
            const ax = ((parseFloat(args[0]) || 0) * Math.PI) / 180;
            const ay = ((parseFloat(args[1]) || 0) * Math.PI) / 180;
            const az = ((parseFloat(args[2]) || 0) * Math.PI) / 180;
            commitObjects((prev) =>
              prev.map((o) =>
                selectedIds.includes(o.id)
                  ? {
                      ...o,
                      rotation: {
                        x: o.rotation.x + ax,
                        y: o.rotation.y + ay,
                        z: o.rotation.z + az,
                      },
                    }
                  : o
              )
            );
            pushLog(`Rotated selected object(s).`);
          } else {
            setToolMode('select');
            setTransformMode('rotate');
            pushLog('Rotate gizmo active (E).', 'info');
          }
          break;
        }
        case 'SCALE': {
          if (args.length >= 1 && selectedIds.length > 0) {
            const sx = parseFloat(args[0]) || 1;
            const sy = parseFloat(args[1] ?? args[0]) || sx;
            const sz = parseFloat(args[2] ?? args[0]) || sx;
            commitObjects((prev) =>
              prev.map((o) =>
                selectedIds.includes(o.id)
                  ? { ...o, scale: { x: sx, y: sy, z: sz } }
                  : o
              )
            );
            pushLog(`Scaled selected object(s) to (${sx}, ${sy}, ${sz}).`);
          } else {
            setToolMode('select');
            setTransformMode('scale');
            pushLog('Scale gizmo active (R).', 'info');
          }
          break;
        }
        case 'DELETE':
        case 'ERASE':
          handleDeleteIds(selectedIds);
          break;
        case 'GRID': {
          const arg = args[0]?.toLowerCase();
          setSnapSettings((prev) => {
            const nextShow =
              arg === 'on' ? true : arg === 'off' ? false : !prev.showGrid;
            pushLog(`Grid ${nextShow ? 'enabled' : 'hidden'}.`);
            return { ...prev, showGrid: nextShow };
          });
          break;
        }
        case 'ZOOM': {
          const arg = args[0]?.toLowerCase();
          if (arg === '2d' || arg === 'top') {
            setViewMode('2d');
          } else if (arg === '3d' || arg === 'iso') {
            setViewMode('3d');
            viewportRef.current?.applyCameraPreset('iso');
          } else {
            viewportRef.current?.zoomFit();
          }
          pushLog('Viewport camera fitted.');
          break;
        }
        case 'PREFAB': {
          const req = (args[0] || '').toLowerCase();
          const match = PREFAB_CATALOG.find(
            (p) => p.kind === req || p.label.toLowerCase().includes(req)
          );
          if (match) {
            handleAddPrefab(match.kind);
          } else {
            pushLog(
              `Unknown prefab "${req}". Available: ${PREFAB_CATALOG.map((p) => p.kind).join(', ')}`,
              'error'
            );
          }
          break;
        }
        case 'BRICK':
          handleAddPrefab('brick_wall');
          break;
        case 'ROOF':
          handleAddPrefab('gable_roof');
          break;
        case 'DOOR':
          handleAddPrefab('entry_door');
          break;
        case 'WINDOW':
          handleAddPrefab('window_unit');
          break;
        case 'SOLAR':
          handleAddPrefab('solar_panel');
          break;
        case 'HVAC':
          handleAddPrefab('hvac_unit');
          break;
        case 'TANK':
          handleAddPrefab('water_tank');
          break;
        case 'POOL':
          handleAddPrefab('swimming_pool');
          break;
        case 'TREE':
          handleAddPrefab('tree_oak');
          break;
        case 'PINE':
          handleAddPrefab('tree_pine');
          break;
        case 'PALM':
          handleAddPrefab('tree_palm');
          break;
        case 'HEDGE':
          handleAddPrefab('hedge_bush');
          break;
        case 'GRASS':
          handleAddPrefab('grass_lawn');
          break;
        case 'POND':
          handleAddPrefab('garden_pond');
          break;
        case 'UNDO':
          handleUndo();
          break;
        case 'REDO':
          handleRedo();
          break;
        case 'OFFSET':
          if (selectedIds[0]) handleOffsetEntity(selectedIds[0]);
          else {
            setToolMode('offset');
            pushLog('Offset tool active: click a 2D shape.', 'info');
          }
          break;
        case 'TRIM':
          setToolMode('trim');
          pushLog('Trim tool active: click half of a 2D line.', 'info');
          break;
        case 'EXTEND':
          setToolMode('extend');
          pushLog('Extend tool active: click near end of a 2D line.', 'info');
          break;
        case 'MIRROR':
          if (selectedIds[0]) handleMirrorEntity(selectedIds[0]);
          else {
            setToolMode('mirror');
            pushLog('Mirror tool active: click an object.', 'info');
          }
          break;
        case 'ARRAY':
          if (selectedIds[0]) handleArrayEntity(selectedIds[0]);
          else {
            setToolMode('array');
            pushLog('Array tool active: click an object to pattern 3×2.', 'info');
          }
          break;
        case 'DXF':
          handleExportDXF();
          break;
        case 'STEP':
        case 'STP':
          handleExportSTEP();
          break;
        case 'STL':
          handleExportSTL();
          break;
        case 'OBJ':
          handleExportOBJ();
          break;
        case 'SVG':
          handleExportSVG();
          break;
        case 'PNG':
          handleExportPNG();
          break;
        case 'IFC':
          handleExportIFC();
          break;
        case 'GLB':
          handleExportGLB();
          break;
        case 'CNC':
          handleExportCncCSV();
          break;
        case 'SURVEY':
          handleExportTotalStation();
          break;
        case 'PDF':
          handleExportBlueprintPDF();
          break;
        case 'QUOTE':
          handleExportClientQuotePDF();
          break;
        case '5D':
        case 'TEMPLATES':
          setStudioTab('templates5d');
          setStudioOpen(true);
          break;
        case 'PROJECTS':
          setStudioTab('projects');
          setStudioOpen(true);
          break;
        case 'STUDIO':
        case 'BIM':
          setStudioTab('bim');
          setStudioOpen(true);
          break;
        case 'FEA':
          setStudioTab('fea');
          setStudioOpen(true);
          break;
        case 'BOQ':
          setStudioTab('boq');
          setStudioOpen(true);
          break;
        case 'CODE':
          setStudioTab('code');
          setStudioOpen(true);
          break;
        case '360':
        case 'GLOBE':
        case 'TURNTABLE':
          setViewMode('3d');
          setCameraNavMode('turntable360');
          pushLog('360° Globe Turntable active (horizontal & vertical gimbal-free orbit).', 'info');
          break;
        case 'PANO':
        case 'PANORAMA':
          setViewMode('3d');
          setCameraNavMode('panorama360');
          pushLog('360° Room Panorama active — drag to look around interior walls, windows & furniture.', 'info');
          break;
        case 'WALK':
          setViewMode('3d');
          setCameraNavMode('walk');
          pushLog('1.7m eye-level WASD walkthrough active.', 'info');
          break;
        case 'ORBIT':
          setViewMode('3d');
          setCameraNavMode('orbit');
          pushLog('3D Free Orbit navigation active.', 'info');
          break;
        case 'ULTRA':
        case 'STANDARD':
        case 'DRAFT':
          setRenderQuality(cmd.toLowerCase() as 'draft' | 'standard' | 'ultra');
          pushLog(`Render quality set to ${cmd}.`, 'info');
          break;
        case 'OUTDOOR':
        case 'SHOWROOM':
          setRenderMode('pbr');
          setViewMode('3d');
          setLightingEnv(cmd.toLowerCase() as 'outdoor' | 'showroom');
          pushLog(`Lighting environment set to ${cmd}.`, 'info');
          break;
        default:
          pushLog(`Unknown command "${cmd}". Type HELP for available commands.`, 'error');
      }
    },
    [
      activeLayerId,
      commitObjects,
      handleAddPrefab,
      handleAddPrimitive,
      handleApplyEdgeOp,
      handleArrayEntity,
      handleBooleanOp,
      handleCreate2DObject,
      handleDeleteIds,
      handleExportBlueprintPDF,
      handleExportClientQuotePDF,
      handleExportCncCSV,
      handleExportDXF,
      handleExportGLB,
      handleExportIFC,
      handleExportOBJ,
      handleExportPNG,
      handleExportSTEP,
      handleExportSTL,
      handleExportSVG,
      handleExportTotalStation,
      handleExtendLineEntity,
      handleExtrudeSelected,
      handleMirrorEntity,
      handleOffsetEntity,
      handleRedo,
      handleUndo,
      pushLog,
      selectedIds,
    ]
  );

  // Global CAD Keyboard Shortcuts (always active — drawing & modeling are free!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typing =
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT');
      if (typing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (toolMode === 'select' && selectedIds.length > 0) {
          e.preventDefault();
          handleDeleteIds(selectedIds);
        }
      } else if (e.key === 'w' || e.key === 'W') {
        setToolMode('select');
        setTransformMode('translate');
      } else if (e.key === 'e' || e.key === 'E') {
        setToolMode('select');
        setTransformMode('rotate');
      } else if (e.key === 'r' || e.key === 'R') {
        setToolMode('select');
        setTransformMode('scale');
      } else if (e.key === 'Escape') {
        setToolMode('select');
      } else if (e.key === 'F3') {
        e.preventDefault();
        setSnapSettings((s) => ({ ...s, objectSnap: !s.objectSnap }));
      } else if (e.key === 'F8') {
        e.preventDefault();
        setSnapSettings((s) => ({ ...s, ortho: !s.ortho }));
      } else if (e.key === 'F9') {
        e.preventDefault();
        setSnapSettings((s) => ({ ...s, gridSnap: !s.gridSnap }));
      } else if (e.key === 'F10') {
        e.preventDefault();
        setSnapSettings((s) => ({ ...s, polar: !s.polar }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteIds, handleRedo, handleUndo, selectedIds, toolMode]);

  const handleLoadJSON = async (file: File) => {
    try {
      const text = await file.text();
      const project = parseProjectJSON(text);
      setLayers(project.layers);
      setActiveLayerId(project.activeLayerId);
      setObjects(project.objects);
      setSelectedIds([]);
      setHistory([]);
      setFuture([]);
      if (unlockedPlan === 'single') {
        setUnlocked(false);
        setUnlockedPlan('none');
      }
      pushLog(`Loaded project "${file.name}" (${project.objects.length} objects).`);
      window.setTimeout(() => viewportRef.current?.zoomFit(), 60);
    } catch (err) {
      pushLog(
        `Failed to load JSON: ${err instanceof Error ? err.message : 'invalid file'}`,
        'error'
      );
    }
  };

  const handleSendAiPrompt = useCallback(
    async (promptText: string) => {
      const t0 = performance.now();
      const snapshot = aiIncludeSnapshot
        ? viewportRef.current?.getSnapshotDataURL() ?? null
        : null;

      setAiMessages((prev) => [
        ...prev,
        {
          id: uid('ai-u'),
          role: 'user',
          text: promptText,
          hasSnapshot: Boolean(snapshot),
        },
      ]);
      setAiBusy(true);
      setAiStreamingText('');

      const bridge: CadActionsBridge = {
        stateRef: liveStateRef,
        commitObjects: (next) => commitObjects(() => next),
        setLayers,
        setActiveLayerId,
        setSelectedIds,
        setViewMode,
        setRenderMode,
        setTransformMode,
        setSnapSettings,
        applyCameraPreset: (p) =>
          requestAnimationFrame(() => viewportRef.current?.applyCameraPreset(p)),
        zoomFit: () =>
          requestAnimationFrame(() => viewportRef.current?.zoomFit()),
        capturePNG: () =>
          requestAnimationFrame(() => viewportRef.current?.capturePNG()),
        runCadCommand: (cmd) => handleCommand(cmd),
        exportProAsset: (fmt) => {
          if (fmt === 'dxf') handleExportDXF();
          else if (fmt === 'step') handleExportSTEP();
          else if (fmt === 'stl') handleExportSTL();
          else if (fmt === 'obj') handleExportOBJ();
          else if (fmt === 'svg') handleExportSVG();
          else if (fmt === 'png') handleExportPNG();
          else if (fmt === 'ifc') handleExportIFC();
          else if (fmt === 'glb') handleExportGLB();
          else if (fmt === 'cnc') handleExportCncCSV();
          else if (fmt === 'total_station') handleExportTotalStation();
          else if (fmt === 'pdf') handleExportBlueprintPDF();
          else if (fmt === 'quote') handleExportClientQuotePDF();
        },
        loadTemplate: (tplId, replaceScene) => {
          handleLoadTemplate(tplId as BuildingTemplateId, replaceScene);
        },
        pushLog,
      };

      const workingContents: unknown[] = [
        ...aiContentsRef.current.slice(-12),
        { role: 'user', parts: [{ text: promptText }] },
      ];
      const executedActions: { name: string; summary: string; ok: boolean }[] = [];

      const streamAssistantRound = async (round: number) => {
        const resp = await fetch('/api/ai/cad-assistant/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: workingContents,
            sceneContext: buildCompactSceneContext(liveStateRef.current),
            viewportSnapshot: round === 0 ? snapshot : null,
            speedMode: aiSpeedMode,
          }),
        });

        if (!resp.ok || !resp.body) {
          let errMsg = `Request failed (${resp.status})`;
          try {
            const j = await resp.json();
            if (j?.error) errMsg = j.error;
          } catch {
            // ignore
          }
          throw new Error(errMsg);
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let donePayload: {
          text?: string;
          functionCalls?: { id?: string; name: string; args?: Record<string, unknown> }[];
          modelContent?: unknown;
        } | null = null;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame.split('\n').find((l) => l.startsWith('data: '));
            if (!line) continue;
            const evt = JSON.parse(line.slice(6)) as {
              type: string;
              text?: string;
              error?: string;
              functionCalls?: { id?: string; name: string; args?: Record<string, unknown> }[];
              modelContent?: unknown;
            };
            if (evt.type === 'delta' && evt.text) {
              setAiStreamingText((prev) => prev + evt.text);
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Gemini stream error.');
            } else if (evt.type === 'done') {
              donePayload = evt;
            }
          }
        }

        return donePayload ?? { text: '', functionCalls: [], modelContent: null };
      };

      try {
        let finalText = '';
        for (let round = 0; round < 5; round++) {
          setAiStreamingText('');
          const data = await streamAssistantRound(round);

          if (data.modelContent) {
            workingContents.push(data.modelContent);
          }

          const calls = Array.isArray(data.functionCalls) ? data.functionCalls : [];
          if (calls.length === 0) {
            finalText = data.text || 'Done.';
            break;
          }

          const fnResponseParts: unknown[] = [];
          for (const fc of calls) {
            const exec = executeAiToolCall(
              fc.name,
              (fc.args as Record<string, unknown>) || {},
              bridge
            );
            executedActions.push({
              name: fc.name,
              summary: exec.summary,
              ok: exec.ok,
            });
            fnResponseParts.push({
              functionResponse: {
                id: fc.id,
                name: fc.name,
                response: exec.result,
              },
            });
          }

          workingContents.push({
            role: 'user',
            parts: fnResponseParts,
          });

          if (round === 4) {
            finalText =
              data.text ||
              `Completed ${executedActions.length} CAD operation(s).`;
          }
        }

        aiContentsRef.current = workingContents;
        setAiMessages((prev) => [
          ...prev,
          {
            id: uid('ai-a'),
            role: 'assistant',
            text: finalText,
            actions: executedActions.length > 0 ? executedActions : undefined,
            elapsedMs: Math.round(performance.now() - t0),
          },
        ]);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to reach HelixCAD AI.';
        setAiMessages((prev) => [
          ...prev,
          {
            id: uid('ai-err'),
            role: 'assistant',
            text: msg,
            actions: executedActions.length > 0 ? executedActions : undefined,
            error: true,
          },
        ]);
      } finally {
        setAiStreamingText('');
        setAiBusy(false);
      }
    },
    [
      aiIncludeSnapshot,
      aiSpeedMode,
      commitObjects,
      handleCommand,
      handleExportBlueprintPDF,
      handleExportClientQuotePDF,
      handleExportCncCSV,
      handleExportDXF,
      handleExportGLB,
      handleExportIFC,
      handleExportOBJ,
      handleExportPNG,
      handleExportSTEP,
      handleExportSTL,
      handleExportSVG,
      handleExportTotalStation,
      handleLoadTemplate,
      pushLog,
    ]
  );

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#18181b] text-zinc-100">
      {/* Top Engineering Bar + Tool Ribbon */}
      <TopToolbar
        viewMode={viewMode}
        onChangeViewMode={(m) => {
          setViewMode(m);
          if (m === '2d' && cameraNavMode !== 'orbit') setCameraNavMode('orbit');
          pushLog(`Switched to ${m === '2d' ? '2D Top Drafting' : '3D Perspective Orbit'} view.`, 'info');
        }}
        cameraNavMode={cameraNavMode}
        onChangeCameraNavMode={(m) => {
          setCameraNavMode(m);
          if (m !== 'orbit' && viewMode === '2d') setViewMode('3d');
          pushLog(
            m === 'turntable360'
              ? '360° Globe Turntable enabled — horizontal & vertical orbit without gimbal lock.'
              : m === 'panorama360'
              ? '360° Room Panorama enabled — centered inside room. Drag to look or switch rooms.'
              : m === 'walk'
              ? '1.7m eye-level WASD walkthrough enabled.'
              : 'Returned to 3D Free Orbit navigation.',
            'info'
          );
        }}
        navPreferences={navPreferences}
        onChangeNavPreferences={(patch) =>
          setNavPreferences((prev) => ({ ...prev, ...patch }))
        }
        onResetNavPreferences={() => {
          setNavPreferences({ ...DEFAULT_NAV_PREFERENCES });
          pushLog('Navigation Preferences reset to defaults.', 'info');
        }}
        precisionUnit={precisionUnit}
        onChangePrecisionUnit={(u) => {
          setPrecisionUnit(u);
          pushLog(`Precision readout set to ${u === 'mm' ? '0.001 mm' : 'meters (m)'}.`, 'info');
        }}
        renderMode={renderMode}
        onChangeRenderMode={setRenderMode}
        lightingEnv={lightingEnv}
        onChangeLightingEnv={(env) => {
          setLightingEnv(env);
          if (renderMode !== 'pbr') setRenderMode('pbr');
          if (viewMode === '2d') setViewMode('3d');
          pushLog(`Lighting environment: ${env.toUpperCase()}.`, 'info');
        }}
        sunElevation={sunElevation}
        onChangeSunElevation={setSunElevation}
        sunAzimuth={sunAzimuth}
        onChangeSunAzimuth={setSunAzimuth}
        shadowIntensity={shadowIntensity}
        onChangeShadowIntensity={setShadowIntensity}
        renderQuality={renderQuality}
        onChangeRenderQuality={(q) => {
          setRenderQuality(q);
          pushLog(`Render quality set to ${q.toUpperCase()}.`, 'info');
        }}
        toolMode={toolMode}
        onChangeToolMode={setToolMode}
        transformMode={transformMode}
        onChangeTransformMode={setTransformMode}
        snapSettings={snapSettings}
        onToggleSnap={(key) =>
          setSnapSettings((prev) => ({ ...prev, [key]: !prev[key] }))
        }
        onAddPrimitive={(k) => handleAddPrimitive(k)}
        onExtrudeSelected={() => handleExtrudeSelected()}
        onBooleanOp={handleBooleanOp}
        onApplyEdgeOp={(op) => handleApplyEdgeOp(op)}
        canExtrude={canExtrude}
        canBoolean={canBoolean}
        canFillet={canFillet}
        canUndo={history.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onZoomFit={() => viewportRef.current?.zoomFit()}
        onNewProject={() => {
          commitObjects(() => []);
          setLayers(DEFAULT_LAYERS.map((l) => ({ ...l })));
          setActiveLayerId(DEFAULT_LAYERS[0].id);
          setSelectedIds([]);
          if (unlockedPlan === 'single') {
            setUnlocked(false);
            setUnlockedPlan('none');
          }
          pushLog('Started new blank CAD workspace.');
        }}
        onSaveJSON={() => {
          exportProjectToJSON(objects, layers, activeLayerId);
          pushLog('Saved .JSON project workspace.');
        }}
        onLoadJSON={handleLoadJSON}
        onExportSTL={handleExportSTL}
        onExportOBJ={handleExportOBJ}
        onExportSVG={handleExportSVG}
        onExportPNG={handleExportPNG}
        onExportDXF={handleExportDXF}
        onExportSTEP={handleExportSTEP}
        onExportIFC={handleExportIFC}
        onExportGLB={handleExportGLB}
        onExportCncCSV={handleExportCncCSV}
        onExportTotalStation={handleExportTotalStation}
        onExportBlueprintPDF={handleExportBlueprintPDF}
        onExportClientQuotePDF={handleExportClientQuotePDF}
        isUnlocked={unlocked}
        onOpenPaywall={() => {
          pendingExportRef.current = null;
          setPendingExportLabel(null);
          setPaywallOpen(true);
        }}
        selectedCurrency={selectedCurrency}
        onChangeCurrency={setSelectedCurrency}
        currencies={currencies}
        rates={rates}
        rateSource={rateSource}
        onOpenStudio={(t) => {
          if (t) setStudioTab(t);
          setStudioOpen(true);
        }}
        clashCount={mepClashes.length}
        showRebarOverlay={showRebarOverlay}
        onToggleRebarOverlay={() => setShowRebarOverlay((v) => !v)}
        showSunPath={showSunPath}
        onToggleSunPath={() => setShowSunPath((v) => !v)}
        showCfdWind={showCfdWind}
        onToggleCfdWind={() => setShowCfdWind((v) => !v)}
        aiOpen={aiOpen}
        onToggleAi={() => setAiOpen((o) => !o)}
      />

      {/* Main 3-Column Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftOutliner
          collapsed={leftCollapsed}
          onToggleCollapse={() => setLeftCollapsed((c) => !c)}
          objects={objects}
          selectedIds={selectedIds}
          onSelectObject={handleSelectObject}
          onRenameObject={(id, name) => handleUpdateObject(id, { name })}
          onToggleObjectVisible={(id) =>
            commitObjects((prev) =>
              prev.map((o) => (o.id === id ? { ...o, visible: !o.visible } : o))
            )
          }
          onToggleObjectLock={(id) =>
            commitObjects((prev) =>
              prev.map((o) => (o.id === id ? { ...o, locked: !o.locked } : o))
            )
          }
          onDeleteObject={(id) => handleDeleteIds([id])}
          layers={layers}
          activeLayerId={activeLayerId}
          onSetActiveLayer={setActiveLayerId}
          onAddLayer={() => {
            const newId = uid('layer');
            const num = layers.length + 1;
            setLayers((prev) => [
              ...prev,
              {
                id: newId,
                name: `${String(num).padStart(2, '0')} · Custom Layer`,
                visible: true,
                locked: false,
                color: '#06b6d4',
                lineWeight: 1.5,
                materialPreset: 'polymer',
              },
            ]);
            setActiveLayerId(newId);
            pushLog(`Created Layer ${num}.`);
          }}
          onUpdateLayer={(id, patch) =>
            setLayers((prev) =>
              prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
            )
          }
          onAddPrefab={handleAddPrefab}
          levels={levels}
          activeLevelId={activeLevelId}
          onSetActiveLevel={setActiveLevelId}
          onAddBimObject={(kind) => handleAddBimObject(kind)}
        />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <CadViewport
            ref={viewportRef}
            objects={objects}
            layers={layers}
            levels={levels}
            mepClashes={mepClashes}
            showRebarOverlay={showRebarOverlay}
            showSunPath={showSunPath}
            showCfdWind={showCfdWind}
            ganttSyncEnabled={ganttSyncEnabled}
            activeLayerId={activeLayerId}
            selectedIds={selectedIds}
            viewMode={viewMode}
            cameraNavMode={cameraNavMode}
            onChangeCameraNavMode={(m) => {
              setCameraNavMode(m);
              if (m !== 'orbit' && viewMode === '2d') setViewMode('3d');
            }}
            navPreferences={navPreferences}
            onChangeNavPreferences={(patch) =>
              setNavPreferences((prev) => ({ ...prev, ...patch }))
            }
            onResetNavPreferences={() =>
              setNavPreferences({ ...DEFAULT_NAV_PREFERENCES })
            }
            precisionUnit={precisionUnit}
            previewSpinning={false}
            activeLevelElevation={activeLevelElevation}
            renderMode={renderMode}
            lightingEnv={lightingEnv}
            sunElevation={sunElevation}
            sunAzimuth={sunAzimuth}
            shadowIntensity={shadowIntensity}
            renderQuality={renderQuality}
            timelineTime={timelineTime}
            isPlaying4D={isPlaying4D}
            playbackSpeed={playbackSpeed}
            loop4D={loop4D}
            explodeFactor={explodeFactor}
            physicsActive={physicsActive}
            simHeatmapMode={simHeatmapMode}
            onTimelineTick={handleTimelineTick}
            toolMode={toolMode}
            transformMode={transformMode}
            snapSettings={snapSettings}
            onSelectObject={handleSelectObject}
            onTransformCommit={handleTransformCommit}
            onCreate2DObject={handleCreate2DObject}
            onToggleHatch={handleToggleHatch}
            onCreateRadialDim={handleCreateRadialDim}
            onOffsetEntity={handleOffsetEntity}
            onTrimLineEntity={handleTrimLineEntity}
            onExtendLineEntity={handleExtendLineEntity}
            onMirrorEntity={handleMirrorEntity}
            onArrayEntity={handleArrayEntity}
            onDropCatalogItem={handleDropCatalogItem}
            onCancelTool={() => setToolMode('select')}
            onStatusMessage={(msg) => pushLog(msg, 'info')}
            onRequestViewMode={setViewMode}
            onRequestExportPNG={handleExportPNG}
          />

          <Timeline4DBar
            timelineTime={timelineTime}
            onSeekTime={(t) => {
              setIsPlaying4D(false);
              setPhysicsActive(false);
              setTimelineTime(t);
            }}
            isPlaying={isPlaying4D}
            onTogglePlay={() => {
              setPhysicsActive(false);
              if (viewMode === '2d') setViewMode('3d');
              setIsPlaying4D((p) => !p);
            }}
            onStop={handleStop4D}
            loop={loop4D}
            onToggleLoop={() => setLoop4D((l) => !l)}
            playbackSpeed={playbackSpeed}
            onChangeSpeed={setPlaybackSpeed}
            explodeFactor={explodeFactor}
            onChangeExplodeFactor={(val) => {
              setPhysicsActive(false);
              setExplodeFactor(val);
            }}
            selectedObject={selectedObjects[0] ?? null}
            allObjects={objects}
            onRecordKeyframe={() => handleRecordKeyframe()}
            onAutoExplodeAnimate={handleAutoExplodeAnimate}
            physicsActive={physicsActive}
            onTogglePhysics={() => {
              if (viewMode === '2d') setViewMode('3d');
              setIsPlaying4D(false);
              setPhysicsActive((p) => {
                const next = !p;
                pushLog(
                  next
                    ? '4D Gravity & Collision Physics simulation started.'
                    : '4D Physics simulation paused.',
                  'info'
                );
                return next;
              });
            }}
            onResetPhysics={handleResetPhysics}
            simHeatmapMode={simHeatmapMode}
            onChangeSimHeatmapMode={(m) => {
              setSimHeatmapMode(m);
              if (m !== 'none' && (renderMode === 'wireframe' || renderMode === 'xray')) {
                setRenderMode('pbr');
              }
              pushLog(
                m === 'none'
                  ? 'Returned to Photorealistic PBR shading.'
                  : `Enabled 4D ${m.toUpperCase()} distribution view.`,
                'info'
              );
            }}
            ganttSyncEnabled={ganttSyncEnabled}
            onToggleGanttSync={() => {
              setGanttSyncEnabled((prev) => {
                const next = !prev;
                if (next && viewMode === '2d') setViewMode('3d');
                pushLog(
                  next
                    ? 'Linked 4D Timeline to Weekly Construction Phasing (Weeks 1–10).'
                    : 'Disabled 4D Gantt phasing filter.',
                  'info'
                );
                return next;
              });
            }}
            weeklyCumulativeKes={weeklyCumulativeKes}
          />
        </div>

        <RightInspector
          collapsed={rightCollapsed}
          onToggleCollapse={() => setRightCollapsed((c) => !c)}
          selectedObjects={selectedObjects}
          layers={layers}
          levels={levels}
          timelineTime={timelineTime}
          precisionUnit={precisionUnit}
          onUpdateObject={handleUpdateObject}
          onDuplicateObject={handleDuplicateObject}
          onExtrudeSelected={() => handleExtrudeSelected()}
          onRecordKeyframe={(id) => handleRecordKeyframe(id)}
          onSeekKeyframe={(t) => {
            setIsPlaying4D(false);
            setPhysicsActive(false);
            setTimelineTime(t);
          }}
          onDeleteKeyframe={handleDeleteKeyframe}
        />

        <AiAssistantDrawer
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          messages={aiMessages}
          busy={aiBusy}
          streamingText={aiStreamingText}
          speedMode={aiSpeedMode}
          onChangeSpeedMode={setAiSpeedMode}
          includeSnapshot={aiIncludeSnapshot}
          onToggleSnapshot={() => setAiIncludeSnapshot((s) => !s)}
          onSend={handleSendAiPrompt}
          onClearChat={() => {
            aiContentsRef.current = [];
            setAiMessages([]);
          }}
        />
      </div>

      {/* Bottom AutoCAD Command Line + Footer Admin Link */}
      <CommandLine
        logs={logs}
        onExecute={handleCommand}
        isUnlocked={unlocked}
        isOnline={isOnline}
        onOpenAdminModal={() => {
          setAdminPinInput('');
          setAdminPinError(null);
          setAdminModalOpen(true);
        }}
      />

      {/* BIM, 5D Spatial, Templates, FEA, Site Civil, BOQ, Projects & Code Studio Modal */}
      <EngineeringStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        activeTab={studioTab}
        onChangeTab={setStudioTab}
        objects={objects}
        layers={layers}
        levels={levels}
        activeLevelId={activeLevelId}
        onSetActiveLevel={setActiveLevelId}
        onAddLevel={() => {
          const nextIdx = levels.length + 1;
          const topElev = levels.reduce((m, l) => Math.max(m, l.elevation + l.height), 0);
          const id = `lvl-${nextIdx}`;
          setLevels((prev) => [
            ...prev,
            {
              id,
              name: `Level ${nextIdx}`,
              elevation: Number(topElev.toFixed(2)),
              height: 3.2,
              visible: true,
            },
          ]);
          setActiveLevelId(id);
          pushLog(`Added Building Level ${nextIdx} at +${topElev.toFixed(2)}m.`);
        }}
        onToggleLevelVisible={(id) =>
          setLevels((prev) =>
            prev.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l))
          )
        }
        mepClashes={mepClashes}
        onSelectObject={(id) => {
          setSelectedIds([id]);
          setStudioOpen(false);
        }}
        onAddBimObject={handleAddBimObject}
        onAddBatchObjects={handleAddBatchObjects}
        onUpdateTerrainTarget={handleUpdateTerrainTarget}
        activeLayerId={activeLayerId}
        showRebarOverlay={showRebarOverlay}
        onToggleRebarOverlay={() => setShowRebarOverlay((v) => !v)}
        showSunPath={showSunPath}
        onToggleSunPath={() => setShowSunPath((v) => !v)}
        showCfdWind={showCfdWind}
        onToggleCfdWind={() => setShowCfdWind((v) => !v)}
        ganttSyncEnabled={ganttSyncEnabled}
        onToggleGanttSync={() => setGanttSyncEnabled((v) => !v)}
        simHeatmapMode={simHeatmapMode}
        onChangeSimHeatmapMode={(m) => {
          setSimHeatmapMode(m);
          if (m !== 'none' && (renderMode === 'wireframe' || renderMode === 'xray')) {
            setRenderMode('pbr');
          }
        }}
        gpsOrigin={gpsOrigin}
        onChangeGpsOrigin={setGpsOrigin}
        titleBlock={titleBlock}
        onChangeTitleBlock={setTitleBlock}
        onExportBlueprintPDF={handleExportBlueprintPDF}
        onExportClientQuotePDF={handleExportClientQuotePDF}
        onExportDXF={handleExportDXF}
        onExportIFC={handleExportIFC}
        onExportTotalStation={handleExportTotalStation}
        onExportCncCSV={handleExportCncCSV}
        boqRates={boqRates}
        onChangeBoqRates={setBoqRates}
        onLoadTemplate={handleLoadTemplate}
        savedProjects={savedProjects}
        onSaveNamedProject={handleSaveNamedProject}
        onLoadSavedProject={handleLoadSavedProject}
        onRenameSavedProject={handleRenameSavedProject}
        onDuplicateSavedProject={handleDuplicateSavedProject}
        onDeleteSavedProject={handleDeleteSavedProject}
        onCopyShareLink={handleCopyShareLink}
      />

      {/* Export Paywall Modal (only opens when attempting locked file exports) */}
      <PaywallModal
        isOpen={paywallOpen}
        onClose={() => {
          setPaywallOpen(false);
          pendingExportRef.current = null;
          setPendingExportLabel(null);
        }}
        onUnlock={handleUnlock}
        pendingExportLabel={pendingExportLabel}
        selectedCurrency={selectedCurrency}
        onChangeCurrency={setSelectedCurrency}
        currencies={currencies}
        rates={rates}
        rateSource={rateSource}
      />

      {/* Hidden Admin PIN Verification Modal (PIN: 7150) */}
      {adminModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-pin-title"
        >
          <div className="w-full max-w-xs rounded-lg border border-zinc-700 bg-[#18181b] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <h2
                id="admin-pin-title"
                className="font-display text-sm font-semibold text-zinc-100"
              >
                Admin Verification
              </h2>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="rounded px-1.5 py-0.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              >
                Close
              </button>
            </div>

            {unlocked ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-emerald-300">
                  Exports are currently unlocked ({unlockedPlan === 'pro' ? 'Pro' : 'Single Project'}).
                </p>
                <button
                  type="button"
                  onClick={handleLockExports}
                  className="w-full rounded border border-rose-500/40 bg-rose-500/15 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
                >
                  Re-Lock Exports
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (adminPinInput.trim() === ADMIN_SECRET_PIN) {
                    setAdminPinError(null);
                    setAdminModalOpen(false);
                    setAdminPinInput('');
                    handleUnlock('ADMIN-7150', 'pro');
                  } else {
                    setAdminPinError('Invalid PIN.');
                  }
                }}
                className="mt-4 space-y-3"
              >
                <label className="block space-y-1.5">
                  <span className="text-xs text-zinc-400">Enter Admin PIN</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    autoFocus
                    value={adminPinInput}
                    onChange={(e) => {
                      setAdminPinInput(e.target.value);
                      if (adminPinError) setAdminPinError(null);
                    }}
                    placeholder="••••"
                    className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-sm tracking-widest text-zinc-100 focus:border-cyan-500 focus:outline-none"
                  />
                </label>

                {adminPinError && (
                  <p className="text-xs text-rose-400" role="alert">
                    {adminPinError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded bg-cyan-500 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
                >
                  Verify PIN
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
