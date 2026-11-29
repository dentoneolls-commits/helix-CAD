import React, { useMemo, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Home,
  Layers,
  Lock,
  Plus,
  Ruler,
  Search,
  Shapes,
  Trash2,
  Building2,
  Trees,
  Unlock,
} from 'lucide-react';
import {
  BuildingLevel,
  CadLayer,
  CadObject,
  CadObjectKind,
  CadPrefabKind,
  MaterialPresetId,
} from '../types/cad';
import { BIM_CATALOG, isBimOrStructKind } from '../utils/bim';
import { MATERIAL_PRESETS } from '../utils/materials';
import { PREFAB_CATALOG, PrefabCategory } from '../utils/prefabs';

interface LeftOutlinerProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  objects: CadObject[];
  selectedIds: string[];
  onSelectObject: (id: string, multi: boolean) => void;
  onRenameObject: (id: string, name: string) => void;
  onToggleObjectVisible: (id: string) => void;
  onToggleObjectLock: (id: string) => void;
  onDeleteObject: (id: string) => void;
  layers: CadLayer[];
  activeLayerId: string;
  onSetActiveLayer: (id: string) => void;
  onAddLayer: () => void;
  onUpdateLayer: (id: string, patch: Partial<CadLayer>) => void;
  onAddPrefab: (kind: CadPrefabKind) => void;
  levels: BuildingLevel[];
  activeLevelId: string;
  onSetActiveLevel: (id: string) => void;
  onAddBimObject: (kind: CadObjectKind) => void;
}

type BuildTabCategory = 'all' | 'bim' | 'struct' | 'staging' | 'spatial5d' | PrefabCategory;

const CATEGORY_TABS: { id: BuildTabCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'bim', label: 'BIM/MEP' },
  { id: 'struct', label: 'Struct' },
  { id: 'staging', label: 'Staging' },
  { id: 'spatial5d', label: '5D Hyper' },
  { id: 'envelope', label: 'Walls' },
  { id: 'equipment', label: 'Equip' },
  { id: 'nature', label: 'Nature' },
];

export const LeftOutliner: React.FC<LeftOutlinerProps> = ({
  collapsed,
  onToggleCollapse,
  objects,
  selectedIds,
  onSelectObject,
  onRenameObject,
  onToggleObjectVisible,
  onToggleObjectLock,
  onDeleteObject,
  layers,
  activeLayerId,
  onSetActiveLayer,
  onAddLayer,
  onUpdateLayer,
  onAddPrefab,
  levels,
  activeLevelId,
  onSetActiveLevel,
  onAddBimObject,
}) => {
  const [tab, setTab] = useState<'outliner' | 'layers' | 'library'>('outliner');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [libCategory, setLibCategory] = useState<BuildTabCategory>('all');
  const [libSearch, setLibSearch] = useState('');

  const filteredBimItems = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return BIM_CATALOG.filter((item) => {
      if (libCategory === 'bim' && item.category !== 'bim' && item.category !== 'mep') return false;
      if (libCategory === 'struct' && item.category !== 'structural' && item.category !== 'site') return false;
      if (libCategory === 'staging' && item.category !== 'staging') return false;
      if (libCategory === 'spatial5d' && item.category !== 'spatial5d') return false;
      if (
        libCategory !== 'all' &&
        libCategory !== 'bim' &&
        libCategory !== 'struct' &&
        libCategory !== 'staging' &&
        libCategory !== 'spatial5d'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
      );
    });
  }, [libCategory, libSearch]);

  const filteredPrefabs = useMemo(() => {
    if (
      libCategory === 'bim' ||
      libCategory === 'struct' ||
      libCategory === 'staging' ||
      libCategory === 'spatial5d'
    ) {
      return [];
    }
    const q = libSearch.trim().toLowerCase();
    return PREFAB_CATALOG.filter((item) => {
      if (libCategory !== 'all' && item.category !== libCategory) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
      );
    });
  }, [libCategory, libSearch]);

  if (collapsed) {
    return (
      <aside className="z-20 flex w-9 flex-col items-center border-r border-zinc-800 bg-[#18181b] py-2">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand Outliner, Layers & Library"
          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-cyan-300"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="z-20 flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-[#18181b] select-none">
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-2 py-1.5">
        <div className="flex items-center gap-0.5 rounded bg-zinc-900 p-0.5">
          <button
            type="button"
            onClick={() => setTab('outliner')}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
              tab === 'outliner'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Shapes className="h-3.5 w-3.5" />
            <span>Scene</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('layers')}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
              tab === 'layers'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Layers</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('library')}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
              tab === 'library'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span>Build</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          title="Collapse Panel"
          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      {tab === 'outliner' ? (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-800/70 px-3 py-1.5 text-[11px] text-zinc-400">
            <span>Scene ({objects.length})</span>
            <select
              value={activeLevelId}
              onChange={(e) => onSetActiveLevel(e.target.value)}
              title="Active Story / Elevation Level"
              className="max-w-[125px] rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300 focus:border-cyan-500 focus:outline-none"
            >
              {levels.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.name} ({lvl.elevation >= 0 ? '+' : ''}
                  {lvl.elevation}m)
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
            {objects.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-zinc-500">
                Scene is empty. Add a 3D primitive, building prefab, or 2D sketch.
              </div>
            ) : (
              objects.map((obj) => {
                const isSelected = selectedIds.includes(obj.id);
                const isDimOrNote =
                  obj.kind === 'dimension_linear' ||
                  obj.kind === 'dimension_radial' ||
                  obj.kind === 'text';

                return (
                  <div
                    key={obj.id}
                    onClick={(e) => onSelectObject(obj.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                    onDoubleClick={() => {
                      setEditingId(obj.id);
                      setDraftName(obj.name);
                    }}
                    className={`group flex items-center justify-between rounded px-2 py-1.5 text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/40'
                        : 'text-zinc-300 hover:bg-zinc-800/80 border border-transparent'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {isBimOrStructKind(obj.kind) ? (
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      ) : obj.kind === 'prefab' ? (
                        <Trees className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      ) : obj.is3D ? (
                        <Box className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      ) : isDimOrNote ? (
                        <Ruler className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                      ) : (
                        <Shapes className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      )}

                      {editingId === obj.id ? (
                        <input
                          type="text"
                          value={draftName}
                          autoFocus
                          onChange={(e) => setDraftName(e.target.value)}
                          onBlur={() => {
                            if (draftName.trim()) {
                              onRenameObject(obj.id, draftName.trim());
                            }
                            setEditingId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (draftName.trim()) {
                                onRenameObject(obj.id, draftName.trim());
                              }
                              setEditingId(null);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full rounded bg-zinc-900 px-1 py-0.5 text-xs text-zinc-100 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                        />
                      ) : (
                        <span className="truncate">{obj.name}</span>
                      )}
                    </div>

                    <div className="ml-1 flex shrink-0 items-center gap-0.5 opacity-70 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleObjectVisible(obj.id);
                        }}
                        title={obj.visible ? 'Hide' : 'Show'}
                        className="rounded p-1 hover:bg-zinc-700"
                      >
                        {obj.visible ? (
                          <Eye className="h-3 w-3 text-zinc-300" />
                        ) : (
                          <EyeOff className="h-3 w-3 text-zinc-500" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleObjectLock(obj.id);
                        }}
                        title={obj.locked ? 'Unlock' : 'Lock'}
                        className="rounded p-1 hover:bg-zinc-700"
                      >
                        {obj.locked ? (
                          <Lock className="h-3 w-3 text-amber-400" />
                        ) : (
                          <Unlock className="h-3 w-3 text-zinc-500" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteObject(obj.id);
                        }}
                        title="Delete"
                        className="rounded p-1 hover:bg-zinc-700 hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : tab === 'layers' ? (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-800/70 px-3 py-1.5">
            <span className="text-[11px] text-zinc-400">
              CAD Layers ({layers.length})
            </span>
            <button
              type="button"
              onClick={onAddLayer}
              className="flex items-center gap-1 rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-zinc-700"
            >
              <Plus className="h-3 w-3" />
              <span>Add</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {layers.map((layer) => {
              const isActive = layer.id === activeLayerId;
              return (
                <div
                  key={layer.id}
                  onClick={() => onSetActiveLayer(layer.id)}
                  className={`rounded-md border p-2.5 text-xs transition-colors cursor-pointer space-y-2 ${
                    isActive
                      ? 'border-cyan-500/50 bg-cyan-500/10'
                      : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <input
                        type="color"
                        value={layer.color}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { color: e.target.value })
                        }
                        className="h-4 w-4 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                        title="Layer Color"
                      />
                      <span
                        className={`truncate font-medium ${
                          isActive ? 'text-cyan-200' : 'text-zinc-200'
                        }`}
                      >
                        {layer.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateLayer(layer.id, { visible: !layer.visible });
                        }}
                        title="Toggle Visibility"
                        className="rounded p-1 hover:bg-zinc-800"
                      >
                        {layer.visible ? (
                          <Eye className="h-3.5 w-3.5 text-zinc-300" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-zinc-500" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateLayer(layer.id, { locked: !layer.locked });
                        }}
                        title="Freeze / Lock Layer"
                        className="rounded p-1 hover:bg-zinc-800"
                      >
                        {layer.locked ? (
                          <Lock className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5 text-zinc-500" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Line Weight & Material Preset */}
                  <div
                    className="grid grid-cols-2 gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <label className="flex flex-col gap-0.5 text-[10px] text-zinc-400">
                      <span>Weight</span>
                      <select
                        value={layer.lineWeight}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, {
                            lineWeight: Number(e.target.value),
                          })
                        }
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 font-mono text-[11px] text-zinc-200 focus:border-cyan-500 focus:outline-none"
                      >
                        <option value={1}>1.0 px</option>
                        <option value={1.5}>1.5 px</option>
                        <option value={2}>2.0 px</option>
                        <option value={3}>3.0 px</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-0.5 text-[10px] text-zinc-400">
                      <span>Material</span>
                      <select
                        value={layer.materialPreset}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, {
                            materialPreset: e.target.value as MaterialPresetId,
                          })
                        }
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px] text-zinc-200 focus:border-cyan-500 focus:outline-none"
                      >
                        {Object.values(MATERIAL_PRESETS).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Search + Category Filter */}
          <div className="space-y-1.5 border-b border-zinc-800/70 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder="Search bricks, tiles, trees..."
                className="w-full rounded border border-zinc-700 bg-zinc-900 py-1 pr-2 pl-7 text-xs text-zinc-100 placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-4 gap-1">
              {CATEGORY_TABS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setLibCategory(cat.id)}
                  className={`rounded py-1 text-[10px] font-medium transition-colors ${
                    libCategory === cat.id
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-zinc-800/70 px-3 py-1 text-[10px] text-zinc-500">
            <span>Catalog ({filteredBimItems.length + filteredPrefabs.length})</span>
            <span>Click or Drag to 3D</span>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
            {filteredBimItems.length === 0 && filteredPrefabs.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-zinc-500">
                No matching BIM, staging, 5D, or nature items.
              </div>
            ) : (
              <>
                {filteredBimItems.map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        'application/x-helixcad-item',
                        JSON.stringify({ category: 'bim', kind: item.kind })
                      );
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => onAddBimObject(item.kind)}
                    className={`group flex w-full items-start justify-between gap-2 rounded border px-2.5 py-2 text-left transition-colors cursor-grab active:cursor-grabbing ${
                      item.category === 'spatial5d'
                        ? 'border-cyan-500/30 bg-cyan-500/10 hover:border-cyan-400/60 hover:bg-cyan-500/20'
                        : item.category === 'staging'
                        ? 'border-emerald-500/25 bg-emerald-500/5 hover:border-emerald-400/60 hover:bg-emerald-500/15'
                        : 'border-amber-500/25 bg-amber-500/5 hover:border-amber-400/60 hover:bg-amber-500/15'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200 group-hover:text-amber-100">
                        <span className="truncate">{item.label}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-400">
                        {item.summary}
                      </p>
                    </div>
                    <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400/70 group-hover:text-amber-300" />
                  </button>
                ))}
                {filteredPrefabs.map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        'application/x-helixcad-item',
                        JSON.stringify({ category: 'prefab', kind: item.kind })
                      );
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => onAddPrefab(item.kind)}
                    className="group flex w-full items-start justify-between gap-2 rounded border border-zinc-800 bg-zinc-900/50 px-2.5 py-2 text-left transition-colors hover:border-cyan-500/50 hover:bg-cyan-500/10 cursor-grab active:cursor-grabbing"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200 group-hover:text-cyan-200">
                        <span className="truncate">{item.label}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-400">
                        {item.summary}
                      </p>
                    </div>
                    <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500 group-hover:text-cyan-300" />
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
