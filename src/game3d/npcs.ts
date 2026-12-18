import * as THREE from 'three';
import {
  animateHumanoidRig,
  createHumanoidRig,
  HairStyle,
  HumanoidRig,
} from './characterModel';

export type PedBehavior = 'walk' | 'crosswalk' | 'talk' | 'wait' | 'sit';

export interface AmbientPedestrian {
  rig: HumanoidRig;
  behavior: PedBehavior;
  x: number;
  z: number;
  baseYaw: number;
  minCoord: number;
  maxCoord: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  speed: number;
}

export interface StoryNpcHandle {
  rig: HumanoidRig;
  name: string;
  marker: THREE.Mesh;
  x: number;
  z: number;
  speaking: boolean;
}

const SKIN_TONES = [0xf2c6a0, 0xe0a982, 0xc68652, 0x8d5524, 0xd49a6a, 0xebb894];
const HAIR_COLORS = [0x1c1512, 0x3b2618, 0x5c3a21, 0x8a5a32, 0x111827, 0x6b7280];
const HAIR_STYLES: HairStyle[] = ['sidepart', 'fade', 'wavy', 'bob', 'bun'];
const WARDROBE = [
  { jacket: 0x1e3a5f, shirt: 0xf8fafc, pants: 0x1e293b, scarf: 0x94a3b8, shoe: 0x111827 },
  { jacket: 0x9f1239, shirt: 0xf1f5f9, pants: 0x334155, scarf: 0xfde68a, shoe: 0x1e293b },
  { jacket: 0x065f46, shirt: 0xe2e8f0, pants: 0x1f2937, scarf: 0xd1fae5, shoe: 0x292524 },
  { jacket: 0x475569, shirt: 0xf8fafc, pants: 0x0f172a, scarf: 0x38bdf8, shoe: 0x111827 },
  { jacket: 0x92400e, shirt: 0xfef3c7, pants: 0x1e293b, scarf: 0x78350f, shoe: 0x3f2e21 },
  { jacket: 0x312e81, shirt: 0xf1f5f9, pants: 0x374151, scarf: 0xc7d2fe, shoe: 0x18181b },
  { jacket: 0x27272a, shirt: 0xe2e8f0, pants: 0x1e3a8a, scarf: 0xf59e0b, shoe: 0x0f172a },
  { jacket: 0x7c2d12, shirt: 0xf8fafc, pants: 0x292524, scarf: 0xfdba74, shoe: 0x1c1917 },
];

function createVariedHuman(idx: number, scale = 1): HumanoidRig {
  const w = WARDROBE[idx % WARDROBE.length];
  const rig = createHumanoidRig({
    jacketColor: w.jacket,
    shirtColor: w.shirt,
    pantsColor: w.pants,
    trimColor: 0x94a3b8,
    scarfColor: w.scarf,
    shoeColor: w.shoe,
    skinTone: SKIN_TONES[idx % SKIN_TONES.length],
    hairColor: HAIR_COLORS[(idx * 3) % HAIR_COLORS.length],
    hairStyle: HAIR_STYLES[idx % HAIR_STYLES.length],
    scale: scale * (0.95 + (idx % 4) * 0.03),
  });
  rig.phase = idx * 1.37;
  return rig;
}

export function createAmbientPedestrians(scene: THREE.Scene): AmbientPedestrian[] {
  const list: AmbientPedestrian[] = [];
  let idx = 0;

  // 1. Sidewalk Walkers across Downtown, Shopping Arcade, Park & Residential Districts
  const sidewalkRoutes: Array<{ axis: 'x' | 'z'; fixed: number; min: number; max: number }> = [
    { axis: 'z', fixed: 8.5, min: 26, max: 62 },
    { axis: 'z', fixed: -8.5, min: -62, max: -26 },
    { axis: 'x', fixed: 8.5, min: 26, max: 62 },
    { axis: 'x', fixed: -8.5, min: -62, max: -26 },
    { axis: 'z', fixed: 78.5, min: -58, max: 58 },
    { axis: 'z', fixed: -78.5, min: -58, max: 58 },
    { axis: 'x', fixed: 78.5, min: -58, max: 58 },
    { axis: 'x', fixed: -78.5, min: -58, max: 58 },
    { axis: 'z', fixed: 102, min: 14, max: 58 }, // Shopping street sidewalk walkers
    { axis: 'x', fixed: 92, min: -56, max: -14 },
    { axis: 'z', fixed: -92, min: -56, max: -14 },
    { axis: 'x', fixed: 105, min: -56, max: -16 }, // Central Park stroll
  ];

  sidewalkRoutes.forEach((r, rIdx) => {
    const rig = createVariedHuman(idx++);
    const startCoord = (r.min + r.max) * 0.5 + ((rIdx % 3) - 1) * 9;
    const x = r.axis === 'x' ? startCoord : r.fixed;
    const z = r.axis === 'z' ? startCoord : r.fixed;
    rig.root.position.set(x, 0, z);
    scene.add(rig.root);

    list.push({
      rig,
      behavior: 'walk',
      x,
      z,
      baseYaw: 0,
      minCoord: r.min,
      maxCoord: r.max,
      axis: r.axis,
      dir: rIdx % 2 === 0 ? 1 : -1,
      speed: 1.7 + (rIdx % 3) * 0.3,
    });
  });

  // 2. Crosswalk Pedestrians crossing intersections
  const crosswalks: Array<{ axis: 'x' | 'z'; fixed: number; min: number; max: number }> = [
    { axis: 'x', fixed: 9, min: 61, max: 79 },
    { axis: 'x', fixed: -9, min: -79, max: -61 },
    { axis: 'z', fixed: 79, min: -9, max: 9 },
  ];
  crosswalks.forEach((cw, cIdx) => {
    const rig = createVariedHuman(idx++);
    const start = (cw.min + cw.max) * 0.5;
    const x = cw.axis === 'x' ? start : cw.fixed;
    const z = cw.axis === 'z' ? start : cw.fixed;
    rig.root.position.set(x, 0, z);
    scene.add(rig.root);
    list.push({
      rig,
      behavior: 'crosswalk',
      x,
      z,
      baseYaw: 0,
      minCoord: cw.min,
      maxCoord: cw.max,
      axis: cw.axis,
      dir: cIdx % 2 === 0 ? 1 : -1,
      speed: 1.55,
    });
  });

  // 3. Conversing Pairs near Shops, Café Tables & Downtown Plazas
  const talkPairs: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    { x1: 108.5, z1: 21, x2: 109.7, z2: 21.8 },
    { x1: 108.2, z1: 37.5, x2: 109.4, z2: 36.7 },
    { x1: -24, z1: -29, x2: -22.7, z2: -29.5 },
  ];
  talkPairs.forEach((tp) => {
    const yaw12 = Math.atan2(tp.x2 - tp.x1, tp.z2 - tp.z1);
    const yaw21 = yaw12 + Math.PI;
    const rigA = createVariedHuman(idx++);
    rigA.root.position.set(tp.x1, 0, tp.z1);
    rigA.root.rotation.y = yaw12;
    scene.add(rigA.root);
    list.push({
      rig: rigA,
      behavior: 'talk',
      x: tp.x1,
      z: tp.z1,
      baseYaw: yaw12,
      minCoord: 0,
      maxCoord: 0,
      axis: 'x',
      dir: 1,
      speed: 0,
    });

    const rigB = createVariedHuman(idx++);
    rigB.root.position.set(tp.x2, 0, tp.z2);
    rigB.root.rotation.y = yaw21;
    scene.add(rigB.root);
    list.push({
      rig: rigB,
      behavior: 'talk',
      x: tp.x2,
      z: tp.z2,
      baseYaw: yaw21,
      minCoord: 0,
      maxCoord: 0,
      axis: 'x',
      dir: 1,
      speed: 0,
    });
  });

  // 4. Pedestrians Waiting near Street Corners & Bus Stops
  const waitingSpots: Array<{ x: number; z: number; yaw: number }> = [
    { x: 11.5, z: -48, yaw: -Math.PI / 2 },
    { x: -10.5, z: 24, yaw: Math.PI / 2 },
    { x: 61, z: -12, yaw: 0 },
  ];
  waitingSpots.forEach((ws) => {
    const rig = createVariedHuman(idx++);
    rig.root.position.set(ws.x, 0, ws.z);
    rig.root.rotation.y = ws.yaw;
    scene.add(rig.root);
    list.push({
      rig,
      behavior: 'wait',
      x: ws.x,
      z: ws.z,
      baseYaw: ws.yaw,
      minCoord: 0,
      maxCoord: 0,
      axis: 'x',
      dir: 1,
      speed: 0,
    });
  });

  // 5. People Sitting Naturally on Park & Shopping Street Benches
  const sittingSpots: Array<{ x: number; z: number; yaw: number }> = [
    { x: -25, z: 98, yaw: 0.3 },
    { x: -45, z: 98, yaw: -0.3 },
    { x: 96, z: 24, yaw: Math.PI / 2 },
    { x: 96, z: 46, yaw: Math.PI / 2 },
  ];
  sittingSpots.forEach((ss) => {
    const rig = createVariedHuman(idx++);
    rig.root.position.set(ss.x, 0, ss.z);
    rig.root.rotation.y = ss.yaw;
    scene.add(rig.root);
    list.push({
      rig,
      behavior: 'sit',
      x: ss.x,
      z: ss.z,
      baseYaw: ss.yaw,
      minCoord: 0,
      maxCoord: 0,
      axis: 'x',
      dir: 1,
      speed: 0,
    });
  });

  return list;
}

export function updateAmbientPedestrians(
  peds: AmbientPedestrian[],
  dt: number,
  elapsed: number,
  playerX = 9999,
  playerZ = 9999,
  playerSpeed = 0
): void {
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    const dxP = playerX - p.x;
    const dzP = playerZ - p.z;
    const distP = Math.hypot(dxP, dzP);

    if (p.behavior === 'sit') {
      p.rig.root.rotation.y = p.baseYaw;
      animateHumanoidRig(p.rig, 'sit', dt, elapsed);
      continue;
    }

    if (p.behavior === 'talk') {
      // Subtle conversational gestures, or glance briefly if player stands right next to them
      if (distP < 3.4) {
        const toPlayerYaw = Math.atan2(dxP, dzP);
        p.rig.root.rotation.y = THREE.MathUtils.lerp(p.rig.root.rotation.y, toPlayerYaw, Math.min(1, dt * 4));
        animateHumanoidRig(p.rig, 'idle', dt, elapsed);
      } else {
        p.rig.root.rotation.y = p.baseYaw;
        animateHumanoidRig(p.rig, i % 2 === 0 ? 'interact' : 'idle', dt, elapsed + i);
      }
      continue;
    }

    if (p.behavior === 'wait') {
      if (distP < 4.0) {
        const toPlayerYaw = Math.atan2(dxP, dzP);
        p.rig.root.rotation.y = THREE.MathUtils.lerp(p.rig.root.rotation.y, toPlayerYaw, Math.min(1, dt * 5));
      } else {
        p.rig.root.rotation.y = p.baseYaw + Math.sin(elapsed * 0.6 + i) * 0.25;
      }
      animateHumanoidRig(p.rig, 'idle', dt, elapsed);
      continue;
    }

    // Walking & Crosswalk Pedestrians: pause/glance cautiously if player/vehicle is right in front!
    if (distP < (playerSpeed > 4 ? 5.5 : 2.3)) {
      const lookYaw = Math.atan2(dxP, dzP);
      p.rig.root.rotation.y = THREE.MathUtils.lerp(p.rig.root.rotation.y, lookYaw, Math.min(1, dt * 8));
      animateHumanoidRig(p.rig, 'idle', dt, elapsed);
      continue;
    }

    if (p.axis === 'x') {
      p.x += p.dir * p.speed * dt;
      if (p.x > p.maxCoord) {
        p.x = p.maxCoord;
        p.dir = -1;
      }
      if (p.x < p.minCoord) {
        p.x = p.minCoord;
        p.dir = 1;
      }
      p.rig.root.rotation.y = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      p.z += p.dir * p.speed * dt;
      if (p.z > p.maxCoord) {
        p.z = p.maxCoord;
        p.dir = -1;
      }
      if (p.z < p.minCoord) {
        p.z = p.minCoord;
        p.dir = 1;
      }
      p.rig.root.rotation.y = p.dir === 1 ? 0 : Math.PI;
    }
    p.rig.root.position.set(p.x, 0, p.z);
    animateHumanoidRig(p.rig, 'walk', dt, elapsed);
  }
}

export function createStoryNpc(
  scene: THREE.Scene,
  name: string,
  x: number,
  z: number,
  colorHex: string
): StoryNpcHandle {
  const hash = name.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const rig = createHumanoidRig({
    jacketColor: colorHex,
    shirtColor: 0xf8fafc,
    pantsColor: 0x1e293b,
    trimColor: 0xfbbf24,
    scarfColor: 0xf8fafc,
    skinTone: SKIN_TONES[hash % SKIN_TONES.length],
    hairColor: HAIR_COLORS[hash % HAIR_COLORS.length],
    hairStyle: HAIR_STYLES[hash % HAIR_STYLES.length],
    hasBackpack: false,
    scale: 1.03,
  });
  rig.root.position.set(x, 0, z);
  scene.add(rig.root);

  const markerGeo = new THREE.OctahedronGeometry(0.36, 0);
  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const marker = new THREE.Mesh(markerGeo, markerMat);
  marker.position.set(x, 2.55, z);
  scene.add(marker);

  return { rig, name, marker, x, z, speaking: false };
}
