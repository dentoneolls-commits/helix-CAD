import React, { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Flame,
  KeyRound,
  Layers,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Square,
  Thermometer,
  CalendarClock,
} from 'lucide-react';
import { CadObject, SimHeatmapMode } from '../types/cad';
import { TIMELINE_DURATION_SEC } from '../utils/physics4d';

interface Timeline4DBarProps {
  timelineTime: number;
  onSeekTime: (t: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStop: () => void;
  loop: boolean;
  onToggleLoop: () => void;
  playbackSpeed: 0.5 | 1 | 2;
  onChangeSpeed: (s: 0.5 | 1 | 2) => void;
  explodeFactor: number;
  onChangeExplodeFactor: (val: number) => void;
  selectedObject: CadObject | null;
  allObjects: CadObject[];
  onRecordKeyframe: () => void;
  onAutoExplodeAnimate: () => void;
  physicsActive: boolean;
  onTogglePhysics: () => void;
  onResetPhysics: () => void;
  simHeatmapMode: SimHeatmapMode;
  onChangeSimHeatmapMode: (m: SimHeatmapMode) => void;
  ganttSyncEnabled: boolean;
  onToggleGanttSync: () => void;
  weeklyCumulativeKes?: number[];
}

export const Timeline4DBar: React.FC<Timeline4DBarProps> = ({
  timelineTime,
  onSeekTime,
  isPlaying,
  onTogglePlay,
  onStop,
  loop,
  onToggleLoop,
  playbackSpeed,
  onChangeSpeed,
  explodeFactor,
  onChangeExplodeFactor,
  selectedObject,
  allObjects,
  onRecordKeyframe,
  onAutoExplodeAnimate,
  physicsActive,
  onTogglePhysics,
  onResetPhysics,
  simHeatmapMode,
  onChangeSimHeatmapMode,
  ganttSyncEnabled,
  onToggleGanttSync,
  weeklyCumulativeKes = [],
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const currentWeek = Math.max(
    1,
    Math.min(10, Math.floor((timelineTime / TIMELINE_DURATION_SEC) * 10) + 1)
  );
  const current5dCostKes = weeklyCumulativeKes[currentWeek - 1] ?? 0;

  const sceneKeyTimes = React.useMemo(() => {
    const times = new Set<number>();
    for (const o of allObjects) {
      if (!o.keyframes) continue;
      for (const kf of o.keyframes) {
        times.add(Number(kf.time.toFixed(2)));
      }
    }
    return Array.from(times);
  }, [allObjects]);

  const selectedKeyTimes = React.useMemo(
    () => (selectedObject?.keyframes ?? []).map((k) => k.time),
    [selectedObject]
  );

  if (collapsed) {
    return (
      <div className="z-20 flex h-7 items-center justify-between border-t border-zinc-800 bg-[#18181b] px-3 text-[11px] select-none">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="flex items-center gap-1.5 font-semibold text-cyan-400 hover:text-cyan-300"
          >
            <ChevronUp className="h-3.5 w-3.5" />
            <span>4D Time &amp; Physics</span>
          </button>
          <span className="font-mono text-zinc-400 tabular-nums">
            T = {timelineTime.toFixed(1)}s / {TIMELINE_DURATION_SEC.toFixed(0)}s
          </span>
          {physicsActive && (
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
              Physics Live
            </span>
          )}
          {simHeatmapMode !== 'none' && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 uppercase">
              {simHeatmapMode} FEA
            </span>
          )}
          {ganttSyncEnabled && (
            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
              Gantt Wk {currentWeek}/10
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-200 hover:border-cyan-500/60"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="z-20 flex flex-col border-t border-zinc-800 bg-[#18181b] px-3 py-1.5 select-none">
      {/* Row 1: Transport, 0–30s Scrubber, Keyframes, Explode, Physics & Heatmap */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Transport Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Collapse 4D Timeline"
            className="mr-1 rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          <span className="mr-1 text-[10px] font-bold tracking-wider text-cyan-400 uppercase">
            4D
          </span>

          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause 4D Playback' : 'Play 4D Timeline'}
            className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
              isPlaying
                ? 'border-cyan-400 bg-cyan-500 text-zinc-950'
                : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-cyan-500/60 hover:text-cyan-300'
            }`}
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onStop}
            title="Stop & Rewind to 0.0s"
            className="rounded border border-zinc-800 bg-zinc-900 p-1 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
          >
            <Square className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            title="Loop 0–30s"
            className={`rounded border p-1 transition-colors ${
              loop
                ? 'border-cyan-500/50 bg-cyan-500/20 text-cyan-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Repeat className="h-3 w-3" />
          </button>

          {/* Speed Pills */}
          <div className="ml-1 flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5">
            {([0.5, 1, 2] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onChangeSpeed(spd)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium transition-colors ${
                  playbackSpeed === spd
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Center: 0.0s - 30.0s Timeline Scrubber with Keyframe Diamonds */}
        <div className="flex min-w-[200px] flex-1 items-center gap-2 px-2">
          <span className="w-12 text-right font-mono text-[11px] font-semibold tabular-nums text-cyan-300">
            {timelineTime.toFixed(1)}s
          </span>

          <div className="relative flex flex-1 items-center">
            {/* Keyframe Marker Ticks */}
            <div className="pointer-events-none absolute inset-x-1.5 top-0 bottom-0">
              {sceneKeyTimes.map((kt) => (
                <div
                  key={`scene-${kt}`}
                  style={{ left: `${(kt / TIMELINE_DURATION_SEC) * 100}%` }}
                  className="absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-amber-400/70"
                />
              ))}
              {selectedKeyTimes.map((kt, idx) => (
                <div
                  key={`sel-${kt}-${idx}`}
                  style={{ left: `${(kt / TIMELINE_DURATION_SEC) * 100}%` }}
                  className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-zinc-950 bg-cyan-400"
                />
              ))}
            </div>

            <input
              type="range"
              min={0}
              max={TIMELINE_DURATION_SEC}
              step={0.1}
              value={timelineTime}
              onChange={(e) => onSeekTime(parseFloat(e.target.value))}
              aria-label="4D Timeline Scrubber"
              className="relative z-10 h-1.5 w-full cursor-pointer appearance-none rounded bg-zinc-800 accent-cyan-400"
            />
          </div>

          <span className="font-mono text-[10px] tabular-nums text-zinc-500">
            {TIMELINE_DURATION_SEC.toFixed(0)}s
          </span>
        </div>

        {/* Right: Keyframes, Explode, Physics, Heatmap */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onRecordKeyframe}
            disabled={!selectedObject || !selectedObject.is3D}
            title="Record Keyframe for selected 3D object at current timestamp"
            className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
              !selectedObject || !selectedObject.is3D
                ? 'cursor-not-allowed border-zinc-800 bg-zinc-900/50 text-zinc-600'
                : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
            }`}
          >
            <KeyRound className="h-3 w-3" />
            <span>+ Key</span>
          </button>

          <button
            type="button"
            onClick={onAutoExplodeAnimate}
            title="Generate 4D Explode & Reassemble Motion (0s–6s)"
            className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-200 hover:border-cyan-500/60 hover:text-cyan-300"
          >
            <Sparkles className="h-3 w-3 text-cyan-400" />
            <span>Explode 4D</span>
          </button>

          {/* Instant Explode Assembly Slider */}
          <div className="hidden xl:flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5">
            <Layers className="h-3 w-3 text-zinc-400" />
            <span className="text-[10px] text-zinc-400">Explode</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={explodeFactor}
              onChange={(e) => onChangeExplodeFactor(parseFloat(e.target.value))}
              className="h-1 w-14 cursor-pointer accent-cyan-400"
            />
            <span className="w-7 font-mono text-[10px] tabular-nums text-zinc-300">
              {Math.round(explodeFactor * 100)}%
            </span>
          </div>

          <div className="h-4 w-px bg-zinc-800" />

          {/* Live 4D Physics Simulation */}
          <button
            type="button"
            onClick={onTogglePhysics}
            title="Toggle real-time 4D Gravity & Collision Physics"
            className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
              physicsActive
                ? 'border-emerald-400 bg-emerald-500 text-zinc-950'
                : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300'
            }`}
          >
            <Activity className="h-3 w-3" />
            <span>{physicsActive ? 'Physics ON' : 'Simulate Physics'}</span>
          </button>

          <button
            type="button"
            onClick={onResetPhysics}
            title="Reset State back to CAD coordinates"
            className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:border-cyan-500/60 hover:text-cyan-300"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>

          <div className="h-4 w-px bg-zinc-800" />

          {/* 4D Construction Gantt + 5D Cost Schedule Sync */}
          <button
            type="button"
            onClick={onToggleGanttSync}
            title="Sync 4D Timeline & 5D Weekly Spend (Weeks 1–10)"
            className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
              ganttSyncEnabled
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-cyan-500/60'
            }`}
          >
            <CalendarClock className="h-3 w-3 text-cyan-400" />
            <span>
              {ganttSyncEnabled
                ? `Wk ${currentWeek}/10 · KES ${Math.round(current5dCostKes / 1000)}k`
                : '4D/5D Gantt'}
            </span>
          </button>

          <div className="h-4 w-px bg-zinc-800" />

          {/* 4D Structural FEA & Thermal Heatmap Mode */}
          <div className="flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => onChangeSimHeatmapMode('none')}
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                simHeatmapMode === 'none'
                  ? 'bg-zinc-700 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              PBR
            </button>
            <button
              type="button"
              onClick={() => onChangeSimHeatmapMode('stress')}
              title="4D Structural Load Stress Heatmap"
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                simHeatmapMode === 'stress'
                  ? 'bg-amber-500/25 text-amber-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Flame className="h-2.5 w-2.5" />
              <span>Stress</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeSimHeatmapMode('moment')}
              title="Bending Moment Heatmap (1.4 DL + 1.6 LL)"
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                simHeatmapMode === 'moment'
                  ? 'bg-cyan-500/25 text-cyan-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Moment
            </button>
            <button
              type="button"
              onClick={() => onChangeSimHeatmapMode('shear')}
              title="Shear Force Distribution Heatmap"
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                simHeatmapMode === 'shear'
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Shear
            </button>
            <button
              type="button"
              onClick={() => onChangeSimHeatmapMode('deflection')}
              title="Vertical Deflection Serviceability Heatmap"
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                simHeatmapMode === 'deflection'
                  ? 'bg-amber-500/25 text-amber-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Deflect
            </button>
            <button
              type="button"
              onClick={() => onChangeSimHeatmapMode('thermal')}
              title="4D Thermal Distribution Heatmap"
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                simHeatmapMode === 'thermal'
                  ? 'bg-rose-500/25 text-rose-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Thermometer className="h-2.5 w-2.5" />
              <span>Thermal</span>
            </button>
          </div>
        </div>
      </div>

      {/* Thermal/Stress/FEA Legend Strip when active */}
      {simHeatmapMode !== 'none' && (
        <div className="mt-1 flex items-center justify-between border-t border-zinc-800/80 pt-1 text-[10px]">
          <span className="font-medium text-zinc-300">
            {simHeatmapMode === 'stress'
              ? '4D Von Mises Structural Stress Distribution (Animated)'
              : simHeatmapMode === 'moment'
              ? 'Eurocode / BS 8110 Bending Moment Envelope (1.4 DL + 1.6 LL)'
              : simHeatmapMode === 'shear'
              ? 'Structural Shear Force V(x) Distribution'
              : simHeatmapMode === 'deflection'
              ? 'Serviceability Deflection Limit Check (Span/250)'
              : '4D Transient Thermal Flux Distribution (Animated)'}
          </span>
          <div className="flex items-center gap-2 font-mono tabular-nums text-zinc-400">
            <span>
              {simHeatmapMode === 'stress'
                ? '0 MPa'
                : simHeatmapMode === 'moment'
                ? '0 kN·m'
                : simHeatmapMode === 'shear'
                ? '0 kN'
                : simHeatmapMode === 'deflection'
                ? '0 mm'
                : '22°C'}
            </span>
            <div className="h-2 w-32 rounded-sm bg-gradient-to-r from-blue-600 via-cyan-400 via-emerald-400 via-amber-400 to-red-500" />
            <span className="text-rose-300">
              {simHeatmapMode === 'stress'
                ? '260 MPa'
                : simHeatmapMode === 'moment'
                ? '120 kN·m'
                : simHeatmapMode === 'shear'
                ? '85 kN'
                : simHeatmapMode === 'deflection'
                ? '25 mm'
                : '210°C'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
