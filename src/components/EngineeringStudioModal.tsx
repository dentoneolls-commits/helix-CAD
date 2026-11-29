import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Layers,
  MapPin,
  Package,
  Plus,
  Ruler,
  ShieldAlert,
  Sun,
  Upload,
  Wind,
  Workflow,
  X,
  Sparkles,
  FolderKanban,
  Copy,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  BoqUnitRates,
  BuildingLevel,
  CadLayer,
  CadObject,
  CadObjectKind,
  GpsOrigin,
  MepClash,
  RegulatoryTitleBlock,
  SavedProjectRecord,
  SimHeatmapMode,
  StructuralCodeStandard,
} from '../types/cad';
import {
  BIM_CATALOG,
  createDefaultTerrainGrid,
  getObjectConstructionWeek,
} from '../utils/bim';
import {
  computeConcreteMix,
  computeProjectBOQ,
  computeRebarSchedule,
  computeSiteCutFill,
  ConcreteMixGrade,
  DEFAULT_BOQ_UNIT_RATES,
  getGanttPhaseSummary,
  MANUFACTURER_CATALOG,
  ManufacturerCatalogItem,
  parsePointCloudText,
  runBuildingCodeAudit,
  sizeFootingForSoil,
  SOIL_BEARING_KPA,
  SoilType,
  solveBeamFEA,
} from '../utils/engineering';
import { DEFAULT_SPATIAL_5D_PARAMS } from '../utils/spatial5d';
import { BUILDING_TEMPLATES, BuildingTemplateId } from '../utils/templates';

export type StudioTabId =
  | 'templates5d'
  | 'bim'
  | 'fea'
  | 'site'
  | 'boq'
  | 'nodes'
  | 'code'
  | 'projects';

interface EngineeringStudioModalProps {
  open: boolean;
  onClose: () => void;
  activeTab: StudioTabId;
  onChangeTab: (tab: StudioTabId) => void;
  objects: CadObject[];
  layers: CadLayer[];
  levels: BuildingLevel[];
  activeLevelId: string;
  onSetActiveLevel: (id: string) => void;
  onAddLevel: () => void;
  onToggleLevelVisible: (id: string) => void;
  mepClashes: MepClash[];
  onSelectObject: (id: string) => void;
  onAddBimObject: (
    kind: CadObjectKind,
    customParams?: Partial<CadObject['params']>,
    customPos?: { x: number; y: number; z: number },
    name?: string,
    mfrSku?: string
  ) => void;
  onAddBatchObjects: (items: Omit<CadObject, 'id'>[]) => void;
  onUpdateTerrainTarget: (targetElev: number) => void;
  activeLayerId: string;
  showRebarOverlay: boolean;
  onToggleRebarOverlay: () => void;
  showSunPath: boolean;
  onToggleSunPath: () => void;
  showCfdWind: boolean;
  onToggleCfdWind: () => void;
  ganttSyncEnabled: boolean;
  onToggleGanttSync: () => void;
  simHeatmapMode: SimHeatmapMode;
  onChangeSimHeatmapMode: (mode: SimHeatmapMode) => void;
  gpsOrigin: GpsOrigin;
  onChangeGpsOrigin: (gps: GpsOrigin) => void;
  titleBlock: RegulatoryTitleBlock;
  onChangeTitleBlock: (tb: RegulatoryTitleBlock) => void;
  onExportBlueprintPDF: () => void;
  onExportClientQuotePDF?: () => void;
  onExportDXF: () => void;
  onExportIFC: () => void;
  onExportTotalStation: () => void;
  onExportCncCSV: () => void;
  boqRates?: BoqUnitRates;
  onChangeBoqRates?: (r: BoqUnitRates) => void;
  onLoadTemplate?: (templateId: BuildingTemplateId, replaceScene: boolean) => void;
  savedProjects?: SavedProjectRecord[];
  onSaveNamedProject?: (name: string) => void;
  onLoadSavedProject?: (id: string) => void;
  onRenameSavedProject?: (id: string, name: string) => void;
  onDuplicateSavedProject?: (id: string) => void;
  onDeleteSavedProject?: (id: string) => void;
  onCopyShareLink?: () => void;
}

export const EngineeringStudioModal: React.FC<EngineeringStudioModalProps> = ({
  open,
  onClose,
  activeTab,
  onChangeTab,
  objects,
  layers,
  levels,
  activeLevelId,
  onSetActiveLevel,
  onAddLevel,
  onToggleLevelVisible,
  mepClashes,
  onSelectObject,
  onAddBimObject,
  onAddBatchObjects,
  onUpdateTerrainTarget,
  activeLayerId,
  showRebarOverlay,
  onToggleRebarOverlay,
  showSunPath,
  onToggleSunPath,
  showCfdWind,
  onToggleCfdWind,
  ganttSyncEnabled,
  onToggleGanttSync,
  simHeatmapMode,
  onChangeSimHeatmapMode,
  gpsOrigin,
  onChangeGpsOrigin,
  titleBlock,
  onChangeTitleBlock,
  onExportBlueprintPDF,
  onExportClientQuotePDF,
  onExportDXF,
  onExportIFC,
  onExportTotalStation,
  onExportCncCSV,
  boqRates = DEFAULT_BOQ_UNIT_RATES,
  onChangeBoqRates,
  onLoadTemplate,
  savedProjects = [],
  onSaveNamedProject,
  onLoadSavedProject,
  onRenameSavedProject,
  onDuplicateSavedProject,
  onDeleteSavedProject,
  onCopyShareLink,
}) => {
  // FEA Calculator state
  const [feaSpan, setFeaSpan] = useState(5.5);
  const [feaDl, setFeaDl] = useState(14.5);
  const [feaLl, setFeaLl] = useState(8.0);
  const [feaWind, setFeaWind] = useState(2.5);
  const [feaSeismicG, setFeaSeismicG] = useState(0.12);
  const [feaStandard, setFeaStandard] = useState<StructuralCodeStandard>('BS8110');
  const [feaWidthMm, setFeaWidthMm] = useState(250);
  const [feaDepthMm, setFeaDepthMm] = useState(450);
  const [feaMat, setFeaMat] = useState<'concrete_c25' | 'steel_s275'>('concrete_c25');

  // Soil / Footing Sizer state
  const [soilType, setSoilType] = useState<SoilType>('murram');
  const [axialLoadKn, setAxialLoadKn] = useState(420);

  // Concrete Mix state
  const [mixGrade, setMixGrade] = useState<ConcreteMixGrade>('1:2:4');
  const [mixVolOverride, setMixVolOverride] = useState<string>('');

  // My Projects & 5D Quick Generator state
  const [newProjectName, setNewProjectName] = useState(titleBlock.projectTitle || 'Nairobi Villa');
  const [renamingProjId, setRenamingProjId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [shareCopied, setShareCopied] = useState(false);
  const [spatial5dShape, setSpatial5dShape] = useState<'penteract' | 'simplex5'>('penteract');

  // Site Point-Cloud text state
  const [pointCloudText, setPointCloudText] = useState(
    '# X Y Z (or Lat Lon Elev) [R G B]\n-6 0.2 -5 120 200 100\n0 0.5 -5 150 220 120\n6 0.1 -5 110 190 95\n-6 0.4 5 140 210 110\n0 0.8 5 210 230 140\n6 0.3 5 130 200 100'
  );

  // Parametric Node Script state
  const [nodeTemplate, setNodeTemplate] = useState<
    'portal_frame' | 'column_grid' | 'curtain_facade' | 'truss_roof'
  >('portal_frame');
  const [nodeSpan, setNodeSpan] = useState(8.0);
  const [nodeHeight, setNodeHeight] = useState(3.4);
  const [nodeBays, setNodeBays] = useState(4);
  const [nodeSpacing, setNodeSpacing] = useState(4.0);

  const feaResult = useMemo(
    () =>
      solveBeamFEA({
        spanM: feaSpan,
        deadLoadKnM: feaDl,
        liveLoadKnM: feaLl,
        windLoadKnM: feaWind,
        seismicZoneG: feaSeismicG,
        widthMm: feaWidthMm,
        depthMm: feaDepthMm,
        material: feaMat,
        standard: feaStandard,
      }),
    [feaSpan, feaDl, feaLl, feaWind, feaSeismicG, feaWidthMm, feaDepthMm, feaMat, feaStandard]
  );

  const rebarSummary = useMemo(() => computeRebarSchedule(objects), [objects]);
  const boqReport = useMemo(
    () => computeProjectBOQ(objects, 129, boqRates),
    [objects, boqRates]
  );
  const ganttPhases = useMemo(
    () => getGanttPhaseSummary(objects, layers),
    [objects, layers]
  );
  const footingDesign = useMemo(
    () => sizeFootingForSoil(axialLoadKn, soilType),
    [axialLoadKn, soilType]
  );
  const terrainObj = useMemo(
    () => objects.find((o) => o.kind === 'site_terrain'),
    [objects]
  );
  const cutFillReport = useMemo(
    () =>
      terrainObj?.params.terrainGrid
        ? computeSiteCutFill(terrainObj.params.terrainGrid)
        : null,
    [terrainObj]
  );
  const codeAudit = useMemo(
    () => runBuildingCodeAudit(objects, levels),
    [objects, levels]
  );

  const activeConcreteVol =
    mixVolOverride.trim() !== '' && !Number.isNaN(Number(mixVolOverride))
      ? Math.max(0.1, Number(mixVolOverride))
      : Math.max(1.0, boqReport.concreteM3Net);
  const concreteMix = useMemo(
    () => computeConcreteMix(activeConcreteVol, mixGrade, true),
    [activeConcreteVol, mixGrade]
  );

  if (!open) return null;

  const tabs: { id: StudioTabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'templates5d', label: 'Templates & 5D', icon: <Sparkles className="h-3.5 w-3.5" /> },
    {
      id: 'bim',
      label: 'BIM & Clashes',
      icon: <Building2 className="h-3.5 w-3.5" />,
      badge: mepClashes.length > 0 ? mepClashes.length : undefined,
    },
    { id: 'fea', label: 'FEA, Rebar & Mix', icon: <Calculator className="h-3.5 w-3.5" /> },
    { id: 'site', label: 'Site, GPS & Sim', icon: <MapPin className="h-3.5 w-3.5" /> },
    { id: 'boq', label: '5D BOQ & Gantt', icon: <FileSpreadsheet className="h-3.5 w-3.5" /> },
    { id: 'nodes', label: 'Parametric Nodes', icon: <Workflow className="h-3.5 w-3.5" /> },
    { id: 'code', label: 'Code & Blueprint', icon: <ClipboardCheck className="h-3.5 w-3.5" /> },
    { id: 'projects', label: 'My Projects & Team', icon: <FolderKanban className="h-3.5 w-3.5" /> },
  ];

  // Build SVG path for Moment & Shear
  const momentPath = (() => {
    const maxM = Math.max(1, feaResult.maxMomentKnM);
    return feaResult.stations
      .map((s, idx) => {
        const x = 12 + (idx / (feaResult.stations.length - 1)) * 276;
        const y = 14 + (s.momentKnM / maxM) * 58; // parabolic sag downward
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  const shearPath = (() => {
    const maxV = Math.max(1, feaResult.maxShearKn);
    return feaResult.stations
      .map((s, idx) => {
        const x = 12 + (idx / (feaResult.stations.length - 1)) * 276;
        const y = 44 - (s.shearKn / maxV) * 30;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  const handleRunParametricNodes = () => {
    const activeLvl = levels.find((l) => l.id === activeLevelId) ?? levels[1] ?? levels[0];
    const baseY = activeLvl?.elevation ?? 0;
    const batch: Omit<CadObject, 'id'>[] = [];

    if (nodeTemplate === 'portal_frame') {
      const cols = Math.max(2, nodeBays + 1);
      for (let i = 0; i < cols; i++) {
        const z = -((cols - 1) * nodeSpacing) / 2 + i * nodeSpacing;
        batch.push(
          {
            name: `Portal Col L${i + 1}`,
            kind: 'struct_column',
            is3D: true,
            layerId: activeLayerId,
            levelId: activeLvl?.id,
            constructionWeek: 4,
            visible: true,
            locked: false,
            materialPreset: 'concrete',
            position: { x: -nodeSpan / 2, y: baseY, z },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: { width: 0.35, height: nodeHeight, depth: 0.35, rebarBarDia: 16 },
          },
          {
            name: `Portal Col R${i + 1}`,
            kind: 'struct_column',
            is3D: true,
            layerId: activeLayerId,
            levelId: activeLvl?.id,
            constructionWeek: 4,
            visible: true,
            locked: false,
            materialPreset: 'concrete',
            position: { x: nodeSpan / 2, y: baseY, z },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: { width: 0.35, height: nodeHeight, depth: 0.35, rebarBarDia: 16 },
          },
          {
            name: `Portal Truss ${i + 1}`,
            kind: 'struct_truss',
            is3D: true,
            layerId: activeLayerId,
            levelId: activeLvl?.id,
            constructionWeek: 6,
            visible: true,
            locked: false,
            materialPreset: 'steel',
            position: { x: 0, y: baseY + nodeHeight, z },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            params: { span: nodeSpan, height: Math.max(0.8, nodeSpan * 0.14), panels: 6 },
          }
        );
      }
    } else if (nodeTemplate === 'column_grid') {
      const count = Math.max(2, nodeBays);
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          const x = -((count - 1) * nodeSpacing) / 2 + c * nodeSpacing;
          const z = -((count - 1) * nodeSpacing) / 2 + r * nodeSpacing;
          batch.push(
            {
              name: `Footing ${r + 1}-${c + 1}`,
              kind: 'struct_footing',
              is3D: true,
              layerId: activeLayerId,
              levelId: 'lvl-found',
              constructionWeek: 2,
              visible: true,
              locked: false,
              materialPreset: 'concrete',
              position: { x, y: -0.45, z },
              rotation: { x: 0, y: 0, z: 0 },
              scale: { x: 1, y: 1, z: 1 },
              params: { width: footingDesign.sideM, height: footingDesign.depthM, depth: footingDesign.sideM },
            },
            {
              name: `Grid Col ${r + 1}-${c + 1}`,
              kind: 'struct_column',
              is3D: true,
              layerId: activeLayerId,
              levelId: activeLvl?.id,
              constructionWeek: 4,
              visible: true,
              locked: false,
              materialPreset: 'concrete',
              position: { x, y: baseY, z },
              rotation: { x: 0, y: 0, z: 0 },
              scale: { x: 1, y: 1, z: 1 },
              params: { width: 0.35, height: nodeHeight, depth: 0.35, rebarBarDia: 16 },
            }
          );
        }
      }
    } else if (nodeTemplate === 'curtain_facade') {
      batch.push({
        name: `Parametric Curtain Wall ${nodeSpan}m`,
        kind: 'bim_curtain_wall',
        is3D: true,
        layerId: activeLayerId,
        levelId: activeLvl?.id,
        constructionWeek: 8,
        visible: true,
        locked: false,
        materialPreset: 'glass',
        position: { x: 0, y: baseY, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        params: { width: nodeSpan, height: nodeHeight, panels: Math.max(2, nodeBays) },
      });
    } else {
      for (let i = 0; i < nodeBays; i++) {
        const z = -((nodeBays - 1) * nodeSpacing) / 2 + i * nodeSpacing;
        batch.push({
          name: `Parametric Truss ${i + 1}`,
          kind: 'struct_truss',
          is3D: true,
          layerId: activeLayerId,
          levelId: activeLvl?.id,
          constructionWeek: 6,
          visible: true,
          locked: false,
          materialPreset: 'steel',
          position: { x: 0, y: baseY, z },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          params: { span: nodeSpan, height: 1.2, panels: 6 },
        });
      }
    }

    onAddBatchObjects(batch);
  };

  const handleImportPointCloudFile = async (file: File) => {
    const text = await file.text();
    setPointCloudText(text);
    const parsed = parsePointCloudText(text, gpsOrigin);
    if (parsed.pointCount > 0) {
      onAddBimObject(
        'point_cloud',
        { pointCloudData: { positions: parsed.positions, colors: parsed.colors } },
        { x: 0, y: 0, z: 0 },
        `Point Cloud (${parsed.pointCount} pts)`
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-zinc-700 bg-[#18181b] text-zinc-100 shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/90 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-7 w-7 items-center justify-center rounded border border-cyan-500/40 bg-cyan-500/15 text-cyan-300">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-zinc-100">
                HelixCAD BIM, Structural &amp; Site Engineering Workbench
              </h2>
              <p className="text-[11px] text-zinc-400">
                BS 8110 / Eurocode 2 &amp; 3 · BS 8666 Rebar · Kenya Building Code · 4D Gantt &amp; Pro Exports
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded border border-zinc-700 bg-zinc-800 p-1.5 text-zinc-400 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-zinc-800 bg-[#141417] px-3 py-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'border border-cyan-500/50 bg-cyan-500/20 text-cyan-200'
                  : 'border border-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge !== undefined && (
                <span className="rounded bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === 'templates5d' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
                <div>
                  <div className="text-xs font-semibold text-zinc-100">
                    1-Click Architectural &amp; Structural Building Templates
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Launch a complete multi-part building with realistic materials, foundations, walls, roof, furniture, and landscaping.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {BUILDING_TEMPLATES.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-col justify-between rounded-md border border-zinc-800 bg-zinc-900/60 p-3 space-y-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-cyan-300">{tpl.name}</span>
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] text-zinc-300">
                          {tpl.footprint}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400">{tpl.subtitle}</p>
                      <div className="mt-1.5 text-[10px] font-mono text-emerald-300">
                        {tpl.stories} {tpl.stories === 1 ? 'Story' : 'Stories'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadTemplate?.(tpl.id, true);
                          onClose();
                        }}
                        className="flex-1 rounded bg-cyan-500 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-cyan-400"
                      >
                        Load Scene
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onLoadTemplate?.(tpl.id, false);
                          onClose();
                        }}
                        className="rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-[11px] text-zinc-200 hover:border-cyan-500/60"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                ))}

                {/* 5D Spatial Hyper-Shape Generator Card */}
                <div className="flex flex-col justify-between rounded-md border border-cyan-500/40 bg-cyan-500/5 p-3 space-y-2.5">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-cyan-200">
                        5D Spatial Engine (X,Y,Z,W,V)
                      </span>
                      <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">
                        5D PROJECTION
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      Generate a live 5D hyper-polytope, rotate across 7 planes (XW..WV), slice W/V hyperplanes, and inspect projected vertices in 3D.
                    </p>
                    <label className="mt-2 flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Select 5D Polytope</span>
                      <select
                        value={spatial5dShape}
                        onChange={(e) =>
                          setSpatial5dShape(e.target.value as 'penteract' | 'simplex5')
                        }
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100"
                      >
                        <option value="penteract">Penteract (5-Cube · 32 vertices, 80 edges)</option>
                        <option value="simplex5">5-Simplex (Hexateron · 6 vertices, 15 edges)</option>
                      </select>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddBimObject(
                        'spatial_5d',
                        {
                          spatial5d: {
                            ...DEFAULT_SPATIAL_5D_PARAMS,
                            shape: spatial5dShape,
                          },
                        },
                        { x: 0, y: 2.5, z: 0 },
                        spatial5dShape === 'penteract' ? '5D Penteract' : '5D Hexateron'
                      );
                      onClose();
                    }}
                    className="w-full rounded bg-cyan-500 px-3 py-1.5 text-[11px] font-bold text-zinc-950 hover:bg-cyan-400"
                  >
                    Spawn 5D Hyper-Shape in Viewport
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'bim' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Left Column: Multi-Story Level Manager */}
              <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                    <Layers className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Multi-Story Level Manager</span>
                  </div>
                  <button
                    type="button"
                    onClick={onAddLevel}
                    className="flex items-center gap-1 rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/30"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Floor</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {levels.map((lvl) => {
                    const isActive = lvl.id === activeLevelId;
                    return (
                      <div
                        key={lvl.id}
                        onClick={() => onSetActiveLevel(lvl.id)}
                        className={`flex items-center justify-between rounded border px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                          isActive
                            ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        <div>
                          <div className="font-semibold">{lvl.name}</div>
                          <div className="font-mono text-[10px] text-zinc-400">
                            FFL {lvl.elevation >= 0 ? '+' : ''}
                            {lvl.elevation.toFixed(2)}m · Ht {lvl.height.toFixed(1)}m
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLevelVisible(lvl.id);
                          }}
                          className="rounded p-1 hover:bg-zinc-800"
                        >
                          {lvl.visible ? (
                            <Eye className="h-3.5 w-3.5 text-zinc-300" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-zinc-500" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-zinc-800 pt-2.5">
                  <label className="flex items-center justify-between text-xs text-zinc-200 cursor-pointer">
                    <span>X-Ray Rebar Cages Overlay</span>
                    <input
                      type="checkbox"
                      checked={showRebarOverlay}
                      onChange={onToggleRebarOverlay}
                      className="h-3.5 w-3.5 accent-cyan-500"
                    />
                  </label>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    Turns concrete footings, columns, and beams translucent to inspect internal Y8–Y20 rebar cages &amp; links.
                  </p>
                </div>
              </div>

              {/* Middle Column: BIM, MEP & Structural Placement Palette */}
              <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="text-xs font-semibold text-zinc-200">
                  Place Parametric BIM, MEP &amp; Structural Elements
                </div>
                <div className="grid grid-cols-1 gap-1.5 max-h-[56vh] overflow-y-auto pr-1">
                  {BIM_CATALOG.map((item) => (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => onAddBimObject(item.kind)}
                      className="flex items-center justify-between rounded border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-left transition-colors hover:border-cyan-500/50 hover:bg-cyan-500/10"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-100">
                          <span>{item.label}</span>
                          <span className="rounded bg-zinc-800 px-1 py-0.2 font-mono text-[9px] uppercase text-zinc-400">
                            {item.category}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-zinc-400 truncate">
                          {item.summary}
                        </p>
                      </div>
                      <Plus className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Column: Live 3D MEP Clash Detection */}
              <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                    <span>3D MEP Clash Detection</span>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      mepClashes.length === 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {mepClashes.length} Clash{mepClashes.length === 1 ? '' : 'es'}
                  </span>
                </div>

                {mepClashes.length === 0 ? (
                  <div className="rounded border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                    Zero MEP-to-Structure or Wall clashes detected. Place a Pipe or HVAC Duct intersecting a Beam, Column, or Wall to inspect live red clash markers.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[54vh] overflow-y-auto">
                    {mepClashes.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onSelectObject(c.aId);
                          onClose();
                        }}
                        className="w-full rounded border border-rose-500/40 bg-rose-500/10 p-2.5 text-left transition-colors hover:bg-rose-500/20"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-rose-200">
                          <span className="flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                            {c.severity.toUpperCase()} CLASH
                          </span>
                          <span className="font-mono text-[10px] text-rose-300">
                            ({c.point.x.toFixed(1)}, {c.point.y.toFixed(1)}, {c.point.z.toFixed(1)})
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-zinc-200">
                          {c.aName} ↔ {c.bName}
                        </div>
                        <div className="mt-0.5 text-[10px] text-zinc-400">
                          Click to select &amp; adjust elevation in viewport
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'fea' && (
            <div className="space-y-4">
              {/* Top Row: FEA Solver + Diagrams */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-200">
                      3D FEA Solver ({feaResult.loadComboFormula})
                    </span>
                    <div className="flex items-center gap-1">
                      {(['none', 'moment', 'shear', 'deflection'] as SimHeatmapMode[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => onChangeSimHeatmapMode(m)}
                          className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                            simHeatmapMode === m
                              ? 'bg-cyan-500 text-zinc-950 font-semibold'
                              : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                          }`}
                        >
                          {m === 'none' ? '3D PBR' : m.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Design Code</span>
                      <select
                        value={feaStandard}
                        onChange={(e) => setFeaStandard(e.target.value as StructuralCodeStandard)}
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs text-cyan-300"
                      >
                        <option value="BS8110">BS 8110 (1.4DL+1.6LL)</option>
                        <option value="EC2">Eurocode 2 (1.35G+1.5Q)</option>
                        <option value="ACI318">ACI 318 (1.2D+1.6L)</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Wind Wk (kN/m)</span>
                      <input
                        type="number"
                        step={0.5}
                        min={0}
                        value={feaWind}
                        onChange={(e) => setFeaWind(Math.max(0, Number(e.target.value) || 0))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Seismic Zone (g)</span>
                      <input
                        type="number"
                        step={0.02}
                        min={0}
                        max={0.5}
                        value={feaSeismicG}
                        onChange={(e) => setFeaSeismicG(Math.max(0, Number(e.target.value) || 0))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Span L (m)</span>
                      <input
                        type="number"
                        step={0.5}
                        min={1}
                        value={feaSpan}
                        onChange={(e) => setFeaSpan(Math.max(1, Number(e.target.value) || 1))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Dead Load Gk (kN/m)</span>
                      <input
                        type="number"
                        step={1}
                        min={0}
                        value={feaDl}
                        onChange={(e) => setFeaDl(Math.max(0, Number(e.target.value) || 0))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Live Load Qk (kN/m)</span>
                      <input
                        type="number"
                        step={1}
                        min={0}
                        value={feaLl}
                        onChange={(e) => setFeaLl(Math.max(0, Number(e.target.value) || 0))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Width b (mm)</span>
                      <input
                        type="number"
                        step={25}
                        min={100}
                        value={feaWidthMm}
                        onChange={(e) => setFeaWidthMm(Math.max(100, Number(e.target.value) || 200))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Depth h (mm)</span>
                      <input
                        type="number"
                        step={25}
                        min={150}
                        value={feaDepthMm}
                        onChange={(e) => setFeaDepthMm(Math.max(150, Number(e.target.value) || 400))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>Grade</span>
                      <select
                        value={feaMat}
                        onChange={(e) => setFeaMat(e.target.value as 'concrete_c25' | 'steel_s275')}
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs text-zinc-100"
                      >
                        <option value="concrete_c25">RC C25/30</option>
                        <option value="steel_s275">Steel S275</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-1 font-mono text-xs tabular-nums">
                    <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
                      <div className="text-[10px] text-zinc-500">w ULS ({feaStandard})</div>
                      <div className="font-bold text-cyan-300">{feaResult.factoredLoadKnM} kN/m</div>
                    </div>
                    <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
                      <div className="text-[10px] text-zinc-500">Max Moment</div>
                      <div className="font-bold text-amber-300">{feaResult.maxMomentKnM} kNm</div>
                    </div>
                    <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
                      <div className="text-[10px] text-zinc-500">Max Shear</div>
                      <div className="font-bold text-rose-300">{feaResult.maxShearKn} kN</div>
                    </div>
                    <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
                      <div className="text-[10px] text-zinc-500">Deflection</div>
                      <div
                        className={`font-bold ${
                          feaResult.deflectionPass ? 'text-emerald-300' : 'text-rose-400'
                        }`}
                      >
                        {feaResult.maxDeflectionMm} mm
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bending Moment & Shear Force SVG Diagrams */}
                <div className="space-y-2 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-200">
                      Bending Moment (Amber) &amp; Shear Force (Cyan) Diagrams
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      Limit L/250 = {feaResult.allowableDeflectionMm} mm · Util {feaResult.bendingUtilizationPct}%
                    </span>
                  </div>
                  <svg viewBox="0 0 300 92" className="h-36 w-full rounded border border-zinc-800 bg-zinc-950">
                    <line x1="12" y1="14" x2="288" y2="14" stroke="#3f3f46" strokeWidth="1" />
                    <line x1="12" y1="44" x2="288" y2="44" stroke="#27272a" strokeDasharray="3 3" strokeWidth="1" />
                    <path d={momentPath} fill="none" stroke="#f59e0b" strokeWidth="2.2" />
                    <path d={shearPath} fill="none" stroke="#22d3ee" strokeWidth="1.8" />
                    <text x="14" y="84" fill="#f59e0b" fontSize="8" fontFamily="monospace">
                      Mmax = {feaResult.maxMomentKnM} kNm
                    </text>
                    <text x="175" y="84" fill="#22d3ee" fontSize="8" fontFamily="monospace">
                      Vmax = ±{feaResult.maxShearKn} kN
                    </text>
                  </svg>
                </div>
              </div>

              {/* Bottom Row: BS 8666 Rebar Schedule + Soil Foundation + Concrete Mix */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* BS 8666 Rebar Schedule */}
                <div className="lg:col-span-2 space-y-2 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200">
                      BS 8666 Rebar Bending Schedule (Y8–Y20)
                    </span>
                    <span className="font-mono text-[11px] text-cyan-300">
                      Net: {rebarSummary.totalSteelKg} kg · +7.5% Waste: {rebarSummary.totalWithWastageKg} kg
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 font-mono text-[11px]">
                    {(['Y8', 'Y10', 'Y12', 'Y16', 'Y20'] as const).map((sz) => (
                      <div key={sz} className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-center">
                        <div className="text-[10px] text-zinc-500">{sz}</div>
                        <div className="font-semibold text-zinc-200">
                          {rebarSummary.weightsByBarKg[sz]} kg
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded border border-zinc-800">
                    <table className="w-full text-left font-mono text-[10px]">
                      <thead className="bg-zinc-900 text-zinc-400">
                        <tr>
                          <th className="px-2 py-1">Mark</th>
                          <th className="px-2 py-1">Member</th>
                          <th className="px-2 py-1">Size</th>
                          <th className="px-2 py-1">Qty</th>
                          <th className="px-2 py-1">Cut(m)</th>
                          <th className="px-2 py-1">Weight(kg)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/70">
                        {rebarSummary.rows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-2 py-3 text-center text-zinc-500">
                              Place RC Columns, Beams, Slabs, or Footings to auto-generate BS 8666 bar bending schedule.
                            </td>
                          </tr>
                        ) : (
                          rebarSummary.rows.map((r) => (
                            <tr key={r.barMark} className="text-zinc-200">
                              <td className="px-2 py-1 text-cyan-300">{r.barMark}</td>
                              <td className="px-2 py-1">{r.memberName}</td>
                              <td className="px-2 py-1">{r.barSize}</td>
                              <td className="px-2 py-1">{r.totalBars}</td>
                              <td className="px-2 py-1">{r.cutLengthM}</td>
                              <td className="px-2 py-1 font-semibold">{r.totalWeightKg}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Soil/Foundation Sizer & Concrete Mix */}
                <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-zinc-200">
                      Soil Bearing &amp; Pad Footing Sizer
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={soilType}
                        onChange={(e) => setSoilType(e.target.value as SoilType)}
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px] text-zinc-100"
                      >
                        {Object.entries(SOIL_BEARING_KPA).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step={20}
                        min={50}
                        value={axialLoadKn}
                        onChange={(e) => setAxialLoadKn(Math.max(50, Number(e.target.value) || 100))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-zinc-100"
                        title="Column Axial Load (kN)"
                      />
                    </div>
                    <div className="flex items-center justify-between rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-[11px]">
                      <div>
                        <div className="text-cyan-300">
                          Pad: {footingDesign.sideM}×{footingDesign.sideM}×{footingDesign.depthM}m
                        </div>
                        <div
                          className={`text-[10px] ${
                            footingDesign.fosPass ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          FOS = {footingDesign.fosGeotech} ({footingDesign.fosPass ? 'PASS >= 2.5' : 'LOW < 2.5'}) · {footingDesign.actualPressureKpa}/{footingDesign.allowableKpa} kPa
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onAddBimObject('struct_footing', {
                            width: footingDesign.sideM,
                            height: footingDesign.depthM,
                            depth: footingDesign.sideM,
                          })
                        }
                        className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-sans font-semibold text-cyan-300 hover:bg-cyan-500/30"
                      >
                        Place Footing
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-zinc-800 pt-2 space-y-1.5">
                    <div className="text-xs font-semibold text-zinc-200">
                      Concrete Mix Batching (+5% Waste)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={mixGrade}
                        onChange={(e) => setMixGrade(e.target.value as ConcreteMixGrade)}
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px] text-zinc-100"
                      >
                        <option value="1:2:4">1:2:4 (C20 Slabs)</option>
                        <option value="1:1.5:3">1:1.5:3 (C25 Cols/Beams)</option>
                        <option value="1:1:2">1:1:2 (C30 Heavy)</option>
                      </select>
                      <input
                        type="number"
                        step={0.5}
                        min={0.1}
                        placeholder={`${boqReport.concreteM3Net || 1} m³`}
                        value={mixVolOverride}
                        onChange={(e) => setMixVolOverride(e.target.value)}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-zinc-100"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1 rounded border border-zinc-800 bg-zinc-950 p-2 font-mono text-[10px]">
                      <span>Vol (+5%): {concreteMix.withWastageM3} m³</span>
                      <span className="text-amber-300">Cement: {concreteMix.cementBags50kg} bags</span>
                      <span>Sand: {concreteMix.sandTonnes} t</span>
                      <span>Ballast: {concreteMix.ballastTonnes} t</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'site' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Terrain & Cut/Fill */}
              <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">
                    Site Grading &amp; Cut/Fill Volume Math
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onAddBimObject('site_terrain', {
                        terrainGrid: createDefaultTerrainGrid(24, 12),
                      })
                    }
                    className="rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] text-cyan-300 hover:bg-cyan-500/30"
                  >
                    + Terrain Grid
                  </button>
                </div>

                {cutFillReport ? (
                  <div className="space-y-2">
                    <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                      <div className="flex justify-between">
                        <span>Target Grading FFL (m)</span>
                        <span className="font-mono text-cyan-300">
                          {cutFillReport.targetElev.toFixed(2)} m
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-0.8}
                        max={0.8}
                        step={0.05}
                        value={cutFillReport.targetElev}
                        onChange={(e) => onUpdateTerrainTarget(Number(e.target.value))}
                        className="h-1.5 w-full accent-cyan-400"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
                        <div className="text-[10px] text-zinc-500">Cut Volume</div>
                        <div className="font-bold text-amber-300">{cutFillReport.cutVolumeM3} m³</div>
                      </div>
                      <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
                        <div className="text-[10px] text-zinc-500">Fill Volume</div>
                        <div className="font-bold text-emerald-300">{cutFillReport.fillVolumeM3} m³</div>
                      </div>
                      <div className="col-span-2 rounded border border-zinc-800 bg-zinc-950 p-2 flex justify-between">
                        <span className="text-zinc-400">Net Spoil / Borrow</span>
                        <span className="font-bold text-cyan-300">{cutFillReport.netBalanceM3} m³</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">
                    Click "+ Terrain Grid" to generate a 24×24m contoured site mesh and calculate live earthwork Cut &amp; Fill volumes.
                  </p>
                )}

                <div className="border-t border-zinc-800 pt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onAddBimObject('site_boundary')}
                    className="flex-1 rounded border border-zinc-700 bg-zinc-900 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/60"
                  >
                    + Property Boundary
                  </button>
                  <button
                    type="button"
                    onClick={onExportTotalStation}
                    className="flex-1 rounded border border-cyan-500/40 bg-cyan-500/15 py-1.5 text-xs text-cyan-300 hover:bg-cyan-500/25"
                  >
                    Total Station .CSV
                  </button>
                </div>
              </div>

              {/* GPS Datum & Environmental Simulation */}
              <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                  <Compass className="h-3.5 w-3.5 text-cyan-400" />
                  <span>GPS Geodetic Datum &amp; Physics Overlays</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="flex flex-col gap-0.5 text-[10px] text-zinc-400">
                    <span>Latitude</span>
                    <input
                      type="number"
                      step={0.0001}
                      value={gpsOrigin.lat}
                      onChange={(e) =>
                        onChangeGpsOrigin({ ...gpsOrigin, lat: Number(e.target.value) || -1.2921 })
                      }
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-zinc-400">
                    <span>Longitude</span>
                    <input
                      type="number"
                      step={0.0001}
                      value={gpsOrigin.lon}
                      onChange={(e) =>
                        onChangeGpsOrigin({ ...gpsOrigin, lon: Number(e.target.value) || 36.8219 })
                      }
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-zinc-400">
                    <span>RL (m ASL)</span>
                    <input
                      type="number"
                      step={1}
                      value={gpsOrigin.elevation}
                      onChange={(e) =>
                        onChangeGpsOrigin({ ...gpsOrigin, elevation: Number(e.target.value) || 1661 })
                      }
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                    />
                  </label>
                </div>

                <div className="space-y-2 border-t border-zinc-800 pt-2">
                  <button
                    type="button"
                    onClick={onToggleSunPath}
                    className={`flex w-full items-center justify-between rounded border px-3 py-2 text-xs font-medium ${
                      showSunPath
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Sun className="h-3.5 w-3.5 text-amber-400" />
                      Solar Sun-Path Arc &amp; Shadow Study
                    </span>
                    <span className="font-mono text-[10px]">
                      {showSunPath ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleCfdWind}
                    className={`flex w-full items-center justify-between rounded border px-3 py-2 text-xs font-medium ${
                      showCfdWind
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Wind className="h-3.5 w-3.5 text-cyan-400" />
                      CFD Aerodynamic Wind Streamlines
                    </span>
                    <span className="font-mono text-[10px]">
                      {showCfdWind ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Point Cloud Importer */}
              <div className="space-y-2 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">
                    LiDAR / Survey Point-Cloud (.CSV / .XYZ)
                  </span>
                  <label className="flex cursor-pointer items-center gap-1 rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-cyan-300 hover:bg-zinc-700">
                    <Upload className="h-3 w-3" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept=".csv,.xyz,.txt"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImportPointCloudFile(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <textarea
                  value={pointCloudText}
                  onChange={(e) => setPointCloudText(e.target.value)}
                  rows={6}
                  className="w-full rounded border border-zinc-700 bg-zinc-950 p-2 font-mono text-[10px] text-zinc-200 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parsePointCloudText(pointCloudText, gpsOrigin);
                    if (parsed.pointCount > 0) {
                      onAddBimObject(
                        'point_cloud',
                        { pointCloudData: { positions: parsed.positions, colors: parsed.colors } },
                        { x: 0, y: 0, z: 0 },
                        `Point Cloud (${parsed.pointCount} pts)`
                      );
                    }
                  }}
                  className="w-full rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
                >
                  Load Point-Cloud into 3D Scene
                </button>
              </div>
            </div>
          )}

          {activeTab === 'boq' && (
            <div className="space-y-4">
              {/* BOQ Summary Cards */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 font-mono">
                <div className="rounded border border-zinc-800 bg-zinc-900/70 p-2.5">
                  <div className="text-[10px] text-zinc-500">Substructure</div>
                  <div className="text-sm font-bold text-zinc-100">
                    KES {boqReport.substructureKes.toLocaleString()}
                  </div>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-900/70 p-2.5">
                  <div className="text-[10px] text-zinc-500">Superstructure &amp; Labor</div>
                  <div className="text-sm font-bold text-zinc-100">
                    KES {boqReport.superstructureKes.toLocaleString()}
                  </div>
                </div>
                <div className="rounded border border-cyan-500/40 bg-cyan-500/10 p-2.5">
                  <div className="text-[10px] text-cyan-300">Total Estimated 5D Cost</div>
                  <div className="text-sm font-bold text-cyan-200">
                    KES {boqReport.totalKes.toLocaleString()} (${boqReport.totalUsd.toLocaleString()})
                  </div>
                </div>
                <div className="flex flex-col justify-between rounded border border-zinc-800 bg-zinc-900/70 p-2">
                  <div className="text-[10px] text-amber-300">
                    +5% Conc · +10% Wall · +7.5% Rebar
                  </div>
                  {onExportClientQuotePDF && (
                    <button
                      type="button"
                      onClick={onExportClientQuotePDF}
                      className="mt-1 flex items-center justify-center gap-1 rounded bg-emerald-500 px-2 py-1 font-sans text-[11px] font-bold text-zinc-950 hover:bg-emerald-400"
                    >
                      <Download className="h-3 w-3" />
                      <span>Client Quote (.PDF)</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Editable Local Material & Labor Unit Prices */}
              {onChangeBoqRates && (
                <div className="rounded-md border border-zinc-800 bg-zinc-900/50 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-200">
                    <span>Editable Local Market Unit Prices (KES)</span>
                    <button
                      type="button"
                      onClick={() => onChangeBoqRates(DEFAULT_BOQ_UNIT_RATES)}
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-400 hover:text-zinc-200"
                    >
                      Reset Defaults
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-[10px]">
                    {(
                      [
                        ['cementBag50kgKes', 'Cement (50kg Bag)'],
                        ['sandTonneKes', 'River Sand (/t)'],
                        ['ballastTonneKes', 'Ballast (/t)'],
                        ['rebarPerKgKes', 'Rebar Steel (/kg)'],
                        ['masonryPerM2Kes', 'Stone Wall (/m²)'],
                        ['roofPerM2Kes', 'Roof Tiles (/m²)'],
                        ['steelPerKgKes', 'Struct Steel (/kg)'],
                        ['glazingPerM2Kes', 'Glazing (/m²)'],
                        ['mepPerMKes', 'MEP Run (/m)'],
                        ['laborDayKes', 'Labor Crew (/day)'],
                      ] as [keyof BoqUnitRates, string][]
                    ).map(([key, label]) => (
                      <label key={key} className="flex flex-col gap-0.5 text-zinc-400">
                        <span>{label}</span>
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={boqRates[key]}
                          onChange={(e) =>
                            onChangeBoqRates({
                              ...boqRates,
                              [key]: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-cyan-300"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* BOQ Table */}
              <div className="max-h-48 overflow-y-auto rounded border border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900 text-[11px] text-zinc-400">
                    <tr>
                      <th className="px-3 py-1.5">Section</th>
                      <th className="px-3 py-1.5">Description</th>
                      <th className="px-3 py-1.5">Unit</th>
                      <th className="px-3 py-1.5">Net</th>
                      <th className="px-3 py-1.5">Waste</th>
                      <th className="px-3 py-1.5">Billed</th>
                      <th className="px-3 py-1.5 text-right">Amount (KES)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800 font-mono text-[11px]">
                    {boqReport.items.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-4 text-center font-sans text-zinc-500">
                          Place BIM walls, slabs, structural frames, or MEP runs to generate live BOQ takeoffs.
                        </td>
                      </tr>
                    ) : (
                      boqReport.items.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-1.5 text-zinc-400">{item.section}</td>
                          <td className="px-3 py-1.5 font-sans text-zinc-200">{item.item}</td>
                          <td className="px-3 py-1.5">{item.unit}</td>
                          <td className="px-3 py-1.5">{item.netQty}</td>
                          <td className="px-3 py-1.5 text-amber-300">+{item.wastagePct}%</td>
                          <td className="px-3 py-1.5 font-semibold text-cyan-300">{item.billedQty}</td>
                          <td className="px-3 py-1.5 text-right">{item.amountKes.toLocaleString()}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* 4D Gantt Schedule */}
              <div className="space-y-2 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">
                    4D Construction Phasing Schedule (Weeks 1–10)
                  </span>
                  <button
                    type="button"
                    onClick={onToggleGanttSync}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                      ganttSyncEnabled
                        ? 'bg-cyan-500 text-zinc-950'
                        : 'border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-cyan-500/60'
                    }`}
                  >
                    {ganttSyncEnabled ? '4D Gantt Sync ON' : 'Sync 4D Timeline to Gantt'}
                  </button>
                </div>

                <div className="space-y-1">
                  {ganttPhases.map((p) => (
                    <div key={p.week} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                      <div className="col-span-4 truncate text-zinc-300">{p.label}</div>
                      <div className="col-span-6 h-3 rounded bg-zinc-950 border border-zinc-800 relative overflow-hidden">
                        <div
                          style={{
                            left: `${(p.week - 1) * 10}%`,
                            width: '10%',
                          }}
                          className={`absolute top-0 bottom-0 rounded-sm ${
                            p.count > 0 ? 'bg-cyan-500' : 'bg-zinc-700'
                          }`}
                        />
                      </div>
                      <div className="col-span-2 text-right font-mono text-[10px] text-zinc-400">
                        {p.count} elem{p.count === 1 ? '' : 's'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'nodes' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="text-xs font-semibold text-cyan-300">
                  Node 1 · Parametric Inputs
                </div>
                <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                  <span>Assembly Template</span>
                  <select
                    value={nodeTemplate}
                    onChange={(e) =>
                      setNodeTemplate(
                        e.target.value as
                          | 'portal_frame'
                          | 'column_grid'
                          | 'curtain_facade'
                          | 'truss_roof'
                      )
                    }
                    className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
                  >
                    <option value="portal_frame">RC Columns + Steel Portal Trusses</option>
                    <option value="column_grid">Foundation Pad + Column Grid</option>
                    <option value="curtain_facade">Parametric Curtain Wall Bay</option>
                    <option value="truss_roof">Arrayed Roof Truss System</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                    <span>Span / Width (m)</span>
                    <input
                      type="number"
                      step={0.5}
                      min={2}
                      value={nodeSpan}
                      onChange={(e) => setNodeSpan(Math.max(2, Number(e.target.value) || 6))}
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                    <span>Story Height (m)</span>
                    <input
                      type="number"
                      step={0.2}
                      min={2.2}
                      value={nodeHeight}
                      onChange={(e) => setNodeHeight(Math.max(2.2, Number(e.target.value) || 3.2))}
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                    <span>Bays / Grid Count</span>
                    <input
                      type="number"
                      min={2}
                      max={8}
                      value={nodeBays}
                      onChange={(e) => setNodeBays(Math.max(2, Math.min(8, Number(e.target.value) || 4)))}
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                    <span>Bay Spacing (m)</span>
                    <input
                      type="number"
                      step={0.5}
                      min={2}
                      value={nodeSpacing}
                      onChange={(e) => setNodeSpacing(Math.max(2, Number(e.target.value) || 4))}
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="text-xs font-semibold text-amber-300">
                  Node 2 · Constraint &amp; Structural Solver
                </div>
                <div className="space-y-2 rounded border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-300">
                  <div>→ Pitch Rise = 0.14 × {nodeSpan}m = {(nodeSpan * 0.14).toFixed(2)}m</div>
                  <div>→ Total Length = {(nodeBays * nodeSpacing).toFixed(1)}m</div>
                  <div>→ Min Pad Footing = {footingDesign.sideM}×{footingDesign.sideM}m</div>
                  <div>→ Auto-Tag Week = Wk 2 / Wk 4 / Wk 6</div>
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div>
                  <div className="text-xs font-semibold text-emerald-300">
                    Node 3 · Bake Parametric BIM Geometry
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Compiles parametric node rules directly into live 3D BIM &amp; structural elements on the active floor level.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRunParametricNodes}
                  className="w-full rounded bg-cyan-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-cyan-400"
                >
                  Generate Parametric Assembly
                </button>
              </div>
            </div>
          )}

          {activeTab === 'code' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Kenya Building Code & Eurocode Checker */}
              <div className="space-y-2 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="text-xs font-semibold text-zinc-200">
                  Kenya Building Code / Eurocode Compliance
                </div>
                <div className="space-y-1.5">
                  {codeAudit.map((r) => (
                    <div
                      key={r.code}
                      className={`rounded border p-2 text-xs ${
                        r.status === 'pass'
                          ? 'border-emerald-500/30 bg-emerald-500/10'
                          : r.status === 'warn'
                          ? 'border-amber-500/40 bg-amber-500/10'
                          : 'border-rose-500/40 bg-rose-500/10'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {r.code}
                        </span>
                        <span className="font-mono text-[10px] uppercase">{r.status}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-200">{r.rule}</div>
                      <div className="text-[10px] text-zinc-400">{r.detail}</div>
                    </div>
                  ))}
                </div>

                {/* Manufacturer BIM Catalog */}
                <div className="border-t border-zinc-800 pt-2 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                    <Package className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Manufacturer BIM Catalog</span>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {MANUFACTURER_CATALOG.map((item: ManufacturerCatalogItem) => (
                      <button
                        key={item.sku}
                        type="button"
                        onClick={() =>
                          onAddBimObject(
                            item.kind,
                            item.params,
                            undefined,
                            `${item.brand} ${item.product}`,
                            item.sku
                          )
                        }
                        className="flex w-full items-center justify-between rounded border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-left hover:border-cyan-500/50"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate text-[11px] font-medium text-zinc-100">
                            {item.brand} · {item.product}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {item.spec} · KES {item.unitPriceKes.toLocaleString()}
                          </div>
                        </div>
                        <Plus className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Regulatory Title Block Editor + Blueprint / Pro Exports */}
              <div className="lg:col-span-2 space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                    <Ruler className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Regulatory Approval Title Block (NCA / EBK / BORAQS)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(['A1', 'A3'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onChangeTitleBlock({ ...titleBlock, paperSize: sz })}
                        className={`rounded px-2.5 py-0.5 font-mono text-xs font-semibold ${
                          titleBlock.paperSize === sz
                            ? 'bg-cyan-500 text-zinc-950'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {(
                    [
                      ['projectTitle', 'Project Title'],
                      ['clientName', 'Client / Developer'],
                      ['plotLrNo', 'Plot / LR No.'],
                      ['county', 'County Approval Authority'],
                      ['ncaNo', 'NCA Registration No.'],
                      ['ebkNo', 'EBK Engineer No.'],
                      ['boraqsNo', 'BORAQS Architect No.'],
                      ['drawnBy', 'Drawn By'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex flex-col gap-1 text-[10px] text-zinc-400">
                      <span>{label}</span>
                      <input
                        type="text"
                        value={titleBlock[key]}
                        onChange={(e) =>
                          onChangeTitleBlock({ ...titleBlock, [key]: e.target.value })
                        }
                        className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </label>
                  ))}
                </div>

                <div className="rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  Generated PDF blueprints include the NCA / EBK / BORAQS Stamp Block plus Appendix Page 2 stamped with: <span className="font-semibold">&quot;Preliminary Design - Requires Licensed Engineer Stamp&quot;</span>.
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-1">
                  <button
                    type="button"
                    onClick={onExportBlueprintPDF}
                    className="flex items-center justify-center gap-1.5 rounded bg-cyan-500 px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-cyan-400 sm:col-span-2"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export {titleBlock.paperSize} Blueprint PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportDXF}
                    className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-cyan-500/60"
                  >
                    Export .DXF
                  </button>
                  <button
                    type="button"
                    onClick={onExportIFC}
                    className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-cyan-500/60"
                  >
                    Export .IFC
                  </button>
                  <button
                    type="button"
                    onClick={onExportCncCSV}
                    className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-cyan-500/60"
                  >
                    CNC Cut-List .CSV
                  </button>
                  <button
                    type="button"
                    onClick={onExportTotalStation}
                    className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-cyan-500/60"
                  >
                    Total Station .CSV
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'projects' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Save & Teamwork Share */}
              <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                  <FolderKanban className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Save Current Project</span>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="Project Name..."
                    className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newProjectName.trim()) {
                        onSaveNamedProject?.(newProjectName.trim());
                      }
                    }}
                    className="rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
                  >
                    Save
                  </button>
                </div>

                <div className="border-t border-zinc-800 pt-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                    <Share2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Teamwork Collaboration</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Generate an instant project snapshot URL to share with clients or teammates, plus live same-browser multi-tab sync.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onCopyShareLink?.();
                      setShareCopied(true);
                      window.setTimeout(() => setShareCopied(false), 2000);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{shareCopied ? 'Share Link Copied to Clipboard!' : 'Copy Shareable Team Link (#project=)'}</span>
                  </button>
                </div>
              </div>

              {/* Saved Projects Library */}
              <div className="lg:col-span-2 space-y-2 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-200">
                  <span>My Saved Projects ({savedProjects.length})</span>
                  <span className="text-[10px] font-normal text-zinc-400">Stored locally · Instant switch</span>
                </div>

                {savedProjects.length === 0 ? (
                  <div className="rounded border border-zinc-800 bg-zinc-950 p-6 text-center text-xs text-zinc-500">
                    No saved projects yet. Enter a name on the left and click Save to store this project.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-[52vh] overflow-y-auto">
                    {savedProjects.map((proj) => (
                      <div
                        key={proj.id}
                        className="flex items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-950 px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          {renamingProjId === proj.id ? (
                            <input
                              type="text"
                              autoFocus
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={() => {
                                if (renameDraft.trim()) onRenameSavedProject?.(proj.id, renameDraft.trim());
                                setRenamingProjId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  if (renameDraft.trim()) onRenameSavedProject?.(proj.id, renameDraft.trim());
                                  setRenamingProjId(null);
                                }
                              }}
                              className="w-full rounded border border-cyan-500 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-100"
                            />
                          ) : (
                            <div
                              onDoubleClick={() => {
                                setRenamingProjId(proj.id);
                                setRenameDraft(proj.name);
                              }}
                              className="truncate text-xs font-semibold text-zinc-100 cursor-pointer hover:text-cyan-300"
                              title="Double-click to rename"
                            >
                              {proj.name}
                            </div>
                          )}
                          <div className="font-mono text-[10px] text-zinc-500">
                            {proj.data.objects.length} elements · Updated {new Date(proj.updatedAt).toLocaleString()}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onLoadSavedProject?.(proj.id);
                              onClose();
                            }}
                            className="rounded bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/30"
                          >
                            Load
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingProjId(proj.id);
                              setRenameDraft(proj.name);
                            }}
                            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:text-zinc-100"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateSavedProject?.(proj.id)}
                            title="Duplicate Project"
                            className="rounded border border-zinc-700 bg-zinc-900 p-1 text-zinc-300 hover:text-cyan-300"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSavedProject?.(proj.id)}
                            title="Delete Project"
                            className="rounded border border-zinc-700 bg-zinc-900 p-1 text-zinc-400 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export { getObjectConstructionWeek };
