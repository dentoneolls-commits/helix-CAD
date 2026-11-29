import { CadObject, MaterialPresetId } from '../types/cad';
import { createDefaultTerrainGrid } from './bim';
import { MATERIAL_PRESETS } from './materials';

export type BuildingTemplateId =
  | 'bungalow_3bed'
  | 'maisonette_4bed'
  | 'villa_flat_roof'
  | 'apartment_4story'
  | 'warehouse_steel';

export interface BuildingTemplateMeta {
  id: BuildingTemplateId;
  name: string;
  subtitle: string;
  footprint: string;
  stories: number;
}

export const BUILDING_TEMPLATES: BuildingTemplateMeta[] = [
  {
    id: 'bungalow_3bed',
    name: '3-Bed Bungalow',
    subtitle: 'Ground-floor family home with veranda, hip roof, furniture & septic',
    footprint: '12m × 9m',
    stories: 1,
  },
  {
    id: 'maisonette_4bed',
    name: '4-Bed Maisonette',
    subtitle: '2-story residence with RC frame, stairs, balcony & landscaped yard',
    footprint: '10m × 9m',
    stories: 2,
  },
  {
    id: 'villa_flat_roof',
    name: 'Flat-Roof Modern Villa',
    subtitle: 'Contemporary villa with curtain wall, pergola, pool & car port',
    footprint: '13m × 9.5m',
    stories: 2,
  },
  {
    id: 'apartment_4story',
    name: '4-Story Apartment Block',
    subtitle: 'Multi-level RC column/beam frame, balconies, core stairs & MEP',
    footprint: '14m × 10m',
    stories: 4,
  },
  {
    id: 'warehouse_steel',
    name: 'Industrial Steel Warehouse',
    subtitle: 'Clear-span steel portal UB columns, Pratt trusses, HVAC & gate',
    footprint: '18m × 12m',
    stories: 1,
  },
];

function makeItem(
  layerId: string,
  partial: Omit<
    CadObject,
    'id' | 'layerId' | 'visible' | 'locked' | 'rotation' | 'scale'
  > & {
    rotation?: CadObject['rotation'];
    scale?: CadObject['scale'];
  }
): Omit<CadObject, 'id'> {
  const preset: MaterialPresetId = partial.materialPreset ?? 'concrete';
  return {
    layerId,
    visible: true,
    locked: false,
    color: partial.color ?? MATERIAL_PRESETS[preset]?.defaultColor ?? '#94a3b8',
    rotation: partial.rotation ?? { x: 0, y: 0, z: 0 },
    scale: partial.scale ?? { x: 1, y: 1, z: 1 },
    ...partial,
  };
}

export function buildArchitecturalTemplate(
  templateId: BuildingTemplateId,
  activeLayerId: string
): Omit<CadObject, 'id'>[] {
  const L = activeLayerId;

  if (templateId === 'bungalow_3bed') {
    return [
      makeItem(L, {
        name: 'Ground Floor RC Slab',
        kind: 'bim_slab',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 3,
        materialPreset: 'concrete',
        position: { x: 0, y: 0, z: 0 },
        params: { width: 12.2, height: 0.2, depth: 9.2 },
      }),
      // Perimeter walls
      makeItem(L, {
        name: 'North Perimeter Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: 0, y: 0.2, z: -4.4 },
        params: { width: 12, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'South Front Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: 0, y: 0.2, z: 4.4 },
        params: { width: 12, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'West Side Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: -5.9, y: 0.2, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 8.8, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'East Side Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: 5.9, y: 0.2, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 8.8, height: 3.0, thickness: 0.2 },
      }),
      // Interior bedroom partition
      makeItem(L, {
        name: 'Living / Bedroom Partition',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: -0.5, y: 0.2, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 8.6, height: 3.0, thickness: 0.15 },
      }),
      // Auto-cutting Front Entry Door & Windows
      makeItem(L, {
        name: 'Main Entry Door',
        kind: 'bim_door',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 9,
        materialPreset: 'wood',
        position: { x: 2.2, y: 0.2, z: 4.4 },
        params: { width: 1.0, height: 2.15, thickness: 0.24 },
      }),
      makeItem(L, {
        name: 'Living Room Front Window',
        kind: 'bim_window',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 9,
        materialPreset: 'glass',
        position: { x: 4.1, y: 1.1, z: 4.4 },
        params: { width: 1.8, height: 1.3, thickness: 0.24 },
      }),
      makeItem(L, {
        name: 'Master Bedroom Window',
        kind: 'bim_window',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 9,
        materialPreset: 'glass',
        position: { x: -3.2, y: 1.1, z: 4.4 },
        params: { width: 1.6, height: 1.3, thickness: 0.24 },
      }),
      makeItem(L, {
        name: 'Rear Kitchen Window',
        kind: 'bim_window',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 9,
        materialPreset: 'glass',
        position: { x: 3.0, y: 1.1, z: -4.4 },
        params: { width: 1.6, height: 1.2, thickness: 0.24 },
      }),
      // Roof
      makeItem(L, {
        name: 'Bungalow Pitched Roof',
        kind: 'bim_roof',
        is3D: true,
        levelId: 'lvl-roof',
        constructionWeek: 7,
        materialPreset: 'rooftile',
        position: { x: 0, y: 3.2, z: 0 },
        params: { width: 12.8, depth: 9.8, pitchDeg: 22 },
      }),
      // Furniture staging
      makeItem(L, {
        name: 'Living Room Sofa',
        kind: 'furn_sofa',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 10,
        materialPreset: 'polymer',
        position: { x: 2.8, y: 0.2, z: 0.6 },
        params: { width: 2.4, height: 0.85, depth: 1.0 },
      }),
      makeItem(L, {
        name: 'Kitchen Counter & Island',
        kind: 'furn_kitchen',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 10,
        materialPreset: 'wood',
        position: { x: 3.5, y: 0.2, z: -2.9 },
        params: { width: 2.8, height: 0.9, depth: 0.7 },
      }),
      makeItem(L, {
        name: 'Master Queen Bed',
        kind: 'furn_bed',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 10,
        materialPreset: 'wood',
        position: { x: -3.5, y: 0.2, z: 2.1 },
        params: { width: 1.8, height: 0.7, depth: 2.1 },
      }),
      // Site landscaping, septic & drainage
      makeItem(L, {
        name: 'Front Lawn Grass',
        kind: 'prefab',
        is3D: true,
        constructionWeek: 10,
        materialPreset: 'grass',
        position: { x: -2.8, y: 0, z: 7.4 },
        params: { prefabKind: 'grass_lawn' },
      }),
      makeItem(L, {
        name: 'Garden Oak Tree',
        kind: 'prefab',
        is3D: true,
        constructionWeek: 10,
        materialPreset: 'wood',
        position: { x: -6.8, y: 0, z: 6.5 },
        params: { prefabKind: 'tree_oak' },
      }),
      makeItem(L, {
        name: 'Site Septic & Soakaway',
        kind: 'site_septic',
        is3D: true,
        constructionWeek: 2,
        materialPreset: 'concrete',
        position: { x: -7.5, y: 0, z: -3.0 },
        params: { width: 3.4, height: 1.6, depth: 1.8 },
      }),
    ];
  }

  if (templateId === 'maisonette_4bed') {
    const items: Omit<CadObject, 'id'>[] = [
      // RC Column Grid + Footings
      ...[
        [-4.8, -4.2],
        [0, -4.2],
        [4.8, -4.2],
        [-4.8, 4.2],
        [0, 4.2],
        [4.8, 4.2],
      ].flatMap(([cx, cz], idx) => [
        makeItem(L, {
          name: `Pad Footing F${idx + 1}`,
          kind: 'struct_footing',
          is3D: true,
          levelId: 'lvl-found',
          constructionWeek: 2,
          materialPreset: 'concrete',
          position: { x: cx, y: -0.5, z: cz },
          params: { width: 1.4, height: 0.45, depth: 1.4, rebarBarDia: 12 },
        }),
        makeItem(L, {
          name: `GF Column C${idx + 1}`,
          kind: 'struct_column',
          is3D: true,
          levelId: 'lvl-ground',
          constructionWeek: 4,
          materialPreset: 'concrete',
          position: { x: cx, y: 0, z: cz },
          params: { width: 0.3, height: 3.2, depth: 0.3, rebarBarDia: 16 },
        }),
      ]),
      // Ground & First Floor Slabs
      makeItem(L, {
        name: 'Ground Floor Slab',
        kind: 'bim_slab',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 3,
        materialPreset: 'concrete',
        position: { x: 0, y: 0, z: 0 },
        params: { width: 10.2, height: 0.2, depth: 9.0 },
      }),
      makeItem(L, {
        name: 'First Floor Suspended Slab',
        kind: 'bim_slab',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 5,
        materialPreset: 'concrete',
        position: { x: 0, y: 3.2, z: 0 },
        params: { width: 10.4, height: 0.22, depth: 9.2 },
      }),
      // Ground Floor Walls
      makeItem(L, {
        name: 'GF Front Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: 0, y: 0.2, z: 4.3 },
        params: { width: 10, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'GF Rear Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: 0, y: 0.2, z: -4.3 },
        params: { width: 10, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'GF West Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: -4.9, y: 0.2, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 8.6, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'GF East Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: 4.9, y: 0.2, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 8.6, height: 3.0, thickness: 0.2 },
      }),
      // First Floor Walls
      makeItem(L, {
        name: 'FF Front Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 6,
        materialPreset: 'stucco',
        position: { x: 0, y: 3.42, z: 4.3 },
        params: { width: 10, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'FF Rear Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 6,
        materialPreset: 'stucco',
        position: { x: 0, y: 3.42, z: -4.3 },
        params: { width: 10, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'FF West Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 6,
        materialPreset: 'stucco',
        position: { x: -4.9, y: 3.42, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 8.6, height: 3.0, thickness: 0.2 },
      }),
      makeItem(L, {
        name: 'FF East Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 6,
        materialPreset: 'stucco',
        position: { x: 4.9, y: 3.42, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 8.6, height: 3.0, thickness: 0.2 },
      }),
      // Doors, Windows, Stairs, Balcony Railing
      makeItem(L, {
        name: 'Main Entrance Door',
        kind: 'bim_door',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 9,
        materialPreset: 'wood',
        position: { x: 0, y: 0.2, z: 4.3 },
        params: { width: 1.1, height: 2.2, thickness: 0.24 },
      }),
      makeItem(L, {
        name: 'GF Lounge Window',
        kind: 'bim_window',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 9,
        materialPreset: 'glass',
        position: { x: -2.8, y: 1.1, z: 4.3 },
        params: { width: 1.8, height: 1.35, thickness: 0.24 },
      }),
      makeItem(L, {
        name: 'FF Master Window',
        kind: 'bim_window',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 9,
        materialPreset: 'glass',
        position: { x: 2.6, y: 4.3, z: 4.3 },
        params: { width: 1.8, height: 1.35, thickness: 0.24 },
      }),
      makeItem(L, {
        name: 'Internal Stair Flight',
        kind: 'bim_stair',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 6,
        materialPreset: 'concrete',
        position: { x: -2.8, y: 0.2, z: -1.8 },
        params: { width: 1.15, height: 3.2, depth: 3.4, risers: 15 },
      }),
      makeItem(L, {
        name: 'Maisonette Pitched Roof',
        kind: 'bim_roof',
        is3D: true,
        levelId: 'lvl-roof',
        constructionWeek: 7,
        materialPreset: 'rooftile',
        position: { x: 0, y: 6.42, z: 0 },
        params: { width: 10.8, depth: 9.6, pitchDeg: 24 },
      }),
      makeItem(L, {
        name: 'Front Balcony Rail',
        kind: 'bim_railing',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 10,
        materialPreset: 'glass',
        position: { x: 0, y: 3.42, z: 4.55 },
        params: { span: 4.2, height: 1.1 },
      }),
      makeItem(L, {
        name: 'Driveway Sedan',
        kind: 'furn_car',
        is3D: true,
        constructionWeek: 10,
        materialPreset: 'car_paint',
        position: { x: 3.6, y: 0, z: 7.4 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 4.4, height: 1.45, depth: 1.85 },
      }),
    ];
    return items;
  }

  if (templateId === 'villa_flat_roof') {
    return [
      makeItem(L, {
        name: 'Villa Plinth Slab',
        kind: 'bim_slab',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 3,
        materialPreset: 'concrete',
        position: { x: 0, y: 0, z: 0 },
        params: { width: 13.4, height: 0.25, depth: 9.8 },
      }),
      makeItem(L, {
        name: 'GF Feature Curtain Wall',
        kind: 'bim_curtain_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 8,
        materialPreset: 'glass',
        position: { x: 1.2, y: 0.25, z: 4.6 },
        params: { width: 7.2, height: 3.2, panels: 6 },
      }),
      makeItem(L, {
        name: 'GF Rear Concrete Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: 0, y: 0.25, z: -4.6 },
        params: { width: 12.8, height: 3.2, thickness: 0.22 },
      }),
      makeItem(L, {
        name: 'GF West Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: -6.3, y: 0.25, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 9.2, height: 3.2, thickness: 0.22 },
      }),
      makeItem(L, {
        name: 'GF East Wall',
        kind: 'bim_wall',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 4,
        materialPreset: 'stucco',
        position: { x: 6.3, y: 0.25, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { width: 9.2, height: 3.2, thickness: 0.22 },
      }),
      makeItem(L, {
        name: 'Cantilever Flat Roof Slab',
        kind: 'bim_slab',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 5,
        materialPreset: 'concrete',
        position: { x: 0, y: 3.45, z: 0.4 },
        params: { width: 13.8, height: 0.28, depth: 10.8 },
      }),
      makeItem(L, {
        name: 'Upper Penthouse Suite Slab Roof',
        kind: 'bim_slab',
        is3D: true,
        levelId: 'lvl-roof',
        constructionWeek: 7,
        materialPreset: 'concrete',
        position: { x: -2.0, y: 6.65, z: -1.0 },
        params: { width: 8.6, height: 0.25, depth: 7.4 },
      }),
      makeItem(L, {
        name: 'Penthouse Glazed Curtain Wall',
        kind: 'bim_curtain_wall',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 8,
        materialPreset: 'glass',
        position: { x: -2.0, y: 3.73, z: 2.6 },
        params: { width: 7.8, height: 2.92, panels: 6 },
      }),
      makeItem(L, {
        name: 'Terrace Glass Balustrade',
        kind: 'bim_railing',
        is3D: true,
        levelId: 'lvl-first',
        constructionWeek: 10,
        materialPreset: 'glass',
        position: { x: 0, y: 3.73, z: 5.65 },
        params: { span: 13.2, height: 1.05 },
      }),
      makeItem(L, {
        name: 'Swimming Pool Deck',
        kind: 'prefab',
        is3D: true,
        constructionWeek: 10,
        materialPreset: 'water',
        position: { x: 1.5, y: 0, z: 8.8 },
        params: { prefabKind: 'swimming_pool' },
      }),
      makeItem(L, {
        name: 'Villa Palm Tree Left',
        kind: 'prefab',
        is3D: true,
        constructionWeek: 10,
        materialPreset: 'wood',
        position: { x: -6.5, y: 0, z: 8.2 },
        params: { prefabKind: 'tree_palm' },
      }),
      makeItem(L, {
        name: 'Villa Palm Tree Right',
        kind: 'prefab',
        is3D: true,
        constructionWeek: 10,
        materialPreset: 'wood',
        position: { x: 7.2, y: 0, z: 8.2 },
        params: { prefabKind: 'tree_palm' },
      }),
      makeItem(L, {
        name: 'Lounge Sofa Set',
        kind: 'furn_sofa',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 10,
        materialPreset: 'polymer',
        position: { x: 0.5, y: 0.25, z: 1.0 },
        params: { width: 2.6, height: 0.85, depth: 1.0 },
      }),
      makeItem(L, {
        name: 'Villa Sedan',
        kind: 'furn_car',
        is3D: true,
        constructionWeek: 10,
        materialPreset: 'car_paint',
        position: { x: -5.4, y: 0, z: 7.8 },
        params: { width: 4.4, height: 1.45, depth: 1.85 },
      }),
    ];
  }

  if (templateId === 'apartment_4story') {
    const items: Omit<CadObject, 'id'>[] = [];
    const colXs = [-6.4, -2.1, 2.1, 6.4];
    const colZs = [-4.5, 4.5];
    for (const cx of colXs) {
      for (const cz of colZs) {
        items.push(
          makeItem(L, {
            name: `Pad Footing (${cx},${cz})`,
            kind: 'struct_footing',
            is3D: true,
            levelId: 'lvl-found',
            constructionWeek: 2,
            materialPreset: 'concrete',
            position: { x: cx, y: -0.6, z: cz },
            params: { width: 1.8, height: 0.5, depth: 1.8, rebarBarDia: 16 },
          })
        );
      }
    }

    for (let floor = 0; floor < 4; floor++) {
      const y = floor * 3.1;
      const lvlId = floor === 0 ? 'lvl-ground' : floor === 1 ? 'lvl-first' : 'lvl-roof';
      items.push(
        makeItem(L, {
          name: `Floor ${floor + 1} RC Slab`,
          kind: 'bim_slab',
          is3D: true,
          levelId: lvlId,
          constructionWeek: 3 + floor,
          materialPreset: 'concrete',
          position: { x: 0, y, z: 0 },
          params: { width: 14.0, height: 0.22, depth: 10.0 },
        })
      );
      for (const cx of colXs) {
        for (const cz of colZs) {
          items.push(
            makeItem(L, {
              name: `L${floor + 1} RC Column`,
              kind: 'struct_column',
              is3D: true,
              levelId: lvlId,
              constructionWeek: 4 + floor,
              materialPreset: 'concrete',
              position: { x: cx, y: y + 0.22, z: cz },
              params: { width: 0.35, height: 2.88, depth: 0.35, rebarBarDia: 16 },
            })
          );
        }
      }
      items.push(
        makeItem(L, {
          name: `L${floor + 1} Front Facade Wall`,
          kind: 'bim_wall',
          is3D: true,
          levelId: lvlId,
          constructionWeek: 4 + floor,
          materialPreset: 'stucco',
          position: { x: 0, y: y + 0.22, z: 4.8 },
          params: { width: 13.6, height: 2.88, thickness: 0.2 },
        }),
        makeItem(L, {
          name: `L${floor + 1} Rear Facade Wall`,
          kind: 'bim_wall',
          is3D: true,
          levelId: lvlId,
          constructionWeek: 4 + floor,
          materialPreset: 'stucco',
          position: { x: 0, y: y + 0.22, z: -4.8 },
          params: { width: 13.6, height: 2.88, thickness: 0.2 },
        }),
        makeItem(L, {
          name: `L${floor + 1} Balcony Rail`,
          kind: 'bim_railing',
          is3D: true,
          levelId: lvlId,
          constructionWeek: 9,
          materialPreset: 'glass',
          position: { x: -3.2, y: y + 0.22, z: 5.05 },
          params: { span: 4.2, height: 1.05 },
        }),
        makeItem(L, {
          name: `L${floor + 1} Window Bay`,
          kind: 'bim_window',
          is3D: true,
          levelId: lvlId,
          constructionWeek: 9,
          materialPreset: 'glass',
          position: { x: 3.4, y: y + 1.05, z: 4.8 },
          params: { width: 2.2, height: 1.4, thickness: 0.24 },
        })
      );
    }

    // Roof Terrace Slab & MEP Riser
    items.push(
      makeItem(L, {
        name: 'Penthouse Terrace Roof Slab',
        kind: 'bim_slab',
        is3D: true,
        levelId: 'lvl-roof',
        constructionWeek: 8,
        materialPreset: 'concrete',
        position: { x: 0, y: 12.4, z: 0 },
        params: { width: 14.4, height: 0.25, depth: 10.4 },
      }),
      makeItem(L, {
        name: 'Apartment Water Supply Main',
        kind: 'mep_pipe',
        is3D: true,
        levelId: 'lvl-ground',
        constructionWeek: 8,
        materialPreset: 'copper',
        position: { x: 0, y: 2.55, z: -2.2 },
        params: { span: 12.0, radius: 0.08, mepSystem: 'water' },
      })
    );
    return items;
  }

  // Industrial Steel Warehouse
  const items: Omit<CadObject, 'id'>[] = [
    makeItem(L, {
      name: 'Warehouse Terrain & Survey Grid',
      kind: 'site_terrain',
      is3D: true,
      constructionWeek: 1,
      materialPreset: 'grass',
      position: { x: 0, y: 0, z: 0 },
      params: { terrainGrid: createDefaultTerrainGrid(28, 12) },
    }),
    makeItem(L, {
      name: 'Industrial Heavy Duty Slab',
      kind: 'bim_slab',
      is3D: true,
      levelId: 'lvl-ground',
      constructionWeek: 3,
      materialPreset: 'concrete',
      position: { x: 0, y: 0, z: 0 },
      params: { width: 18.4, height: 0.25, depth: 12.4 },
    }),
  ];

  const bayXs = [-8.5, -4.25, 0, 4.25, 8.5];
  for (let i = 0; i < bayXs.length; i++) {
    const x = bayXs[i];
    for (const z of [-5.8, 5.8]) {
      items.push(
        makeItem(L, {
          name: `Portal Footing P${i + 1}`,
          kind: 'struct_footing',
          is3D: true,
          levelId: 'lvl-found',
          constructionWeek: 2,
          materialPreset: 'concrete',
          position: { x, y: -0.5, z },
          params: { width: 1.6, height: 0.5, depth: 1.6 },
        }),
        makeItem(L, {
          name: `Steel UB Column S${i + 1}`,
          kind: 'struct_ibeam',
          is3D: true,
          levelId: 'lvl-ground',
          constructionWeek: 5,
          materialPreset: 'steel',
          position: { x, y: 3.1, z },
          rotation: { x: 0, y: 0, z: Math.PI / 2 },
          params: { span: 5.8, height: 0.3, depth: 0.18 },
        })
      );
    }
    items.push(
      makeItem(L, {
        name: `Pratt Roof Truss T${i + 1}`,
        kind: 'struct_truss',
        is3D: true,
        levelId: 'lvl-roof',
        constructionWeek: 6,
        materialPreset: 'steel',
        position: { x, y: 5.9, z: 0 },
        rotation: { x: 0, y: Math.PI / 2, z: 0 },
        params: { span: 12.2, height: 1.5, panels: 6 },
      })
    );
  }

  items.push(
    makeItem(L, {
      name: 'Warehouse HVAC Supply Duct',
      kind: 'mep_duct',
      is3D: true,
      levelId: 'lvl-ground',
      constructionWeek: 8,
      materialPreset: 'aluminum',
      position: { x: 0, y: 5.2, z: 0 },
      params: { span: 16.0, height: 0.45, depth: 0.65, mepSystem: 'hvac' },
    }),
    makeItem(L, {
      name: 'Warehouse Pitched Roof',
      kind: 'bim_roof',
      is3D: true,
      levelId: 'lvl-roof',
      constructionWeek: 7,
      materialPreset: 'steel',
      position: { x: 0, y: 5.95, z: 0 },
      params: { width: 19.0, depth: 13.0, pitchDeg: 14 },
    }),
    makeItem(L, {
      name: 'Loading Bay Door',
      kind: 'prefab',
      is3D: true,
      levelId: 'lvl-ground',
      constructionWeek: 9,
      materialPreset: 'aluminum',
      position: { x: 0, y: 0.25, z: 6.1 },
      params: { prefabKind: 'garage_door' },
    })
  );

  return items;
}
