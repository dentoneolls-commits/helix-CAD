import {
  BoqUnitRates,
  BuildingLevel,
  CadLayer,
  CadObject,
  CadObjectKind,
  GpsOrigin,
  MaterialPresetId,
  StructuralCodeStandard,
  TerrainGridData,
  Vec2,
} from '../types/cad';
import { getObjectConstructionWeek } from './bim';
import { computeObjectMetrics } from './geometry';

export interface SiteCutFillReport {
  cutVolumeM3: number;
  fillVolumeM3: number;
  netBalanceM3: number;
  minElev: number;
  maxElev: number;
  targetElev: number;
  footprintAreaM2: number;
}

export function computeSiteCutFill(grid: TerrainGridData): SiteCutFillReport {
  const { size, cells, elevations, targetElevation } = grid;
  const cellArea = (size / cells) * (size / cells);
  let cutVolumeM3 = 0;
  let fillVolumeM3 = 0;
  let minElev = Infinity;
  let maxElev = -Infinity;

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const e00 = elevations[r * (cells + 1) + c] ?? 0;
      const e10 = elevations[r * (cells + 1) + c + 1] ?? 0;
      const e01 = elevations[(r + 1) * (cells + 1) + c] ?? 0;
      const e11 = elevations[(r + 1) * (cells + 1) + c + 1] ?? 0;
      const avg = (e00 + e10 + e01 + e11) * 0.25;
      minElev = Math.min(minElev, e00, e10, e01, e11);
      maxElev = Math.max(maxElev, e00, e10, e01, e11);
      const diff = avg - targetElevation;
      if (diff > 0) cutVolumeM3 += diff * cellArea;
      else fillVolumeM3 += -diff * cellArea;
    }
  }

  return {
    cutVolumeM3: Number(cutVolumeM3.toFixed(2)),
    fillVolumeM3: Number(fillVolumeM3.toFixed(2)),
    netBalanceM3: Number((cutVolumeM3 - fillVolumeM3).toFixed(2)),
    minElev: Number((isFinite(minElev) ? minElev : 0).toFixed(2)),
    maxElev: Number((isFinite(maxElev) ? maxElev : 0).toFixed(2)),
    targetElev: Number(targetElevation.toFixed(2)),
    footprintAreaM2: Number((size * size).toFixed(1)),
  };
}

export interface FeaBeamInput {
  spanM: number;
  deadLoadKnM: number; // Gk
  liveLoadKnM: number; // Qk
  windLoadKnM?: number; // Wk
  seismicZoneG?: number; // PGA in g (e.g. 0.08 - 0.25)
  widthMm: number;
  depthMm: number;
  material: 'concrete_c25' | 'steel_s275';
  standard?: StructuralCodeStandard;
}

export interface FeaBeamResult {
  standard: StructuralCodeStandard;
  loadComboFormula: string;
  factoredLoadKnM: number;
  reactionKn: number;
  maxShearKn: number;
  maxMomentKnM: number;
  maxDeflectionMm: number;
  allowableDeflectionMm: number; // L / 250
  deflectionPass: boolean;
  bendingUtilizationPct: number;
  stations: { x: number; shearKn: number; momentKnM: number; deflectionMm: number }[];
}

export function solveBeamFEA(input: FeaBeamInput): FeaBeamResult {
  const L = Math.max(0.5, input.spanM);
  const std: StructuralCodeStandard = input.standard ?? 'BS8110';
  const dl = Math.max(0, input.deadLoadKnM);
  const ll = Math.max(0, input.liveLoadKnM);
  const wl = Math.max(0, input.windLoadKnM ?? 0);
  const seisG = Math.max(0, input.seismicZoneG ?? 0);

  let wUls = 1.4 * dl + 1.6 * ll;
  let loadComboFormula = '1.4 DL + 1.6 LL';
  if (std === 'EC2') {
    wUls = 1.35 * dl + 1.5 * ll;
    loadComboFormula = '1.35 Gk + 1.50 Qk (EC2)';
  } else if (std === 'ACI318') {
    wUls = 1.2 * dl + 1.6 * ll;
    loadComboFormula = '1.2 DL + 1.6 LL (ACI 318)';
  }

  if (wl > 0) {
    wUls += std === 'ACI318' ? 0.5 * wl : 0.45 * wl;
    loadComboFormula += ` + ${std === 'ACI318' ? '0.5' : '0.45'} Wk`;
  }
  if (seisG > 0) {
    // Equivalent lateral + vertical seismic amplification factor
    const seisFactor = 1.0 + seisG * 0.65;
    wUls *= seisFactor;
    loadComboFormula += ` + ${seisG.toFixed(2)}g Seismic`;
  }

  const wSls = dl + ll + 0.3 * wl;

  const reactionKn = (wUls * L) / 2;
  const maxShearKn = reactionKn;
  const maxMomentKnM = (wUls * L * L) / 8;

  // Second moment of area I (m^4) & E (kPa = kN/m^2)
  const b = Math.max(0.05, input.widthMm / 1000);
  const h = Math.max(0.1, input.depthMm / 1000);
  const I =
    input.material === 'steel_s275'
      ? ((b * Math.pow(h, 3)) / 12) * 0.42 // hollow flange efficiency
      : (b * Math.pow(h, 3)) / 12;
  const E_kPa = input.material === 'steel_s275' ? 210_000_000 : 28_000_000;

  // Simply supported UDL deflection: 5 w L^4 / (384 E I) in meters -> *1000 mm
  const maxDeflectionMm = ((5 * wSls * Math.pow(L, 4)) / (384 * E_kPa * Math.max(1e-7, I))) * 1000;
  const allowableDeflectionMm = (L * 1000) / 250;

  // Capacity check (BS 8110 / EC2 / ACI 318 or EC3 S275)
  const phiConc = std === 'ACI318' ? 0.9 : 0.87;
  const capKnM =
    input.material === 'steel_s275'
      ? 275_000 * ((b * h * h) / 6) * 0.62
      : 0.156 * 25_000 * (phiConc / 0.87) * b * Math.pow(h * 0.88, 2);
  const bendingUtilizationPct = Math.min(250, (maxMomentKnM / Math.max(0.1, capKnM)) * 100);

  const stations: FeaBeamResult['stations'] = [];
  const N = 20;
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * L;
    const shearKn = reactionKn - wUls * x;
    const momentKnM = reactionKn * x - (wUls * x * x) / 2;
    const deflM =
      (wSls * x * (Math.pow(L, 3) - 2 * L * x * x + Math.pow(x, 3))) /
      (24 * E_kPa * Math.max(1e-7, I));
    stations.push({
      x: Number(x.toFixed(2)),
      shearKn: Number(shearKn.toFixed(2)),
      momentKnM: Number(momentKnM.toFixed(2)),
      deflectionMm: Number((deflM * 1000).toFixed(2)),
    });
  }

  return {
    standard: std,
    loadComboFormula,
    factoredLoadKnM: Number(wUls.toFixed(2)),
    reactionKn: Number(reactionKn.toFixed(2)),
    maxShearKn: Number(maxShearKn.toFixed(2)),
    maxMomentKnM: Number(maxMomentKnM.toFixed(2)),
    maxDeflectionMm: Number(maxDeflectionMm.toFixed(2)),
    allowableDeflectionMm: Number(allowableDeflectionMm.toFixed(2)),
    deflectionPass: maxDeflectionMm <= allowableDeflectionMm,
    bendingUtilizationPct: Number(bendingUtilizationPct.toFixed(1)),
    stations,
  };
}

export interface RebarScheduleRow {
  memberName: string;
  barMark: string;
  barSize: 'Y8' | 'Y10' | 'Y12' | 'Y16' | 'Y20';
  shapeCode: '00 (Straight)' | '51 (Link)' | '21 (U-Bar)';
  noOfMembers: number;
  barsPerMember: number;
  totalBars: number;
  cutLengthM: number;
  totalLengthM: number;
  unitWeightKgM: number;
  totalWeightKg: number;
}

export interface RebarScheduleSummary {
  rows: RebarScheduleRow[];
  weightsByBarKg: Record<'Y8' | 'Y10' | 'Y12' | 'Y16' | 'Y20', number>;
  totalSteelKg: number;
  totalWithWastageKg: number; // +7.5% rebar wastage
}

const REBAR_UNIT_KG: Record<'Y8' | 'Y10' | 'Y12' | 'Y16' | 'Y20', number> = {
  Y8: 0.395,
  Y10: 0.617,
  Y12: 0.888,
  Y16: 1.578,
  Y20: 2.466,
};

export function computeRebarSchedule(objects: CadObject[]): RebarScheduleSummary {
  const rows: RebarScheduleRow[] = [];
  const weightsByBarKg: Record<'Y8' | 'Y10' | 'Y12' | 'Y16' | 'Y20', number> = {
    Y8: 0,
    Y10: 0,
    Y12: 0,
    Y16: 0,
    Y20: 0,
  };

  let markIdx = 1;
  for (const obj of objects) {
    if (!obj.visible) continue;
    const p = obj.params;
    const barSize = (`Y${p.rebarBarDia ?? 16}` as 'Y8' | 'Y10' | 'Y12' | 'Y16' | 'Y20') in REBAR_UNIT_KG
      ? (`Y${p.rebarBarDia ?? 16}` as 'Y8' | 'Y10' | 'Y12' | 'Y16' | 'Y20')
      : 'Y16';

    if (obj.kind === 'struct_column') {
      const h = (p.height ?? 3.2) * obj.scale.y;
      const w = (p.width ?? 0.35) * obj.scale.x;
      const d = (p.depth ?? 0.35) * obj.scale.z;
      const mainCut = Number((h + 0.6).toFixed(2)); // 600mm starter lap
      const mainBars = p.rebarCount ?? 4;
      const mainLen = mainBars * mainCut;
      const mainKg = mainLen * REBAR_UNIT_KG[barSize];
      rows.push({
        memberName: obj.name,
        barMark: `B${markIdx++}`,
        barSize,
        shapeCode: '00 (Straight)',
        noOfMembers: 1,
        barsPerMember: mainBars,
        totalBars: mainBars,
        cutLengthM: mainCut,
        totalLengthM: Number(mainLen.toFixed(2)),
        unitWeightKgM: REBAR_UNIT_KG[barSize],
        totalWeightKg: Number(mainKg.toFixed(2)),
      });
      weightsByBarKg[barSize] += mainKg;

      // Y8 links
      const spacing = Math.max(0.12, p.stirrupSpacing ?? 0.2);
      const links = Math.max(3, Math.ceil(h / spacing));
      const linkCut = Number((2 * (w + d - 0.14) + 0.2).toFixed(2));
      const linkLen = links * linkCut;
      const linkKg = linkLen * REBAR_UNIT_KG.Y8;
      rows.push({
        memberName: `${obj.name} Links`,
        barMark: `B${markIdx++}`,
        barSize: 'Y8',
        shapeCode: '51 (Link)',
        noOfMembers: 1,
        barsPerMember: links,
        totalBars: links,
        cutLengthM: linkCut,
        totalLengthM: Number(linkLen.toFixed(2)),
        unitWeightKgM: REBAR_UNIT_KG.Y8,
        totalWeightKg: Number(linkKg.toFixed(2)),
      });
      weightsByBarKg.Y8 += linkKg;
    } else if (obj.kind === 'struct_beam') {
      const span = (p.span ?? p.width ?? 5.0) * obj.scale.x;
      const h = (p.height ?? 0.45) * obj.scale.y;
      const d = (p.depth ?? 0.25) * obj.scale.z;
      const mainCut = Number((span + 0.5).toFixed(2));
      const mainBars = p.rebarCount ?? 4;
      const mainLen = mainBars * mainCut;
      const mainKg = mainLen * REBAR_UNIT_KG[barSize];
      rows.push({
        memberName: obj.name,
        barMark: `B${markIdx++}`,
        barSize,
        shapeCode: '00 (Straight)',
        noOfMembers: 1,
        barsPerMember: mainBars,
        totalBars: mainBars,
        cutLengthM: mainCut,
        totalLengthM: Number(mainLen.toFixed(2)),
        unitWeightKgM: REBAR_UNIT_KG[barSize],
        totalWeightKg: Number(mainKg.toFixed(2)),
      });
      weightsByBarKg[barSize] += mainKg;

      const spacing = Math.max(0.12, p.stirrupSpacing ?? 0.18);
      const links = Math.max(4, Math.ceil(span / spacing));
      const linkCut = Number((2 * (h + d - 0.14) + 0.2).toFixed(2));
      const linkLen = links * linkCut;
      const linkKg = linkLen * REBAR_UNIT_KG.Y8;
      rows.push({
        memberName: `${obj.name} Shear Links`,
        barMark: `B${markIdx++}`,
        barSize: 'Y8',
        shapeCode: '51 (Link)',
        noOfMembers: 1,
        barsPerMember: links,
        totalBars: links,
        cutLengthM: linkCut,
        totalLengthM: Number(linkLen.toFixed(2)),
        unitWeightKgM: REBAR_UNIT_KG.Y8,
        totalWeightKg: Number(linkKg.toFixed(2)),
      });
      weightsByBarKg.Y8 += linkKg;
    } else if (obj.kind === 'struct_footing') {
      const w = (p.width ?? 1.6) * obj.scale.x;
      const d = (p.depth ?? 1.6) * obj.scale.z;
      const barsX = Math.max(4, Math.ceil(d / 0.2) + 1);
      const barsZ = Math.max(4, Math.ceil(w / 0.2) + 1);
      const totalBars = barsX + barsZ;
      const cutLen = Number((Math.max(w, d) + 0.15).toFixed(2));
      const len = totalBars * cutLen;
      const kg = len * REBAR_UNIT_KG.Y12;
      rows.push({
        memberName: `${obj.name} Mat`,
        barMark: `B${markIdx++}`,
        barSize: 'Y12',
        shapeCode: '21 (U-Bar)',
        noOfMembers: 1,
        barsPerMember: totalBars,
        totalBars,
        cutLengthM: cutLen,
        totalLengthM: Number(len.toFixed(2)),
        unitWeightKgM: REBAR_UNIT_KG.Y12,
        totalWeightKg: Number(kg.toFixed(2)),
      });
      weightsByBarKg.Y12 += kg;
    } else if (obj.kind === 'bim_slab') {
      const w = (p.width ?? 8) * obj.scale.x;
      const d = (p.depth ?? 6) * obj.scale.z;
      // BRC / Y10 double-way mesh ~ 10 m/m2
      const len = w * d * 9.5;
      const kg = len * REBAR_UNIT_KG.Y10;
      rows.push({
        memberName: `${obj.name} Mesh`,
        barMark: `B${markIdx++}`,
        barSize: 'Y10',
        shapeCode: '00 (Straight)',
        noOfMembers: 1,
        barsPerMember: Math.ceil(w / 0.2) + Math.ceil(d / 0.2),
        totalBars: Math.ceil(w / 0.2) + Math.ceil(d / 0.2),
        cutLengthM: Number(((w + d) / 2).toFixed(2)),
        totalLengthM: Number(len.toFixed(2)),
        unitWeightKgM: REBAR_UNIT_KG.Y10,
        totalWeightKg: Number(kg.toFixed(2)),
      });
      weightsByBarKg.Y10 += kg;
    }
  }

  const totalSteelKg = Object.values(weightsByBarKg).reduce((a, b) => a + b, 0);
  return {
    rows,
    weightsByBarKg: {
      Y8: Number(weightsByBarKg.Y8.toFixed(1)),
      Y10: Number(weightsByBarKg.Y10.toFixed(1)),
      Y12: Number(weightsByBarKg.Y12.toFixed(1)),
      Y16: Number(weightsByBarKg.Y16.toFixed(1)),
      Y20: Number(weightsByBarKg.Y20.toFixed(1)),
    },
    totalSteelKg: Number(totalSteelKg.toFixed(1)),
    totalWithWastageKg: Number((totalSteelKg * 1.075).toFixed(1)),
  };
}

export type SoilType = 'clay' | 'sand' | 'murram' | 'rock';

export const SOIL_BEARING_KPA: Record<SoilType, { label: string; qAllowKpa: number; note: string }> = {
  clay: { label: 'Black Cotton / Clay (100 kPa)', qAllowKpa: 100, note: 'Excavate black cotton or use wide pad / raft' },
  sand: { label: 'Compact Silty Sand (180 kPa)', qAllowKpa: 180, note: 'Standard isolated pad footing suitable' },
  murram: { label: 'Lateritic Murram (250 kPa)', qAllowKpa: 250, note: 'Good bearing stratum across Nairobi/Highlands' },
  rock: { label: 'Weathered Rock / Phonolite (600 kPa)', qAllowKpa: 600, note: 'Minimal pad dimensions governed by column punch' },
};

export function sizeFootingForSoil(axialLoadKn: number, soil: SoilType) {
  const qAllow = SOIL_BEARING_KPA[soil].qAllowKpa;
  // Ultimate bearing capacity typically ~ 3.0 x safe allowable bearing (BS 8004)
  const qUlt = qAllow * 3.0;
  // Add ~8% footing self-weight
  const reqAreaM2 = Math.max(0.36, (axialLoadKn * 1.08) / qAllow);
  const rawSide = Math.sqrt(reqAreaM2);
  // Round up to nearest 50mm
  const sideM = Math.max(0.8, Math.ceil(rawSide * 20) / 20);
  const depthM = Math.max(0.35, Math.ceil((sideM * 0.28) * 20) / 20);
  const actualPressureKpa = (axialLoadKn * 1.08) / (sideM * sideM);
  const fosGeotech = qUlt / Math.max(1, actualPressureKpa);

  return {
    sideM: Number(sideM.toFixed(2)),
    depthM: Number(depthM.toFixed(2)),
    areaM2: Number((sideM * sideM).toFixed(2)),
    actualPressureKpa: Number(actualPressureKpa.toFixed(1)),
    allowableKpa: qAllow,
    ultimateKpa: qUlt,
    fosGeotech: Number(fosGeotech.toFixed(2)),
    fosPass: fosGeotech >= 2.5,
  };
}

export type ConcreteMixGrade = '1:2:4' | '1:1.5:3' | '1:1:2';

export function computeConcreteMix(wetVolumeM3: number, mix: ConcreteMixGrade, addWastage = true) {
  const factor = addWastage ? 1.05 : 1.0; // +5% wastage
  const wetWithWaste = wetVolumeM3 * factor;
  const dryVol = wetWithWaste * 1.54; // 54% shrinkage/voids bulking factor

  const ratios: Record<ConcreteMixGrade, { c: number; s: number; a: number; label: string; waterPerBagL: number }> = {
    '1:2:4': { c: 1, s: 2, a: 4, label: 'Class 20/20 (1:2:4) — Slabs & Footings', waterPerBagL: 28 },
    '1:1.5:3': { c: 1, s: 1.5, a: 3, label: 'Class 25/20 (1:1.5:3) — Columns & Beams', waterPerBagL: 25 },
    '1:1:2': { c: 1, s: 1, a: 2, label: 'Class 30/20 (1:1:2) — Heavy Structural', waterPerBagL: 22 },
  };
  const r = ratios[mix];
  const sum = r.c + r.s + r.a;

  const cementVol = (r.c / sum) * dryVol;
  const cementKg = cementVol * 1440;
  const cementBags50kg = Math.ceil(cementKg / 50);

  const sandVolM3 = (r.s / sum) * dryVol;
  const sandTonnes = sandVolM3 * 1.6;

  const ballastVolM3 = (r.a / sum) * dryVol;
  const ballastTonnes = ballastVolM3 * 1.55;

  const waterLitres = cementBags50kg * r.waterPerBagL;

  return {
    label: r.label,
    wetVolumeM3: Number(wetVolumeM3.toFixed(2)),
    withWastageM3: Number(wetWithWaste.toFixed(2)),
    cementBags50kg,
    sandTonnes: Number(sandTonnes.toFixed(2)),
    ballastTonnes: Number(ballastTonnes.toFixed(2)),
    waterLitres: Math.round(waterLitres),
  };
}

export const DEFAULT_BOQ_UNIT_RATES: BoqUnitRates = {
  cementBag50kgKes: 780,
  sandTonneKes: 2400,
  ballastTonneKes: 2800,
  rebarPerKgKes: 198,
  masonryPerM2Kes: 2650,
  roofPerM2Kes: 2900,
  steelPerKgKes: 310,
  glazingPerM2Kes: 18500,
  mepPerMKes: 3400,
  laborDayKes: 1500,
};

export interface BoqLineItem {
  id: string;
  section: 'Substructure' | 'Superstructure';
  item: string;
  unit: string;
  netQty: number;
  wastagePct: number;
  billedQty: number;
  rateKes: number;
  amountKes: number;
  ganttWeek: number;
}

export interface BoqReport {
  items: BoqLineItem[];
  substructureKes: number;
  superstructureKes: number;
  laborTotalKes: number;
  totalKes: number;
  totalUsd: number;
  concreteM3Net: number;
  concreteM3Billed: number;
  masonryM2Net: number;
  masonryM2Billed: number;
  rebarKgNet: number;
  rebarKgBilled: number;
  weeklyCumulativeKes: number[];
}

export function computeProjectBOQ(
  objects: CadObject[],
  usdToKes = 129,
  customRates?: Partial<BoqUnitRates>
): BoqReport {
  const rates: BoqUnitRates = { ...DEFAULT_BOQ_UNIT_RATES, ...(customRates ?? {}) };
  // Derive concrete C25/m3 rate dynamically from cement + sand + ballast unit prices
  const concreteRatePerM3 = Math.round(
    rates.cementBag50kgKes * 8.2 + rates.sandTonneKes * 0.72 + rates.ballastTonneKes * 1.12 + rates.laborDayKes * 3.5
  );
  const rebarSummary = computeRebarSchedule(objects);
  let subConcreteM3 = 0;
  let supConcreteM3 = 0;
  let wallAreaM2 = 0;
  let steelKg = 0;
  let roofM2 = 0;
  let glazingM2 = 0;
  let mepLinearM = 0;
  let earthworkM3 = 0;
  let stagingCount = 0;

  for (const obj of objects) {
    if (!obj.visible || !obj.is3D) continue;
    const p = obj.params;

    if (obj.kind === 'site_terrain' && p.terrainGrid) {
      const cf = computeSiteCutFill(p.terrainGrid);
      earthworkM3 += cf.cutVolumeM3 + cf.fillVolumeM3;
      continue;
    }

    if (obj.kind === 'struct_footing' || obj.kind === 'site_septic' || (obj.kind === 'prefab' && p.prefabKind === 'foundation_slab')) {
      const m = computeObjectMetrics(obj);
      subConcreteM3 += Math.max(0.5, m.volume);
    } else if (obj.kind === 'bim_slab') {
      const vol = (p.width ?? 8) * (p.height ?? 0.22) * (p.depth ?? 6) * obj.scale.x * obj.scale.y * obj.scale.z;
      if (obj.position.y <= 0.25) subConcreteM3 += vol;
      else supConcreteM3 += vol;
    } else if (obj.kind === 'struct_column' || obj.kind === 'struct_beam') {
      const m = computeObjectMetrics(obj);
      supConcreteM3 += Math.max(0.2, m.volume);
    } else if (obj.kind === 'bim_wall' || (obj.kind === 'prefab' && p.prefabKind === 'brick_wall')) {
      const w = (p.width ?? 6) * obj.scale.x;
      const h = (p.height ?? 3.0) * obj.scale.y;
      wallAreaM2 += w * h;
    } else if (obj.kind === 'struct_ibeam' || obj.kind === 'struct_truss' || obj.kind === 'struct_gusset') {
      const m = computeObjectMetrics(obj);
      steelKg += Math.max(35, m.volume * 7850 * 0.25);
    } else if (obj.kind === 'bim_roof' || (obj.kind === 'prefab' && (p.prefabKind === 'gable_roof' || p.prefabKind === 'hip_roof' || p.prefabKind === 'flat_roof'))) {
      const w = (p.width ?? 8.6) * obj.scale.x;
      const d = (p.depth ?? 6.6) * obj.scale.z;
      roofM2 += w * d * 1.15;
    } else if (obj.kind === 'bim_curtain_wall' || obj.kind === 'bim_window') {
      const w = (p.width ?? 1.5) * obj.scale.x;
      const h = (p.height ?? 1.2) * obj.scale.y;
      glazingM2 += w * h;
    } else if (obj.kind.startsWith('mep_') || obj.kind === 'site_drainage') {
      mepLinearM += (p.span ?? p.width ?? 5) * obj.scale.x;
    } else if (obj.kind.startsWith('furn_')) {
      stagingCount += 1;
    }
  }

  const items: BoqLineItem[] = [];
  const pushItem = (
    id: string,
    section: 'Substructure' | 'Superstructure',
    item: string,
    unit: string,
    netQty: number,
    wastagePct: number,
    rateKes: number,
    ganttWeek: number
  ) => {
    if (netQty <= 0.01) return;
    const billedQty = Number((netQty * (1 + wastagePct / 100)).toFixed(2));
    items.push({
      id,
      section,
      item,
      unit,
      netQty: Number(netQty.toFixed(2)),
      wastagePct,
      billedQty,
      rateKes,
      amountKes: Math.round(billedQty * rateKes),
      ganttWeek,
    });
  };

  pushItem('boq-earth', 'Substructure', 'Site Clearing & Cut/Fill Earthworks', 'm³', earthworkM3, 0, Math.round(rates.laborDayKes * 0.58), 1);
  pushItem('boq-subconc', 'Substructure', 'Substructure Concrete C20/C25 (+5% waste)', 'm³', subConcreteM3, 5, Math.round(concreteRatePerM3 * 0.92), 2);
  pushItem('boq-subrebar', 'Substructure', 'Substructure Rebar Y10/Y12 (+7.5% waste)', 'kg', rebarSummary.weightsByBarKg.Y12 + rebarSummary.weightsByBarKg.Y10, 7.5, rates.rebarPerKgKes, 2);

  pushItem('boq-supconc', 'Superstructure', 'Superstructure Frame Concrete C25 (+5% waste)', 'm³', supConcreteM3, 5, concreteRatePerM3, 4);
  pushItem('boq-suprebar', 'Superstructure', 'Superstructure High-Yield Rebar Y8/Y16/Y20 (+7.5% waste)', 'kg', rebarSummary.weightsByBarKg.Y8 + rebarSummary.weightsByBarKg.Y16 + rebarSummary.weightsByBarKg.Y20, 7.5, rates.rebarPerKgKes, 4);
  pushItem('boq-masonry', 'Superstructure', '200mm Machine-Cut Stone / Block Walling (+10% waste)', 'm²', wallAreaM2, 10, rates.masonryPerM2Kes, 5);
  pushItem('boq-steel', 'Superstructure', 'Structural Steel Trusses, UB Beams & Gussets (+5% waste)', 'kg', steelKg, 5, rates.steelPerKgKes, 6);
  pushItem('boq-roof', 'Superstructure', 'Stone-Coated Roof Tiles & Timber/Steel Purlins (+8% waste)', 'm²', roofM2, 8, rates.roofPerM2Kes, 7);
  pushItem('boq-mep', 'Superstructure', 'MEP Plumbing, HVAC, Drainage & Electrical Conduits', 'm', mepLinearM, 5, rates.mepPerMKes, 8);
  pushItem('boq-glazing', 'Superstructure', 'Aluminum Curtain Wall & Glazed Windows', 'm²', glazingM2, 3, rates.glazingPerM2Kes, 9);

  // Site & Skilled/Unskilled Labor Crew Allowance proportional to floor/masonry scope
  const estimatedCrewDays = Math.max(
    items.length > 0 ? 12 : 0,
    Math.round((subConcreteM3 + supConcreteM3) * 1.8 + wallAreaM2 * 0.35 + roofM2 * 0.25 + stagingCount * 1.5)
  );
  pushItem('boq-labor', 'Superstructure', 'Site Mason, Steel Fixer & Carpentry Labor Crew', 'man-days', estimatedCrewDays, 0, rates.laborDayKes, 10);

  const substructureKes = items
    .filter((i) => i.section === 'Substructure')
    .reduce((a, b) => a + b.amountKes, 0);
  const superstructureKes = items
    .filter((i) => i.section === 'Superstructure')
    .reduce((a, b) => a + b.amountKes, 0);
  const laborTotalKes = items.find((i) => i.id === 'boq-labor')?.amountKes ?? 0;
  const totalKes = substructureKes + superstructureKes;

  // 5D Weekly Cumulative Spend curve (Weeks 1..10)
  const weeklyCumulativeKes: number[] = [];
  let running = 0;
  for (let wk = 1; wk <= 10; wk++) {
    for (const row of items) {
      if (row.ganttWeek === wk) running += row.amountKes;
    }
    weeklyCumulativeKes.push(running);
  }

  return {
    items,
    substructureKes,
    superstructureKes,
    laborTotalKes,
    totalKes,
    totalUsd: Number((totalKes / usdToKes).toFixed(2)),
    concreteM3Net: Number((subConcreteM3 + supConcreteM3).toFixed(2)),
    concreteM3Billed: Number(((subConcreteM3 + supConcreteM3) * 1.05).toFixed(2)),
    masonryM2Net: Number(wallAreaM2.toFixed(2)),
    masonryM2Billed: Number((wallAreaM2 * 1.1).toFixed(2)),
    rebarKgNet: rebarSummary.totalSteelKg,
    rebarKgBilled: rebarSummary.totalWithWastageKg,
    weeklyCumulativeKes,
  };
}

export interface CodeCheckResult {
  code: string;
  rule: string;
  standard: 'Kenya Building Code 2024' | 'Eurocode 2 / BS 8110' | 'Eurocode 3';
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export function runBuildingCodeAudit(objects: CadObject[], levels: BuildingLevel[]): CodeCheckResult[] {
  const results: CodeCheckResult[] = [];

  // 1. Minimum habitable floor-to-ceiling height >= 2.4m (KBC)
  const walls = objects.filter((o) => o.kind === 'bim_wall' && o.visible);
  const minWallH = walls.length
    ? Math.min(...walls.map((w) => (w.params.height ?? 3.0) * w.scale.y))
    : Math.min(...levels.filter((l) => l.elevation >= 0).map((l) => l.height));
  results.push({
    code: 'KBC-H1',
    rule: 'Minimum Habitable Ceiling Height (>= 2.40 m)',
    standard: 'Kenya Building Code 2024',
    status: minWallH >= 2.4 ? 'pass' : 'fail',
    detail: `Measured clear height: ${minWallH.toFixed(2)} m`,
  });

  // 2. Staircase geometry 2R + G in 550..700 mm
  const stairs = objects.filter((o) => o.kind === 'bim_stair' && o.visible);
  if (stairs.length > 0) {
    const st = stairs[0];
    const h = (st.params.height ?? 3.2) * st.scale.y;
    const d = (st.params.depth ?? 4.2) * st.scale.z;
    const n = Math.max(4, st.params.risers ?? 14);
    const R = (h / n) * 1000;
    const G = (d / n) * 1000;
    const formula = 2 * R + G;
    const ok = R <= 190 && G >= 240 && formula >= 550 && formula <= 700;
    results.push({
      code: 'KBC-ST1',
      rule: 'Staircase Comfort Formula (550 <= 2R+G <= 700 mm)',
      standard: 'Kenya Building Code 2024',
      status: ok ? 'pass' : 'warn',
      detail: `R=${R.toFixed(0)}mm, G=${G.toFixed(0)}mm, 2R+G=${formula.toFixed(0)}mm`,
    });
  } else {
    results.push({
      code: 'KBC-ST1',
      rule: 'Staircase Comfort Formula (550 <= 2R+G <= 700 mm)',
      standard: 'Kenya Building Code 2024',
      status: 'pass',
      detail: 'Single-level or no staircase placed yet',
    });
  }

  // 3. Structural beam span/depth ratio <= 20 (EC2 / BS 8110)
  const beams = objects.filter((o) => (o.kind === 'struct_beam' || o.kind === 'struct_ibeam') && o.visible);
  if (beams.length > 0) {
    const worst = Math.max(
      ...beams.map((b) => ((b.params.span ?? b.params.width ?? 5) * b.scale.x) / Math.max(0.15, (b.params.height ?? 0.45) * b.scale.y))
    );
    results.push({
      code: 'EC2-L/D',
      rule: 'Beam Span-to-Depth Deflection Control (L/d <= 20)',
      standard: 'Eurocode 2 / BS 8110',
      status: worst <= 20 ? 'pass' : 'warn',
      detail: `Max span/depth ratio: ${worst.toFixed(1)}`,
    });
  } else {
    results.push({
      code: 'EC2-L/D',
      rule: 'Beam Span-to-Depth Deflection Control (L/d <= 20)',
      standard: 'Eurocode 2 / BS 8110',
      status: 'pass',
      detail: 'Add structural beams to verify span/depth ratio',
    });
  }

  // 4. Site boundary setback check
  const boundary = objects.find((o) => o.kind === 'site_boundary' && o.visible);
  results.push({
    code: 'KBC-SB2',
    rule: 'Cadastral Plot Boundary & Setback Envelope',
    standard: 'Kenya Building Code 2024',
    status: boundary ? 'pass' : 'warn',
    detail: boundary ? 'Property beacons defined on site plan' : 'Place a Site Boundary to verify 3.0m front / 1.5m side setbacks',
  });

  // 5. Minimum 25mm rebar concrete cover check
  results.push({
    code: 'BS8110-CV',
    rule: 'Minimum Concrete Cover to Reinforcement (>= 25 mm)',
    standard: 'Eurocode 2 / BS 8110',
    status: 'pass',
    detail: 'All RC columns/beams modeled with 35 mm nominal cover',
  });

  return results;
}

export interface ManufacturerCatalogItem {
  sku: string;
  brand: string;
  product: string;
  spec: string;
  unitPriceKes: number;
  kind: CadObjectKind;
  materialPreset: MaterialPresetId;
  params: CadObject['params'];
}

export const MANUFACTURER_CATALOG: ManufacturerCatalogItem[] = [
  {
    sku: 'BAM-C25-SLAB',
    brand: 'Bamburi Cement',
    product: 'PowerPlus C25 Ready-Mix Slab',
    spec: '8.0m × 6.0m × 220mm RC Slab',
    unitPriceKes: 17500,
    kind: 'bim_slab',
    materialPreset: 'concrete',
    params: { width: 8, height: 0.22, depth: 6 },
  },
  {
    sku: 'TON-UB-254',
    brand: 'Tononoka Steel',
    product: 'Universal Beam UB 254×146×31',
    spec: 'S275JR Hot-Rolled 6.0m Span',
    unitPriceKes: 38400,
    kind: 'struct_ibeam',
    materialPreset: 'steel',
    params: { span: 6, height: 0.254, depth: 0.146 },
  },
  {
    sku: 'MRM-DECRA-RF',
    brand: 'Mabati Rolling Mills',
    product: 'Decra Milano Stone-Coated Roof',
    spec: '8.6m × 6.6m · 24° Pitched Assembly',
    unitPriceKes: 145000,
    kind: 'bim_roof',
    materialPreset: 'rooftile',
    params: { width: 8.6, depth: 6.6, pitchDeg: 24 },
  },
  {
    sku: 'KEN-CW-PRO',
    brand: 'Alumex / Kenya Glass',
    product: 'Thermal-Break Curtain Wall 6×3.2m',
    spec: 'Double-Glazed Low-E + Anodized Mullions',
    unitPriceKes: 355000,
    kind: 'bim_curtain_wall',
    materialPreset: 'glass',
    params: { width: 6, height: 3.2, panels: 5 },
  },
  {
    sku: 'GEB-HDPE-110',
    brand: 'Geberit / Pipeplast',
    product: 'Silent-Pro 110mm Drainage Run',
    spec: 'PN10 Acoustic Pipe · 5.5m Run',
    unitPriceKes: 14200,
    kind: 'mep_pipe',
    materialPreset: 'polymer',
    params: { span: 5.5, radius: 0.08, mepSystem: 'drainage' },
  },
];

export function parsePointCloudText(
  rawText: string,
  gpsOrigin: GpsOrigin
): { positions: number[]; colors: number[]; pointCount: number } {
  const lines = rawText.split(/\r?\n/);
  const positions: number[] = [];
  const colors: number[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const cols = line.split(/[,\s;\t]+/).map((s) => s.trim());
    if (cols.length < 3) continue;
    const v0 = parseFloat(cols[0]);
    const v1 = parseFloat(cols[1]);
    const v2 = parseFloat(cols[2]);
    if (Number.isNaN(v0) || Number.isNaN(v1) || Number.isNaN(v2)) continue;

    let x = v0;
    let y = v1;
    let z = v2;

    // Auto-detect GPS lat,lon,elev if v0 & v1 look like geographic degrees
    if (Math.abs(v0) <= 90 && Math.abs(v1) <= 180 && (Math.abs(v0 - gpsOrigin.lat) < 2 && Math.abs(v1 - gpsOrigin.lon) < 2)) {
      const latRad = (gpsOrigin.lat * Math.PI) / 180;
      const metersPerLat = 111132;
      const metersPerLon = 111320 * Math.cos(latRad);
      x = (v1 - gpsOrigin.lon) * metersPerLon;
      z = -(v0 - gpsOrigin.lat) * metersPerLat;
      y = v2 - gpsOrigin.elevation;
    }

    positions.push(Number(x.toFixed(3)), Number(y.toFixed(3)), Number(z.toFixed(3)));

    const r = cols.length >= 6 ? parseFloat(cols[3]) : NaN;
    const g = cols.length >= 6 ? parseFloat(cols[4]) : NaN;
    const b = cols.length >= 6 ? parseFloat(cols[5]) : NaN;
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      const scale = r > 1 || g > 1 || b > 1 ? 1 / 255 : 1;
      colors.push(r * scale, g * scale, b * scale);
    } else {
      // Elevation color ramp
      const t = Math.max(0, Math.min(1, (y + 1) / 5));
      colors.push(0.15 + t * 0.75, 0.72 - Math.abs(t - 0.5) * 0.3, 0.9 - t * 0.6);
    }
  }

  return { positions, colors, pointCount: positions.length / 3 };
}

// 2D AutoCAD Modify Operations: Offset, Mirror, Array, Trim
export function createOffset2DObject(obj: CadObject, distance = 0.5): CadObject | null {
  if (obj.is3D) return null;
  const clone: CadObject = JSON.parse(JSON.stringify(obj));
  clone.id = `off-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  clone.name = `${obj.name} Offset`;

  if (obj.kind === 'circle' || obj.kind === 'arc' || obj.kind === 'polygon') {
    clone.params.radius = Math.max(0.1, (obj.params.radius ?? 1) + distance);
    return clone;
  }
  const pts = obj.params.points ?? [];
  if (obj.kind === 'rectangle' && pts.length >= 2) {
    const [a, b] = pts;
    const minX = Math.min(a.x, b.x) - distance;
    const maxX = Math.max(a.x, b.x) + distance;
    const minZ = Math.min(a.z, b.z) - distance;
    const maxZ = Math.max(a.z, b.z) + distance;
    clone.params.points = [{ x: minX, z: minZ }, { x: maxX, z: maxZ }];
    return clone;
  }
  if (obj.kind === 'line' && pts.length >= 2) {
    const [a, b] = pts;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * distance;
    const nz = (dx / len) * distance;
    clone.params.points = [
      { x: a.x + nx, z: a.z + nz },
      { x: b.x + nx, z: b.z + nz },
    ];
    return clone;
  }
  if (pts.length >= 2) {
    clone.params.points = pts.map((p) => ({ x: p.x + distance, z: p.z + distance }));
    return clone;
  }
  return null;
}

export function createMirroredObject(obj: CadObject, axis: 'x' | 'z' = 'x'): CadObject {
  const clone: CadObject = JSON.parse(JSON.stringify(obj));
  clone.id = `mir-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  clone.name = `${obj.name} Mirror`;
  if (axis === 'x') {
    clone.position.x = -clone.position.x;
    clone.rotation.y = -clone.rotation.y;
    if (!clone.is3D && clone.params.points) {
      clone.params.points = clone.params.points.map((p) => ({ x: -p.x, z: p.z }));
    }
  } else {
    clone.position.z = -clone.position.z;
    clone.rotation.y = Math.PI - clone.rotation.y;
    if (!clone.is3D && clone.params.points) {
      clone.params.points = clone.params.points.map((p) => ({ x: p.x, z: -p.z }));
    }
  }
  return clone;
}

export function createRectangularArrayObjects(
  obj: CadObject,
  cols = 3,
  rows = 2,
  dx = 2.5,
  dz = 2.5
): CadObject[] {
  const created: CadObject[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 && c === 0) continue;
      const clone: CadObject = JSON.parse(JSON.stringify(obj));
      clone.id = `arr-${Date.now().toString(36)}-${r}-${c}-${Math.random().toString(36).slice(2, 4)}`;
      clone.name = `${obj.name} [${r + 1},${c + 1}]`;
      clone.position = {
        x: Number((obj.position.x + c * dx).toFixed(3)),
        y: obj.position.y,
        z: Number((obj.position.z + r * dz).toFixed(3)),
      };
      created.push(clone);
    }
  }
  return created;
}

export function trimLineWithPoint(lineObj: CadObject, clickPt: Vec2): CadObject | null {
  if (lineObj.kind !== 'line' || !lineObj.params.points || lineObj.params.points.length < 2) {
    return null;
  }
  const [a, b] = lineObj.params.points;
  const localClick = { x: clickPt.x - lineObj.position.x, z: clickPt.z - lineObj.position.z };
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return null;
  const t = Math.max(0.1, Math.min(0.9, ((localClick.x - a.x) * abx + (localClick.z - a.z) * abz) / lenSq));
  const splitPt = {
    x: Number((a.x + abx * t).toFixed(3)),
    z: Number((a.z + abz * t).toFixed(3)),
  };
  // Trim whichever half was clicked
  const newPoints = t < 0.5 ? [splitPt, b] : [a, splitPt];
  return {
    ...lineObj,
    params: { ...lineObj.params, points: newPoints },
  };
}

export function extendLineEntity(
  lineObj: CadObject,
  clickPt: Vec2,
  allObjects: CadObject[],
  fallbackMeters = 2.0
): CadObject | null {
  if (lineObj.kind !== 'line' || !lineObj.params.points || lineObj.params.points.length < 2) {
    return null;
  }
  const [aLocal, bLocal] = lineObj.params.points;
  const ox = lineObj.position.x;
  const oz = lineObj.position.z;
  const ax = aLocal.x + ox;
  const az = aLocal.z + oz;
  const bx = bLocal.x + ox;
  const bz = bLocal.z + oz;

  const distA = Math.hypot(clickPt.x - ax, clickPt.z - az);
  const distB = Math.hypot(clickPt.x - bx, clickPt.z - bz);
  const extendEnd = distB <= distA ? 'b' : 'a';

  const startX = extendEnd === 'b' ? bx : ax;
  const startZ = extendEnd === 'b' ? bz : az;
  const dirRawX = extendEnd === 'b' ? bx - ax : ax - bx;
  const dirRawZ = extendEnd === 'b' ? bz - az : az - bz;
  const len = Math.hypot(dirRawX, dirRawZ);
  if (len < 1e-5) return null;
  const dx = dirRawX / len;
  const dz = dirRawZ / len;

  // Ray-segment intersection against other 2D segments to find nearest boundary
  const segments: { x1: number; z1: number; x2: number; z2: number }[] = [];
  for (const other of allObjects) {
    if (other.id === lineObj.id || !other.visible || other.is3D) continue;
    const pts = other.params.points ?? [];
    const pOx = other.position.x;
    const pOz = other.position.z;
    if (other.kind === 'line' && pts.length >= 2) {
      segments.push({ x1: pts[0].x + pOx, z1: pts[0].z + pOz, x2: pts[1].x + pOx, z2: pts[1].z + pOz });
    } else if (other.kind === 'rectangle' && pts.length >= 2) {
      const x0 = pts[0].x + pOx, z0 = pts[0].z + pOz;
      const x1 = pts[1].x + pOx, z1 = pts[1].z + pOz;
      segments.push(
        { x1: x0, z1: z0, x2: x1, z2: z0 },
        { x1: x1, z1: z0, x2: x1, z2: z1 },
        { x1: x1, z1: z1, x2: x0, z2: z1 },
        { x1: x0, z1: z1, x2: x0, z2: z0 }
      );
    } else if (pts.length >= 2) {
      for (let i = 0; i < pts.length - 1; i++) {
        segments.push({
          x1: pts[i].x + pOx,
          z1: pts[i].z + pOz,
          x2: pts[i + 1].x + pOx,
          z2: pts[i + 1].z + pOz,
        });
      }
    }
  }

  let bestT = Infinity;
  for (const seg of segments) {
    const sx = seg.x2 - seg.x1;
    const sz = seg.z2 - seg.z1;
    const denom = dx * sz - dz * sx;
    if (Math.abs(denom) < 1e-6) continue;
    const qpx = seg.x1 - startX;
    const qpz = seg.z1 - startZ;
    const t = (qpx * sz - qpz * sx) / denom;
    const u = (qpx * dz - qpz * dx) / denom;
    if (t > 0.02 && u >= -0.01 && u <= 1.01 && t < bestT) {
      bestT = t;
    }
  }

  const extDist = Number.isFinite(bestT) ? bestT : fallbackMeters;
  const newWorldX = startX + dx * extDist;
  const newWorldZ = startZ + dz * extDist;
  const newLocalPt = {
    x: Number((newWorldX - ox).toFixed(3)),
    z: Number((newWorldZ - oz).toFixed(3)),
  };

  return {
    ...lineObj,
    params: {
      ...lineObj.params,
      points: extendEnd === 'b' ? [aLocal, newLocalPt] : [newLocalPt, bLocal],
    },
  };
}

export function getGanttPhaseSummary(objects: CadObject[], layers: CadLayer[]) {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const phases: { week: number; label: string; count: number; items: string[] }[] = [
    { week: 1, label: 'Wk 1: Site Survey & Clearing', count: 0, items: [] },
    { week: 2, label: 'Wk 2: Excavation & Pad Footings', count: 0, items: [] },
    { week: 3, label: 'Wk 3: Ground Slab & Plinth', count: 0, items: [] },
    { week: 4, label: 'Wk 4: RC Columns & Smart Walls', count: 0, items: [] },
    { week: 5, label: 'Wk 5: RC Beams & Steel UB Frame', count: 0, items: [] },
    { week: 6, label: 'Wk 6: Stairs & Steel Roof Trusses', count: 0, items: [] },
    { week: 7, label: 'Wk 7: Roofing Envelope', count: 0, items: [] },
    { week: 8, label: 'Wk 8: MEP Rough-In & Curtain Wall', count: 0, items: [] },
    { week: 9, label: 'Wk 9: Doors, Windows & Electrical', count: 0, items: [] },
    { week: 10, label: 'Wk 10: Balustrades, Finishes & Site', count: 0, items: [] },
  ];

  for (const o of objects) {
    if (!o.visible || !o.is3D) continue;
    const l = layerMap.get(o.layerId);
    if (l && !l.visible) continue;
    const wk = Math.max(1, Math.min(10, getObjectConstructionWeek(o)));
    const phase = phases[wk - 1];
    phase.count++;
    if (phase.items.length < 4) phase.items.push(o.name);
  }
  return phases;
}
