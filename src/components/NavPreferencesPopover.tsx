import React from 'react';
import { Compass, RotateCcw } from 'lucide-react';
import { NavPreferences } from '../types/cad';

export const DEFAULT_NAV_PREFERENCES: NavPreferences = {
  orbitSensitivity: 1.0,
  zoomSpeed: 1.0,
  panSpeed: 1.0,
  fov: 45,
};

interface NavPreferencesPopoverProps {
  navPreferences: NavPreferences;
  onChange: (patch: Partial<NavPreferences>) => void;
  onReset: () => void;
  onClose?: () => void;
  align?: 'left' | 'right';
}

export const NavPreferencesPopover: React.FC<NavPreferencesPopoverProps> = ({
  navPreferences,
  onChange,
  onReset,
  onClose,
  align = 'right',
}) => {
  return (
    <div
      onMouseLeave={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className={`absolute ${
        align === 'right' ? 'right-0' : 'left-0'
      } top-full z-50 mt-1.5 w-64 rounded-md border border-zinc-700 bg-[#1a1a20] p-3 shadow-2xl space-y-3 select-none`}
    >
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-100">
          <Compass className="h-3.5 w-3.5 text-cyan-400" />
          <span>Navigation Preferences</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          title="Reset Navigation Preferences to Defaults"
          className="flex items-center gap-1 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-700 hover:text-cyan-300"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Orbit Sensitivity */}
      <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
        <div className="flex justify-between">
          <span>Orbit Sensitivity</span>
          <span className="font-mono tabular-nums text-cyan-300">
            {navPreferences.orbitSensitivity.toFixed(2)}×
          </span>
        </div>
        <input
          type="range"
          min={0.2}
          max={2.5}
          step={0.05}
          value={navPreferences.orbitSensitivity}
          onChange={(e) =>
            onChange({ orbitSensitivity: Number(e.target.value) })
          }
          className="h-1.5 w-full cursor-pointer accent-cyan-400"
        />
      </label>

      {/* Zoom Speed */}
      <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
        <div className="flex justify-between">
          <span>Zoom Speed</span>
          <span className="font-mono tabular-nums text-cyan-300">
            {navPreferences.zoomSpeed.toFixed(2)}×
          </span>
        </div>
        <input
          type="range"
          min={0.2}
          max={2.5}
          step={0.05}
          value={navPreferences.zoomSpeed}
          onChange={(e) => onChange({ zoomSpeed: Number(e.target.value) })}
          className="h-1.5 w-full cursor-pointer accent-cyan-400"
        />
      </label>

      {/* Pan Speed */}
      <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
        <div className="flex justify-between">
          <span>Pan Speed</span>
          <span className="font-mono tabular-nums text-cyan-300">
            {navPreferences.panSpeed.toFixed(2)}×
          </span>
        </div>
        <input
          type="range"
          min={0.2}
          max={2.5}
          step={0.05}
          value={navPreferences.panSpeed}
          onChange={(e) => onChange({ panSpeed: Number(e.target.value) })}
          className="h-1.5 w-full cursor-pointer accent-cyan-400"
        />
      </label>

      {/* Field of View (FOV) */}
      <label className="flex flex-col gap-1 text-[10px] text-zinc-400">
        <div className="flex justify-between">
          <span>Field of View (FOV)</span>
          <span className="font-mono tabular-nums text-amber-300">
            {Math.round(navPreferences.fov)}°
          </span>
        </div>
        <input
          type="range"
          min={30}
          max={100}
          step={1}
          value={Math.round(navPreferences.fov)}
          onChange={(e) => onChange({ fov: Number(e.target.value) })}
          className="h-1.5 w-full cursor-pointer accent-amber-400"
        />
      </label>

      <div className="flex items-center gap-1 border-t border-zinc-800 pt-2 text-[10px]">
        <button
          type="button"
          onClick={() => onChange({ fov: 35 })}
          className={`flex-1 rounded py-1 transition-colors ${
            Math.round(navPreferences.fov) === 35
              ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
              : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
          }`}
        >
          Tele 35°
        </button>
        <button
          type="button"
          onClick={() => onChange({ fov: 45 })}
          className={`flex-1 rounded py-1 transition-colors ${
            Math.round(navPreferences.fov) === 45
              ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
              : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
          }`}
        >
          CAD 45°
        </button>
        <button
          type="button"
          onClick={() => onChange({ fov: 68 })}
          className={`flex-1 rounded py-1 transition-colors ${
            Math.round(navPreferences.fov) === 68
              ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
              : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
          }`}
        >
          Wide 68°
        </button>
      </div>
    </div>
  );
};
