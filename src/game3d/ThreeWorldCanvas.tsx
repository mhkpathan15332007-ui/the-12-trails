import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Car,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Flag,
  Heart,
  Magnet,
  Map as MapIcon,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Shield,
  Sparkles,
  Sun,
  Ticket,
  Zap,
  ArrowUp,
  Hand,
} from 'lucide-react';
import {
  GameSettings,
  Language,
  MissionCheckpointSave,
  MissionDef,
  MissionStageDef,
  PlayerSkin,
  PuzzleKind,
  SaveState,
  VehicleType,
  WeatherMode,
} from '../types/game';
import { t } from '../i18n/translations';
import { soundEngine } from '../services/audio';
import { MISSIONS } from '../game/levels';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { createCityTextures, detectSoftwareWebGL } from './materials';
import {
  createCityWorld,
  resolveCircleBoxCollisions,
} from './cityWorld';
import {
  animateHumanoidRig,
  CharacterAnimState,
  createDogCompanion,
  createHumanoidRigFromSkin,
} from './characterModel';
import {
  createInitialCityVehicles,
  isMotorcycleType,
  spawnVehicleInstance,
  updateTrafficVehicles,
  VehicleInstance,
} from './vehicles';
import {
  createAmbientPedestrians,
  createStoryNpc,
  StoryNpcHandle,
  updateAmbientPedestrians,
} from './npcs';
import {
  computeGpsRoute,
  FREE_ROAM_NPCS,
  GpsPoint,
  OPTIONAL_ACTIVITIES,
  OptionalActivityDef,
} from './navigation';
import { CityMapModal, MiniMapCanvas } from './CityMapModal';
import {
  BuildingInteriorModal,
  DialogueModal,
  GarageModal,
  PuzzleModal,
} from './OpenWorldModals';

interface ThreeWorldCanvasProps {
  save: SaveState;
  mission: MissionDef | null; // null = Free Roam City mode
  resumeCheckpoint?: MissionCheckpointSave | null;
  skin: PlayerSkin;
  lang: Language;
  settings: GameSettings;
  startingLives: number;
  initialShields: number;
  swiftActive: boolean;
  magnetActive: boolean;
  canRestart: boolean;
  isFirstClearPending: boolean;
  onGoldCoinCollected: (amount: number) => void;
  onShieldConsumed: () => void;
  onSaveCheckpoint: (missionId: number, checkpoint: MissionCheckpointSave) => void;
  onCompleteOptionalActivity: (activityId: string, goldReward: number) => void;
  onMissionComplete: (stats: {
    coinsEarned: number;
    timeTakenSeconds: number;
    livesRemaining: number;
    livesLost: number;
  }) => void;
  onGameOver: (livesLost: number, failReason?: string) => void;
  onStartMissionFromWorld: (mission: MissionDef) => void;
  onRestartRequested: () => void;
  onOpenSettings: () => void;
  onReturnToMissions: () => void;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _moveDir = new THREE.Vector3();

const WEATHER_CYCLE: WeatherMode[] = ['clear', 'sunset', 'night', 'rain'];

export const ThreeWorldCanvas: React.FC<ThreeWorldCanvasProps> = ({
  save,
  mission,
  resumeCheckpoint,
  skin,
  lang,
  startingLives,
  initialShields,
  swiftActive,
  magnetActive,
  canRestart,
  isFirstClearPending,
  onGoldCoinCollected,
  onShieldConsumed,
  onSaveCheckpoint,
  onCompleteOptionalActivity,
  onMissionComplete,
  onGameOver,
  onStartMissionFromWorld,
  onRestartRequested,
  onOpenSettings,
  onReturnToMissions,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const initialStageIdx = resumeCheckpoint?.stageIndex ?? 0;
  const initialPx = resumeCheckpoint?.px ?? mission?.startPos.x ?? 0;
  const initialPz = resumeCheckpoint?.pz ?? mission?.startPos.z ?? 24;

  // React HUD & Modal states
  const [paused, setPaused] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showGarage, setShowGarage] = useState(false);
  const [showArchiveInterior, setShowArchiveInterior] = useState(false);
  const [activePuzzle, setActivePuzzle] = useState<{
    kind: PuzzleKind;
    code?: string;
  } | null>(null);
  const [dialogue, setDialogue] = useState<{
    name: string;
    role: string;
    text: string;
    onDone: () => void;
  } | null>(null);

  const [hudLives, setHudLives] = useState(startingLives);
  const [hudShields, setHudShields] = useState(initialShields);
  const [stageIndex, setStageIndex] = useState(initialStageIdx);
  const [completedSubTargets, setCompletedSubTargets] = useState<string[]>(
    resumeCheckpoint?.completedSubTargets ?? []
  );
  const [weather, setWeather] = useState<WeatherMode>(mission?.weather ?? 'clear');
  const [powerRestored, setPowerRestored] = useState(mission?.id !== 6);
  const [timeLeft, setTimeLeft] = useState<number | null>(
    mission?.timeLimitSeconds ?? null
  );
  const [inVehicleType, setInVehicleType] = useState<VehicleType | null>(null);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [promptLabel, setPromptLabel] = useState<string | null>(null);
  const [introBanner, setIntroBanner] = useState<string | null>(
    mission ? t(lang, mission.introKey) : t(lang, 'hudFreeRoamHint')
  );
  const [checkpointBanner, setCheckpointBanner] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mini-map & GPS Navigation telemetry state (throttled ~10fps)
  const [miniTelemetry, setMiniTelemetry] = useState<{
    px: number;
    pz: number;
    pyaw: number;
    tx: number | null;
    tz: number | null;
    finalX: number | null;
    finalZ: number | null;
    distCheckpoint: number | null;
    distFinal: number | null;
    nextStreetKey: string | null;
    gpsArrowDeg: number;
    routePoints: GpsPoint[];
    vehicles: Array<{ x: number; z: number; type: string; isTraffic: boolean }>;
  }>({
    px: initialPx,
    pz: initialPz,
    pyaw: mission?.startYaw ?? 0,
    tx: mission?.stages[initialStageIdx]?.x ?? null,
    tz: mission?.stages[initialStageIdx]?.z ?? null,
    finalX: mission?.finalDestination.x ?? null,
    finalZ: mission?.finalDestination.z ?? null,
    distCheckpoint: null,
    distFinal: null,
    nextStreetKey: null,
    gpsArrowDeg: 0,
    routePoints: [],
    vehicles: [],
  });

  // Mutable simulation refs read by Three.js loop
  const callbacksRef = useRef({
    onGoldCoinCollected,
    onShieldConsumed,
    onSaveCheckpoint,
    onCompleteOptionalActivity,
    onMissionComplete,
    onGameOver,
    onStartMissionFromWorld,
  });
  callbacksRef.current = {
    onGoldCoinCollected,
    onShieldConsumed,
    onSaveCheckpoint,
    onCompleteOptionalActivity,
    onMissionComplete,
    onGameOver,
    onStartMissionFromWorld,
  };

  const simRef = useRef({
    paused: false,
    modalBlocked: false,
    ended: false,
    px: initialPx,
    py: 0,
    pz: initialPz,
    vy: 0,
    pyaw: mission?.startYaw ?? 0,
    onGround: true,
    camYaw: (mission?.startYaw ?? 0) + Math.PI,
    camPitch: 0.28,
    camDist: 5.4,
    activeVehicle: null as VehicleInstance | null,
    lives: startingLives,
    livesLost: 0,
    shields: initialShields,
    coinsThisRun: 0,
    elapsedRun: 0,
    hitCooldown: 0,
    interactAnimTimer: 0,
    hasDogCompanion: mission?.id === 4 && initialStageIdx >= 3,
    weather: (mission?.weather ?? 'clear') as WeatherMode,
    powerRestored: mission?.id !== 6,
    customWaypoint: null as { x: number; z: number; label?: string } | null,
    activeSideTask: null as OptionalActivityDef | null,
    completedOptionalIds: [...(save.optionalActivities ?? [])],
    stageIndex: initialStageIdx,
    completedSubTargets: [...(resumeCheckpoint?.completedSubTargets ?? [])],
    raceIndex: resumeCheckpoint?.raceIndex ?? 0,
    vehicles: [] as VehicleInstance[],
    scene: null as THREE.Scene | null,
  });

  // Input refs (keyboard + touch joystick + touch action buttons)
  const keysRef = useRef<Record<string, boolean>>({});
  const joyRef = useRef({
    active: false,
    x: 0,
    y: 0,
    run: false,
    jumpPressed: false,
    gas: false,
    brake: false,
  });
  const touchLookRef = useRef<{ id: number | null; lastX: number; lastY: number }>({
    id: null,
    lastX: 0,
    lastY: 0,
  });
  const interactTriggerRef = useRef<() => void>(() => {});

  // Sync modal/pause block to simulation ref
  useEffect(() => {
    simRef.current.paused = paused;
    simRef.current.modalBlocked =
      paused ||
      showMap ||
      showGarage ||
      showArchiveInterior ||
      activePuzzle !== null ||
      dialogue !== null;
  }, [paused, showMap, showGarage, showArchiveInterior, activePuzzle, dialogue]);

  useEffect(() => {
    simRef.current.weather = weather;
  }, [weather]);

  useEffect(() => {
    simRef.current.powerRestored = powerRestored;
  }, [powerRestored]);

  // Intro & checkpoint banners auto-dismiss
  useEffect(() => {
    if (!introBanner) return;
    const id = window.setTimeout(() => setIntroBanner(null), 4600);
    return () => window.clearTimeout(id);
  }, [introBanner]);

  useEffect(() => {
    if (!checkpointBanner) return;
    const id = window.setTimeout(() => setCheckpointBanner(null), 2800);
    return () => window.clearTimeout(id);
  }, [checkpointBanner]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2800);
  }, []);

  // Helper: current stage definition
  const currentStage: MissionStageDef | null =
    mission && stageIndex < mission.stages.length
      ? mission.stages[stageIndex]
      : null;

  // Advance mission stage, trigger Checkpoint celebration & persist checkpoint progress
  const advanceStage = useCallback(() => {
    if (!mission || simRef.current.ended) return;
    const nextIdx = simRef.current.stageIndex + 1;
    if (nextIdx >= mission.stages.length) {
      simRef.current.ended = true;
      soundEngine.playVictory();
      callbacksRef.current.onMissionComplete({
        coinsEarned: simRef.current.coinsThisRun,
        timeTakenSeconds: Math.round(simRef.current.elapsedRun * 10) / 10,
        livesRemaining: simRef.current.lives,
        livesLost: simRef.current.livesLost,
      });
    } else {
      soundEngine.playCheckpoint();
      simRef.current.stageIndex = nextIdx;
      simRef.current.completedSubTargets = [];
      simRef.current.raceIndex = 0;
      setStageIndex(nextIdx);
      setCompletedSubTargets([]);
      setCheckpointBanner(
        `${t(lang, 'checkpointReachedTitle')} · ${t(lang, mission.stages[nextIdx].titleKey)}`
      );
      callbacksRef.current.onSaveCheckpoint(mission.id, {
        stageIndex: nextIdx,
        completedSubTargets: [],
        raceIndex: 0,
        px: simRef.current.px,
        pz: simRef.current.pz,
        savedAt: Date.now(),
      });
    }
  }, [mission, lang]);

  // Summon a vehicle from Garage beside player
  const handleSummonVehicle = useCallback(
    (type: VehicleType) => {
      const s = simRef.current;
      if (!s.scene) return;
      if (s.activeVehicle) {
        s.activeVehicle = null;
        setInVehicleType(null);
      }
      const spawnX = s.px + Math.cos(s.pyaw) * 3.8;
      const spawnZ = s.pz - Math.sin(s.pyaw) * 3.8;
      const v = spawnVehicleInstance(
        s.scene,
        `garage_${Date.now()}`,
        type,
        spawnX,
        spawnZ,
        s.pyaw
      );
      s.vehicles.push(v);
      setShowGarage(false);
      showToast(`${t(lang, `veh_${type}`)}`);
    },
    [lang, showToast]
  );

  // Main Three.js World Lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const scene = new THREE.Scene();
    simRef.current.scene = scene;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.2, 650);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    const isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 1024);
    const maxDpr = isSoftwareGl ? 1 : isTouchDevice ? 1.75 : 2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvasEl = renderer.domElement;
    canvasEl.style.display = 'block';
    canvasEl.style.width = '100%';
    canvasEl.style.height = '100%';
    container.appendChild(canvasEl);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    // Mandatory Studio Environment Reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Build Procedural Textures & City World
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createCityTextures(maxAniso);
    const city = createCityWorld(scene, textures, isSoftwareGl);

    // Player 3D Human Character Rig (styled with equipped Shop Skin!)
    const playerRig = createHumanoidRigFromSkin(skin);
    playerRig.root.position.set(simRef.current.px, 0, simRef.current.pz);
    playerRig.root.rotation.y = simRef.current.pyaw;
    scene.add(playerRig.root);

    // Pip Companion Dog (shown in Mission 4 once rescued!)
    const pipDog = createDogCompanion();
    pipDog.group.visible = simRef.current.hasDogCompanion;
    scene.add(pipDog.group);

    // Vehicles (9 parked usable vehicles across 5 types + 6 moving city traffic cars)
    const vehicles = createInitialCityVehicles(scene);
    simRef.current.vehicles = vehicles;

    // Ambient Walking Sidewalk Pedestrians
    const pedestrians = createAmbientPedestrians(scene);

    // Story NPCs for the current mission
    const storyNpcs: StoryNpcHandle[] = [];
    const npcSeen = new Set<string>();
    if (mission) {
      mission.stages.forEach((st) => {
        if (st.npcName && !npcSeen.has(`${st.npcName}_${st.x}_${st.z}`)) {
          npcSeen.add(`${st.npcName}_${st.x}_${st.z}`);
          if (st.spawnCompanion === 'dog') return; // Pip is rendered as dog mesh
          storyNpcs.push(
            createStoryNpc(scene, st.npcName, st.x, st.z, st.npcColor ?? '#f59e0b')
          );
        }
      });
      // Mission 10 Rescue Citizens visible at rescue targets
      if (mission.id === 10 && mission.stages[1]?.targets) {
        mission.stages[1].targets.forEach((tg, idx) => {
          storyNpcs.push(
            createStoryNpc(scene, `Citizen ${idx + 1}`, tg.x, tg.z, '#38bdf8')
          );
        });
      }
    } else {
      // Roaming Interactive City NPCs in Free Roam
      FREE_ROAM_NPCS.forEach((fn) => {
        storyNpcs.push(createStoryNpc(scene, fn.name, fn.x, fn.z, fn.color));
      });
    }

    // Optional City Activities 3D Markers (Landmarks / Hidden Relics / Side Tasks)
    const optionalMarkers: Array<{ act: OptionalActivityDef; mesh: THREE.Mesh }> = [];
    const optGeo = new THREE.OctahedronGeometry(0.5, 0);
    OPTIONAL_ACTIVITIES.forEach((act) => {
      if (simRef.current.completedOptionalIds.includes(act.id)) return;
      const optMat = new THREE.MeshStandardMaterial({
        color: act.kind === 'relic' ? 0xfacc15 : 0xc084fc,
        emissive: act.kind === 'relic' ? 0xd97706 : 0x9333ea,
        emissiveIntensity: 0.9,
      });
      const mesh = new THREE.Mesh(optGeo, optMat);
      mesh.position.set(act.x, 1.8, act.z);
      scene.add(mesh);
      optionalMarkers.push({ act, mesh });
    });

    // Free Roam Mission Beacon Diamonds for all unlocked missions
    const freeRoamMarkers: Array<{ mission: MissionDef; mesh: THREE.Mesh }> = [];
    if (!mission) {
      const mGeo = new THREE.OctahedronGeometry(0.65, 0);
      MISSIONS.forEach((m) => {
        if (m.id > save.unlockedMission) return;
        const done = save.completedMissions.includes(m.id);
        const mMat = new THREE.MeshStandardMaterial({
          color: done ? 0x64748b : 0xef4444,
          emissive: done ? 0x334155 : 0xdc2626,
          emissiveIntensity: 0.85,
        });
        const mesh = new THREE.Mesh(mGeo, mMat);
        mesh.position.set(m.startPos.x, 2.2, m.startPos.z);
        scene.add(mesh);
        freeRoamMarkers.push({ mission: m, mesh });
      });
    }

    // Active Objective / Checkpoint Glowing Beam & Ring Marker (YELLOW)
    const beaconGroup = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.4, 24, 16, 1, true), beamMat);
    beamMesh.position.y = 12;
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 24), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.14;
    const floatCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.0,
      })
    );
    floatCrystal.position.y = 2.1;
    beaconGroup.add(beamMesh, ringMesh, floatCrystal);
    scene.add(beaconGroup);

    // Final Mission Destination Beacon (GREEN)
    const finalBeaconGroup = new THREE.Group();
    const finalBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.1, 28, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    finalBeam.position.y = 14;
    const finalRing = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.2, 24),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    finalRing.rotation.x = -Math.PI / 2;
    finalRing.position.y = 0.12;
    finalBeaconGroup.add(finalBeam, finalRing);
    finalBeaconGroup.visible = false;
    scene.add(finalBeaconGroup);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Camera pointer look handlers (PointerLock + fallback mouse-drag)
    let isDraggingLook = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const onCanvasMouseDown = (e: MouseEvent) => {
      if (simRef.current.modalBlocked) return;
      soundEngine.unlockAudio();
      isDraggingLook = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      // Attempt pointer lock for seamless GTA-style camera look (graceful if iframe declines)
      if (document.pointerLockElement !== canvasEl && canvasEl.requestPointerLock) {
        try {
          const maybePromise = canvasEl.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {});
          }
        } catch {
          // Drag fallback already active
        }
      }
    };

    const onWindowMouseUp = () => {
      isDraggingLook = false;
    };

    const onWindowMouseMove = (e: MouseEvent) => {
      if (simRef.current.modalBlocked) return;
      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === canvasEl) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (isDraggingLook) {
        dx = e.clientX - lastMouseX;
        dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      } else {
        return;
      }
      simRef.current.camYaw -= dx * 0.0042;
      simRef.current.camPitch = THREE.MathUtils.clamp(
        simRef.current.camPitch + dy * 0.0032,
        0.08,
        1.15
      );
    };

    const onWheel = (e: WheelEvent) => {
      simRef.current.camDist = THREE.MathUtils.clamp(
        simRef.current.camDist + e.deltaY * 0.004,
        3.8,
        12.5
      );
    };

    canvasEl.addEventListener('mousedown', onCanvasMouseDown);
    window.addEventListener('mouseup', onWindowMouseUp);
    window.addEventListener('mousemove', onWindowMouseMove);
    canvasEl.addEventListener('wheel', onWheel, { passive: true });

    // Resize handling
    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    };
    window.addEventListener('resize', handleResize);

    // Helper: get active objective coordinates for beam, GPS & mini-map
    const getActiveObjectivePoint = (): {
      x: number;
      z: number;
      stage: MissionStageDef | null;
      subTargetId: string | null;
      labelKey?: string;
    } | null => {
      const s = simRef.current;
      if (s.activeSideTask && s.activeSideTask.deliveryX !== undefined && s.activeSideTask.deliveryZ !== undefined) {
        return {
          x: s.activeSideTask.deliveryX,
          z: s.activeSideTask.deliveryZ,
          stage: null,
          subTargetId: null,
          labelKey: s.activeSideTask.deliveryLabelKey,
        };
      }
      if (!mission) {
        if (s.customWaypoint) {
          return { x: s.customWaypoint.x, z: s.customWaypoint.z, stage: null, subTargetId: null };
        }
        return null;
      }
      const st = mission.stages[s.stageIndex];
      if (!st) return null;
      if (st.kind === 'checkpoint_race' && st.targets) {
        const tgt = st.targets[s.raceIndex];
        return tgt ? { x: tgt.x, z: tgt.z, stage: st, subTargetId: tgt.id, labelKey: tgt.labelKey } : null;
      }
      if (st.kind === 'explore_nodes' && st.targets) {
        const remaining = st.targets.find((tg) => !s.completedSubTargets.includes(tg.id));
        return remaining
          ? { x: remaining.x, z: remaining.z, stage: st, subTargetId: remaining.id, labelKey: remaining.labelKey }
          : null;
      }
      return { x: st.x, z: st.z, stage: st, subTargetId: null };
    };

    // Context Interaction Handler (E Key or Touch E Button)
    interactTriggerRef.current = () => {
      const s = simRef.current;
      if (s.modalBlocked || s.ended) return;
      soundEngine.unlockAudio();

      // 1. If driving/riding -> Exit Vehicle safely beside rider/driver side
      if (s.activeVehicle) {
        const v = s.activeVehicle;
        const sideOffset = isMotorcycleType(v.type) ? 1.35 : 2.4;
        const exitX = v.x - Math.cos(v.yaw) * sideOffset;
        const exitZ = v.z + Math.sin(v.yaw) * sideOffset;
        const resolved = resolveCircleBoxCollisions(exitX, exitZ, 0.5, city.colliders, 0);
        v.speed = 0;
        v.braking = false;
        v.leanAngle = 0;
        v.tiltGroup.rotation.z = 0;
        s.activeVehicle = null;
        s.px = resolved.x;
        s.pz = resolved.z;
        s.py = 0;
        setInVehicleType(null);
        setSpeedKmh(0);
        soundEngine.playClick();
        return;
      }

      // 2. Check active objective interaction first if within range
      const obj = getActiveObjectivePoint();
      if (obj && obj.stage) {
        const st = obj.stage;
        const dist = Math.hypot(s.px - obj.x, s.pz - obj.z);
        const interactRange = Math.max(4.4, st.radius ?? 4.0);

        if (dist <= interactRange) {
          if ((st.kind === 'talk' || st.kind === 'deliver') && st.npcDialogueKey) {
            s.interactAnimTimer = 1.4;
            soundEngine.playClick();
            if (document.pointerLockElement === canvasEl) {
              document.exitPointerLock?.();
            }
            setDialogue({
              name: st.npcName ?? 'Citizen',
              role: st.npcRole ?? 'Meridian',
              text: t(lang, st.npcDialogueKey),
              onDone: () => {
                setDialogue(null);
                advanceStage();
              },
            });
            return;
          }

          if (st.kind === 'pickup') {
            s.interactAnimTimer = 0.6;
            advanceStage();
            return;
          }

          if (st.kind === 'rescue') {
            s.interactAnimTimer = 1.0;
            if (st.spawnCompanion === 'dog') {
              s.hasDogCompanion = true;
              pipDog.group.visible = true;
              pipDog.group.position.set(s.px + 1.4, 0, s.pz + 1.4);
            }
            if (st.npcDialogueKey) {
              if (document.pointerLockElement === canvasEl) document.exitPointerLock?.();
              setDialogue({
                name: st.npcName ?? 'Pip',
                role: st.npcRole ?? 'Companion',
                text: t(lang, st.npcDialogueKey),
                onDone: () => {
                  setDialogue(null);
                  advanceStage();
                },
              });
            } else {
              advanceStage();
            }
            return;
          }

          if (st.kind === 'enter_building') {
            if (document.pointerLockElement === canvasEl) document.exitPointerLock?.();
            soundEngine.playClick();
            setShowArchiveInterior(true);
            return;
          }

          if (st.kind === 'puzzle' && st.puzzleType) {
            if (document.pointerLockElement === canvasEl) document.exitPointerLock?.();
            soundEngine.playClick();
            setActivePuzzle({ kind: st.puzzleType, code: st.puzzleCode });
            return;
          }

          if (st.kind === 'explore_nodes' && st.targets && obj.subTargetId) {
            const nextList = [...s.completedSubTargets, obj.subTargetId];
            s.completedSubTargets = nextList;
            setCompletedSubTargets(nextList);
            soundEngine.playCheckpoint();
            if (nextList.length >= st.targets.length) {
              advanceStage();
            } else if (mission) {
              setCheckpointBanner(`${t(lang, 'checkpointReachedTitle')} (${nextList.length}/${st.targets.length})`);
              callbacksRef.current.onSaveCheckpoint(mission.id, {
                stageIndex: s.stageIndex,
                completedSubTargets: nextList,
                raceIndex: s.raceIndex,
                px: s.px,
                pz: s.pz,
                savedAt: Date.now(),
              });
            }
            return;
          }
        }
      }

      // 3. Check Free Roam NPCs & Mission Beacons
      if (!mission) {
        for (const fn of FREE_ROAM_NPCS) {
          if (Math.hypot(s.px - fn.x, s.pz - fn.z) <= 4.2) {
            s.interactAnimTimer = 1.2;
            soundEngine.playClick();
            if (document.pointerLockElement === canvasEl) document.exitPointerLock?.();
            setDialogue({
              name: fn.name,
              role: t(lang, fn.roleKey),
              text: t(lang, fn.dialogueKey),
              onDone: () => setDialogue(null),
            });
            return;
          }
        }

        for (const fm of freeRoamMarkers) {
          const d = Math.hypot(s.px - fm.mission.startPos.x, s.pz - fm.mission.startPos.z);
          if (d <= 4.5) {
            const afford =
              fm.mission.id === 1 ||
              save.completedMissions.includes(fm.mission.id) ||
              save.entryCoins >= 1;
            if (!afford) {
              showToast(t(lang, 'needEntryCoinWarning'));
              return;
            }
            callbacksRef.current.onStartMissionFromWorld(fm.mission);
            return;
          }
        }
      }

      // 4. Enter nearest parked/usable Vehicle (< 4.6m)
      let nearestV: VehicleInstance | null = null;
      let nearestDist = 4.6;
      for (const v of s.vehicles) {
        const d = Math.hypot(s.px - v.x, s.pz - v.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestV = v;
        }
      }
      if (nearestV) {
        if (nearestV.isTraffic) {
          nearestV.isTraffic = false;
        }
        s.activeVehicle = nearestV;
        setInVehicleType(nearestV.type);
        soundEngine.playSwitch();

        // Check if current objective is drive_vehicle!
        if (obj?.stage?.kind === 'drive_vehicle') {
          advanceStage();
        }
      }
    };

    // Main Game Loop with Software-WebGL Pacing Discipline
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let hudSyncAccum = 0;
    let secondTimerAccum = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = simRef.current;

      if (!s.modalBlocked && !s.ended) {
        elapsed += dt;
        s.elapsedRun += dt;
        if (s.hitCooldown > 0) s.hitCooldown = Math.max(0, s.hitCooldown - dt);
        if (s.interactAnimTimer > 0) s.interactAnimTimer = Math.max(0, s.interactAnimTimer - dt);

        // Countdown timer for timed missions
        if (mission?.timeLimitSeconds) {
          secondTimerAccum += dt;
          if (secondTimerAccum >= 0.25) {
            secondTimerAccum = 0;
            const rem = Math.max(0, Math.ceil(mission.timeLimitSeconds - s.elapsedRun));
            setTimeLeft(rem);
            if (rem <= 0 && !s.ended) {
              s.ended = true;
              soundEngine.playGameOver();
              callbacksRef.current.onGameOver(s.livesLost, 'TIME_UP');
            }
          }
        }

        const keys = keysRef.current;
        const joy = joyRef.current;

        // Read directional inputs (keyboard + mobile virtual joystick)
        let inForward = 0;
        let inRight = 0;
        if (keys['KeyW'] || keys['ArrowUp']) inForward += 1;
        if (keys['KeyS'] || keys['ArrowDown']) inForward -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) inRight += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) inRight -= 1;
        if (joy.active) {
          inRight += joy.x;
          inForward -= joy.y; // up on screen = -y = forward
        }

        let animState: CharacterAnimState = 'idle';
        let bikeSteerLean = 0;

        // -----------------------------------------------------------------
        // VEHICLE DRIVING / MOTORCYCLE RIDING OR ON-FOOT MOVEMENT
        // -----------------------------------------------------------------
        if (s.activeVehicle) {
          const v = s.activeVehicle;
          if (joy.gas) inForward += 1;
          if (joy.brake) inForward -= 1;

          const throttle = THREE.MathUtils.clamp(inForward, -1, 1);
          const steerInput = THREE.MathUtils.clamp(-inRight, -1, 1);
          const handbrake = Boolean(keys['Space'] || joy.jumpPressed);
          const isBike = isMotorcycleType(v.type);

          v.braking = throttle < -0.05 || handbrake;

          if (handbrake) {
            v.speed = THREE.MathUtils.lerp(v.speed, 0, Math.min(1, dt * 6.5));
          } else if (throttle > 0.05) {
            v.speed += throttle * v.spec.accel * dt;
          } else if (throttle < -0.05) {
            v.speed += throttle * v.spec.accel * 0.8 * dt;
          } else {
            v.speed = THREE.MathUtils.lerp(v.speed, 0, Math.min(1, dt * 2.2));
          }

          v.speed = THREE.MathUtils.clamp(v.speed, -v.spec.maxSpeed * 0.4, v.spec.maxSpeed);

          // Responsive steering scaled by forward/reverse speed
          const speedRatio = Math.min(1, Math.abs(v.speed) / 5.5);
          const reverseSign = v.speed >= -0.1 ? 1 : -1;
          v.yaw += steerInput * v.spec.turnSpeed * speedRatio * reverseSign * dt;
          v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, steerInput * 0.45, Math.min(1, dt * 10));

          // Smooth motorcycle banking into turns
          const targetLean = isBike
            ? -steerInput * Math.min(1, Math.abs(v.speed) / 14) * 0.28 * reverseSign
            : 0;
          v.leanAngle = THREE.MathUtils.lerp(v.leanAngle, targetLean, Math.min(1, dt * 9));
          v.tiltGroup.rotation.z = v.leanAngle;

          const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
          const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
          const col = resolveCircleBoxCollisions(nx, nz, isBike ? 0.85 : 1.5, city.colliders, 0);
          if (col.collided && Math.abs(v.speed) > 8) {
            v.speed *= 0.35;
          }
          v.x = col.x;
          v.z = col.z;
          v.group.position.set(v.x, 0, v.z);
          v.group.rotation.y = v.yaw;

          // Spin wheels & turn front fork / front wheels
          for (let w = 0; w < v.wheelMeshes.length; w++) {
            v.wheelMeshes[w].rotation.x += (v.speed * dt) / (isBike ? 0.32 : 0.38);
          }
          for (let p = 0; p < v.frontWheelPivots.length; p++) {
            v.frontWheelPivots[p].rotation.y = v.steerAngle;
          }

          s.px = v.x;
          s.pz = v.z;
          s.py = 0;
          s.pyaw = v.yaw;

          if (isBike) {
            playerRig.root.position.set(v.x, 0, v.z);
            playerRig.root.rotation.y = v.yaw;
            animState = 'motorcycle';
            bikeSteerLean = v.leanAngle * 0.72;
          } else {
            animState = 'vehicle';
          }

          // Gentle behind-vehicle chase camera alignment when moving
          if (Math.abs(v.speed) > 2 && document.pointerLockElement !== canvasEl && !isDraggingLook && touchLookRef.current.id === null) {
            const targetCamYaw = v.yaw + Math.PI;
            let diff = targetCamYaw - s.camYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            s.camYaw += diff * Math.min(1, dt * 2.8);
          }
        } else {
          // On-foot Third-Person Movement relative to Camera Yaw
          const len = Math.hypot(inForward, inRight);
          const isRunning = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || joy.run);
          const baseSpeed = isRunning ? 12.2 : 6.8;
          const moveSpeed = swiftActive ? baseSpeed * 1.25 : baseSpeed;

          if (len > 0.08) {
            const nf = inForward / Math.max(1, len);
            const nr = inRight / Math.max(1, len);

            // Camera forward in XZ: (-sin(camYaw), -cos(camYaw)); right: (cos(camYaw), -sin(camYaw))
            const camFwdX = -Math.sin(s.camYaw);
            const camFwdZ = -Math.cos(s.camYaw);
            const camRightX = Math.cos(s.camYaw);
            const camRightZ = -Math.sin(s.camYaw);

            _moveDir.set(
              camFwdX * nf + camRightX * nr,
              0,
              camFwdZ * nf + camRightZ * nr
            ).normalize();

            const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
            let diff = targetYaw - s.pyaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            s.pyaw += diff * Math.min(1, dt * 13);

            const nx = s.px + _moveDir.x * moveSpeed * dt;
            const nz = s.pz + _moveDir.z * moveSpeed * dt;
            const col = resolveCircleBoxCollisions(nx, nz, 0.48, city.colliders, s.py);
            s.px = col.x;
            s.pz = col.z;
            animState = isRunning ? 'run' : 'walk';
          } else {
            animState = s.interactAnimTimer > 0 ? 'interact' : 'idle';
          }

          // Jump & Gravity
          if ((keys['Space'] || joy.jumpPressed) && s.onGround) {
            s.vy = 8.6;
            s.onGround = false;
            joy.jumpPressed = false;
            soundEngine.playJump();
          }
          s.vy -= 22 * dt;
          s.py += s.vy * dt;
          if (s.py <= 0) {
            s.py = 0;
            s.vy = 0;
            s.onGround = true;
          }
          if (!s.onGround) animState = 'jump';

          playerRig.root.position.set(s.px, s.py, s.pz);
          playerRig.root.rotation.y = s.pyaw;
        }

        animateHumanoidRig(playerRig, animState, dt, elapsed, bikeSteerLean);

        // Animate Pip Companion Dog following player (Mission 4)
        if (s.hasDogCompanion && pipDog.group.visible) {
          const targetDogX = s.px - Math.sin(s.pyaw) * 1.8 + Math.cos(s.pyaw) * 1.1;
          const targetDogZ = s.pz - Math.cos(s.pyaw) * 1.8 - Math.sin(s.pyaw) * 1.1;
          const dx = targetDogX - pipDog.group.position.x;
          const dz = targetDogZ - pipDog.group.position.z;
          const distDog = Math.hypot(dx, dz);
          if (distDog > 0.35) {
            pipDog.group.position.x += dx * Math.min(1, dt * 6);
            pipDog.group.position.z += dz * Math.min(1, dt * 6);
            pipDog.group.rotation.y = Math.atan2(dx, dz);
          }
          pipDog.tail.rotation.z = Math.sin(elapsed * 12) * 0.45;
          pipDog.legs.forEach((leg, li) => {
            leg.rotation.x = distDog > 0.5 ? Math.sin(elapsed * 14 + li * Math.PI) * 0.45 : 0;
          });
        }

        // Update Ambient Pedestrians & Signal-Aware Traffic
        const isNight =
          s.weather === 'night' ||
          (s.weather === 'clear' && Math.sin(((elapsed * 0.01) % 1) * Math.PI * 2) < -0.2);

        const playerMoveSpeed = s.activeVehicle
          ? Math.abs(s.activeVehicle.speed)
          : Math.hypot(inForward, inRight) > 0.08
            ? 7
            : 0;

        updateAmbientPedestrians(pedestrians, dt, elapsed, s.px, s.pz, playerMoveSpeed);
        updateTrafficVehicles(
          s.vehicles,
          s.activeVehicle,
          s.px,
          s.pz,
          dt,
          elapsed,
          isNight,
          city.colliders
        );

        // Gentle traffic bump check when on foot
        if (!s.activeVehicle && s.hitCooldown <= 0) {
          for (const v of s.vehicles) {
            if (!v.isTraffic || v.speed < 3) continue;
            const d = Math.hypot(s.px - v.x, s.pz - v.z);
            if (d < 1.95) {
              s.hitCooldown = 2.0;
              if (s.shields > 0) {
                s.shields -= 1;
                setHudShields(s.shields);
                soundEngine.playShieldBlock();
                callbacksRef.current.onShieldConsumed();
              } else {
                s.lives -= 1;
                s.livesLost += 1;
                setHudLives(s.lives);
                soundEngine.playDamage();
                if (s.lives <= 0 && !s.ended) {
                  s.ended = true;
                  soundEngine.playGameOver();
                  callbacksRef.current.onGameOver(s.livesLost, 'NO_LIVES');
                }
              }
              break;
            }
          }
        }

        // Rotate Story NPC markers
        for (const npc of storyNpcs) {
          npc.marker.rotation.y = elapsed * 2.2;
          npc.marker.position.y = 2.55 + Math.sin(elapsed * 3.2) * 0.14;
          animateHumanoidRig(npc.rig, 'idle', dt, elapsed);
        }

        // Rotate Free Roam Mission markers
        for (const fm of freeRoamMarkers) {
          fm.mesh.rotation.y = elapsed * 2.0;
          fm.mesh.position.y = 2.2 + Math.sin(elapsed * 2.8) * 0.2;
        }

        // Gold Coin Collection (+ Magnet Power-Up support!)
        for (const c of city.coins) {
          if (c.collected) continue;
          const dx = s.px - c.x;
          const dz = s.pz - c.z;
          const dist = Math.hypot(dx, dz);
          if (magnetActive && dist < 13 && dist > 1.2) {
            c.x += (dx / dist) * 14 * dt;
            c.z += (dz / dist) * 14 * dt;
            c.mesh.position.x = c.x;
            c.mesh.position.z = c.z;
          }
          if (dist < (s.activeVehicle ? 2.6 : 1.55)) {
            c.collected = true;
            c.mesh.visible = false;
            s.coinsThisRun += 1;
            soundEngine.playCoin();
            callbacksRef.current.onGoldCoinCollected(1);
          }
        }

        // Rotate Optional Activity markers & check discovery/completion
        for (const om of optionalMarkers) {
          if (!om.mesh.visible) continue;
          om.mesh.rotation.y = elapsed * 2.4;
          om.mesh.position.y = 1.8 + Math.sin(elapsed * 3.1) * 0.18;
          const dOpt = Math.hypot(s.px - om.act.x, s.pz - om.act.z);
          if (dOpt <= om.act.radius) {
            if (om.act.kind === 'task' && om.act.deliveryX !== undefined && om.act.deliveryZ !== undefined) {
              if (!s.activeSideTask) {
                s.activeSideTask = om.act;
                om.mesh.visible = false;
                soundEngine.playCheckpoint();
                showToast(`${t(lang, 'activityStartedToast')} ${t(lang, om.act.deliveryLabelKey ?? '')}`);
              }
            } else if (!s.completedOptionalIds.includes(om.act.id)) {
              s.completedOptionalIds.push(om.act.id);
              om.mesh.visible = false;
              s.coinsThisRun += om.act.goldReward;
              soundEngine.playPurchase();
              callbacksRef.current.onCompleteOptionalActivity(om.act.id, om.act.goldReward);
              setCheckpointBanner(
                `${t(lang, 'activityCompleteTitle')} ${t(lang, om.act.titleKey)} (+${om.act.goldReward} Gold)`
              );
            }
          }
        }

        // Complete active optional Side Task delivery
        if (s.activeSideTask && s.activeSideTask.deliveryX !== undefined && s.activeSideTask.deliveryZ !== undefined) {
          const dTask = Math.hypot(s.px - s.activeSideTask.deliveryX, s.pz - s.activeSideTask.deliveryZ);
          if (dTask <= 5.5) {
            const finished = s.activeSideTask;
            s.activeSideTask = null;
            if (!s.completedOptionalIds.includes(finished.id)) {
              s.completedOptionalIds.push(finished.id);
              s.coinsThisRun += finished.goldReward;
              soundEngine.playVictory();
              callbacksRef.current.onCompleteOptionalActivity(finished.id, finished.goldReward);
              setCheckpointBanner(
                `${t(lang, 'activityCompleteTitle')} ${t(lang, finished.titleKey)} (+${finished.goldReward} Gold)`
              );
            }
          }
        }

        // Auto-complete Drive-Into checkpoints (`reach`, `checkpoint_race`) & update Beacons
        const obj = getActiveObjectivePoint();
        if (obj) {
          beaconGroup.visible = true;
          beaconGroup.position.set(obj.x, 0, obj.z);
          floatCrystal.rotation.y = elapsed * 2.5;
          floatCrystal.position.y = 2.2 + Math.sin(elapsed * 3.5) * 0.25;
          ringMesh.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.12);

          const distObj = Math.hypot(s.px - obj.x, s.pz - obj.z);
          if (obj.stage) {
            const triggerRadius = obj.stage.radius ?? 5.5;
            if (obj.stage.kind === 'reach' && distObj <= triggerRadius) {
              advanceStage();
            } else if (
              obj.stage.kind === 'checkpoint_race' &&
              obj.stage.targets &&
              distObj <= triggerRadius
            ) {
              soundEngine.playCheckpoint();
              const nextCp = s.raceIndex + 1;
              if (nextCp >= obj.stage.targets.length) {
                advanceStage();
              } else {
                s.raceIndex = nextCp;
                setCheckpointBanner(`${t(lang, 'checkpointReachedTitle')} (${nextCp}/${obj.stage.targets.length})`);
                if (mission) {
                  callbacksRef.current.onSaveCheckpoint(mission.id, {
                    stageIndex: s.stageIndex,
                    completedSubTargets: s.completedSubTargets,
                    raceIndex: nextCp,
                    px: s.px,
                    pz: s.pz,
                    savedAt: Date.now(),
                  });
                }
              }
            }
          } else if (s.customWaypoint && distObj < 5.5) {
            s.customWaypoint = null;
            soundEngine.playCheckpoint();
          }
        } else {
          beaconGroup.visible = false;
        }

        // Show Green Final Destination Beacon in 3D when distinct from active checkpoint
        if (mission) {
          finalBeaconGroup.visible = true;
          finalBeaconGroup.position.set(mission.finalDestination.x, 0, mission.finalDestination.z);
        } else {
          finalBeaconGroup.visible = false;
        }

        // Day/Night & Weather environment update
        city.updateEnvironment(
          dt,
          elapsed,
          s.weather,
          (elapsed * 0.008) % 1,
          s.px,
          s.pz,
          s.powerRestored
        );
      }

      // Smooth Third-Person Shoulder/Chase Camera Update
      const isRidingBike = s.activeVehicle ? isMotorcycleType(s.activeVehicle.type) : false;
      const targetDist = s.activeVehicle
        ? isRidingBike
          ? Math.max(5.8, s.camDist + 0.5)
          : Math.max(8.4, s.camDist + 2.2)
        : s.camDist;
      const targetHeight = s.activeVehicle
        ? isRidingBike
          ? 1.48
          : 1.55
        : 1.62 + s.py;
      const targetFov = s.activeVehicle
        ? 60 + Math.min(11, Math.abs(s.activeVehicle.speed) * (isRidingBike ? 0.32 : 0.25))
        : 60;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6));
        camera.updateProjectionMatrix();
      }

      _camTarget.set(s.px, targetHeight, s.pz);
      const horiz = Math.cos(s.camPitch) * targetDist;
      const vert = Math.sin(s.camPitch) * targetDist;
      _camDesired.set(
        s.px + Math.sin(s.camYaw) * horiz,
        Math.max(0.8, targetHeight + vert),
        s.pz + Math.cos(s.camYaw) * horiz
      );

      const camSmooth = Math.min(1, dt * 10);
      camera.position.lerp(_camDesired, camSmooth);
      camera.lookAt(_camTarget);

      // Update React HUD, GPS Route & Mini-Map ~10 times/sec
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.1) {
        hudSyncAccum = 0;
        const obj = getActiveObjectivePoint();
        const gpsRoute = obj
          ? computeGpsRoute(s.px, s.pz, obj.x, obj.z)
          : null;
        const finalDistMeters = mission
          ? computeGpsRoute(s.px, s.pz, mission.finalDestination.x, mission.finalDestination.z).distanceMeters
          : gpsRoute?.distanceMeters ?? null;

        // Calculate relative HUD compass arrow angle from camera forward toward next GPS turn point
        let gpsArrowDeg = 0;
        if (gpsRoute) {
          const dx = gpsRoute.nextTurnPoint.x - s.px;
          const dz = gpsRoute.nextTurnPoint.z - s.pz;
          const worldAngle = Math.atan2(dx, dz); // Three.js +Z=0, +X=PI/2
          const camForwardYaw = s.camYaw + Math.PI;
          let rel = camForwardYaw - worldAngle;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          gpsArrowDeg = (rel * 180) / Math.PI;
        }

        setMiniTelemetry({
          px: s.px,
          pz: s.pz,
          pyaw: s.pyaw,
          tx: obj?.x ?? null,
          tz: obj?.z ?? null,
          finalX: mission?.finalDestination.x ?? null,
          finalZ: mission?.finalDestination.z ?? null,
          distCheckpoint: gpsRoute?.distanceMeters ?? null,
          distFinal: finalDistMeters,
          nextStreetKey: gpsRoute?.nextStreetName ?? null,
          gpsArrowDeg,
          routePoints: gpsRoute?.points ?? [],
          vehicles: s.vehicles.map((v) => ({
            x: v.x,
            z: v.z,
            type: v.type,
            isTraffic: v.isTraffic,
          })),
        });

        if (s.activeVehicle) {
          setSpeedKmh(Math.round(Math.abs(s.activeVehicle.speed) * 3.6));
          setPromptLabel(
            t(lang, isMotorcycleType(s.activeVehicle.type) ? 'hudExitMoto' : 'hudExitVehicle')
          );
        } else {
          // Determine contextual [E] prompt
          let nextPrompt: string | null = null;
          if (obj && obj.stage) {
            const dObj = Math.hypot(s.px - obj.x, s.pz - obj.z);
            const r = Math.max(4.4, obj.stage.radius ?? 4.0);
            if (dObj <= r) {
              if (obj.stage.kind === 'talk' || obj.stage.kind === 'deliver') {
                nextPrompt = `${t(lang, 'pressEInteract')} · ${obj.stage.npcName ?? ''}`;
              } else if (obj.stage.kind === 'pickup' || obj.stage.kind === 'rescue') {
                nextPrompt = `${t(lang, 'pressEInteract')} · ${t(lang, 'hudPickUp')}`;
              } else if (obj.stage.kind === 'enter_building') {
                nextPrompt = `${t(lang, 'pressEInteract')} · ${t(lang, 'hudEnterBuilding')}`;
              } else if (obj.stage.kind === 'puzzle') {
                nextPrompt = `${t(lang, 'pressEInteract')} · ${t(lang, 'hudSolvePuzzle')}`;
              } else if (obj.stage.kind === 'explore_nodes') {
                nextPrompt = `${t(lang, 'pressEInteract')} · ${t(lang, 'hudActivate')}`;
              }
            }
          }
          if (!nextPrompt && !mission) {
            for (const fn of FREE_ROAM_NPCS) {
              if (Math.hypot(s.px - fn.x, s.pz - fn.z) <= 4.2) {
                nextPrompt = `${t(lang, 'pressEInteract')} · ${fn.name}`;
                break;
              }
            }
          }
          if (!nextPrompt && !mission) {
            for (const fm of freeRoamMarkers) {
              if (Math.hypot(s.px - fm.mission.startPos.x, s.pz - fm.mission.startPos.z) <= 4.5) {
                nextPrompt = `[E] ${t(lang, 'hudStartMissionMarker')}: ${t(lang, fm.mission.nameKey)}`;
                break;
              }
            }
          }
          if (!nextPrompt) {
            for (const v of s.vehicles) {
              if (Math.hypot(s.px - v.x, s.pz - v.z) < 4.6) {
                const verbKey = isMotorcycleType(v.type) ? 'hudRideMoto' : 'hudEnterVehicle';
                nextPrompt = `[E] ${t(lang, verbKey)} ${t(lang, `veh_${v.type}`)}`;
                break;
              }
            }
          }
          setPromptLabel(nextPrompt);
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      canvasEl.removeEventListener('mousedown', onCanvasMouseDown);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('mousemove', onWindowMouseMove);
      canvasEl.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', handleResize);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);

      if (document.pointerLockElement === canvasEl) {
        document.exitPointerLock?.();
      }

      storyNpcs.forEach((n) => {
        scene.remove(n.rig.root, n.marker);
        n.rig.dispose();
        n.marker.geometry.dispose();
        (n.marker.material as THREE.Material).dispose();
      });
      pedestrians.forEach((p) => {
        scene.remove(p.rig.root);
        p.rig.dispose();
      });
      optionalMarkers.forEach((om) => {
        scene.remove(om.mesh);
        (om.mesh.material as THREE.Material).dispose();
      });
      optGeo.dispose();
      vehicles.forEach((v) => v.dispose());
      freeRoamMarkers.forEach((fm) => {
        scene.remove(fm.mesh);
        (fm.mesh.material as THREE.Material).dispose();
      });
      scene.remove(playerRig.root, pipDog.group, beaconGroup, finalBeaconGroup);
      playerRig.dispose();
      pipDog.dispose();
      city.dispose();
      textures.dispose();
      renderer.dispose();
      if (canvasEl.parentElement === container) {
        container.removeChild(canvasEl);
      }
    };
  }, [mission, skin, lang, magnetActive, swiftActive, save.unlockedMission, save.completedMissions, advanceStage, showToast]);

  // Global Keyboard Shortcuts (WASD, E, M, G, P/Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      keysRef.current[e.code] = true;

      if (e.code === 'KeyE' && !e.repeat) {
        interactTriggerRef.current();
      } else if (e.code === 'KeyM' && !e.repeat) {
        soundEngine.playClick();
        setShowMap((prev) => !prev);
      } else if (e.code === 'KeyG' && !e.repeat) {
        soundEngine.playClick();
        setShowGarage((prev) => !prev);
      } else if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
        if (showMap) setShowMap(false);
        else if (showGarage) setShowGarage(false);
        else if (activePuzzle) setActivePuzzle(null);
        else {
          soundEngine.playClick();
          setPaused((prev) => !prev);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [showMap, showGarage, activePuzzle]);

  // Touch Virtual Joystick & Swipe-to-Look Handlers
  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyRef.current.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    const dx = THREE.MathUtils.clamp((e.clientX - cx) / maxR, -1, 1);
    const dy = THREE.MathUtils.clamp((e.clientY - cy) / maxR, -1, 1);
    joyRef.current.x = dx;
    joyRef.current.y = dy;
  };

  const progressRatio = mission
    ? Math.round((stageIndex / mission.stages.length) * 100)
    : 0;

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950 select-none">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        onTouchStart={(e) => {
          if (simRef.current.modalBlocked || e.changedTouches.length === 0) return;
          const touch = e.changedTouches[0];
          touchLookRef.current = {
            id: touch.identifier,
            lastX: touch.clientX,
            lastY: touch.clientY,
          };
        }}
        onTouchMove={(e) => {
          if (simRef.current.modalBlocked || touchLookRef.current.id === null) return;
          for (let i = 0; i < e.touches.length; i++) {
            const touch = e.touches[i];
            if (touch.identifier === touchLookRef.current.id) {
              const dx = touch.clientX - touchLookRef.current.lastX;
              const dy = touch.clientY - touchLookRef.current.lastY;
              touchLookRef.current.lastX = touch.clientX;
              touchLookRef.current.lastY = touch.clientY;
              simRef.current.camYaw -= dx * 0.006;
              simRef.current.camPitch = THREE.MathUtils.clamp(
                simRef.current.camPitch + dy * 0.004,
                0.08,
                1.15
              );
              break;
            }
          }
        }}
        onTouchEnd={() => {
          touchLookRef.current.id = null;
        }}
      />

      {contextLost && (
        <div className="absolute inset-0 bg-slate-950 flex items-center justify-center z-50 text-white text-sm">
          Restoring 3D graphics context...
        </div>
      )}

      {/* UPPER-LEFT CORNER: Mini-Map + Mission, Timer & GPS Navigation Panel */}
      <div className="pointer-events-none absolute top-3 start-3 z-20 flex flex-col items-start gap-2 max-w-[235px] sm:max-w-[265px]">
        <div className="pointer-events-auto">
          <MiniMapCanvas
            playerX={miniTelemetry.px}
            playerZ={miniTelemetry.pz}
            playerYaw={miniTelemetry.pyaw}
            checkpointX={miniTelemetry.tx}
            checkpointZ={miniTelemetry.tz}
            finalDestX={miniTelemetry.finalX}
            finalDestZ={miniTelemetry.finalZ}
            missionStartX={mission?.startPos.x ?? null}
            missionStartZ={mission?.startPos.z ?? null}
            routePoints={miniTelemetry.routePoints}
            completedMissions={save.completedMissions}
            unlockedMission={save.unlockedMission}
            activeMissionId={mission?.id ?? null}
            completedOptionalIds={save.optionalActivities ?? []}
            vehicles={miniTelemetry.vehicles}
            onOpenFullMap={() => {
              soundEngine.playClick();
              setShowMap(true);
            }}
          />
        </div>

        <div className="w-full bg-slate-950/75 border border-white/15 rounded-xl px-3 py-2 text-slate-100 shadow-lg space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
            <span className="font-extrabold text-amber-400 uppercase tracking-wider truncate">
              {mission
                ? `${t(lang, 'hudMission')} ${mission.id} · ${t(lang, mission.nameKey)}`
                : t(lang, 'hudFreeRoam')}
            </span>
            {timeLeft !== null && (
              <span
                className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                  timeLeft <= 20 ? 'text-rose-400' : 'text-sky-300'
                }`}
              >
                <Clock className="w-3 h-3" />
                {timeLeft}s
              </span>
            )}
          </div>

          {currentStage ? (
            <>
              <div className="text-xs font-bold text-white leading-snug">
                {t(lang, currentStage.titleKey)}
                {currentStage.targets && currentStage.kind === 'explore_nodes' && (
                  <span className="ms-1.5 font-mono-tabular text-amber-300">
                    ({completedSubTargets.length}/{currentStage.targets.length})
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-300 leading-snug">
                {t(lang, currentStage.hintKey)}
              </div>
            </>
          ) : (
            <div className="text-[11px] text-slate-300 leading-snug">
              {t(lang, 'hudFreeRoamHint')}
            </div>
          )}

          {/* Live GPS Navigation Readout with Rotating Direction Indicator */}
          {(miniTelemetry.tx !== null || mission) && (
            <div className="pt-1.5 border-t border-white/10 flex items-center gap-2 text-[11px]">
              <div
                className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/50 flex items-center justify-center shrink-0"
                title={t(lang, 'gpsNextCheckpointLabel')}
              >
                <Navigation
                  className="w-3.5 h-3.5 text-sky-400 fill-sky-400 transition-transform duration-150"
                  style={{ transform: `rotate(${Math.round(miniTelemetry.gpsArrowDeg - 45)}deg)` }}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5 font-mono-tabular">
                {mission && (
                  <div className="flex items-center justify-between gap-2 text-emerald-400 truncate">
                    <span className="truncate font-semibold">
                      <Flag className="w-3 h-3 inline me-1" />
                      {t(lang, mission.destinationNameKey)}
                    </span>
                    <span className="shrink-0 font-bold">{miniTelemetry.distFinal ?? 0}m</span>
                  </div>
                )}
                {miniTelemetry.distCheckpoint !== null && (
                  <div className="flex items-center justify-between gap-2 text-amber-300 truncate">
                    <span className="truncate">
                      {miniTelemetry.nextStreetKey
                        ? t(lang, miniTelemetry.nextStreetKey)
                        : t(lang, 'gpsNextCheckpointLabel')}
                    </span>
                    <span className="shrink-0 font-bold">{miniTelemetry.distCheckpoint}m</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {mission && (
            <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400">
              <span>{t(lang, 'hudProgress')}: {progressRatio}%</span>
              <span>
                {stageIndex + 1}/{mission.stages.length}
              </span>
            </div>
          )}

          {/* Mobile compact status row (Lives, Gold Coins, Entry Coins) */}
          <div className="md:hidden pt-1 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
            <div className="flex items-center gap-0.5" aria-label={t(lang, 'hudLives')}>
              {Array.from({ length: startingLives }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-3 h-3 ${
                    idx < hudLives ? 'text-rose-500 fill-rose-500' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-0.5 font-bold text-amber-400">
                <Coins className="w-3 h-3" />
                {save.goldCoins}
              </span>
              <span className="flex items-center gap-0.5 font-bold text-sky-400">
                <Ticket className="w-3 h-3" />
                {save.entryCoins}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* TOP-CENTER COMPACT STATUS BAR: Lives, Power-Ups, Gold Coins, Entry Coins */}
      <div className="pointer-events-none hidden md:flex fixed top-3 left-1/2 -translate-x-1/2 z-20 items-center gap-2.5 bg-slate-950/75 border border-white/15 rounded-xl px-3 py-1.5 text-slate-100 shadow-lg">
        {save.profile && (
          <PlayerAvatar
            avatarDataUrl={save.profile.avatarDataUrl}
            playerName={save.profile.name}
            sizeClass="w-6 h-6"
            roundedClass="rounded-md"
          />
        )}
        <div className="flex items-center gap-0.5" aria-label={t(lang, 'hudLives')}>
          {Array.from({ length: startingLives }).map((_, idx) => (
            <Heart
              key={idx}
              className={`w-3.5 h-3.5 ${
                idx < hudLives ? 'text-rose-500 fill-rose-500' : 'text-slate-700'
              }`}
            />
          ))}
        </div>
        {hudShields > 0 && <Shield className="w-3.5 h-3.5 text-sky-400" />}
        {swiftActive && <Zap className="w-3.5 h-3.5 text-emerald-400" />}
        {magnetActive && <Magnet className="w-3.5 h-3.5 text-amber-400" />}
        <span className="text-slate-600">|</span>
        <span className="flex items-center gap-1 text-xs font-mono-tabular font-bold text-amber-400">
          <Coins className="w-3.5 h-3.5" />
          {save.goldCoins}
        </span>
        <span className="flex items-center gap-1 text-xs font-mono-tabular font-bold text-sky-400">
          <Ticket className="w-3.5 h-3.5" />
          {save.entryCoins}
        </span>
      </div>

      {/* UPPER-RIGHT CORNER: Quick Action Controls */}
      <div className="pointer-events-auto absolute top-3 end-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setWeather((prev) => {
              const next = WEATHER_CYCLE[(WEATHER_CYCLE.indexOf(prev) + 1) % WEATHER_CYCLE.length];
              showToast(t(lang, `weather_${next}`));
              return next;
            });
          }}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-950/75 border border-white/15 hover:border-amber-400 text-slate-100 text-[11px] font-semibold cursor-pointer"
          title={t(lang, `weather_${weather}`)}
        >
          <Sun className="w-3.5 h-3.5 text-amber-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setShowGarage(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-950/75 border border-white/15 hover:border-amber-400 text-slate-100 text-[11px] font-semibold cursor-pointer"
          title={t(lang, 'hudGarageBtn')}
        >
          <Car className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden sm:inline">G</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setShowMap(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-950/75 border border-white/15 hover:border-amber-400 text-slate-100 text-[11px] font-semibold cursor-pointer"
          title={t(lang, 'hudMapBtn')}
        >
          <MapIcon className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden sm:inline">M</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setPaused(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
          title={t(lang, 'hudPause')}
        >
          <Pause className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* CHECKPOINT ANIMATION BANNER / CINEMATIC INTRO / TOAST */}
      {checkpointBanner && (
        <div className="pointer-events-none fixed top-16 inset-x-0 z-30 flex justify-center px-4">
          <div className="animate-pop-in bg-emerald-950/95 border-2 border-emerald-400 text-emerald-200 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold shadow-2xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{checkpointBanner}</span>
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
          </div>
        </div>
      )}

      {!checkpointBanner && (introBanner || toastMsg) && (
        <div className="pointer-events-none fixed top-16 inset-x-0 z-20 flex justify-center px-4">
          <div className="bg-slate-950/90 border border-amber-400/60 text-amber-200 px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-xl max-w-xl text-center">
            {toastMsg ?? introBanner}
          </div>
        </div>
      )}

      {/* BOTTOM CENTER: Context Interaction Prompt + Vehicle Speedometer + Controls Hint */}
      <div className="pointer-events-none fixed bottom-4 inset-x-0 z-20 flex flex-col items-center gap-2 px-4">
        {promptLabel && !dialogue && !activePuzzle && !showArchiveInterior && (
          <button
            type="button"
            onClick={() => interactTriggerRef.current()}
            className="pointer-events-auto px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg cursor-pointer"
          >
            {promptLabel}
          </button>
        )}

        {inVehicleType && (
          <div className="bg-slate-950/75 border border-sky-400/35 rounded-xl px-4 py-1.5 flex items-center gap-3 text-slate-100 text-xs font-mono-tabular">
            <span className="text-sky-400 font-bold">{t(lang, `veh_${inVehicleType}`)}</span>
            <span className="text-slate-600">|</span>
            <span className="text-base font-extrabold text-amber-400">
              {speedKmh} {t(lang, 'hudSpeedUnit')}
            </span>
          </div>
        )}

        <div className="hidden lg:block bg-slate-950/75 border border-white/10 rounded-lg px-3.5 py-1 text-[11px] text-slate-300">
          {inVehicleType ? t(lang, 'hudDriveHint') : t(lang, 'hudCameraHint')}
        </div>
      </div>

      {/* MOBILE / TOUCH ON-SCREEN CONTROLS (Visible on touch/smaller viewports) */}
      <div className="lg:hidden pointer-events-none fixed bottom-4 inset-x-4 z-20 flex items-end justify-between">
        {/* Left Virtual Analog Thumbstick (Movement / Steering) */}
        <div
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            joyRef.current.active = true;
            handleJoystickMove(e);
          }}
          onPointerMove={handleJoystickMove}
          onPointerUp={() => {
            joyRef.current.active = false;
            joyRef.current.x = 0;
            joyRef.current.y = 0;
          }}
          onPointerCancel={() => {
            joyRef.current.active = false;
            joyRef.current.x = 0;
            joyRef.current.y = 0;
          }}
          className="pointer-events-auto w-24 h-24 rounded-full bg-slate-950/70 border-2 border-amber-400/50 flex items-center justify-center touch-none"
        >
          <div className="w-10 h-10 rounded-full bg-amber-400/80 shadow" />
        </div>

        {/* Right Context Action Buttons (Foot: Run/Jump/Interact, Vehicle/Moto: Brake/Gas/Exit) */}
        {inVehicleType ? (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => { joyRef.current.brake = true; }}
              onPointerUp={() => { joyRef.current.brake = false; }}
              onPointerCancel={() => { joyRef.current.brake = false; }}
              className="w-14 h-12 rounded-xl bg-rose-950/80 border border-rose-400/50 text-xs font-extrabold text-rose-200 active:bg-rose-500 active:text-white touch-none"
            >
              {t(lang, 'mobileBrake')}
            </button>
            <button
              type="button"
              onPointerDown={() => { joyRef.current.gas = true; }}
              onPointerUp={() => { joyRef.current.gas = false; }}
              onPointerCancel={() => { joyRef.current.gas = false; }}
              className="w-14 h-14 rounded-xl bg-emerald-600/85 border border-emerald-300/60 text-xs font-extrabold text-white active:bg-emerald-400 active:text-slate-950 touch-none shadow-lg"
            >
              {t(lang, 'mobileGas')}
            </button>
            <button
              type="button"
              onClick={() => interactTriggerRef.current()}
              className="w-12 h-12 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1 shadow-lg"
              aria-label="Exit Vehicle"
            >
              E
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => { joyRef.current.run = true; }}
              onPointerUp={() => { joyRef.current.run = false; }}
              onPointerCancel={() => { joyRef.current.run = false; }}
              className="w-12 h-12 rounded-xl bg-slate-950/75 border border-white/20 text-xs font-bold text-slate-100 active:bg-amber-500 active:text-slate-950 touch-none"
            >
              {t(lang, 'mobileRun')}
            </button>
            <button
              type="button"
              onPointerDown={() => { joyRef.current.jumpPressed = true; }}
              className="w-12 h-12 rounded-xl bg-slate-950/75 border border-white/20 text-slate-100 flex items-center justify-center active:bg-sky-500 touch-none"
              aria-label="Jump"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => interactTriggerRef.current()}
              className="w-14 h-12 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1 shadow-lg"
            >
              <Hand className="w-4 h-4" />E
            </button>
          </div>
        )}
      </div>

      {/* NPC DIALOGUE MODAL */}
      {dialogue && (
        <DialogueModal
          lang={lang}
          npcName={dialogue.name}
          npcRole={dialogue.role}
          text={dialogue.text}
          onContinue={dialogue.onDone}
        />
      )}

      {/* BUILDING INTERIOR MODAL (Mission 8 Downtown Archive) */}
      {showArchiveInterior && (
        <BuildingInteriorModal
          lang={lang}
          onExit={() => {
            setShowArchiveInterior(false);
            advanceStage();
          }}
        />
      )}

      {/* INTERACTIVE PUZZLE MODAL (Missions 6, 8, 11, 12) */}
      {activePuzzle && (
        <PuzzleModal
          lang={lang}
          kind={activePuzzle.kind}
          expectedCode={activePuzzle.code}
          onSolved={() => {
            const solvedKind = activePuzzle.kind;
            setActivePuzzle(null);
            if (solvedKind === 'circuit') {
              setPowerRestored(true);
            }
            advanceStage();
          }}
          onClose={() => setActivePuzzle(null)}
        />
      )}

      {/* VEHICLE GARAGE SUMMONER MODAL */}
      {showGarage && (
        <GarageModal
          lang={lang}
          onSummon={handleSummonVehicle}
          onClose={() => setShowGarage(false)}
        />
      )}

      {/* FULL INTERACTIVE CITY MAP MODAL (M Key) */}
      {showMap && (
        <CityMapModal
          save={save}
          lang={lang}
          activeMissionId={mission?.id ?? null}
          playerX={miniTelemetry.px}
          playerZ={miniTelemetry.pz}
          playerYaw={miniTelemetry.pyaw}
          checkpointX={miniTelemetry.tx}
          checkpointZ={miniTelemetry.tz}
          finalDestX={miniTelemetry.finalX}
          finalDestZ={miniTelemetry.finalZ}
          routePoints={miniTelemetry.routePoints}
          vehicles={miniTelemetry.vehicles}
          onSelectMission={(m) => {
            setShowMap(false);
            callbacksRef.current.onStartMissionFromWorld(m);
          }}
          onSetCustomWaypoint={(wx, wz, label) => {
            simRef.current.customWaypoint = { x: wx, z: wz, label };
            setShowMap(false);
            showToast(label ? `GPS → ${label}` : `GPS → (${Math.round(wx)}, ${Math.round(wz)})`);
          }}
          onClose={() => setShowMap(false)}
        />
      )}

      {/* PAUSE MENU OVERLAY */}
      {paused && (
        <div className="fixed inset-0 bg-slate-950/88 flex items-center justify-center p-4 z-40">
          <div className="w-full max-w-sm bg-slate-900 border border-amber-500/35 rounded-2xl p-6 shadow-2xl space-y-4 text-slate-100">
            <div className="text-center space-y-1">
              <h2 className="text-2xl font-bold">{t(lang, 'pausedTitle')}</h2>
              <p className="text-xs text-slate-400">
                {mission
                  ? `${t(lang, 'hudMission')} ${mission.id} · ${t(lang, mission.nameKey)}`
                  : t(lang, 'hudFreeRoam')}
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setPaused(false);
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
              >
                <Play className="w-4 h-4" />
                {t(lang, 'resumeBtn')}
              </button>

              {mission && (
                <button
                  type="button"
                  disabled={!canRestart}
                  onClick={() => {
                    soundEngine.playClick();
                    setPaused(false);
                    onRestartRequested();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm disabled:opacity-45 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t(lang, 'restartBtn')}
                </button>
              )}

              {mission && isFirstClearPending && mission.id >= 2 && (
                <p className="text-xs text-center text-amber-400">
                  {t(lang, 'restartCostNote')}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenSettings();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer"
              >
                <SettingsIcon className="w-4 h-4" />
                {t(lang, 'settingsBtn')}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onReturnToMissions();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                {t(lang, 'returnToMissionsBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
