import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Copy, KeyRound, Sliders, Trash2 } from 'lucide-react';
import {
  BuildingLevel,
  CadLayer,
  CadObject,
  MaterialPresetId,
  PrecisionUnit,
  Spatial5DParams,
} from '../types/cad';
import { getObjectConstructionWeek, isBimOrStructKind } from '../utils/bim';
import { computeObjectMetrics, isExtrudable2D } from '../utils/geometry';
import { MATERIAL_PRESETS } from '../utils/materials';
import { getPrefabCatalogItem } from '../utils/prefabs';
import {
  DEFAULT_SPATIAL_5D_PARAMS,
  generateProjected5D,
} from '../utils/spatial5d';

interface RightInspectorProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  selectedObjects: CadObject[];
  layers: CadLayer[];
  levels: BuildingLevel[];
  timelineTime: number;
  precisionUnit?: PrecisionUnit;
  onUpdateObject: (id: string, patch: Partial<CadObject>) => void;
  onDuplicateObject: (id: string) => void;
  onExtrudeSelected: () => void;
  onRecordKeyframe: (id: string) => void;
  onSeekKeyframe: (time: number) => void;
  onDeleteKeyframe: (id: string, time: number) => void;
}

const radToDeg = (r: number) => Number(((r * 180) / Math.PI).toFixed(2));
const degToRad = (d: number) => (d * Math.PI) / 180;

export const RightInspector: React.FC<RightInspectorProps> = ({
  collapsed,
  onToggleCollapse,
  selectedObjects,
  layers,
  levels,
  timelineTime,
  precisionUnit = 'm',
  onUpdateObject,
  onDuplicateObject,
  onExtrudeSelected,
  onRecordKeyframe,
  onSeekKeyframe,
  onDeleteKeyframe,
}) => {
  const obj = selectedObjects[0] ?? null;

  const spatial5dPreview = useMemo(() => {
    if (!obj || obj.kind !== 'spatial_5d') return null;
    return generateProjected5D(obj.params.spatial5d ?? DEFAULT_SPATIAL_5D_PARAMS);
  }, [obj]);

  const metrics = useMemo(() => {
    if (!obj) return null;
    return computeObjectMetrics(obj);
  }, [obj]);

  if (collapsed) {
    return (
      <aside className="z-20 flex w-9 flex-col items-center border-l border-zinc-800 bg-[#18181b] py-2">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand Inspector"
          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-cyan-300"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </aside>
    );
  }

  const numInputCls =
    'w-full rounded border border-zinc-700/80 bg-zinc-900 px-2 py-1 font-mono text-xs tabular-nums text-zinc-100 focus:border-cyan-500 focus:outline-none';

  const updateParam = (key: string, value: number | boolean | string) => {
    if (!obj) return;
    onUpdateObject(obj.id, {
      params: { ...obj.params, [key]: value },
    });
  };

  return (
    <aside className="z-20 flex w-72 shrink-0 flex-col border-l border-zinc-800 bg-[#18181b] select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
          <Sliders className="h-3.5 w-3.5 text-cyan-400" />
          <span>Inspector</span>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Collapse Inspector"
          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {!obj ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-zinc-500">
          <p>Select a 2D sketch or 3D solid to inspect transforms, dimensions, materials, and volume metrics.</p>
          <p className="mt-3 text-[11px] text-zinc-600">
            Tip: Shift+Click two solids in the Outliner to enable Boolean Union / Subtract.
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {/* Identity & Actions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={obj.name}
                onChange={(e) => onUpdateObject(obj.id, { name: e.target.value })}
                className="w-full rounded border border-zinc-800 bg-zinc-900/70 px-2 py-1 text-xs font-semibold text-zinc-100 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onDuplicateObject(obj.id)}
                title="Duplicate Object"
                className="rounded border border-zinc-700 bg-zinc-800 p-1.5 text-zinc-300 hover:border-cyan-500/60 hover:text-cyan-300"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Type:{' '}
                {obj.kind === 'prefab'
                  ? getPrefabCatalogItem(obj.params.prefabKind).label.toUpperCase()
                  : obj.kind.toUpperCase()}
              </span>
              {selectedObjects.length > 1 && (
                <span className="font-mono text-cyan-400">
                  {selectedObjects.length} selected
                </span>
              )}
            </div>

            {isExtrudable2D(obj) && (
              <button
                type="button"
                onClick={onExtrudeSelected}
                className="w-full rounded bg-cyan-500/20 border border-cyan-500/50 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/30"
              >
                Extrude 2D Shape to 3D Solid
              </button>
            )}
          </div>

          <div className="h-px bg-zinc-800" />

          {/* Transform: Position, Rotation, Scale */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold text-zinc-400">Transform</div>

            {/* Position */}
            <div className="space-y-1">
              <span className="text-[10px] text-zinc-500">Position (m)</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['x', 'y', 'z'] as const).map((axis) => (
                  <label key={`pos-${axis}`} className="flex flex-col gap-0.5">
                    <span className="font-mono text-[10px] text-zinc-500">
                      {axis.toUpperCase()}
                    </span>
                    <input
                      type="number"
                      step={0.1}
                      value={Number(obj.position[axis].toFixed(3))}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) {
                          onUpdateObject(obj.id, {
                            position: { ...obj.position, [axis]: v },
                          });
                        }
                      }}
                      className={numInputCls}
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Rotation */}
            <div className="space-y-1">
              <span className="text-[10px] text-zinc-500">Rotation (deg)</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['x', 'y', 'z'] as const).map((axis) => (
                  <label key={`rot-${axis}`} className="flex flex-col gap-0.5">
                    <span className="font-mono text-[10px] text-zinc-500">
                      {axis.toUpperCase()}
                    </span>
                    <input
                      type="number"
                      step={5}
                      value={radToDeg(obj.rotation[axis])}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) {
                          onUpdateObject(obj.id, {
                            rotation: { ...obj.rotation, [axis]: degToRad(v) },
                          });
                        }
                      }}
                      className={numInputCls}
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Scale */}
            <div className="space-y-1">
              <span className="text-[10px] text-zinc-500">Scale</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['x', 'y', 'z'] as const).map((axis) => (
                  <label key={`scl-${axis}`} className="flex flex-col gap-0.5">
                    <span className="font-mono text-[10px] text-zinc-500">
                      {axis.toUpperCase()}
                    </span>
                    <input
                      type="number"
                      step={0.1}
                      min={0.05}
                      value={Number(obj.scale[axis].toFixed(3))}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v) && v > 0.01) {
                          onUpdateObject(obj.id, {
                            scale: { ...obj.scale, [axis]: v },
                          });
                        }
                      }}
                      className={numInputCls}
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="h-px bg-zinc-800" />

          {/* Parametric Dimensions */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-zinc-400">
              Parametric Dimensions
            </div>

            {obj.kind === 'box' && (
              <div className="grid grid-cols-3 gap-1.5">
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Width</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.05}
                    value={obj.params.width ?? 2}
                    onChange={(e) =>
                      updateParam('width', Math.max(0.05, Number(e.target.value) || 0.1))
                    }
                    className={numInputCls}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Height</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.05}
                    value={obj.params.height ?? 2}
                    onChange={(e) =>
                      updateParam('height', Math.max(0.05, Number(e.target.value) || 0.1))
                    }
                    className={numInputCls}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Depth</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.05}
                    value={obj.params.depth ?? 2}
                    onChange={(e) =>
                      updateParam('depth', Math.max(0.05, Number(e.target.value) || 0.1))
                    }
                    className={numInputCls}
                  />
                </label>
              </div>
            )}

            {obj.kind === 'cylinder' && (
              <div className="grid grid-cols-3 gap-1.5">
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>R Top</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.02}
                    value={obj.params.radiusTop ?? obj.params.radius ?? 1}
                    onChange={(e) =>
                      updateParam(
                        'radiusTop',
                        Math.max(0.02, Number(e.target.value) || 0.1)
                      )
                    }
                    className={numInputCls}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>R Bot</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.02}
                    value={obj.params.radiusBottom ?? obj.params.radius ?? 1}
                    onChange={(e) =>
                      updateParam(
                        'radiusBottom',
                        Math.max(0.02, Number(e.target.value) || 0.1)
                      )
                    }
                    className={numInputCls}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Height</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.05}
                    value={obj.params.height ?? 2}
                    onChange={(e) =>
                      updateParam('height', Math.max(0.05, Number(e.target.value) || 0.1))
                    }
                    className={numInputCls}
                  />
                </label>
              </div>
            )}

            {(obj.kind === 'sphere' ||
              obj.kind === 'circle' ||
              obj.kind === 'arc') && (
              <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                <span>Radius (m)</span>
                <input
                  type="number"
                  step={0.1}
                  min={0.05}
                  value={obj.params.radius ?? 1}
                  onChange={(e) =>
                    updateParam('radius', Math.max(0.05, Number(e.target.value) || 0.1))
                  }
                  className={numInputCls}
                />
              </label>
            )}

            {obj.kind === 'cone' && (
              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Radius</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.05}
                    value={obj.params.radius ?? 1}
                    onChange={(e) =>
                      updateParam('radius', Math.max(0.05, Number(e.target.value) || 0.1))
                    }
                    className={numInputCls}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Height</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.05}
                    value={obj.params.height ?? 2}
                    onChange={(e) =>
                      updateParam('height', Math.max(0.05, Number(e.target.value) || 0.1))
                    }
                    className={numInputCls}
                  />
                </label>
              </div>
            )}

            {obj.kind === 'torus' && (
              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Major R</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.1}
                    value={obj.params.radius ?? 1.2}
                    onChange={(e) =>
                      updateParam('radius', Math.max(0.1, Number(e.target.value) || 0.2))
                    }
                    className={numInputCls}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Tube R</span>
                  <input
                    type="number"
                    step={0.05}
                    min={0.03}
                    value={obj.params.tube ?? 0.35}
                    onChange={(e) =>
                      updateParam('tube', Math.max(0.03, Number(e.target.value) || 0.05))
                    }
                    className={numInputCls}
                  />
                </label>
              </div>
            )}

            {obj.kind === 'polygon' && (
              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Radius</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.1}
                    value={obj.params.radius ?? 1}
                    onChange={(e) =>
                      updateParam('radius', Math.max(0.1, Number(e.target.value) || 0.2))
                    }
                    className={numInputCls}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Sides</span>
                  <input
                    type="number"
                    step={1}
                    min={3}
                    max={24}
                    value={obj.params.sides ?? 6}
                    onChange={(e) =>
                      updateParam(
                        'sides',
                        Math.max(3, Math.min(24, Math.round(Number(e.target.value) || 6)))
                      )
                    }
                    className={numInputCls}
                  />
                </label>
              </div>
            )}

            {obj.kind === 'extrusion' && (
              <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                <span>Extrude Depth (m)</span>
                <input
                  type="number"
                  step={0.1}
                  min={0.05}
                  value={obj.params.extrudeDepth ?? 1.5}
                  onChange={(e) =>
                    updateParam(
                      'extrudeDepth',
                      Math.max(0.05, Number(e.target.value) || 0.1)
                    )
                  }
                  className={numInputCls}
                />
              </label>
            )}

            {(obj.kind === 'box' ||
              obj.kind === 'cylinder' ||
              obj.kind === 'extrusion') && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Fillet</span>
                  <input
                    type="number"
                    step={0.02}
                    min={0}
                    max={0.5}
                    value={obj.params.fillet ?? 0}
                    onChange={(e) =>
                      onUpdateObject(obj.id, {
                        params: {
                          ...obj.params,
                          fillet: Math.max(0, Number(e.target.value) || 0),
                          chamfer: 0,
                        },
                      })
                    }
                    className={numInputCls}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Chamfer</span>
                  <input
                    type="number"
                    step={0.02}
                    min={0}
                    max={0.5}
                    value={obj.params.chamfer ?? 0}
                    onChange={(e) =>
                      onUpdateObject(obj.id, {
                        params: {
                          ...obj.params,
                          chamfer: Math.max(0, Number(e.target.value) || 0),
                          fillet: 0,
                        },
                      })
                    }
                    className={numInputCls}
                  />
                </label>
              </div>
            )}

            {obj.kind === 'text' && (
              <label className="flex flex-col gap-1 text-[10px] text-zinc-500">
                <span>Annotation Text</span>
                <input
                  type="text"
                  value={obj.params.textContent ?? ''}
                  onChange={(e) => updateParam('textContent', e.target.value)}
                  className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100 focus:border-cyan-500 focus:outline-none"
                />
              </label>
            )}

            {isBimOrStructKind(obj.kind) && (
              <div className="space-y-2 pt-1">
                {(obj.kind === 'bim_wall' ||
                  obj.kind === 'bim_door' ||
                  obj.kind === 'bim_window' ||
                  obj.kind === 'bim_slab' ||
                  obj.kind === 'bim_roof' ||
                  obj.kind === 'bim_stair' ||
                  obj.kind === 'bim_railing' ||
                  obj.kind === 'bim_curtain_wall' ||
                  obj.kind === 'struct_column' ||
                  obj.kind === 'struct_beam' ||
                  obj.kind === 'struct_footing' ||
                  obj.kind === 'struct_ibeam' ||
                  obj.kind === 'struct_truss' ||
                  obj.kind === 'struct_gusset' ||
                  obj.kind.startsWith('mep_')) && (
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                      <span>{obj.params.span !== undefined ? 'Span (m)' : 'Width (m)'}</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.1}
                        value={obj.params.span ?? obj.params.width ?? 3}
                        onChange={(e) => {
                          const v = Math.max(0.1, Number(e.target.value) || 0.2);
                          updateParam(obj.params.span !== undefined ? 'span' : 'width', v);
                        }}
                        className={numInputCls}
                      />
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                      <span>Height (m)</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.05}
                        value={obj.params.height ?? 2.8}
                        onChange={(e) =>
                          updateParam('height', Math.max(0.05, Number(e.target.value) || 0.2))
                        }
                        className={numInputCls}
                      />
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                      <span>{obj.params.thickness !== undefined ? 'Thick (m)' : 'Depth (m)'}</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0.04}
                        value={obj.params.thickness ?? obj.params.depth ?? 0.2}
                        onChange={(e) => {
                          const v = Math.max(0.04, Number(e.target.value) || 0.1);
                          updateParam(obj.params.thickness !== undefined ? 'thickness' : 'depth', v);
                        }}
                        className={numInputCls}
                      />
                    </label>
                  </div>
                )}

                {obj.kind === 'bim_roof' && (
                  <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                    <span>Roof Pitch (deg)</span>
                    <input
                      type="number"
                      step={2}
                      min={5}
                      max={55}
                      value={obj.params.pitchDeg ?? 22}
                      onChange={(e) =>
                        updateParam('pitchDeg', Math.max(5, Math.min(55, Number(e.target.value) || 22)))
                      }
                      className={numInputCls}
                    />
                  </label>
                )}

                {obj.kind === 'bim_stair' && (
                  <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                    <span>Riser Steps</span>
                    <input
                      type="number"
                      step={1}
                      min={4}
                      max={28}
                      value={obj.params.risers ?? 14}
                      onChange={(e) =>
                        updateParam('risers', Math.max(4, Math.min(28, Math.round(Number(e.target.value) || 14))))
                      }
                      className={numInputCls}
                    />
                  </label>
                )}

                {obj.kind === 'bim_curtain_wall' && (
                  <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                    <span>Glazing Panels</span>
                    <input
                      type="number"
                      step={1}
                      min={1}
                      max={16}
                      value={obj.params.panels ?? 5}
                      onChange={(e) =>
                        updateParam('panels', Math.max(1, Math.min(16, Math.round(Number(e.target.value) || 5))))
                      }
                      className={numInputCls}
                    />
                  </label>
                )}

                {obj.kind.startsWith('struct_') && (
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                      <span>Rebar Dia</span>
                      <select
                        value={obj.params.rebarBarDia ?? 16}
                        onChange={(e) => updateParam('rebarBarDia', Number(e.target.value))}
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 font-mono text-xs text-zinc-100 focus:border-cyan-500 focus:outline-none"
                      >
                        <option value={8}>Y8</option>
                        <option value={10}>Y10</option>
                        <option value={12}>Y12</option>
                        <option value={16}>Y16</option>
                        <option value={20}>Y20</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                      <span>DL (kN/m)</span>
                      <input
                        type="number"
                        step={1}
                        min={0}
                        value={obj.params.deadLoadKnM ?? 14}
                        onChange={(e) => updateParam('deadLoadKnM', Math.max(0, Number(e.target.value) || 0))}
                        className={numInputCls}
                      />
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                      <span>LL (kN/m)</span>
                      <input
                        type="number"
                        step={1}
                        min={0}
                        value={obj.params.liveLoadKnM ?? 8}
                        onChange={(e) => updateParam('liveLoadKnM', Math.max(0, Number(e.target.value) || 0))}
                        className={numInputCls}
                      />
                    </label>
                  </div>
                )}
                {obj.kind === 'spatial_5d' && (() => {
                  const s5 = obj.params.spatial5d ?? DEFAULT_SPATIAL_5D_PARAMS;
                  const updateS5 = (patch: Partial<Spatial5DParams>) => {
                    onUpdateObject(obj.id, {
                      params: {
                        ...obj.params,
                        spatial5d: { ...s5, ...patch },
                      },
                    });
                  };
                  const planes: [keyof Spatial5DParams['rotations'], string][] = [
                    ['xw', 'XW Plane'],
                    ['yw', 'YW Plane'],
                    ['zw', 'ZW Plane'],
                    ['xv', 'XV Plane'],
                    ['yv', 'YV Plane'],
                    ['zv', 'ZV Plane'],
                    ['wv', 'WV Plane'],
                  ];
                  return (
                    <div className="space-y-2 rounded border border-cyan-500/35 bg-cyan-500/5 p-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                          5D Spatial Geometry (X,Y,Z,W,V)
                        </span>
                        <label className="flex items-center gap-1 text-[10px] text-zinc-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(s5.autoSpin)}
                            onChange={(e) => updateS5({ autoSpin: e.target.checked })}
                            className="accent-cyan-400"
                          />
                          <span>Spin</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="flex flex-col gap-0.5 text-[10px] text-zinc-400">
                          <span>Hyper-Shape</span>
                          <select
                            value={s5.shape}
                            onChange={(e) =>
                              updateS5({ shape: e.target.value as 'penteract' | 'simplex5' })
                            }
                            className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px] text-zinc-100"
                          >
                            <option value="penteract">Penteract (5-Cube)</option>
                            <option value="simplex5">5-Simplex (Hexateron)</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-0.5 text-[10px] text-zinc-400">
                          <span>5D Radius (m)</span>
                          <input
                            type="number"
                            step={0.2}
                            min={0.5}
                            max={6}
                            value={s5.size ?? 1.85}
                            onChange={(e) =>
                              updateS5({ size: Math.max(0.5, Number(e.target.value) || 1.85) })
                            }
                            className={numInputCls}
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                        {planes.map(([key, label]) => {
                          const degVal = Math.round(((s5.rotations[key] ?? 0) * 180) / Math.PI);
                          return (
                            <label key={key} className="flex flex-col text-[10px] text-zinc-400">
                              <span className="flex justify-between font-mono">
                                <span>{label}</span>
                                <span className="text-cyan-300">{degVal}°</span>
                              </span>
                              <input
                                type="range"
                                min={0}
                                max={360}
                                step={1}
                                value={((degVal % 360) + 360) % 360}
                                onChange={(e) =>
                                  updateS5({
                                    rotations: {
                                      ...s5.rotations,
                                      [key]: (Number(e.target.value) * Math.PI) / 180,
                                    },
                                  })
                                }
                                className="h-1 cursor-pointer accent-cyan-400"
                              />
                            </label>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-zinc-800">
                        <label className="flex flex-col text-[10px] text-zinc-400">
                          <span className="font-mono">W-Slice {s5.wSlice.toFixed(1)}</span>
                          <input
                            type="range"
                            min={-1.5}
                            max={1.5}
                            step={0.1}
                            value={s5.wSlice}
                            onChange={(e) => updateS5({ wSlice: Number(e.target.value) })}
                            className="h-1 cursor-pointer accent-amber-400"
                          />
                        </label>
                        <label className="flex flex-col text-[10px] text-zinc-400">
                          <span className="font-mono">V-Slice {s5.vSlice.toFixed(1)}</span>
                          <input
                            type="range"
                            min={-1.5}
                            max={1.5}
                            step={0.1}
                            value={s5.vSlice}
                            onChange={(e) => updateS5({ vSlice: Number(e.target.value) })}
                            className="h-1 cursor-pointer accent-emerald-400"
                          />
                        </label>
                        <label className="flex flex-col text-[10px] text-zinc-400">
                          <span className="font-mono">Tol {s5.sliceTolerance.toFixed(1)}</span>
                          <input
                            type="range"
                            min={0.3}
                            max={3.0}
                            step={0.1}
                            value={s5.sliceTolerance}
                            onChange={(e) => updateS5({ sliceTolerance: Number(e.target.value) })}
                            className="h-1 cursor-pointer accent-cyan-400"
                          />
                        </label>
                      </div>

                      {spatial5dPreview && (
                        <div className="rounded border border-zinc-800 bg-zinc-900/80 p-1.5 font-mono text-[9px] text-zinc-400">
                          <div className="flex justify-between text-cyan-300">
                            <span>Active 5D Vertices: {spatial5dPreview.activeVerticesCount}</span>
                            <span>Struts: {spatial5dPreview.activeEdgesCount}</span>
                          </div>
                          {spatial5dPreview.vertices5D[0] && (
                            <div className="mt-0.5 truncate text-zinc-500">
                              V0=[{spatial5dPreview.vertices5D[0].map((v: number) => v.toFixed(2)).join(', ')}]
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {!obj.is3D &&
              (obj.kind === 'rectangle' ||
                obj.kind === 'circle' ||
                obj.kind === 'polygon' ||
                (obj.kind === 'polyline' && obj.params.closed)) && (
                <label className="flex items-center justify-between pt-1 text-xs text-zinc-300 cursor-pointer">
                  <span>Engineering Hatch Fill</span>
                  <input
                    type="checkbox"
                    checked={Boolean(obj.params.hatched)}
                    onChange={(e) => updateParam('hatched', e.target.checked)}
                    className="h-3.5 w-3.5 accent-cyan-500"
                  />
                </label>
              )}
          </div>

          <div className="h-px bg-zinc-800" />

          {/* Appearance & Layer */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-zinc-400">
              Material &amp; Layer
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                <span>Layer</span>
                <select
                  value={obj.layerId}
                  onChange={(e) => onUpdateObject(obj.id, { layerId: e.target.value })}
                  className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs text-zinc-200 focus:border-cyan-500 focus:outline-none"
                >
                  {layers.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                <span>Color</span>
                <div className="flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5">
                  <input
                    type="color"
                    value={obj.color || '#94a3b8'}
                    onChange={(e) => onUpdateObject(obj.id, { color: e.target.value })}
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-[10px] text-zinc-300">
                    {(obj.color || '#94a3b8').toUpperCase()}
                  </span>
                </div>
              </label>
            </div>

            {obj.is3D && (
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>Building Story</span>
                  <select
                    value={obj.levelId ?? ''}
                    onChange={(e) =>
                      onUpdateObject(obj.id, {
                        levelId: e.target.value || undefined,
                      })
                    }
                    className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs text-zinc-200 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="">Site / Global</option>
                    {levels.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                  <span>4D Gantt Week</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={obj.constructionWeek ?? getObjectConstructionWeek(obj)}
                    onChange={(e) =>
                      onUpdateObject(obj.id, {
                        constructionWeek: Math.max(
                          1,
                          Math.min(16, Math.round(Number(e.target.value) || 1))
                        ),
                      })
                    }
                    className={numInputCls}
                  />
                </label>
              </div>
            )}

            {obj.is3D && obj.kind !== 'prefab' && (
              <label className="flex flex-col gap-0.5 text-[10px] text-zinc-500">
                <span>PBR Material Preset</span>
                <select
                  value={obj.materialPreset ?? 'steel'}
                  onChange={(e) => {
                    const preset = e.target.value as MaterialPresetId;
                    onUpdateObject(obj.id, {
                      materialPreset: preset,
                      color: MATERIAL_PRESETS[preset].defaultColor,
                    });
                  }}
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus:border-cyan-500 focus:outline-none"
                >
                  {Object.values(MATERIAL_PRESETS).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {obj.kind === 'prefab' && (
              <p className="text-[10px] text-zinc-500">
                Uses multi-part architectural PBR materials per component.
              </p>
            )}
          </div>

          {obj.is3D && (
            <>
              <div className="h-px bg-zinc-800" />

              {/* 4D Keyframe Animation Track */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-zinc-400">
                    4D Keyframes
                  </span>
                  <button
                    type="button"
                    onClick={() => onRecordKeyframe(obj.id)}
                    className="flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-medium text-cyan-300 hover:bg-cyan-500/25"
                  >
                    <KeyRound className="h-2.5 w-2.5" />
                    <span>Set Key @ {timelineTime.toFixed(1)}s</span>
                  </button>
                </div>

                {(obj.keyframes?.length ?? 0) === 0 ? (
                  <p className="text-[10px] text-zinc-500">
                    Scrub the 4D timeline and record keys to animate position, rotation, or scale.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                    {obj.keyframes!.map((kf) => {
                      const isNear = Math.abs(kf.time - timelineTime) < 0.08;
                      return (
                        <div
                          key={kf.time}
                          className={`flex items-center justify-between rounded border px-2 py-1 text-[10px] ${
                            isNear
                              ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                              : 'border-zinc-800 bg-zinc-900/70 text-zinc-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSeekKeyframe(kf.time)}
                            className="flex flex-1 items-center gap-2 text-left hover:text-cyan-300"
                          >
                            <span className="font-mono font-semibold text-cyan-400">
                              {kf.time.toFixed(1)}s
                            </span>
                            <span className="truncate font-mono text-zinc-400">
                              ({kf.position.x.toFixed(1)}, {kf.position.y.toFixed(1)},{' '}
                              {kf.position.z.toFixed(1)})
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteKeyframe(obj.id, kf.time)}
                            title="Remove Keyframe"
                            className="ml-1 rounded p-0.5 text-zinc-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          <div className="h-px bg-zinc-800" />

          {/* Area / Volume & Bounding Box Readout */}
          {metrics && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-zinc-400">
                Engineering Metrics
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded border border-zinc-800 bg-zinc-900/60 p-2">
                  <div className="text-[10px] text-zinc-500">
                    {obj.is3D ? 'Surface Area' : 'Plan Area'}
                  </div>
                  <div className="font-mono text-xs font-semibold tabular-nums text-cyan-300">
                    {metrics.area.toFixed(3)} m²
                  </div>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-900/60 p-2">
                  <div className="text-[10px] text-zinc-500">Volume</div>
                  <div className="font-mono text-xs font-semibold tabular-nums text-cyan-300">
                    {metrics.volume.toFixed(3)} m³
                  </div>
                </div>
              </div>

              <div className="rounded border border-zinc-800 bg-zinc-900/60 p-2 font-mono text-[11px] tabular-nums space-y-1">
                <div className="flex justify-between text-zinc-400">
                  <span>
                    BBox ({precisionUnit === 'mm' ? '0.001 mm' : 'm'})
                  </span>
                  <span className="text-zinc-200">
                    {precisionUnit === 'mm'
                      ? `${(metrics.bboxSize.x * 1000).toFixed(3)} × ${(metrics.bboxSize.y * 1000).toFixed(3)} × ${(metrics.bboxSize.z * 1000).toFixed(3)}`
                      : `${metrics.bboxSize.x.toFixed(2)} × ${metrics.bboxSize.y.toFixed(2)} × ${metrics.bboxSize.z.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Min (X, Y, Z)</span>
                  <span className="text-zinc-300">
                    {precisionUnit === 'mm'
                      ? `${(metrics.bboxMin.x * 1000).toFixed(3)}, ${(metrics.bboxMin.y * 1000).toFixed(3)}, ${(metrics.bboxMin.z * 1000).toFixed(3)}`
                      : `${metrics.bboxMin.x.toFixed(2)}, ${metrics.bboxMin.y.toFixed(2)}, ${metrics.bboxMin.z.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Max (X, Y, Z)</span>
                  <span className="text-zinc-300">
                    {precisionUnit === 'mm'
                      ? `${(metrics.bboxMax.x * 1000).toFixed(3)}, ${(metrics.bboxMax.y * 1000).toFixed(3)}, ${(metrics.bboxMax.z * 1000).toFixed(3)}`
                      : `${metrics.bboxMax.x.toFixed(2)}, ${metrics.bboxMax.y.toFixed(2)}, ${metrics.bboxMax.z.toFixed(2)}`}
                  </span>
                </div>
                {obj.is3D && (
                  <div className="flex justify-between text-zinc-500 pt-0.5 border-t border-zinc-800/80">
                    <span>Mesh Topology</span>
                    <span>
                      {metrics.triangles} tris · {metrics.vertices} verts
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
