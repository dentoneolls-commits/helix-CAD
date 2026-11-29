import React, { useRef, useState } from 'react';
import {
  Box,
  Circle,
  Compass,
  Cylinder,
  Download,
  FilePlus2,
  FolderOpen,
  Grid,
  Hexagon,
  Layers,
  Magnet,
  Maximize2,
  Minus,
  MousePointer,
  Move,
  PenTool,
  Redo2,
  RotateCw,
  Ruler,
  Save,
  Scaling,
  Scissors,
  Slash,
  Spline,
  Square,
  Triangle,
  Type,
  Undo2,
  ArrowUpFromLine,
  Combine,
  CornerUpRight,
  ChevronDown,
  Radius,
  Bot,
  Sun,
  LampDesk,
  MoonStar,
  SlidersHorizontal,
  Gauge,
  Building2,
  FlipHorizontal2,
  LayoutGrid,
  MapPin,
  Wind,
  Scan,
  CopyPlus,
  AlertTriangle,
  Eye,
  Footprints,
  FolderKanban,
  Sparkles,
  ArrowRightToLine,
  Orbit,
  Lock,
  Unlock,
} from 'lucide-react';
import {
  CameraNavMode,
  LightingEnvironmentMode,
  NavPreferences,
  PrecisionUnit,
  RenderMode,
  RenderQuality,
  SnapSettings,
  ToolMode,
  TransformMode,
  ViewMode,
} from '../types/cad';
import { StudioTabId } from './EngineeringStudioModal';
import { PWAInstallButton } from './PWAInstallButton';
import { NavPreferencesPopover } from './NavPreferencesPopover';
import { CurrencySelector } from './CurrencySelector';
import { CurrencyInfo } from '../utils/currency';

interface TopToolbarProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  cameraNavMode?: CameraNavMode;
  onChangeCameraNavMode?: (mode: CameraNavMode) => void;
  navPreferences?: NavPreferences;
  onChangeNavPreferences?: (patch: Partial<NavPreferences>) => void;
  onResetNavPreferences?: () => void;
  precisionUnit?: PrecisionUnit;
  onChangePrecisionUnit?: (u: PrecisionUnit) => void;
  renderMode: RenderMode;
  onChangeRenderMode: (mode: RenderMode) => void;
  lightingEnv: LightingEnvironmentMode;
  onChangeLightingEnv: (env: LightingEnvironmentMode) => void;
  sunElevation: number;
  onChangeSunElevation: (deg: number) => void;
  sunAzimuth: number;
  onChangeSunAzimuth: (deg: number) => void;
  shadowIntensity: number;
  onChangeShadowIntensity: (val: number) => void;
  renderQuality: RenderQuality;
  onChangeRenderQuality: (q: RenderQuality) => void;
  toolMode: ToolMode;
  onChangeToolMode: (tool: ToolMode) => void;
  transformMode: TransformMode;
  onChangeTransformMode: (mode: TransformMode) => void;
  snapSettings: SnapSettings;
  onToggleSnap: (key: keyof SnapSettings) => void;
  onAddPrimitive: (kind: 'box' | 'cylinder' | 'sphere' | 'cone' | 'torus') => void;
  onExtrudeSelected: () => void;
  onBooleanOp: (op: 'union' | 'subtract') => void;
  onApplyEdgeOp: (op: 'fillet' | 'chamfer') => void;
  canExtrude: boolean;
  canBoolean: boolean;
  canFillet: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoomFit: () => void;
  onNewProject: () => void;
  onSaveJSON: () => void;
  onLoadJSON: (file: File) => void;
  onExportSTL: () => void;
  onExportOBJ: () => void;
  onExportSVG: () => void;
  onExportPNG: () => void;
  onExportDXF: () => void;
  onExportIFC: () => void;
  onExportGLB: () => void;
  onExportCncCSV: () => void;
  onExportTotalStation: () => void;
  onExportBlueprintPDF: () => void;
  onExportClientQuotePDF?: () => void;
  onExportSTEP: () => void;
  isUnlocked: boolean;
  onOpenPaywall: () => void;
  selectedCurrency: string;
  onChangeCurrency: (code: string) => void;
  currencies: CurrencyInfo[];
  rates: Record<string, number>;
  rateSource: 'fallback' | 'live';
  onOpenStudio: (tab?: StudioTabId) => void;
  clashCount: number;
  showRebarOverlay: boolean;
  onToggleRebarOverlay: () => void;
  showSunPath: boolean;
  onToggleSunPath: () => void;
  showCfdWind: boolean;
  onToggleCfdWind: () => void;
  aiOpen: boolean;
  onToggleAi: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  viewMode,
  onChangeViewMode,
  cameraNavMode = 'orbit',
  onChangeCameraNavMode,
  navPreferences,
  onChangeNavPreferences,
  onResetNavPreferences,
  precisionUnit = 'm',
  onChangePrecisionUnit,
  renderMode,
  onChangeRenderMode,
  lightingEnv,
  onChangeLightingEnv,
  sunElevation,
  onChangeSunElevation,
  sunAzimuth,
  onChangeSunAzimuth,
  shadowIntensity,
  onChangeShadowIntensity,
  renderQuality,
  onChangeRenderQuality,
  toolMode,
  onChangeToolMode,
  transformMode,
  onChangeTransformMode,
  snapSettings,
  onToggleSnap,
  onAddPrimitive,
  onExtrudeSelected,
  onBooleanOp,
  onApplyEdgeOp,
  canExtrude,
  canBoolean,
  canFillet,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onZoomFit,
  onNewProject,
  onSaveJSON,
  onLoadJSON,
  onExportSTL,
  onExportOBJ,
  onExportSVG,
  onExportPNG,
  onExportDXF,
  onExportIFC,
  onExportGLB,
  onExportCncCSV,
  onExportTotalStation,
  onExportBlueprintPDF,
  onExportClientQuotePDF,
  onExportSTEP,
  isUnlocked,
  onOpenPaywall,
  selectedCurrency,
  onChangeCurrency,
  currencies,
  rates,
  rateSource,
  onOpenStudio,
  clashCount,
  showRebarOverlay,
  onToggleRebarOverlay,
  showSunPath,
  onToggleSunPath,
  showCfdWind,
  onToggleCfdWind,
  aiOpen,
  onToggleAi,
}) => {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [lightingMenuOpen, setLightingMenuOpen] = useState(false);
  const [navPrefsOpen, setNavPrefsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const iconBtn = (active: boolean, disabled = false) =>
    `flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
      disabled
        ? 'cursor-not-allowed text-zinc-600'
        : active
        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
        : 'text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 border border-transparent'
    }`;

  return (
    <header className="z-30 flex flex-col border-b border-zinc-800 bg-[#18181b] select-none">
      {/* Row 1: Primary Bar */}
      <div className="flex h-11 items-center justify-between gap-4 border-b border-zinc-800/80 px-3">
        <div className="flex items-center gap-4">
          <span className="font-display text-sm font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
            HelixCAD
          </span>

          <div className="h-4 w-px bg-zinc-800" />

          {/* Project File Actions */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onNewProject}
              title="New Empty Workspace"
              className={iconBtn(false)}
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>New</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onLoadJSON(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Open .JSON Project"
              className={iconBtn(false)}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Open</span>
            </button>

            <button
              type="button"
              onClick={onSaveJSON}
              title="Save .JSON Project"
              className={iconBtn(false)}
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>

            {/* Export Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((o) => !o)}
                className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isUnlocked
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-cyan-500/60 hover:text-cyan-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:border-amber-400'
                }`}
              >
                {isUnlocked ? (
                  <Download className="h-3.5 w-3.5 text-cyan-400" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-amber-400" />
                )}
                <span>Export</span>
                <ChevronDown className="h-3 w-3 text-zinc-400" />
              </button>

              {exportMenuOpen && (
                <div
                  onMouseLeave={() => setExportMenuOpen(false)}
                  className="absolute left-0 top-full z-40 mt-1 w-64 rounded-md border border-zinc-700 bg-[#1f1f24] py-1 shadow-xl"
                >
                  {!isUnlocked && (
                    <div className="mx-2 my-1 flex items-center justify-between rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">
                      <span className="font-semibold">Exports Locked</span>
                      <button
                        type="button"
                        onClick={() => {
                          setExportMenuOpen(false);
                          onOpenPaywall();
                        }}
                        className="rounded bg-amber-400 px-2 py-0.5 font-bold text-zinc-950 hover:bg-amber-300"
                      >
                        Unlock
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportBlueprintPDF();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs font-medium text-cyan-300 hover:bg-zinc-800"
                  >
                    <span>A1/A3 Blueprint (.PDF)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-amber-400">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5" />}
                      NCA/EBK
                    </span>
                  </button>
                  {onExportClientQuotePDF && (
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        onExportClientQuotePDF();
                      }}
                      className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs font-medium text-emerald-300 hover:bg-zinc-800"
                    >
                      <span>5D Client Quote (.PDF)</span>
                      <span className="flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                        {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                        BOQ
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportDXF();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>AutoCAD Drawing (.DXF)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      CAD
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportSTEP();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>3D Solid Exchange (.STEP)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      AP214
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportIFC();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>BIM Model (.IFC)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      IFC2X3
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportGLB();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>3D Binary (.GLB)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      glTF
                    </span>
                  </button>
                  <div className="my-1 border-t border-zinc-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportCncCSV();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>CNC Cut-List (.CSV)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      CAM
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportTotalStation();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>Total Station (.CSV)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      Survey
                    </span>
                  </button>
                  <div className="my-1 border-t border-zinc-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportSTL();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>3D Mesh (.STL)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      3D Print
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportOBJ();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>3D Geometry (.OBJ)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      Wavefront
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportSVG();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>2D Drawing (.SVG)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      Vector
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportPNG();
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800 hover:text-cyan-300"
                  >
                    <span>Viewport Snapshot (.PNG)</span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {!isUnlocked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                      Raster
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="h-4 w-px bg-zinc-800" />

          {/* Undo / Redo / Zoom */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className={iconBtn(false, !canUndo)}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              className={iconBtn(false, !canRedo)}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onZoomFit}
              title="Reset / Fit to Screen"
              className={iconBtn(false)}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Fit Screen</span>
            </button>
          </div>
        </div>

        {/* Center/Right: Render Shading, Lighting Studio, Quality, 2D/3D & AI */}
        <div className="flex items-center gap-2">
          {/* Render Mode */}
          <div className="hidden md:flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5">
            {(['shaded', 'wireframe', 'xray', 'pbr'] as RenderMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeRenderMode(m)}
                title={m === 'pbr' ? 'Realistic PBR Materials & Lighting' : m}
                className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  renderMode === m
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {m === 'pbr'
                  ? 'PBR'
                  : m === 'wireframe'
                  ? 'Wire'
                  : m === 'xray'
                  ? 'X-Ray'
                  : 'Shaded'}
              </button>
            ))}
          </div>

          {/* Lighting & Environment Switcher */}
          <div className="hidden lg:flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => onChangeLightingEnv('studio')}
              title="Clean Engineering Studio"
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                lightingEnv === 'studio'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <LampDesk className="h-3 w-3" />
              <span>Studio</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLightingEnv('outdoor')}
              title="Outdoor Natural Sunlight (with Sun Angle & Shadow controls)"
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                lightingEnv === 'outdoor'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sun className="h-3 w-3" />
              <span>Outdoor</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLightingEnv('showroom')}
              title="Dark Showroom Spotlight"
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                lightingEnv === 'showroom'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MoonStar className="h-3 w-3" />
              <span>Showroom</span>
            </button>
          </div>

          {/* Sun Angle & Shadow Controls Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setLightingMenuOpen((o) => !o)}
              title="Live Sun Angle & Shadow Intensity Sliders"
              className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                lightingMenuOpen || lightingEnv === 'outdoor'
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-cyan-500/60'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span className="hidden xl:inline">Sun &amp; Shadow</span>
            </button>

            {lightingMenuOpen && (
              <div
                onMouseLeave={() => setLightingMenuOpen(false)}
                className="absolute right-0 top-full z-40 mt-1 w-64 rounded-md border border-zinc-700 bg-[#1f1f24] p-3 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-200">
                  <span>Sun Angle &amp; Shadows</span>
                  <button
                    type="button"
                    onClick={() => onChangeLightingEnv('outdoor')}
                    className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300 hover:bg-amber-500/25"
                  >
                    Outdoor Sky
                  </button>
                </div>

                <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                  <div className="flex justify-between">
                    <span>Sun Elevation</span>
                    <span className="font-mono text-zinc-200">{sunElevation}°</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={85}
                    step={1}
                    value={sunElevation}
                    onChange={(e) => onChangeSunElevation(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-amber-400"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                  <div className="flex justify-between">
                    <span>Sun Azimuth</span>
                    <span className="font-mono text-zinc-200">{sunAzimuth}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={2}
                    value={sunAzimuth}
                    onChange={(e) => onChangeSunAzimuth(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-amber-400"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
                  <div className="flex justify-between">
                    <span>Shadow &amp; Key Light</span>
                    <span className="font-mono text-zinc-200">
                      {Math.round(shadowIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={shadowIntensity}
                    onChange={(e) => onChangeShadowIntensity(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-cyan-400"
                  />
                </label>

                <div className="flex items-center justify-between gap-1 pt-1 border-t border-zinc-800 text-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeLightingEnv('outdoor');
                      onChangeSunElevation(14);
                      onChangeSunAzimuth(112);
                    }}
                    className="flex-1 rounded bg-zinc-800 py-1 text-zinc-300 hover:bg-zinc-700"
                  >
                    Golden Hour
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeLightingEnv('outdoor');
                      onChangeSunElevation(64);
                      onChangeSunAzimuth(165);
                    }}
                    className="flex-1 rounded bg-zinc-800 py-1 text-zinc-300 hover:bg-zinc-700"
                  >
                    Midday Sun
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Render Quality Selector */}
          <div
            title="Viewport Render Quality (Fast Draft / Standard / Ultra Photorealistic)"
            className="hidden lg:flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5"
          >
            <Gauge className="mx-1 h-3 w-3 text-zinc-500" />
            {(['draft', 'standard', 'ultra'] as RenderQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onChangeRenderQuality(q)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  renderQuality === q
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {q === 'draft' ? 'Draft' : q === 'standard' ? 'Std' : 'Ultra'}
              </button>
            ))}
          </div>

          {/* 2D / 3D / 5D Mode Switcher */}
          <div className="flex items-center rounded border border-zinc-700 bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => onChangeViewMode('2d')}
              className={`rounded px-2 py-0.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === '2d'
                  ? 'bg-cyan-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              2D
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('3d')}
              className={`rounded px-2 py-0.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === '3d'
                  ? 'bg-cyan-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              3D
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio('templates5d')}
              title="Open 5D Spatial Geometry & 1-Click Architectural Templates"
              className="flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/15 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3 w-3" />
              <span>5D</span>
            </button>
          </div>

          {/* 360° Globe Turntable, 360° Room Panorama, 1.7m Walk & Nav Prefs */}
          {onChangeCameraNavMode && (
            <div className="hidden sm:flex items-center gap-0.5 rounded border border-zinc-800 bg-zinc-900 p-0.5">
              <button
                type="button"
                onClick={() =>
                  onChangeCameraNavMode(
                    cameraNavMode === 'turntable360' ? 'orbit' : 'turntable360'
                  )
                }
                title="360° Globe Turntable — Smooth Horizontal & Vertical Orbit without Gimbal Lock"
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
                onClick={() =>
                  onChangeCameraNavMode(
                    cameraNavMode === 'panorama360' ? 'orbit' : 'panorama360'
                  )
                }
                title="360° Room Panorama — Place camera at center of selected room & drag to look"
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
                onClick={() =>
                  onChangeCameraNavMode(cameraNavMode === 'walk' ? 'orbit' : 'walk')
                }
                title="1.7m Eye-Level WASD First-Person Walkthrough"
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  cameraNavMode === 'walk'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-emerald-300'
                }`}
              >
                <Footprints className="h-3 w-3" />
                <span>Walk</span>
              </button>
            </div>
          )}

          {/* Navigation Preferences Popover */}
          {navPreferences && onChangeNavPreferences && onResetNavPreferences && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setLightingMenuOpen(false);
                  setNavPrefsOpen((o) => !o);
                }}
                title="Navigation Preferences — Adjust Orbit Sensitivity, Zoom Speed, Pan Speed & FOV"
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  navPrefsOpen
                    ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-cyan-500/60'
                }`}
              >
                <Compass className="h-3 w-3 text-cyan-400" />
                <span className="hidden xl:inline">Nav Prefs</span>
              </button>

              {navPrefsOpen && (
                <NavPreferencesPopover
                  navPreferences={navPreferences}
                  onChange={onChangeNavPreferences}
                  onReset={onResetNavPreferences}
                  onClose={() => setNavPrefsOpen(false)}
                  align="right"
                />
              )}
            </div>
          )}

          {onChangePrecisionUnit && (
            <button
              type="button"
              onClick={() => onChangePrecisionUnit(precisionUnit === 'm' ? 'mm' : 'm')}
              title="Toggle coordinate readout precision (meters vs 0.001 mm)"
              className="hidden 2xl:inline-flex items-center rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[10px] font-semibold text-cyan-300 hover:border-cyan-500/60 whitespace-nowrap shrink-0"
            >
              {precisionUnit === 'mm' ? '0.001mm' : 'm'}
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenStudio('projects')}
            title="My Projects & Teamwork Live Share"
            className="hidden lg:flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs font-medium text-zinc-200 hover:border-cyan-500/60 hover:text-cyan-300 whitespace-nowrap shrink-0"
          >
            <FolderKanban className="h-3.5 w-3.5 text-cyan-400" />
            <span>Projects</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenStudio('bim')}
            title="Open BIM, Structural FEA, Site Civil, BOQ & Code Studio"
            className="flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/25 whitespace-nowrap shrink-0"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>BIM &amp; Eng</span>
            {clashCount > 0 && (
              <span className="flex items-center gap-0.5 rounded bg-rose-500 px-1 py-0.2 font-mono text-[10px] font-bold text-white">
                <AlertTriangle className="h-2.5 w-2.5" />
                {clashCount}
              </span>
            )}
          </button>

          {!isUnlocked ? (
            <button
              type="button"
              onClick={onOpenPaywall}
              title="Unlock CAD & PDF file exports ($50 single project or $200/month unlimited)"
              className="hidden sm:flex items-center gap-1 rounded border border-amber-500/50 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-amber-500/25 whitespace-nowrap shrink-0"
            >
              <Unlock className="h-3 w-3" />
              <span>Unlock Exports</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onToggleAi}
            title="Toggle HelixCAD AI Copilot"
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              aiOpen
                ? 'border-cyan-400 bg-cyan-500 text-zinc-950'
                : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>AI</span>
          </button>

          <CurrencySelector
            variant="header"
            selectedCurrency={selectedCurrency}
            onChangeCurrency={onChangeCurrency}
            currencies={currencies}
            rates={rates}
            rateSource={rateSource}
          />

          <PWAInstallButton />
        </div>
      </div>

      {/* Row 2: CAD Tools Ribbon */}
      <div className="flex h-11 items-center gap-2 overflow-x-auto px-3">
        {/* Select & Transform Gizmos */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onChangeToolMode('select')}
            title="Select (Esc)"
            className={iconBtn(toolMode === 'select')}
          >
            <MousePointer className="h-3.5 w-3.5" />
            <span>Select</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeToolMode('select');
              onChangeTransformMode('translate');
            }}
            title="Move Gizmo (W)"
            className={iconBtn(toolMode === 'select' && transformMode === 'translate')}
          >
            <Move className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeToolMode('select');
              onChangeTransformMode('rotate');
            }}
            title="Rotate Gizmo (E)"
            className={iconBtn(toolMode === 'select' && transformMode === 'rotate')}
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeToolMode('select');
              onChangeTransformMode('scale');
            }}
            title="Scale Gizmo (R)"
            className={iconBtn(toolMode === 'select' && transformMode === 'scale')}
          >
            <Scaling className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="h-5 w-px shrink-0 bg-zinc-800" />

        {/* 3D Primitives */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onAddPrimitive('box')}
            title="Create 3D Box"
            className={iconBtn(false)}
          >
            <Box className="h-3.5 w-3.5 text-cyan-400" />
            <span>Box</span>
          </button>
          <button
            type="button"
            onClick={() => onAddPrimitive('cylinder')}
            title="Create 3D Cylinder"
            className={iconBtn(false)}
          >
            <Cylinder className="h-3.5 w-3.5 text-cyan-400" />
            <span>Cyl</span>
          </button>
          <button
            type="button"
            onClick={() => onAddPrimitive('sphere')}
            title="Create 3D Sphere"
            className={iconBtn(false)}
          >
            <Circle className="h-3.5 w-3.5 text-cyan-400" />
            <span>Sphere</span>
          </button>
          <button
            type="button"
            onClick={() => onAddPrimitive('cone')}
            title="Create 3D Cone"
            className={iconBtn(false)}
          >
            <Triangle className="h-3.5 w-3.5 text-cyan-400" />
            <span>Cone</span>
          </button>
          <button
            type="button"
            onClick={() => onAddPrimitive('torus')}
            title="Create 3D Torus"
            className={iconBtn(false)}
          >
            <Radius className="h-3.5 w-3.5 text-cyan-400" />
            <span>Torus</span>
          </button>
        </div>

        <div className="h-5 w-px shrink-0 bg-zinc-800" />

        {/* 3D Solid Modeling Operations */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onExtrudeSelected}
            disabled={!canExtrude}
            title="Extrude selected 2D closed shape into 3D solid"
            className={iconBtn(false, !canExtrude)}
          >
            <ArrowUpFromLine className="h-3.5 w-3.5" />
            <span>Extrude</span>
          </button>
          <button
            type="button"
            onClick={() => onBooleanOp('union')}
            disabled={!canBoolean}
            title="Boolean Union (Shift+Click 2 solids in Outliner)"
            className={iconBtn(false, !canBoolean)}
          >
            <Combine className="h-3.5 w-3.5" />
            <span>Union</span>
          </button>
          <button
            type="button"
            onClick={() => onBooleanOp('subtract')}
            disabled={!canBoolean}
            title="Boolean Subtract (First minus Second solid)"
            className={iconBtn(false, !canBoolean)}
          >
            <Scissors className="h-3.5 w-3.5" />
            <span>Subtract</span>
          </button>
          <button
            type="button"
            onClick={() => onApplyEdgeOp('fillet')}
            disabled={!canFillet}
            title="Apply Fillet to selected solid"
            className={iconBtn(false, !canFillet)}
          >
            <CornerUpRight className="h-3.5 w-3.5" />
            <span>Fillet</span>
          </button>
          <button
            type="button"
            onClick={() => onApplyEdgeOp('chamfer')}
            disabled={!canFillet}
            title="Apply Chamfer to selected solid"
            className={iconBtn(false, !canFillet)}
          >
            <Slash className="h-3.5 w-3.5" />
            <span>Chamfer</span>
          </button>
        </div>

        <div className="h-5 w-px shrink-0 bg-zinc-800" />

        {/* 2D Precision Drafting Tools */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onChangeToolMode('line')}
            title="2D Line"
            className={iconBtn(toolMode === 'line')}
          >
            <Minus className="h-3.5 w-3.5 -rotate-45" />
            <span>Line</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('polyline')}
            title="2D Polyline (Enter or Double-Click to finish)"
            className={iconBtn(toolMode === 'polyline')}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>Poly</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('circle')}
            title="2D Circle"
            className={iconBtn(toolMode === 'circle')}
          >
            <Circle className="h-3.5 w-3.5" />
            <span>Circle</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('arc')}
            title="2D Arc (Center, Start, End)"
            className={iconBtn(toolMode === 'arc')}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Arc</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('rectangle')}
            title="2D Rectangle"
            className={iconBtn(toolMode === 'rectangle')}
          >
            <Square className="h-3.5 w-3.5" />
            <span>Rect</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('polygon')}
            title="2D Regular Polygon"
            className={iconBtn(toolMode === 'polygon')}
          >
            <Hexagon className="h-3.5 w-3.5" />
            <span>Poly6</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('spline')}
            title="2D Smooth Spline"
            className={iconBtn(toolMode === 'spline')}
          >
            <Spline className="h-3.5 w-3.5" />
            <span>Spline</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('hatch')}
            title="Toggle Hatch on closed 2D shape"
            className={iconBtn(toolMode === 'hatch')}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Hatch</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('dim_linear')}
            title="Linear Dimension"
            className={iconBtn(toolMode === 'dim_linear')}
          >
            <Ruler className="h-3.5 w-3.5" />
            <span>Dim</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('dim_radial')}
            title="Radial Dimension (click Circle/Arc)"
            className={iconBtn(toolMode === 'dim_radial')}
          >
            <Radius className="h-3.5 w-3.5" />
            <span>Rad</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('text')}
            title="Text Annotation"
            className={iconBtn(toolMode === 'text')}
          >
            <Type className="h-3.5 w-3.5" />
            <span>Text</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('offset')}
            title="Offset 2D Entity (+0.5m)"
            className={iconBtn(toolMode === 'offset')}
          >
            <CopyPlus className="h-3.5 w-3.5" />
            <span>Offset</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('trim')}
            title="Trim 2D Line at Click"
            className={iconBtn(toolMode === 'trim')}
          >
            <Scissors className="h-3.5 w-3.5" />
            <span>Trim</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('extend')}
            title="Extend 2D Line to Nearest Intersection (or +2m)"
            className={iconBtn(toolMode === 'extend')}
          >
            <ArrowRightToLine className="h-3.5 w-3.5" />
            <span>Extend</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('mirror')}
            title="Mirror Object Across Axis"
            className={iconBtn(toolMode === 'mirror')}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
            <span>Mirror</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('array')}
            title="Rectangular Grid Array"
            className={iconBtn(toolMode === 'array')}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Array</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('site_boundary')}
            title="Draft Cadastral Property Boundary Plot"
            className={iconBtn(toolMode === 'site_boundary')}
          >
            <MapPin className="h-3.5 w-3.5 text-rose-400" />
            <span>Plot</span>
          </button>
        </div>

        <div className="h-5 w-px shrink-0 bg-zinc-800" />

        {/* Precision Snapping Toggles */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onToggleSnap('gridSnap')}
            title="Grid Snap (F9)"
            className={iconBtn(snapSettings.gridSnap)}
          >
            <Grid className="h-3.5 w-3.5" />
            <span>Grid</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleSnap('objectSnap')}
            title="Object Snap: Endpoint, Midpoint, Center (F3)"
            className={iconBtn(snapSettings.objectSnap)}
          >
            <Magnet className="h-3.5 w-3.5" />
            <span>OSNAP</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleSnap('ortho')}
            title="Ortho 90° Lock (F8)"
            className={iconBtn(snapSettings.ortho)}
          >
            <span className="font-mono text-[11px] font-semibold">90°</span>
            <span>Ortho</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleSnap('polar')}
            title="Polar 45° Tracking (F10)"
            className={iconBtn(snapSettings.polar)}
          >
            <span className="font-mono text-[11px] font-semibold">45°</span>
            <span>Polar</span>
          </button>
        </div>

        <div className="h-5 w-px shrink-0 bg-zinc-800" />

        {/* Engineering Simulation Overlays */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleRebarOverlay}
            title="X-Ray Structural Rebar Cage Overlay"
            className={iconBtn(showRebarOverlay)}
          >
            <Scan className="h-3.5 w-3.5 text-amber-400" />
            <span>Rebar</span>
          </button>
          <button
            type="button"
            onClick={onToggleSunPath}
            title="Solar Sun-Path Arc & Daylight Study"
            className={iconBtn(showSunPath)}
          >
            <Sun className="h-3.5 w-3.5 text-amber-400" />
            <span>SunPath</span>
          </button>
          <button
            type="button"
            onClick={onToggleCfdWind}
            title="Animated CFD Wind Flow Streamlines"
            className={iconBtn(showCfdWind)}
          >
            <Wind className="h-3.5 w-3.5 text-cyan-400" />
            <span>CFD</span>
          </button>
        </div>
      </div>
    </header>
  );
};
