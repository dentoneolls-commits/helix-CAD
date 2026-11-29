import React, { useState } from 'react';
import { Maximize2, SlidersHorizontal } from 'lucide-react';
import {
  CameraNavMode,
  CameraPreset,
  NavPreferences,
  ViewMode,
} from '../types/cad';
import { NavPreferencesPopover } from './NavPreferencesPopover';

interface ViewCubeProps {
  viewMode: ViewMode;
  rotationMatrixCss: string;
  onSelectPreset: (preset: CameraPreset) => void;
  onFitAll?: () => void;
  cameraNavMode?: CameraNavMode;
  onChangeCameraNavMode?: (m: CameraNavMode) => void;
  azimuthDeg?: number;
  navPreferences?: NavPreferences;
  onChangeNavPreferences?: (patch: Partial<NavPreferences>) => void;
  onResetNavPreferences?: () => void;
}

function getCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export const ViewCube: React.FC<ViewCubeProps> = ({
  viewMode,
  rotationMatrixCss,
  onSelectPreset,
  onFitAll,
  cameraNavMode = 'orbit',
  onChangeCameraNavMode,
  azimuthDeg = 0,
  navPreferences,
  onChangeNavPreferences,
  onResetNavPreferences,
}) => {
  const [navMenuOpen, setNavMenuOpen] = useState(false);

  const faceBase =
    'absolute inset-0 flex items-center justify-center border border-zinc-600/80 bg-zinc-800/95 font-mono text-[10px] font-semibold tracking-wider text-zinc-200 transition-colors hover:bg-cyan-500/25 hover:text-cyan-300 hover:border-cyan-400 cursor-pointer select-none';

  return (
    <div className="pointer-events-auto relative flex flex-col items-end gap-1.5 select-none">
      {/* 3D CSS Cube + Compass Ring + Quick Nav Prefs */}
      <div className="relative flex w-full flex-col items-center rounded-md border border-zinc-700/80 bg-[#141418]/92 p-2.5 shadow-xl">
        <div className="mb-1.5 flex w-full items-center justify-between gap-2 font-mono text-[9px] tabular-nums text-zinc-400">
          <span className="font-semibold text-cyan-400">
            {getCardinal(azimuthDeg)} · {Math.round(((azimuthDeg % 360) + 360) % 360)}°
          </span>
          {navPreferences && onChangeNavPreferences && onResetNavPreferences && (
            <button
              type="button"
              onClick={() => setNavMenuOpen((o) => !o)}
              title="Navigation Preferences (Orbit, Zoom, Pan Speed & FOV)"
              className={`flex items-center gap-0.5 rounded px-1 py-0.5 transition-colors ${
                navMenuOpen
                  ? 'bg-cyan-500/25 text-cyan-300'
                  : 'text-zinc-300 hover:bg-zinc-800 hover:text-cyan-300'
              }`}
            >
              <SlidersHorizontal className="h-2.5 w-2.5" />
              <span>Nav</span>
            </button>
          )}
        </div>

        <div
          className="relative h-14 w-14"
          style={{ perspective: '260px' }}
          title="Click a cube face to orient camera"
        >
          <div
            className="relative h-full w-full"
            style={{
              transformStyle: 'preserve-3d',
              transform: `translateZ(-28px) ${rotationMatrixCss}`,
            }}
          >
            {/* FRONT (+Z) */}
            <button
              type="button"
              onClick={() => onSelectPreset('front')}
              className={faceBase}
              style={{ transform: 'rotateY(0deg) translateZ(28px)' }}
            >
              FRONT
            </button>
            {/* BACK (-Z) */}
            <button
              type="button"
              onClick={() => onSelectPreset('back')}
              className={faceBase}
              style={{ transform: 'rotateY(180deg) translateZ(28px)' }}
            >
              BACK
            </button>
            {/* RIGHT (+X) */}
            <button
              type="button"
              onClick={() => onSelectPreset('right')}
              className={faceBase}
              style={{ transform: 'rotateY(90deg) translateZ(28px)' }}
            >
              RIGHT
            </button>
            {/* LEFT (-X) */}
            <button
              type="button"
              onClick={() => onSelectPreset('left')}
              className={faceBase}
              style={{ transform: 'rotateY(-90deg) translateZ(28px)' }}
            >
              LEFT
            </button>
            {/* TOP (+Y) */}
            <button
              type="button"
              onClick={() => onSelectPreset('top')}
              className={faceBase}
              style={{ transform: 'rotateX(90deg) translateZ(28px)' }}
            >
              TOP
            </button>
            {/* BOTTOM (-Y) */}
            <button
              type="button"
              onClick={() => onSelectPreset('bottom')}
              className={faceBase}
              style={{ transform: 'rotateX(-90deg) translateZ(28px)' }}
            >
              BOT
            </button>
          </div>
        </div>

        {/* XYZ Axis Legend + Isometric */}
        <div className="mt-2 flex w-full items-center justify-center gap-1.5 font-mono text-[10px] tabular-nums">
          <span className="text-rose-400">X</span>
          <span className="text-emerald-400">Y</span>
          <span className="text-cyan-400">Z</span>
          <span className="text-zinc-600">|</span>
          <button
            type="button"
            onClick={() => onSelectPreset('iso')}
            title="Isometric 3D View"
            className={`rounded px-1.5 py-0.5 transition-colors ${
              viewMode === '3d'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
            }`}
          >
            ISO
          </button>
        </div>

        {navMenuOpen &&
          navPreferences &&
          onChangeNavPreferences &&
          onResetNavPreferences && (
            <NavPreferencesPopover
              navPreferences={navPreferences}
              onChange={onChangeNavPreferences}
              onReset={onResetNavPreferences}
              onClose={() => setNavMenuOpen(false)}
              align="right"
            />
          )}
      </div>

      {/* Camera View Preset Bar (Top, Bottom, Front, Back, Left, Right, Isometric + Reset/Fit) */}
      <div className="grid w-full grid-cols-4 gap-0.5 rounded-md border border-zinc-700/80 bg-[#141418]/92 p-1 font-mono text-[9px] shadow-md">
        {(
          [
            ['top', 'TOP'],
            ['bottom', 'BOT'],
            ['front', 'FRT'],
            ['back', 'BCK'],
            ['left', 'LFT'],
            ['right', 'RGT'],
            ['iso', 'ISO'],
          ] as [CameraPreset, string][]
        ).map(([preset, lbl]) => (
          <button
            key={preset}
            type="button"
            onClick={() => onSelectPreset(preset)}
            className="rounded px-1.5 py-0.5 text-zinc-300 hover:bg-cyan-500/20 hover:text-cyan-300"
          >
            {lbl}
          </button>
        ))}
        {onFitAll && (
          <button
            type="button"
            onClick={onFitAll}
            title="Reset Camera & Fit Building to Screen"
            className="flex items-center justify-center gap-0.5 rounded bg-cyan-500/15 px-1 py-0.5 font-semibold text-cyan-300 hover:bg-cyan-500/25"
          >
            <Maximize2 className="h-2.5 w-2.5" />
            <span>FIT</span>
          </button>
        )}
      </div>

      {/* Explicit Reset / Fit to Screen Action */}
      {onFitAll && (
        <button
          type="button"
          onClick={onFitAll}
          title="Reset Camera & Fit Entire Model to Screen"
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-700/80 bg-[#141418]/92 px-2 py-1 font-mono text-[9px] font-semibold text-zinc-200 shadow-md transition-colors hover:border-cyan-500/60 hover:text-cyan-300"
        >
          <Maximize2 className="h-2.5 w-2.5 text-cyan-400" />
          <span>Reset / Fit Screen</span>
        </button>
      )}

      {/* 360° Globe Turntable, 360° Room Panorama & 1.7m First-Person Walkthrough */}
      {onChangeCameraNavMode && (
        <div className="grid w-full grid-cols-3 gap-0.5 rounded-md border border-zinc-700/80 bg-[#141418]/92 p-1 font-mono text-[9px] shadow-md">
          <button
            type="button"
            onClick={() =>
              onChangeCameraNavMode(
                cameraNavMode === 'turntable360' ? 'orbit' : 'turntable360'
              )
            }
            title="360° Globe Turntable — Smooth Horizontal & Vertical Orbit without Gimbal Lock"
            className={`rounded px-1 py-1 font-semibold transition-colors ${
              cameraNavMode === 'turntable360'
                ? 'bg-cyan-500 text-zinc-950'
                : 'text-zinc-300 hover:bg-cyan-500/20 hover:text-cyan-300'
            }`}
          >
            360° Globe
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCameraNavMode(
                cameraNavMode === 'panorama360' ? 'orbit' : 'panorama360'
              )
            }
            title="360° Room Panorama — Place camera at center of selected room & drag to look"
            className={`rounded px-1 py-1 font-semibold transition-colors ${
              cameraNavMode === 'panorama360'
                ? 'bg-sky-400 text-zinc-950'
                : 'text-zinc-300 hover:bg-sky-500/20 hover:text-sky-300'
            }`}
          >
            360° Room
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCameraNavMode(cameraNavMode === 'walk' ? 'orbit' : 'walk')
            }
            title="1.7m Eye-Level WASD First-Person Walkthrough"
            className={`rounded px-1 py-1 font-semibold transition-colors ${
              cameraNavMode === 'walk'
                ? 'bg-emerald-500 text-zinc-950'
                : 'text-zinc-300 hover:bg-emerald-500/20 hover:text-emerald-300'
            }`}
          >
            Walk
          </button>
        </div>
      )}
    </div>
  );
};

