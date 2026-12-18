import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  X,
  Compass,
  Play,
  Lock,
  CheckCircle2,
  Car,
  ZoomIn,
  ZoomOut,
  Crosshair,
  Flag,
  Navigation,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { Language, MissionDef, SaveState } from '../types/game';
import { MISSIONS } from '../game/levels';
import { getDifficultyKey, t } from '../i18n/translations';
import { soundEngine } from '../services/audio';
import {
  CITY_LOCATIONS,
  CITY_ROAD_COORDS,
  computeGpsRoute,
  estimateMissionDistance,
  GpsPoint,
  OPTIONAL_ACTIVITIES,
  OptionalActivityDef,
} from './navigation';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  checkpointX: number | null;
  checkpointZ: number | null;
  finalDestX: number | null;
  finalDestZ: number | null;
  missionStartX: number | null;
  missionStartZ: number | null;
  routePoints: GpsPoint[];
  completedMissions: number[];
  unlockedMission: number;
  activeMissionId: number | null;
  completedOptionalIds: string[];
  vehicles: Array<{ x: number; z: number; isTraffic: boolean }>;
  onOpenFullMap?: () => void;
}

function drawCityFootprints(
  ctx: CanvasRenderingContext2D,
  toX: (wx: number) => number,
  toZ: (wz: number) => number,
  scale: number
) {
  // Harbor Bay SW
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(toX(-240), toZ(165), 140 * scale, 100 * scale);

  // Central Park green
  ctx.fillStyle = '#14532d';
  ctx.fillRect(toX(-64), toZ(76), 58 * scale, 58 * scale);

  // Industrial district slab
  ctx.fillStyle = '#27303f';
  ctx.fillRect(toX(76), toZ(76), 58 * scale, 58 * scale);

  // Residential district tint
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(toX(-134), toZ(-134), 58 * scale, 118 * scale);

  // Roads
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = Math.max(2, 13 * scale);
  for (const r of CITY_ROAD_COORDS) {
    ctx.beginPath();
    ctx.moveTo(toX(r), toZ(-192));
    ctx.lineTo(toX(r), toZ(192));
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(-192), toZ(r));
    ctx.lineTo(toX(192), toZ(r));
    ctx.stroke();
  }

  // Central roundabout road ring & plaza
  ctx.beginPath();
  ctx.arc(toX(0), toZ(0), 20 * scale, 0, Math.PI * 2);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = Math.max(2, 10 * scale);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(toX(0), toZ(0), 13 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Key 3D buildings matching exact cityWorld.ts bounding rectangles
  const blocks: Array<{ x: number; z: number; w: number; d: number; color: string }> = [
    { x: -38, z: -40, w: 22, d: 16, color: '#94a3b8' }, // City Hall
    { x: -38, z: 42, w: 18, d: 14, color: '#64748b' }, // Archive
    { x: 40, z: 42, w: 20, d: 16, color: '#cbd5e1' }, // Clinic
    { x: 44, z: -44, w: 16, d: 16, color: '#334155' }, // Skyscraper
    { x: -48, z: -108, w: 18, d: 18, color: '#475569' },
    { x: 38, z: -108, w: 16, d: 18, color: '#334155' },
    { x: 105, z: -42, w: 14, d: 14, color: '#eab308' }, // Sky Spire
    { x: 116, z: 20, w: 11, d: 12, color: '#fb7185' }, // Shops
    { x: 116, z: 36, w: 11, d: 12, color: '#38bdf8' },
    { x: 116, z: 52, w: 11, d: 12, color: '#34d399' },
    { x: 105, z: 89, w: 16, d: 12, color: '#f97316' }, // Power Substation
    { x: -105, z: 42, w: 16, d: 10, color: '#ea580c' }, // West Fuel
    { x: 105, z: -112, w: 16, d: 10, color: '#ea580c' }, // East Fuel
    { x: -164, z: 164, w: 14, d: 22, color: '#78350f' }, // Harbor Pier
    { x: 164, z: 0, w: 22, d: 22, color: '#b45309' }, // Citadel Sanctuary
  ];

  for (const b of blocks) {
    ctx.fillStyle = b.color;
    ctx.fillRect(
      toX(b.x - b.w / 2),
      toZ(b.z - b.d / 2),
      Math.max(2, b.w * scale),
      Math.max(2, b.d * scale)
    );
  }
}

function drawBluePlayerArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  playerYaw: number,
  sizePx: number
) {
  ctx.save();
  ctx.translate(x, y);
  // Three.js forward is (sin(yaw), cos(yaw)), canvas top is -Y
  ctx.rotate(-playerYaw + Math.PI);
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -sizePx);
  ctx.lineTo(sizePx * 0.78, sizePx * 0.8);
  ctx.lineTo(0, sizePx * 0.35);
  ctx.lineTo(-sizePx * 0.78, sizePx * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const MiniMapCanvas: React.FC<MiniMapProps> = ({
  playerX,
  playerZ,
  playerYaw,
  checkpointX,
  checkpointZ,
  finalDestX,
  finalDestZ,
  missionStartX,
  missionStartZ,
  routePoints,
  completedMissions,
  unlockedMission,
  activeMissionId,
  completedOptionalIds,
  vehicles,
  onOpenFullMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = 0.64; // px per meter around player

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, size, size);

    const toX = (wx: number) => half + (wx - playerX) * scale;
    const toZ = (wz: number) => half + (wz - playerZ) * scale;

    drawCityFootprints(ctx, toX, toZ, scale);

    // Garages (amber square outline)
    [
      { x: 24, z: -32 },
      { x: 106, z: -98 },
    ].forEach((g) => {
      const gx = toX(g.x);
      const gz = toZ(g.z);
      if (Math.abs(gx - half) < half && Math.abs(gz - half) < half) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(gx - 3, gz - 3, 6, 6);
      }
    });

    // Nearby parked vehicles
    for (const v of vehicles) {
      if (v.isTraffic) continue;
      const vx = toX(v.x);
      const vz = toZ(v.z);
      if (Math.abs(vx - half) < half && Math.abs(vz - half) < half) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(vx - 2, vz - 2, 4, 4);
      }
    }

    // Mission markers: GREY = completed, RED = important uncompleted
    for (const m of MISSIONS) {
      const isDone = completedMissions.includes(m.id);
      const isUnlocked = m.id <= unlockedMission;
      if (!isUnlocked && !isDone) continue;
      const mx = toX(m.startPos.x);
      const mz = toZ(m.startPos.z);
      if (Math.abs(mx - half) < half + 4 && Math.abs(mz - half) < half + 4) {
        ctx.fillStyle = isDone ? '#64748b' : '#ef4444';
        ctx.beginPath();
        ctx.arc(mx, mz, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Optional activity markers (purple diamonds)
    for (const act of OPTIONAL_ACTIVITIES) {
      if (completedOptionalIds.includes(act.id)) continue;
      const ax = toX(act.x);
      const az = toZ(act.z);
      if (Math.abs(ax - half) < half && Math.abs(az - half) < half) {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.moveTo(ax, az - 4);
        ctx.lineTo(ax + 4, az);
        ctx.lineTo(ax, az + 4);
        ctx.lineTo(ax - 4, az);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Current mission starting point ring
    if (activeMissionId && missionStartX !== null && missionStartZ !== null) {
      const sx = toX(missionStartX);
      const sz = toZ(missionStartZ);
      if (Math.abs(sx - half) < half && Math.abs(sz - half) < half) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sz, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // GPS Route Line
    if (routePoints.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      routePoints.forEach((pt, idx) => {
        const px = toX(pt.x);
        const py = toZ(pt.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }

    const clampToRim = (wx: number, wz: number) => {
      let tx = toX(wx) - half;
      let tz = toZ(wz) - half;
      const d = Math.hypot(tx, tz);
      const edgeR = half - 10;
      if (d > edgeR) {
        tx = (tx / d) * edgeR;
        tz = (tz / d) * edgeR;
      }
      return { x: half + tx, y: half + tz };
    };

    // GREEN MARKER: Final Mission Destination
    if (finalDestX !== null && finalDestZ !== null) {
      const p = clampToRim(finalDestX, finalDestZ);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // YELLOW MARKER: Next Checkpoint
    if (checkpointX !== null && checkpointZ !== null) {
      const p = clampToRim(checkpointX, checkpointZ);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#422006';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // BLUE ARROW: Player Position & Direction
    drawBluePlayerArrow(ctx, half, half, playerYaw, 7.5);
  }, [
    playerX,
    playerZ,
    playerYaw,
    checkpointX,
    checkpointZ,
    finalDestX,
    finalDestZ,
    missionStartX,
    missionStartZ,
    routePoints,
    completedMissions,
    unlockedMission,
    activeMissionId,
    completedOptionalIds,
    vehicles,
  ]);

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      title="Open Full City Map (M)"
      className="relative w-[136px] h-[136px] sm:w-[156px] sm:h-[156px] rounded-2xl overflow-hidden border-2 border-amber-400/80 shadow-xl bg-slate-950 shrink-0 cursor-pointer group"
    >
      <canvas ref={canvasRef} width={156} height={156} className="w-full h-full block" />
      <div className="pointer-events-none absolute top-1 left-2 text-[10px] font-extrabold text-amber-300 drop-shadow">
        N
      </div>
      <div className="pointer-events-none absolute bottom-1 right-1.5 px-1.5 py-0.5 rounded bg-slate-950/85 text-[9px] font-bold text-slate-200 border border-slate-700">
        M
      </div>
    </button>
  );
};

interface CityMapModalProps {
  save: SaveState;
  lang: Language;
  activeMissionId: number | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  checkpointX: number | null;
  checkpointZ: number | null;
  finalDestX: number | null;
  finalDestZ: number | null;
  routePoints: GpsPoint[];
  vehicles: Array<{ x: number; z: number; type: string; isTraffic: boolean }>;
  onSelectMission: (mission: MissionDef) => void;
  onSetCustomWaypoint: (x: number, z: number, label?: string) => void;
  onClose: () => void;
}

export const CityMapModal: React.FC<CityMapModalProps> = ({
  save,
  lang,
  activeMissionId,
  playerX,
  playerZ,
  playerYaw,
  checkpointX,
  checkpointZ,
  finalDestX,
  finalDestZ,
  routePoints,
  vehicles,
  onSelectMission,
  onSetCustomWaypoint,
  onClose,
}) => {
  const [selectedMission, setSelectedMission] = useState<MissionDef | null>(
    MISSIONS.find((m) => m.id === activeMissionId) ?? null
  );
  const [selectedActivity, setSelectedActivity] = useState<OptionalActivityDef | null>(null);
  const [zoom, setZoom] = useState(1.05);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [previewRoute, setPreviewRoute] = useState<GpsPoint[] | null>(null);

  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
  });

  const canAfford = (m: MissionDef) =>
    m.id <= save.unlockedMission &&
    (m.id === 1 || save.completedMissions.includes(m.id) || save.entryCoins >= 1);

  const worldToScreen = useCallback(
    (wx: number, wz: number, width: number, height: number) => {
      const baseScale = Math.min(width, height) / 440;
      const s = baseScale * zoom;
      return {
        x: width / 2 + pan.x + wx * s,
        y: height / 2 + pan.y + wz * s,
        s,
      };
    },
    [zoom, pan]
  );

  const screenToWorld = useCallback(
    (sx: number, sy: number, width: number, height: number) => {
      const baseScale = Math.min(width, height) / 440;
      const s = baseScale * zoom;
      return {
        wx: (sx - width / 2 - pan.x) / s,
        wz: (sy - height / 2 - pan.y) / s,
      };
    },
    [zoom, pan]
  );

  // Draw Full Interactive City Map
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const baseScale = Math.min(w, h) / 440;
    const s = baseScale * zoom;

    const toX = (wx: number) => w / 2 + pan.x + wx * s;
    const toZ = (wz: number) => h / 2 + pan.y + wz * s;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#09111e';
    ctx.fillRect(0, 0, w, h);

    // Outer perimeter border
    ctx.fillStyle = '#141e2e';
    ctx.fillRect(toX(-212), toZ(-212), 424 * s, 424 * s);

    drawCityFootprints(ctx, toX, toZ, s);

    // District watermarked-free crisp area labels
    const labels: Array<{ key: string; x: number; z: number; color: string }> = [
      { key: 'district_downtown', x: 0, z: -22, color: '#e2e8f0' },
      { key: 'district_residential', x: -105, z: -72, color: '#d8b4fe' },
      { key: 'district_shopping', x: 105, z: 8, color: '#fcd34d' },
      { key: 'district_park', x: -35, z: 126, color: '#86efac' },
      { key: 'district_industrial', x: 105, z: 126, color: '#fdba74' },
      { key: 'district_harbor', x: -158, z: 185, color: '#67e8f9' },
      { key: 'loc_citadel', x: 164, z: -18, color: '#fde047' },
    ];
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    for (const lb of labels) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      const lx = toX(lb.x);
      const lz = toZ(lb.z);
      const txt = t(lang, lb.key);
      const tw = ctx.measureText(txt).width + 10;
      ctx.fillRect(lx - tw / 2, lz - 9, tw, 16);
      ctx.fillStyle = lb.color;
      ctx.fillText(txt, lx, lz + 3);
    }

    // Garages & Fuel Stations icons
    for (const loc of CITY_LOCATIONS) {
      if (loc.category !== 'garage' && loc.category !== 'fuel') continue;
      const lx = toX(loc.x);
      const lz = toZ(loc.z);
      ctx.fillStyle = loc.category === 'garage' ? '#f59e0b' : '#fb923c';
      ctx.fillRect(lx - 5, lz - 5, 10, 10);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - 5, lz - 5, 10, 10);
    }

    // Parked Vehicles
    for (const v of vehicles) {
      if (v.isTraffic) continue;
      const vx = toX(v.x);
      const vz = toZ(v.z);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(vx - 3, vz - 3, 6, 6);
    }

    // Active or Preview GPS Route
    const activePts = previewRoute ?? routePoints;
    if (activePts.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      activePts.forEach((pt, idx) => {
        const px = toX(pt.x);
        const py = toZ(pt.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Optional Activity Markers (Purple Stars/Diamonds)
    const completedOpt = save.optionalActivities ?? [];
    for (const act of OPTIONAL_ACTIVITIES) {
      const done = completedOpt.includes(act.id);
      const ax = toX(act.x);
      const az = toZ(act.z);
      ctx.fillStyle = done ? '#475569' : '#c084fc';
      ctx.beginPath();
      ctx.moveTo(ax, az - 7);
      ctx.lineTo(ax + 7, az);
      ctx.lineTo(ax, az + 7);
      ctx.lineTo(ax - 7, az);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 12 Mission Markers (GREY = Completed, RED = Important/Uncompleted, Ring if Selected)
    for (const m of MISSIONS) {
      const isDone = save.completedMissions.includes(m.id);
      const isSelected = selectedMission?.id === m.id;
      const mx = toX(m.startPos.x);
      const mz = toZ(m.startPos.z);

      ctx.beginPath();
      ctx.arc(mx, mz, isSelected ? 12 : 10, 0, Math.PI * 2);
      ctx.fillStyle = isDone ? '#64748b' : '#ef4444';
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#ffffff' : '#0f172a';
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(m.id), mx, mz + 0.5);
    }

    // Selected Mission Final Destination Preview (if inspecting a mission)
    if (selectedMission) {
      const fx = toX(selectedMission.finalDestination.x);
      const fz = toZ(selectedMission.finalDestination.z);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(fx, fz, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Current Mission Final Destination (GREEN MARKER)
    if (finalDestX !== null && finalDestZ !== null) {
      const gx = toX(finalDestX);
      const gz = toZ(finalDestZ);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(gx, gz, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Next Checkpoint (YELLOW MARKER)
    if (checkpointX !== null && checkpointZ !== null) {
      const cx = toX(checkpointX);
      const cz = toZ(checkpointZ);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cz, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Player Current Position & Heading (BLUE ARROW)
    drawBluePlayerArrow(ctx, toX(playerX), toZ(playerZ), playerYaw, 11);
  }, [
    zoom,
    pan,
    lang,
    playerX,
    playerZ,
    playerYaw,
    checkpointX,
    checkpointZ,
    finalDestX,
    finalDestZ,
    routePoints,
    previewRoute,
    vehicles,
    save.completedMissions,
    save.optionalActivities,
    selectedMission,
  ]);

  const handleCanvasClick = (clientX: number, clientY: number) => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((clientY - rect.top) / rect.height) * canvas.height;
    const { wx, wz } = screenToWorld(sx, sy, canvas.width, canvas.height);

    // 1. Check click near Mission Marker
    for (const m of MISSIONS) {
      const p = worldToScreen(m.startPos.x, m.startPos.z, canvas.width, canvas.height);
      if (Math.hypot(sx - p.x, sy - p.y) <= 16) {
        soundEngine.playClick();
        setSelectedActivity(null);
        setSelectedMission(m);
        setPreviewRoute(computeGpsRoute(playerX, playerZ, m.startPos.x, m.startPos.z).points);
        return;
      }
    }

    // 2. Check click near Optional Activity Marker
    for (const act of OPTIONAL_ACTIVITIES) {
      const p = worldToScreen(act.x, act.z, canvas.width, canvas.height);
      if (Math.hypot(sx - p.x, sy - p.y) <= 14) {
        soundEngine.playClick();
        setSelectedMission(null);
        setSelectedActivity(act);
        setPreviewRoute(computeGpsRoute(playerX, playerZ, act.x, act.z).points);
        return;
      }
    }

    // 3. Otherwise set Custom GPS Waypoint on clicked city spot
    const clampedX = Math.max(-195, Math.min(195, wx));
    const clampedZ = Math.max(-195, Math.min(195, wz));
    soundEngine.playCheckpoint();
    onSetCustomWaypoint(clampedX, clampedZ);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/92 z-50 flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-6xl bg-slate-900 border border-amber-500/40 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4 text-slate-100 max-h-[95vh] overflow-y-auto">
        {/* Header with prominent CLOSE MAP button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-amber-400 flex items-center gap-2">
              <Compass className="w-6 h-6" />
              {t(lang, 'cityMapTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              {t(lang, 'cityMapSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs sm:text-sm shadow cursor-pointer"
          >
            <X className="w-4 h-4" />
            {t(lang, 'closeMapBtn')}
          </button>
        </div>

        {/* Exact Color & Icon Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300 bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-2.5">
          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
            <Navigation className="w-3.5 h-3.5 fill-sky-400 text-sky-400" />
            {t(lang, 'mapLegendYou')}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
            <span className="w-3 h-3 rounded-full bg-emerald-500 ring-1 ring-white" />
            {t(lang, 'mapLegendDestination')}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
            <span className="w-3 h-3 rounded-full bg-yellow-400 ring-1 ring-slate-900" />
            {t(lang, 'mapLegendCheckpoint')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-500" />
            {t(lang, 'mapLegendActive')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-slate-500" />
            {t(lang, 'mapLegendCompleted')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            {t(lang, 'mapLegendOptional')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Car className="w-3.5 h-3.5 text-sky-300" />
            {t(lang, 'mapLegendVehicles')}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Interactive Zoomable & Draggable City Map Canvas */}
          <div className="lg:col-span-8 relative rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
            <canvas
              ref={mapCanvasRef}
              width={720}
              height={540}
              onWheel={(e) => {
                e.preventDefault();
                setZoom((z) => Math.max(0.75, Math.min(3.2, z - e.deltaY * 0.0012)));
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = {
                  active: true,
                  moved: false,
                  startX: e.clientX,
                  startY: e.clientY,
                  origPanX: pan.x,
                  origPanY: pan.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const dx = e.clientX - dragRef.current.startX;
                const dy = e.clientY - dragRef.current.startY;
                if (Math.hypot(dx, dy) > 5) {
                  dragRef.current.moved = true;
                }
                setPan({
                  x: dragRef.current.origPanX + dx,
                  y: dragRef.current.origPanY + dy,
                });
              }}
              onPointerUp={(e) => {
                const wasDrag = dragRef.current.moved;
                dragRef.current.active = false;
                if (!wasDrag) {
                  handleCanvasClick(e.clientX, e.clientY);
                }
              }}
              className="w-full h-[360px] sm:h-[480px] block cursor-grab active:cursor-grabbing touch-none"
            />

            {/* Floating Map Zoom & Center Controls */}
            <div className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-slate-950/90 border border-slate-700 rounded-xl p-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3.2, +(z + 0.35).toFixed(2)))}
                title={t(lang, 'zoomInBtn')}
                className="p-2 rounded-lg hover:bg-slate-800 text-slate-100 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.35).toFixed(2)))}
                title={t(lang, 'zoomOutBtn')}
                className="p-2 rounded-lg hover:bg-slate-800 text-slate-100 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const baseScale = Math.min(720, 540) / 440;
                  setZoom(1.45);
                  setPan({
                    x: -playerX * baseScale * 1.45,
                    y: -playerZ * baseScale * 1.45,
                  });
                }}
                title={t(lang, 'centerPlayerBtn')}
                className="p-2 rounded-lg hover:bg-slate-800 text-sky-400 cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1.05);
                  setPan({ x: 0, y: 0 });
                }}
                title="Reset View"
                className="p-2 rounded-lg hover:bg-slate-800 text-amber-400 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Info & Mission Briefing Drawer */}
          <div className="lg:col-span-4 bg-slate-950/85 border border-slate-800 rounded-xl p-4 space-y-4">
            {selectedMission ? (
              <>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span className="text-amber-400 font-bold">
                      {t(lang, 'missionLabel')} {selectedMission.id}
                    </span>
                    <span className="text-slate-400">
                      {t(lang, getDifficultyKey(selectedMission.difficulty))}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    {t(lang, selectedMission.nameKey)}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {t(lang, selectedMission.descKey)}
                  </p>
                </div>

                <div className="space-y-2 text-xs bg-slate-900 border border-slate-800 rounded-lg p-3">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">{t(lang, 'gpsStartLabel')}:</span>
                    <span className="font-semibold text-white">{t(lang, selectedMission.startNameKey)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">{t(lang, 'gpsDestinationLabel')}:</span>
                    <span className="font-semibold text-emerald-400">{t(lang, selectedMission.destinationNameKey)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">{t(lang, 'gpsEstDistanceLabel')}:</span>
                    <span className="font-mono-tabular font-bold text-sky-400">
                      {estimateMissionDistance(selectedMission)}m
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                    {t(lang, 'gpsObjectivesLabel')}
                  </div>
                  <ol className="space-y-1 text-xs text-slate-300 list-decimal list-inside">
                    {selectedMission.stages.map((st) => (
                      <li key={st.id} className="leading-snug">
                        {t(lang, st.titleKey)}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {save.completedMissions.includes(selectedMission.id) ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      {t(lang, 'statusCompleted')}
                    </span>
                  ) : selectedMission.id <= save.unlockedMission ? (
                    <span className="text-sky-400 font-semibold">
                      {t(lang, 'statusUnlocked')} ·{' '}
                      {selectedMission.id === 1 ? t(lang, 'freeEntry') : t(lang, 'costsOneEntry')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                      <Lock className="w-4 h-4" />
                      {t(lang, 'statusLocked')}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={!canAfford(selectedMission)}
                    onClick={() => {
                      soundEngine.playClick();
                      onSelectMission(selectedMission);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {t(lang, 'startMissionBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSetCustomWaypoint(
                        selectedMission.startPos.x,
                        selectedMission.startPos.z,
                        t(lang, selectedMission.nameKey)
                      );
                    }}
                    className="w-full py-2 px-4 rounded-xl border border-sky-500/40 text-sky-300 hover:bg-sky-500/15 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    GPS → {t(lang, selectedMission.startNameKey)}
                  </button>
                </div>
              </>
            ) : selectedActivity ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-purple-400 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" />
                  {t(lang, 'mapLegendOptional')}
                </div>
                <h3 className="text-lg font-bold text-white">
                  {t(lang, selectedActivity.titleKey)}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t(lang, selectedActivity.descKey)}
                </p>
                <div className="text-xs font-mono-tabular text-amber-400 font-bold">
                  +{selectedActivity.goldReward} {t(lang, 'hudGold')}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSetCustomWaypoint(
                      selectedActivity.x,
                      selectedActivity.z,
                      t(lang, selectedActivity.titleKey)
                    )
                  }
                  className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Navigation className="w-4 h-4" />
                  GPS → {t(lang, selectedActivity.titleKey)}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t(lang, 'cityMapSubtitle')}
                </p>
                <div className="border-t border-slate-800 pt-3 space-y-1.5">
                  <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                    Quick Landmarks
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-1">
                    {CITY_LOCATIONS.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() =>
                          onSetCustomWaypoint(loc.x, loc.z, t(lang, loc.nameKey))
                        }
                        className="text-start px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 flex items-center justify-between cursor-pointer"
                      >
                        <span className="truncate">{t(lang, loc.nameKey)}</span>
                        <span className="text-[10px] font-mono-tabular text-sky-400 shrink-0 ms-2">
                          {computeGpsRoute(playerX, playerZ, loc.x, loc.z).distanceMeters}m
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
