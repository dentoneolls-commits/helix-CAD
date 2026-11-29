import {
  CadLayer,
  CadObject,
  CadPrefabKind,
  CameraPreset,
  MaterialPresetId,
  RenderMode,
  SnapSettings,
  TransformMode,
  ViewMode,
} from '../types/cad';
import {
  computeObjectMetrics,
  extract2DShapePoints,
  isExtrudable2D,
  performBooleanOp,
} from './geometry';
import {
  BIM_CATALOG,
  createDefaultTerrainGrid,
  getBimCatalogItem,
  isBimOrStructKind,
} from './bim';
import { MATERIAL_PRESETS } from './materials';
import { getPrefabCatalogItem, PREFAB_CATALOG } from './prefabs';
import {
  export2DToSVG,
  exportProjectToJSON,
  exportSceneToOBJ,
  exportSceneToSTL,
} from './exporters';
import { DEFAULT_SPATIAL_5D_PARAMS } from './spatial5d';
import { createStarterProject, DEFAULT_LAYERS } from './starterProject';

export interface LiveCadState {
  objects: CadObject[];
  layers: CadLayer[];
  activeLayerId: string;
  selectedIds: string[];
  viewMode: ViewMode;
  renderMode: RenderMode;
  transformMode: TransformMode;
  snapSettings: SnapSettings;
}

export interface CadActionsBridge {
  stateRef: { current: LiveCadState };
  commitObjects: (next: CadObject[]) => void;
  setLayers: (next: CadLayer[]) => void;
  setActiveLayerId: (id: string) => void;
  setSelectedIds: (ids: string[]) => void;
  setViewMode: (m: ViewMode) => void;
  setRenderMode: (m: RenderMode) => void;
  setTransformMode: (m: TransformMode) => void;
  setSnapSettings: (s: SnapSettings) => void;
  applyCameraPreset: (preset: CameraPreset) => void;
  zoomFit: () => void;
  capturePNG: () => void;
  runCadCommand: (cmd: string) => void;
  exportProAsset?: (fmt: string) => void;
  loadTemplate?: (templateId: string, replaceScene: boolean) => void;
  pushLog: (text: string, type?: 'info' | 'output' | 'error') => void;
}

const uid = (prefix = 'ai') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const degToRad = (d: number) => (d * Math.PI) / 180;

function findObjectByIdOrName(
  objects: CadObject[],
  selectedIds: string[],
  idOrName?: string
): CadObject | undefined {
  if (!idOrName) return undefined;
  if (idOrName === 'selected') {
    return objects.find((o) => o.id === selectedIds[0]);
  }
  const byId = objects.find((o) => o.id === idOrName);
  if (byId) return byId;
  const lower = idOrName.trim().toLowerCase();
  return objects.find((o) => o.name.toLowerCase() === lower);
}

function findLayerByIdOrName(
  layers: CadLayer[],
  idOrName?: string
): CadLayer | undefined {
  if (!idOrName) return undefined;
  const byId = layers.find((l) => l.id === idOrName);
  if (byId) return byId;
  const lower = idOrName.trim().toLowerCase();
  return layers.find((l) => l.name.toLowerCase().includes(lower));
}

export function buildCompactSceneContext(state: LiveCadState) {
  return {
    view: state.viewMode,
    render: state.renderMode,
    selected: state.selectedIds,
    layers: state.layers.map((l) => ({ id: l.id, name: l.name, mat: l.materialPreset })),
    objects: state.objects.map((o) => {
      const compact: Record<string, unknown> = {
        id: o.id,
        name: o.name,
        kind: o.kind === 'prefab' ? `prefab:${o.params.prefabKind}` : o.kind,
        pos: o.position,
      };
      if (o.materialPreset) compact.mat = o.materialPreset;
      if (o.rotation.x !== 0 || o.rotation.y !== 0 || o.rotation.z !== 0) {
        compact.rotDeg = {
          x: Number(((o.rotation.x * 180) / Math.PI).toFixed(1)),
          y: Number(((o.rotation.y * 180) / Math.PI).toFixed(1)),
          z: Number(((o.rotation.z * 180) / Math.PI).toFixed(1)),
        };
      }
      if (o.scale.x !== 1 || o.scale.y !== 1 || o.scale.z !== 1) {
        compact.scale = o.scale;
      }
      if (!o.visible) compact.visible = false;
      if (o.locked) compact.locked = true;
      if (o.kind !== 'prefab' && o.kind !== 'csg') {
        compact.params = o.params;
      }
      return compact;
    }),
  };
}

export function executeAiToolCall(
  name: string,
  args: Record<string, unknown>,
  bridge: CadActionsBridge
): { result: Record<string, unknown>; summary: string; ok: boolean } {
  const st = bridge.stateRef.current;

  try {
    switch (name) {
      case 'batch_create_scene': {
        const rawItems = Array.isArray(args.items) ? args.items : [];
        if (rawItems.length === 0) {
          return {
            ok: false,
            summary: 'No items provided in batch_create_scene',
            result: { error: 'items array is empty' },
          };
        }

        const baseObjects = args.clearExisting ? [] : [...st.objects];
        const created: { id: string; name: string; kind: string }[] = [];
        const skipped: string[] = [];

        for (const raw of rawItems) {
          const item = raw as Record<string, unknown>;
          const category = String(item.category || 'prefab').toLowerCase();
          const kind = String(item.kind || '').toLowerCase();
          const x = typeof item.x === 'number' ? item.x : 0;
          const z = typeof item.z === 'number' ? item.z : 0;
          const rx = degToRad(typeof item.rx === 'number' ? item.rx : 0);
          const ry = degToRad(typeof item.ry === 'number' ? item.ry : 0);
          const rz = degToRad(typeof item.rz === 'number' ? item.rz : 0);
          const sx = typeof item.sx === 'number' ? Math.max(0.05, item.sx) : 1;
          const sy = typeof item.sy === 'number' ? Math.max(0.05, item.sy) : 1;
          const sz = typeof item.sz === 'number' ? Math.max(0.05, item.sz) : 1;

          if (category === 'prefab') {
            const catalogItem = PREFAB_CATALOG.find((p) => p.kind === kind);
            if (!catalogItem) {
              skipped.push(kind);
              continue;
            }
            const id = uid(kind);
            const objName = (item.name as string) || catalogItem.label;
            baseObjects.push({
              id,
              name: objName,
              kind: 'prefab',
              is3D: true,
              layerId: st.activeLayerId,
              visible: true,
              locked: false,
              color: MATERIAL_PRESETS[catalogItem.defaultMaterial].defaultColor,
              materialPreset: catalogItem.defaultMaterial,
              position: { x, y: typeof item.y === 'number' ? item.y : 0, z },
              rotation: { x: rx, y: ry, z: rz },
              scale: { x: sx, y: sy, z: sz },
              params: { prefabKind: catalogItem.kind },
            });
            created.push({ id, name: objName, kind });
          } else if (
            category === 'primitive' &&
            ['box', 'cylinder', 'sphere', 'cone', 'torus'].includes(kind)
          ) {
            const preset =
              (item.materialPreset as string) in MATERIAL_PRESETS
                ? (item.materialPreset as MaterialPresetId)
                : 'steel';
            const w = typeof item.width === 'number' ? Math.max(0.05, item.width) : 2;
            const h = typeof item.height === 'number' ? Math.max(0.05, item.height) : 2;
            const d = typeof item.depth === 'number' ? Math.max(0.05, item.depth) : 2;
            const r = typeof item.radius === 'number' ? Math.max(0.05, item.radius) : 1;
            const tube = typeof item.tube === 'number' ? Math.max(0.03, item.tube) : 0.3;
            const defaultY = kind === 'sphere' ? r : kind === 'torus' ? tube : h / 2;

            const params: CadObject['params'] = {};
            if (kind === 'box') {
              params.width = w;
              params.height = h;
              params.depth = d;
            } else if (kind === 'cylinder') {
              params.radiusTop = r;
              params.radiusBottom = r;
              params.height = h;
            } else if (kind === 'sphere') {
              params.radius = r;
            } else if (kind === 'cone') {
              params.radius = r;
              params.height = h;
            } else if (kind === 'torus') {
              params.radius = r;
              params.tube = tube;
            }
            if (typeof item.fillet === 'number' && item.fillet > 0) params.fillet = item.fillet;
            if (typeof item.chamfer === 'number' && item.chamfer > 0) params.chamfer = item.chamfer;

            const id = uid(kind);
            const objName = (item.name as string) || `${kind} ${baseObjects.length + 1}`;
            baseObjects.push({
              id,
              name: objName,
              kind: kind as CadObject['kind'],
              is3D: true,
              layerId: st.activeLayerId,
              visible: true,
              locked: false,
              color: (item.color as string) || MATERIAL_PRESETS[preset].defaultColor,
              materialPreset: preset,
              position: { x, y: typeof item.y === 'number' ? item.y : defaultY, z },
              rotation: { x: rx, y: ry, z: rz },
              scale: { x: sx, y: sy, z: sz },
              params,
            });
            created.push({ id, name: objName, kind });
          } else if (
            category === 'bim' ||
            category === 'structural' ||
            category === 'mep' ||
            category === 'staging' ||
            category === 'site' ||
            category === 'spatial5d' ||
            isBimOrStructKind(kind as CadObject['kind'])
          ) {
            const bimInfo = getBimCatalogItem(kind as CadObject['kind']);
            if (!bimInfo) {
              skipped.push(kind);
              continue;
            }
            const id = uid(kind);
            const objName = (item.name as string) || bimInfo.label;
            const preset =
              (item.materialPreset as string) in MATERIAL_PRESETS
                ? (item.materialPreset as MaterialPresetId)
                : bimInfo.defaultMaterial;
            const params: CadObject['params'] = {
              width: typeof item.width === 'number' ? item.width : undefined,
              height: typeof item.height === 'number' ? item.height : undefined,
              depth: typeof item.depth === 'number' ? item.depth : undefined,
              span: typeof item.span === 'number' ? item.span : undefined,
              thickness: typeof item.thickness === 'number' ? item.thickness : undefined,
              radius: typeof item.radius === 'number' ? item.radius : undefined,
              pitchDeg: typeof item.pitchDeg === 'number' ? item.pitchDeg : undefined,
              risers: typeof item.risers === 'number' ? item.risers : undefined,
              panels: typeof item.panels === 'number' ? item.panels : undefined,
              terrainGrid: kind === 'site_terrain' ? createDefaultTerrainGrid(24, 12) : undefined,
              spatial5d:
                kind === 'spatial_5d'
                  ? {
                      ...DEFAULT_SPATIAL_5D_PARAMS,
                      shape: item.shape === 'simplex5' ? 'simplex5' : 'penteract',
                      rotations: { ...DEFAULT_SPATIAL_5D_PARAMS.rotations },
                    }
                  : undefined,
            };
            baseObjects.push({
              id,
              name: objName,
              kind: bimInfo.kind,
              is3D: true,
              layerId: st.activeLayerId,
              constructionWeek: bimInfo.defaultWeek,
              visible: true,
              locked: false,
              color: (item.color as string) || MATERIAL_PRESETS[preset].defaultColor,
              materialPreset: preset,
              position: {
                x,
                y: typeof item.y === 'number' ? item.y : kind === 'spatial_5d' ? 2.4 : 0,
                z,
              },
              rotation: { x: rx, y: ry, z: rz },
              scale: { x: sx, y: sy, z: sz },
              params,
            });
            created.push({ id, name: objName, kind });
          } else if (category === '2d') {
            const rawPts = Array.isArray(item.points)
              ? (item.points as { x: number; z: number }[]).map((p) => ({
                  x: Number(p.x) || 0,
                  z: Number(p.z) || 0,
                }))
              : [{ x, z }];
            const id = uid(kind);
            const objName = (item.name as string) || `${kind} ${baseObjects.length + 1}`;
            baseObjects.push({
              id,
              name: objName,
              kind: kind as CadObject['kind'],
              is3D: false,
              layerId: st.activeLayerId,
              visible: true,
              locked: false,
              color: (item.color as string) || '#06b6d4',
              position: { x: 0, y: 0.01, z: 0 },
              rotation: { x: 0, y: 0, z: 0 },
              scale: { x: 1, y: 1, z: 1 },
              params: {
                points: rawPts,
                radius: typeof item.radius === 'number' ? item.radius : undefined,
                textContent: typeof item.textContent === 'string' ? item.textContent : undefined,
              },
            });
            created.push({ id, name: objName, kind });
          }
        }

        st.objects = baseObjects;
        const lastId = created[created.length - 1]?.id;
        st.selectedIds = lastId ? [lastId] : [];
        bridge.commitObjects(baseObjects);
        if (lastId) bridge.setSelectedIds([lastId]);

        if (typeof args.renderMode === 'string' && ['shaded', 'wireframe', 'xray', 'pbr'].includes(args.renderMode)) {
          st.renderMode = args.renderMode as RenderMode;
          bridge.setRenderMode(args.renderMode as RenderMode);
        }
        if (typeof args.cameraPreset === 'string') {
          if (args.cameraPreset === 'fit') bridge.zoomFit();
          else bridge.applyCameraPreset(args.cameraPreset as CameraPreset);
        }

        bridge.pushLog(`AI batch-built ${created.length} object(s).`);
        return {
          ok: true,
          summary: `Built ${created.length} item(s) in one pass`,
          result: { createdCount: created.length, skipped },
        };
      }

      case 'get_scene_state': {
        const includeMetrics = Boolean(args.includeMetrics);
        const ctx = buildCompactSceneContext(st);
        if (includeMetrics) {
          const metricsMap = st.objects.map((o) => ({
            id: o.id,
            name: o.name,
            is3D: o.is3D,
            ...computeObjectMetrics(o),
          }));
          return {
            ok: true,
            summary: `Read ${st.objects.length} objects with area/volume metrics`,
            result: { ...ctx, metrics: metricsMap },
          };
        }
        return {
          ok: true,
          summary: `Read ${st.objects.length} objects and ${st.layers.length} layers`,
          result: ctx,
        };
      }

      case 'create_3d_primitive': {
        const kind = String(args.kind || 'box').toLowerCase();
        if (!['box', 'cylinder', 'sphere', 'cone', 'torus'].includes(kind)) {
          return {
            ok: false,
            summary: `Unsupported primitive kind "${kind}"`,
            result: { error: `Unsupported primitive kind "${kind}"` },
          };
        }

        const layerId =
          findLayerByIdOrName(st.layers, args.layerId as string)?.id ||
          st.activeLayerId;
        const layer = st.layers.find((l) => l.id === layerId);
        const preset =
          ((args.materialPreset as string) in MATERIAL_PRESETS
            ? (args.materialPreset as MaterialPresetId)
            : layer?.materialPreset) || 'steel';
        const color =
          (args.color as string) || MATERIAL_PRESETS[preset].defaultColor;

        const w = typeof args.width === 'number' ? Math.max(0.05, args.width) : 2;
        const h = typeof args.height === 'number' ? Math.max(0.05, args.height) : 2;
        const d = typeof args.depth === 'number' ? Math.max(0.05, args.depth) : 2;
        const r = typeof args.radius === 'number' ? Math.max(0.05, args.radius) : 1;
        const rTop =
          typeof args.radiusTop === 'number' ? Math.max(0.02, args.radiusTop) : r;
        const rBot =
          typeof args.radiusBottom === 'number'
            ? Math.max(0.02, args.radiusBottom)
            : r;
        const tube = typeof args.tube === 'number' ? Math.max(0.03, args.tube) : 0.32;

        const posArg = (args.position as { x?: number; y?: number; z?: number }) || {};
        let defaultY = h / 2;
        if (kind === 'sphere') defaultY = r;
        else if (kind === 'torus') defaultY = tube;

        const pos = {
          x: typeof posArg.x === 'number' ? posArg.x : 0,
          y: typeof posArg.y === 'number' ? posArg.y : defaultY,
          z: typeof posArg.z === 'number' ? posArg.z : 0,
        };

        const rotArg =
          (args.rotationDeg as { x?: number; y?: number; z?: number }) || {};
        const rotation = {
          x: degToRad(typeof rotArg.x === 'number' ? rotArg.x : 0),
          y: degToRad(typeof rotArg.y === 'number' ? rotArg.y : 0),
          z: degToRad(typeof rotArg.z === 'number' ? rotArg.z : 0),
        };

        const params: CadObject['params'] = {};
        if (kind === 'box') {
          params.width = w;
          params.height = h;
          params.depth = d;
        } else if (kind === 'cylinder') {
          params.radiusTop = rTop;
          params.radiusBottom = rBot;
          params.height = h;
        } else if (kind === 'sphere') {
          params.radius = r;
        } else if (kind === 'cone') {
          params.radius = r;
          params.height = h;
        } else if (kind === 'torus') {
          params.radius = r;
          params.tube = tube;
        }

        if (typeof args.fillet === 'number' && args.fillet > 0) {
          params.fillet = args.fillet;
        }
        if (typeof args.chamfer === 'number' && args.chamfer > 0) {
          params.chamfer = args.chamfer;
        }

        const id = uid(kind);
        const objName =
          (args.name as string) ||
          `${kind.charAt(0).toUpperCase() + kind.slice(1)} ${st.objects.length + 1}`;

        const newObj: CadObject = {
          id,
          name: objName,
          kind: kind as CadObject['kind'],
          is3D: true,
          layerId,
          visible: true,
          locked: false,
          color,
          materialPreset: preset,
          position: pos,
          rotation,
          scale: { x: 1, y: 1, z: 1 },
          params,
        };

        const nextObjs = [...st.objects, newObj];
        st.objects = nextObjs;
        st.selectedIds = [id];
        bridge.commitObjects(nextObjs);
        bridge.setSelectedIds([id]);
        bridge.pushLog(`AI created ${objName} (${id}).`);
        return {
          ok: true,
          summary: `Created ${objName} (${kind})`,
          result: { createdId: id, name: objName, position: pos, params },
        };
      }

      case 'place_building_or_nature': {
        const rawKind = String(args.prefabKind || '').toLowerCase();
        const catalogItem = PREFAB_CATALOG.find((p) => p.kind === rawKind);
        if (!catalogItem) {
          return {
            ok: false,
            summary: `Unknown prefabKind "${rawKind}"`,
            result: {
              error: `Unknown prefabKind "${rawKind}". Valid options: ${PREFAB_CATALOG.map((p) => p.kind).join(', ')}`,
            },
          };
        }

        const prefabKind = catalogItem.kind as CadPrefabKind;
        const info = getPrefabCatalogItem(prefabKind);
        const layerId =
          findLayerByIdOrName(st.layers, args.layerId as string)?.id ||
          st.activeLayerId;

        const posArg = (args.position as { x?: number; y?: number; z?: number }) || {};
        const pos = {
          x: typeof posArg.x === 'number' ? posArg.x : 0,
          y: typeof posArg.y === 'number' ? posArg.y : 0,
          z: typeof posArg.z === 'number' ? posArg.z : 0,
        };

        const rotArg =
          (args.rotationDeg as { x?: number; y?: number; z?: number }) || {};
        const rotation = {
          x: degToRad(typeof rotArg.x === 'number' ? rotArg.x : 0),
          y: degToRad(typeof rotArg.y === 'number' ? rotArg.y : 0),
          z: degToRad(typeof rotArg.z === 'number' ? rotArg.z : 0),
        };

        const scaleArg = (args.scale as { x?: number; y?: number; z?: number }) || {};
        const scale = {
          x: typeof scaleArg.x === 'number' ? Math.max(0.05, scaleArg.x) : 1,
          y: typeof scaleArg.y === 'number' ? Math.max(0.05, scaleArg.y) : 1,
          z: typeof scaleArg.z === 'number' ? Math.max(0.05, scaleArg.z) : 1,
        };

        const id = uid(prefabKind);
        const objName = (args.name as string) || info.label;

        const newObj: CadObject = {
          id,
          name: objName,
          kind: 'prefab',
          is3D: true,
          layerId,
          visible: true,
          locked: false,
          color: MATERIAL_PRESETS[info.defaultMaterial].defaultColor,
          materialPreset: info.defaultMaterial,
          position: pos,
          rotation,
          scale,
          params: { prefabKind },
        };

        const nextObjs = [...st.objects, newObj];
        st.objects = nextObjs;
        st.selectedIds = [id];
        bridge.commitObjects(nextObjs);
        bridge.setSelectedIds([id]);
        bridge.pushLog(`AI placed ${objName} (${prefabKind}).`);
        return {
          ok: true,
          summary: `Placed ${objName}`,
          result: { createdId: id, name: objName, prefabKind, position: pos, scale },
        };
      }

      case 'create_2d_shape': {
        const kind = String(args.kind || 'rectangle').toLowerCase();
        const valid2D = [
          'line',
          'polyline',
          'rectangle',
          'circle',
          'arc',
          'polygon',
          'spline',
          'dimension_linear',
          'dimension_radial',
          'text',
        ];
        if (!valid2D.includes(kind)) {
          return {
            ok: false,
            summary: `Unsupported 2D kind "${kind}"`,
            result: { error: `Unsupported 2D kind "${kind}"` },
          };
        }

        const layerId =
          findLayerByIdOrName(st.layers, args.layerId as string)?.id ||
          st.activeLayerId;
        const layer = st.layers.find((l) => l.id === layerId);
        const color = (args.color as string) || layer?.color || '#06b6d4';

        const rawPts = Array.isArray(args.points)
          ? (args.points as { x: number; z: number }[]).map((p) => ({
              x: Number(p.x) || 0,
              z: Number(p.z) || 0,
            }))
          : [{ x: 0, z: 0 }];

        const params: CadObject['params'] = {
          points: rawPts,
        };
        if (typeof args.radius === 'number') params.radius = Math.max(0.05, args.radius);
        if (typeof args.sides === 'number')
          params.sides = Math.max(3, Math.round(args.sides));
        if (typeof args.startAngle === 'number') params.startAngle = args.startAngle;
        if (typeof args.endAngle === 'number') params.endAngle = args.endAngle;
        if (typeof args.closed === 'boolean') params.closed = args.closed;
        if (typeof args.hatched === 'boolean') params.hatched = args.hatched;
        if (typeof args.dimOffset === 'number') params.dimOffset = args.dimOffset;
        if (typeof args.textContent === 'string')
          params.textContent = args.textContent;

        const id = uid(kind);
        const objName =
          (args.name as string) ||
          `${kind.replace('_', ' ')} ${st.objects.length + 1}`;

        const newObj: CadObject = {
          id,
          name: objName,
          kind: kind as CadObject['kind'],
          is3D: false,
          layerId,
          visible: true,
          locked: false,
          color,
          position: { x: 0, y: 0.01, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          params,
        };

        const nextObjs = [...st.objects, newObj];
        st.objects = nextObjs;
        st.selectedIds = [id];
        bridge.commitObjects(nextObjs);
        bridge.setSelectedIds([id]);
        bridge.pushLog(`AI drafted 2D ${objName} (${id}).`);
        return {
          ok: true,
          summary: `Drafted 2D ${objName}`,
          result: { createdId: id, name: objName, kind },
        };
      }

      case 'extrude_2d_shape': {
        const target = findObjectByIdOrName(
          st.objects,
          st.selectedIds,
          String(args.objectIdOrName || 'selected')
        );
        if (!target || !isExtrudable2D(target)) {
          return {
            ok: false,
            summary: 'Target is missing or not an extrudable closed 2D shape',
            result: {
              error:
                'Target must be a closed 2D shape (rectangle, circle, polygon, or closed polyline).',
            },
          };
        }

        const pts = extract2DShapePoints(target);
        const depth =
          typeof args.depth === 'number' ? Math.max(0.05, args.depth) : 1.5;
        const preset =
          ((args.materialPreset as string) in MATERIAL_PRESETS
            ? (args.materialPreset as MaterialPresetId)
            : 'aluminum') || 'aluminum';
        const id = uid('ext');

        const extruded: CadObject = {
          id,
          name: `${target.name} Extrusion`,
          kind: 'extrusion',
          is3D: true,
          layerId: target.layerId,
          visible: true,
          locked: false,
          color: MATERIAL_PRESETS[preset].defaultColor,
          materialPreset: preset,
          position: { x: target.position.x, y: 0, z: target.position.z },
          rotation: { ...target.rotation },
          scale: { ...target.scale },
          params: {
            points: pts,
            extrudeDepth: depth,
            fillet: typeof args.fillet === 'number' ? args.fillet : 0,
            chamfer: typeof args.chamfer === 'number' ? args.chamfer : 0,
          },
        };

        const nextObjs = [...st.objects, extruded];
        st.objects = nextObjs;
        st.selectedIds = [id];
        bridge.commitObjects(nextObjs);
        bridge.setSelectedIds([id]);
        bridge.pushLog(`AI extruded "${target.name}" by ${depth} m.`);
        return {
          ok: true,
          summary: `Extruded "${target.name}" (${depth}m)`,
          result: { createdId: id, name: extruded.name },
        };
      }

      case 'boolean_operation': {
        const op = String(args.operation || 'union').toLowerCase();
        if (op !== 'union' && op !== 'subtract') {
          return {
            ok: false,
            summary: `Invalid boolean op "${op}"`,
            result: { error: 'Operation must be union or subtract.' },
          };
        }

        const objA = findObjectByIdOrName(
          st.objects,
          st.selectedIds,
          String(args.targetIdOrName || '')
        );
        const objB = findObjectByIdOrName(
          st.objects,
          st.selectedIds,
          String(args.toolIdOrName || '')
        );
        if (!objA || !objB || !objA.is3D || !objB.is3D || objA.id === objB.id) {
          return {
            ok: false,
            summary: 'Boolean requires two distinct 3D solids',
            result: { error: 'Could not find two distinct 3D solids for boolean.' },
          };
        }

        const res = performBooleanOp(objA, objB, op);
        const newId = uid('csg');
        const csgObj: CadObject = {
          id: newId,
          name: `${op === 'union' ? 'Union' : 'Cut'} (${objA.name})`,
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

        const nextObjs = [
          ...st.objects.filter((o) => o.id !== objA.id && o.id !== objB.id),
          csgObj,
        ];
        st.objects = nextObjs;
        st.selectedIds = [newId];
        bridge.commitObjects(nextObjs);
        bridge.setSelectedIds([newId]);
        bridge.pushLog(`AI performed Boolean ${op.toUpperCase()} -> ${csgObj.name}.`);
        return {
          ok: true,
          summary: `Boolean ${op} (${objA.name} & ${objB.name})`,
          result: { createdId: newId, name: csgObj.name },
        };
      }

      case 'update_object': {
        const target = findObjectByIdOrName(
          st.objects,
          st.selectedIds,
          String(args.objectIdOrName || 'selected')
        );
        if (!target) {
          return {
            ok: false,
            summary: `Object "${args.objectIdOrName}" not found`,
            result: { error: `Object "${args.objectIdOrName}" not found.` },
          };
        }

        const updated: CadObject = {
          ...target,
          params: { ...target.params },
          position: { ...target.position },
          rotation: { ...target.rotation },
          scale: { ...target.scale },
        };

        if (typeof args.name === 'string') updated.name = args.name;
        if (typeof args.visible === 'boolean') updated.visible = args.visible;
        if (typeof args.locked === 'boolean') updated.locked = args.locked;
        if (typeof args.color === 'string') updated.color = args.color;
        if (
          typeof args.materialPreset === 'string' &&
          args.materialPreset in MATERIAL_PRESETS
        ) {
          updated.materialPreset = args.materialPreset as MaterialPresetId;
          if (typeof args.color !== 'string') {
            updated.color =
              MATERIAL_PRESETS[updated.materialPreset].defaultColor;
          }
        }
        if (typeof args.layerId === 'string') {
          const foundLayer = findLayerByIdOrName(st.layers, args.layerId);
          if (foundLayer) updated.layerId = foundLayer.id;
        }

        if (args.position && typeof args.position === 'object') {
          const p = args.position as { x?: number; y?: number; z?: number };
          if (typeof p.x === 'number') updated.position.x = p.x;
          if (typeof p.y === 'number') updated.position.y = p.y;
          if (typeof p.z === 'number') updated.position.z = p.z;
        }
        if (args.rotationDeg && typeof args.rotationDeg === 'object') {
          const r = args.rotationDeg as { x?: number; y?: number; z?: number };
          if (typeof r.x === 'number') updated.rotation.x = degToRad(r.x);
          if (typeof r.y === 'number') updated.rotation.y = degToRad(r.y);
          if (typeof r.z === 'number') updated.rotation.z = degToRad(r.z);
        }
        if (args.scale && typeof args.scale === 'object') {
          const s = args.scale as { x?: number; y?: number; z?: number };
          if (typeof s.x === 'number') updated.scale.x = Math.max(0.05, s.x);
          if (typeof s.y === 'number') updated.scale.y = Math.max(0.05, s.y);
          if (typeof s.z === 'number') updated.scale.z = Math.max(0.05, s.z);
        }

        const numericParams = [
          'width',
          'height',
          'depth',
          'radius',
          'radiusTop',
          'radiusBottom',
          'tube',
          'extrudeDepth',
          'fillet',
          'chamfer',
        ] as const;
        for (const key of numericParams) {
          if (typeof args[key] === 'number') {
            (updated.params as Record<string, unknown>)[key] = args[key];
          }
        }
        if (typeof args.hatched === 'boolean') updated.params.hatched = args.hatched;
        if (typeof args.textContent === 'string')
          updated.params.textContent = args.textContent;

        const nextObjs = st.objects.map((o) =>
          o.id === target.id ? updated : o
        );
        st.objects = nextObjs;
        bridge.commitObjects(nextObjs);
        bridge.pushLog(`AI updated "${updated.name}".`);
        return {
          ok: true,
          summary: `Updated "${updated.name}"`,
          result: { updatedId: updated.id, name: updated.name },
        };
      }

      case 'delete_objects': {
        const targets = Array.isArray(args.targets)
          ? (args.targets as string[])
          : [];
        let removeIds: string[] = [];
        if (targets.includes('all')) {
          removeIds = st.objects.map((o) => o.id);
        } else {
          for (const t of targets) {
            if (t === 'selected') {
              removeIds.push(...st.selectedIds);
            } else {
              const found = findObjectByIdOrName(st.objects, st.selectedIds, t);
              if (found) removeIds.push(found.id);
            }
          }
        }
        const removeSet = new Set(removeIds);
        const nextObjs = st.objects.filter((o) => !removeSet.has(o.id));
        st.objects = nextObjs;
        st.selectedIds = st.selectedIds.filter((id) => !removeSet.has(id));
        bridge.commitObjects(nextObjs);
        bridge.setSelectedIds(st.selectedIds);
        bridge.pushLog(`AI deleted ${removeSet.size} object(s).`);
        return {
          ok: true,
          summary: `Deleted ${removeSet.size} object(s)`,
          result: { deletedCount: removeSet.size },
        };
      }

      case 'duplicate_object': {
        const target = findObjectByIdOrName(
          st.objects,
          st.selectedIds,
          String(args.objectIdOrName || 'selected')
        );
        if (!target) {
          return {
            ok: false,
            summary: 'Source object not found',
            result: { error: 'Source object not found.' },
          };
        }
        const offset = (args.offset as { x?: number; y?: number; z?: number }) || {};
        const newId = uid(target.kind);
        const clone: CadObject = {
          ...JSON.parse(JSON.stringify(target)),
          id: newId,
          name: (args.newName as string) || `${target.name} Copy`,
          position: {
            x: target.position.x + (typeof offset.x === 'number' ? offset.x : 1),
            y: target.position.y + (typeof offset.y === 'number' ? offset.y : 0),
            z: target.position.z + (typeof offset.z === 'number' ? offset.z : 1),
          },
        };
        const nextObjs = [...st.objects, clone];
        st.objects = nextObjs;
        st.selectedIds = [newId];
        bridge.commitObjects(nextObjs);
        bridge.setSelectedIds([newId]);
        bridge.pushLog(`AI duplicated "${target.name}" -> "${clone.name}".`);
        return {
          ok: true,
          summary: `Duplicated as "${clone.name}"`,
          result: { createdId: newId, name: clone.name },
        };
      }

      case 'select_objects': {
        const targets = Array.isArray(args.targets)
          ? (args.targets as string[])
          : [];
        const ids: string[] = [];
        for (const t of targets) {
          const found = findObjectByIdOrName(st.objects, st.selectedIds, t);
          if (found) ids.push(found.id);
        }
        st.selectedIds = ids;
        bridge.setSelectedIds(ids);
        return {
          ok: true,
          summary:
            ids.length > 0 ? `Selected ${ids.length} object(s)` : 'Cleared selection',
          result: { selectedIds: ids },
        };
      }

      case 'manage_layer': {
        const action = String(args.action || 'create').toLowerCase();
        if (action === 'create') {
          const id = uid('layer');
          const layerName =
            (args.name as string) ||
            `${String(st.layers.length + 1).padStart(2, '0')} · AI Layer`;
          const preset =
            typeof args.materialPreset === 'string' &&
            args.materialPreset in MATERIAL_PRESETS
              ? (args.materialPreset as MaterialPresetId)
              : 'steel';
          const newLayer: CadLayer = {
            id,
            name: layerName,
            visible: typeof args.visible === 'boolean' ? args.visible : true,
            locked: typeof args.locked === 'boolean' ? args.locked : false,
            color: (args.color as string) || '#06b6d4',
            lineWeight: typeof args.lineWeight === 'number' ? args.lineWeight : 2,
            materialPreset: preset,
          };
          const nextLayers = [...st.layers, newLayer];
          st.layers = nextLayers;
          st.activeLayerId = id;
          bridge.setLayers(nextLayers);
          bridge.setActiveLayerId(id);
          return {
            ok: true,
            summary: `Created & activated layer "${layerName}"`,
            result: { layerId: id, name: layerName },
          };
        }

        const targetLayer = findLayerByIdOrName(
          st.layers,
          args.layerIdOrName as string
        );
        if (!targetLayer) {
          return {
            ok: false,
            summary: 'Target layer not found',
            result: { error: 'Layer not found.' },
          };
        }

        if (action === 'activate') {
          st.activeLayerId = targetLayer.id;
          bridge.setActiveLayerId(targetLayer.id);
          return {
            ok: true,
            summary: `Activated layer "${targetLayer.name}"`,
            result: { activeLayerId: targetLayer.id },
          };
        }

        const nextLayers = st.layers.map((l) =>
          l.id === targetLayer.id
            ? {
                ...l,
                name: typeof args.name === 'string' ? args.name : l.name,
                visible: typeof args.visible === 'boolean' ? args.visible : l.visible,
                locked: typeof args.locked === 'boolean' ? args.locked : l.locked,
                color: typeof args.color === 'string' ? args.color : l.color,
                lineWeight:
                  typeof args.lineWeight === 'number'
                    ? args.lineWeight
                    : l.lineWeight,
                materialPreset:
                  typeof args.materialPreset === 'string' &&
                  args.materialPreset in MATERIAL_PRESETS
                    ? (args.materialPreset as MaterialPresetId)
                    : l.materialPreset,
              }
            : l
        );
        st.layers = nextLayers;
        bridge.setLayers(nextLayers);
        return {
          ok: true,
          summary: `Updated layer "${targetLayer.name}"`,
          result: { layerId: targetLayer.id },
        };
      }

      case 'set_viewport_settings': {
        const changed: string[] = [];
        if (args.viewMode === '2d' || args.viewMode === '3d') {
          st.viewMode = args.viewMode;
          bridge.setViewMode(args.viewMode);
          changed.push(`view=${args.viewMode}`);
        }
        if (
          args.renderMode === 'shaded' ||
          args.renderMode === 'wireframe' ||
          args.renderMode === 'xray' ||
          args.renderMode === 'pbr'
        ) {
          st.renderMode = args.renderMode;
          bridge.setRenderMode(args.renderMode);
          changed.push(`render=${args.renderMode}`);
        }
        if (
          args.transformMode === 'translate' ||
          args.transformMode === 'rotate' ||
          args.transformMode === 'scale'
        ) {
          st.transformMode = args.transformMode;
          bridge.setTransformMode(args.transformMode);
          changed.push(`gizmo=${args.transformMode}`);
        }
        const nextSnap = { ...st.snapSettings };
        let snapChanged = false;
        for (const k of [
          'gridSnap',
          'objectSnap',
          'ortho',
          'polar',
          'showGrid',
        ] as const) {
          if (typeof args[k] === 'boolean') {
            nextSnap[k] = args[k] as boolean;
            snapChanged = true;
          }
        }
        if (typeof args.gridStep === 'number' && args.gridStep > 0) {
          nextSnap.gridStep = args.gridStep;
          snapChanged = true;
        }
        if (snapChanged) {
          st.snapSettings = nextSnap;
          bridge.setSnapSettings(nextSnap);
          changed.push('snapping');
        }
        if (typeof args.cameraNavMode === 'string') {
          if (args.cameraNavMode === 'turntable360') {
            bridge.runCadCommand('360');
            changed.push('nav=360');
          } else if (args.cameraNavMode === 'panorama360') {
            bridge.runCadCommand('PANO');
            changed.push('nav=panorama360');
          } else if (args.cameraNavMode === 'walk') {
            bridge.runCadCommand('WALK');
            changed.push('nav=walk');
          } else if (args.cameraNavMode === 'orbit') {
            bridge.runCadCommand('ORBIT');
            changed.push('nav=orbit');
          }
        }
        if (
          args.lightingEnv === 'studio' ||
          args.lightingEnv === 'outdoor' ||
          args.lightingEnv === 'showroom'
        ) {
          bridge.runCadCommand(args.lightingEnv.toUpperCase());
          changed.push(`env=${args.lightingEnv}`);
        }
        if (
          args.renderQuality === 'draft' ||
          args.renderQuality === 'standard' ||
          args.renderQuality === 'ultra'
        ) {
          bridge.runCadCommand(args.renderQuality.toUpperCase());
          changed.push(`quality=${args.renderQuality}`);
        }
        if (typeof args.cameraPreset === 'string') {
          if (args.cameraPreset === 'fit') {
            bridge.zoomFit();
          } else if (
            ['iso', 'top', 'bottom', 'front', 'right', 'back', 'left'].includes(
              args.cameraPreset
            )
          ) {
            bridge.applyCameraPreset(args.cameraPreset as CameraPreset);
          }
          changed.push(`camera=${args.cameraPreset}`);
        }
        return {
          ok: true,
          summary: `Viewport updated (${changed.join(', ') || 'applied'})`,
          result: { changed },
        };
      }

      case 'run_cad_command': {
        const cmd = String(args.command || '').trim();
        if (!cmd) {
          return { ok: false, summary: 'Empty command', result: { error: 'Empty command' } };
        }
        bridge.runCadCommand(cmd);
        return {
          ok: true,
          summary: `Executed "${cmd}"`,
          result: { executed: cmd },
        };
      }

      case 'load_architectural_template': {
        const templateId = String(args.templateId || 'bungalow_3bed');
        const replaceScene = args.replaceScene !== false;
        if (!bridge.loadTemplate) {
          return { ok: false, summary: 'Templates unavailable', result: { error: 'Not wired' } };
        }
        bridge.loadTemplate(templateId, replaceScene);
        return {
          ok: true,
          summary: `Loaded architectural template "${templateId}"`,
          result: { templateId, replaceScene },
        };
      }

      case 'export_asset': {
        const fmt = String(args.format || '').toLowerCase();
        const exportable = [
          'stl',
          'obj',
          'svg',
          'png',
          'step',
          'dxf',
          'ifc',
          'glb',
          'cnc',
          'total_station',
          'pdf',
          'quote',
        ];
        if (fmt === 'json') {
          exportProjectToJSON(st.objects, st.layers, st.activeLayerId);
        } else if (exportable.includes(fmt) && bridge.exportProAsset) {
          bridge.exportProAsset(fmt);
        } else if (fmt === 'stl') {
          exportSceneToSTL(st.objects, st.layers);
        } else if (fmt === 'obj') {
          exportSceneToOBJ(st.objects, st.layers);
        } else if (fmt === 'svg') {
          export2DToSVG(st.objects, st.layers);
        } else if (fmt === 'png') {
          bridge.capturePNG();
        } else {
          return {
            ok: false,
            summary: `Unknown export format "${fmt}"`,
            result: {
              error:
                'Supported formats: stl, obj, svg, step, png, json, dxf, ifc, glb, cnc, total_station, pdf, quote',
            },
          };
        }
        bridge.pushLog(`Requested .${fmt.toUpperCase()} export.`);
        return {
          ok: true,
          summary: `Triggered .${fmt.toUpperCase()} export`,
          result: { exported: fmt },
        };
      }

      case 'reset_workspace': {
        const mode = String(args.mode || 'blank').toLowerCase();
        if (mode === 'starter') {
          const starter = createStarterProject();
          st.layers = starter.layers;
          st.activeLayerId = starter.activeLayerId;
          st.objects = starter.objects;
          st.selectedIds = [];
          bridge.setLayers(starter.layers);
          bridge.setActiveLayerId(starter.activeLayerId);
          bridge.commitObjects(starter.objects);
          bridge.setSelectedIds([]);
          bridge.zoomFit();
          return {
            ok: true,
            summary: 'Restored starter assembly',
            result: { mode: 'starter', objectCount: starter.objects.length },
          };
        }
        const defaultLayers = DEFAULT_LAYERS.map((l) => ({ ...l }));
        st.layers = defaultLayers;
        st.activeLayerId = defaultLayers[0].id;
        st.objects = [];
        st.selectedIds = [];
        bridge.setLayers(defaultLayers);
        bridge.setActiveLayerId(defaultLayers[0].id);
        bridge.commitObjects([]);
        bridge.setSelectedIds([]);
        return {
          ok: true,
          summary: 'Cleared workspace to blank canvas',
          result: { mode: 'blank' },
        };
      }

      default:
        return {
          ok: false,
          summary: `Unknown tool "${name}"`,
          result: { error: `Unknown tool "${name}"` },
        };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Tool execution error';
    return {
      ok: false,
      summary: msg,
      result: { error: msg },
    };
  }
}
