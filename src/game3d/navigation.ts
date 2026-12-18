import { MissionDef } from '../types/game';

export type LocationCategory =
  | 'landmark'
  | 'civic'
  | 'shopping'
  | 'park'
  | 'industrial'
  | 'garage'
  | 'fuel'
  | 'harbor'
  | 'residential';

export interface CityLocation {
  id: string;
  nameKey: string;
  category: LocationCategory;
  x: number;
  z: number;
}

export interface OptionalActivityDef {
  id: string;
  kind: 'landmark' | 'relic' | 'task';
  titleKey: string;
  descKey: string;
  x: number;
  z: number;
  deliveryX?: number;
  deliveryZ?: number;
  deliveryLabelKey?: string;
  goldReward: number;
  radius: number;
}

export interface RoamingCityNpcDef {
  id: string;
  name: string;
  roleKey: string;
  x: number;
  z: number;
  color: string;
  dialogueKey: string;
  bonusGold?: number;
}

export const CITY_ROAD_COORDS = [-188, -140, -70, 0, 70, 140, 188];

export const CITY_LOCATIONS: CityLocation[] = [
  { id: 'loc_clock_tower', nameKey: 'lm_clock_tower', category: 'landmark', x: 0, z: 0 },
  { id: 'loc_city_hall', nameKey: 'loc_city_hall', category: 'civic', x: -38, z: -26 },
  { id: 'loc_archive', nameKey: 'loc_archive', category: 'civic', x: -38, z: 32 },
  { id: 'loc_clinic', nameKey: 'loc_clinic', category: 'civic', x: 40, z: 30 },
  { id: 'loc_central_garage', nameKey: 'loc_central_garage', category: 'garage', x: 24, z: -32 },
  { id: 'loc_east_garage', nameKey: 'loc_east_garage', category: 'garage', x: 106, z: -98 },
  { id: 'loc_sky_spire', nameKey: 'lm_sky_spire', category: 'landmark', x: 105, z: -42 },
  { id: 'loc_shopping', nameKey: 'loc_shopping', category: 'shopping', x: 105, z: 34 },
  { id: 'loc_park', nameKey: 'lm_park_fountain', category: 'park', x: -35, z: 105 },
  { id: 'loc_oakwood', nameKey: 'loc_oakwood', category: 'residential', x: -105, z: -40 },
  { id: 'loc_substation', nameKey: 'loc_substation', category: 'industrial', x: 105, z: 105 },
  { id: 'loc_cargo_yard', nameKey: 'loc_cargo_yard', category: 'industrial', x: 35, z: 105 },
  { id: 'loc_west_fuel', nameKey: 'loc_west_fuel', category: 'fuel', x: -105, z: 34 },
  { id: 'loc_east_fuel', nameKey: 'loc_east_fuel', category: 'fuel', x: 105, z: -112 },
  { id: 'loc_harbor', nameKey: 'lm_harbor_arch', category: 'harbor', x: -164, z: 164 },
  { id: 'loc_citadel', nameKey: 'loc_citadel', category: 'landmark', x: 164, z: 0 },
];

export const OPTIONAL_ACTIVITIES: OptionalActivityDef[] = [
  {
    id: 'act_harbor_pier',
    kind: 'landmark',
    titleKey: 'act_harbor_pier_title',
    descKey: 'act_harbor_pier_desc',
    x: -164,
    z: 176,
    goldReward: 25,
    radius: 5.5,
  },
  {
    id: 'act_park_gazebo',
    kind: 'landmark',
    titleKey: 'act_park_gazebo_title',
    descKey: 'act_park_gazebo_desc',
    x: -54,
    z: 122,
    goldReward: 20,
    radius: 5.5,
  },
  {
    id: 'act_sky_terrace',
    kind: 'landmark',
    titleKey: 'act_sky_terrace_title',
    descKey: 'act_sky_terrace_desc',
    x: 122,
    z: -42,
    goldReward: 25,
    radius: 5.5,
  },
  {
    id: 'act_relic_cargo',
    kind: 'relic',
    titleKey: 'act_relic_cargo_title',
    descKey: 'act_relic_cargo_desc',
    x: 52,
    z: 124,
    goldReward: 20,
    radius: 3.5,
  },
  {
    id: 'act_relic_oakwood',
    kind: 'relic',
    titleKey: 'act_relic_oakwood_title',
    descKey: 'act_relic_oakwood_desc',
    x: -124,
    z: -120,
    goldReward: 20,
    radius: 3.5,
  },
  {
    id: 'act_relic_citadel',
    kind: 'relic',
    titleKey: 'act_relic_citadel_title',
    descKey: 'act_relic_citadel_desc',
    x: 172,
    z: -18,
    goldReward: 30,
    radius: 3.5,
  },
  {
    id: 'act_task_mechanic',
    kind: 'task',
    titleKey: 'act_task_mechanic_title',
    descKey: 'act_task_mechanic_desc',
    x: 18,
    z: -24,
    deliveryX: -94,
    deliveryZ: 34,
    deliveryLabelKey: 'loc_west_fuel',
    goldReward: 35,
    radius: 4.5,
  },
  {
    id: 'act_task_coffee',
    kind: 'task',
    titleKey: 'act_task_coffee_title',
    descKey: 'act_task_coffee_desc',
    x: 92,
    z: 24,
    deliveryX: -32,
    deliveryZ: -24,
    deliveryLabelKey: 'loc_city_hall',
    goldReward: 30,
    radius: 4.5,
  },
];

export const FREE_ROAM_NPCS: RoamingCityNpcDef[] = [
  {
    id: 'city_guide_elena',
    name: 'Guide Elena',
    roleKey: 'npc_role_guide',
    x: 12,
    z: 12,
    color: '#f59e0b',
    dialogueKey: 'npc_free_guide',
  },
  {
    id: 'city_mechanic_leo',
    name: 'Mechanic Leo',
    roleKey: 'npc_role_mechanic',
    x: 18,
    z: -24,
    color: '#38bdf8',
    dialogueKey: 'npc_free_mechanic',
  },
  {
    id: 'city_shop_maya',
    name: 'Shopkeeper Maya',
    roleKey: 'npc_role_shopkeeper',
    x: 96,
    z: 28,
    color: '#ec4899',
    dialogueKey: 'npc_free_shopkeeper',
  },
  {
    id: 'city_park_ben',
    name: 'Park Visitor Ben',
    roleKey: 'npc_role_park',
    x: -24,
    z: 96,
    color: '#10b981',
    dialogueKey: 'npc_free_park',
  },
  {
    id: 'city_harbor_sara',
    name: 'Captain Sara',
    roleKey: 'npc_role_harbor',
    x: -156,
    z: 158,
    color: '#06b6d4',
    dialogueKey: 'npc_free_harbor',
  },
];

export interface GpsPoint {
  x: number;
  z: number;
}

export interface GpsRouteResult {
  points: GpsPoint[];
  distanceMeters: number;
  nextTurnPoint: GpsPoint;
  nextStreetName: string;
}

// Graph node list: 7x7 road grid, with (0,0) replaced by 4 roundabout ring nodes so routes curve cleanly around the Clock Tower
interface NavNode {
  id: number;
  x: number;
  z: number;
  edges: Array<{ to: number; cost: number }>;
}

const NAV_NODES: NavNode[] = [];
const GRID_MAP = new Map<string, number>();

function buildRoadGraph() {
  if (NAV_NODES.length > 0) return;

  const key = (gx: number, gz: number) => `${gx}_${gz}`;

  for (const gx of CITY_ROAD_COORDS) {
    for (const gz of CITY_ROAD_COORDS) {
      if (gx === 0 && gz === 0) continue; // Replaced by roundabout ring
      const id = NAV_NODES.length;
      NAV_NODES.push({ id, x: gx, z: gz, edges: [] });
      GRID_MAP.set(key(gx, gz), id);
    }
  }

  // Roundabout 4 cardinal ring nodes around (0,0) at radius 20
  const rbN = NAV_NODES.length;
  NAV_NODES.push({ id: rbN, x: 0, z: -20, edges: [] });
  const rbS = NAV_NODES.length;
  NAV_NODES.push({ id: rbS, x: 0, z: 20, edges: [] });
  const rbW = NAV_NODES.length;
  NAV_NODES.push({ id: rbW, x: -20, z: 0, edges: [] });
  const rbE = NAV_NODES.length;
  NAV_NODES.push({ id: rbE, x: 20, z: 0, edges: [] });

  const link = (a: number, b: number) => {
    const na = NAV_NODES[a];
    const nb = NAV_NODES[b];
    const cost = Math.hypot(na.x - nb.x, na.z - nb.z);
    na.edges.push({ to: b, cost });
    nb.edges.push({ to: a, cost });
  };

  // Connect roundabout ring
  link(rbN, rbE);
  link(rbE, rbS);
  link(rbS, rbW);
  link(rbW, rbN);

  // Connect road grid lines
  for (let xi = 0; xi < CITY_ROAD_COORDS.length; xi++) {
    for (let zi = 0; zi < CITY_ROAD_COORDS.length; zi++) {
      const gx = CITY_ROAD_COORDS[xi];
      const gz = CITY_ROAD_COORDS[zi];
      if (gx === 0 && gz === 0) continue;
      const cur = GRID_MAP.get(key(gx, gz))!;

      // Connect East
      if (xi + 1 < CITY_ROAD_COORDS.length) {
        const nx = CITY_ROAD_COORDS[xi + 1];
        if (nx === 0 && gz === 0) {
          link(cur, rbW);
        } else {
          link(cur, GRID_MAP.get(key(nx, gz))!);
        }
      }
      // Connect South
      if (zi + 1 < CITY_ROAD_COORDS.length) {
        const nz = CITY_ROAD_COORDS[zi + 1];
        if (gx === 0 && nz === 0) {
          link(cur, rbN);
        } else {
          link(cur, GRID_MAP.get(key(gx, nz))!);
        }
      }
    }
  }

  // Connect East/South spokes out of roundabout
  link(rbE, GRID_MAP.get(key(70, 0))!);
  link(rbS, GRID_MAP.get(key(0, 70))!);
}

function findNearestNavNode(x: number, z: number): number {
  buildRoadGraph();
  let bestId = 0;
  let bestDist = Infinity;
  for (let i = 0; i < NAV_NODES.length; i++) {
    const d = Math.hypot(x - NAV_NODES[i].x, z - NAV_NODES[i].z);
    if (d < bestDist) {
      bestDist = d;
      bestId = i;
    }
  }
  return bestId;
}

// Snap point onto closest road centerline so route looks clean & street-faithful
function snapToNearestRoad(x: number, z: number): GpsPoint {
  let bestX = x;
  let bestZ = z;
  let bestDist = Infinity;

  for (const r of CITY_ROAD_COORDS) {
    // Vertical road x = r
    const dVert = Math.abs(x - r);
    if (dVert < bestDist) {
      bestDist = dVert;
      bestX = r;
      bestZ = Math.max(-188, Math.min(188, z));
    }
    // Horizontal road z = r
    const dHoriz = Math.abs(z - r);
    if (dHoriz < bestDist) {
      bestDist = dHoriz;
      bestX = Math.max(-188, Math.min(188, x));
      bestZ = r;
    }
  }

  // Keep snapped point outside Clock Tower core
  if (Math.hypot(bestX, bestZ) < 18) {
    if (Math.abs(bestX) >= Math.abs(bestZ)) {
      bestX = bestX >= 0 ? 20 : -20;
      bestZ = 0;
    } else {
      bestX = 0;
      bestZ = bestZ >= 0 ? 20 : -20;
    }
  }

  return { x: bestX, z: bestZ };
}

export function getStreetLabel(x: number, z: number): string {
  // Check if near any named City Location first
  for (const loc of CITY_LOCATIONS) {
    if (Math.hypot(x - loc.x, z - loc.z) < 22) {
      return loc.id;
    }
  }
  if (Math.abs(x) >= 176 || Math.abs(z) >= 176) return 'street_ring_road';
  if (Math.abs(x) < 14 && Math.abs(z) < 14) return 'lm_clock_tower';
  if (x > 55 && z > 55) return 'district_industrial';
  if (x < -55 && z < -20) return 'district_residential';
  if (x > 55 && z < 60 && z > -60) return 'district_shopping';
  if (x < -15 && x > -75 && z > 65) return 'district_park';
  if (x < -120 && z > 120) return 'district_harbor';
  return 'street_central_ave';
}

export function computeGpsRoute(
  startX: number,
  startZ: number,
  endX: number,
  endZ: number
): GpsRouteResult {
  buildRoadGraph();

  const directDist = Math.hypot(endX - startX, endZ - startZ);
  if (directDist < 38) {
    return {
      points: [
        { x: startX, z: startZ },
        { x: endX, z: endZ },
      ],
      distanceMeters: Math.round(directDist),
      nextTurnPoint: { x: endX, z: endZ },
      nextStreetName: getStreetLabel(endX, endZ),
    };
  }

  const startEntry = snapToNearestRoad(startX, startZ);
  const endEntry = snapToNearestRoad(endX, endZ);

  const startNode = findNearestNavNode(startEntry.x, startEntry.z);
  const endNode = findNearestNavNode(endEntry.x, endEntry.z);

  const n = NAV_NODES.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);

  dist[startNode] = 0;

  for (let step = 0; step < n; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endNode) break;
    visited[u] = 1;

    const edges = NAV_NODES[u].edges;
    for (let e = 0; e < edges.length; e++) {
      const { to, cost } = edges[e];
      if (!visited[to] && dist[u] + cost < dist[to]) {
        dist[to] = dist[u] + cost;
        prev[to] = u;
      }
    }
  }

  const nodeChain: GpsPoint[] = [];
  let cur = endNode;
  while (cur !== -1) {
    nodeChain.push({ x: NAV_NODES[cur].x, z: NAV_NODES[cur].z });
    cur = prev[cur];
  }
  nodeChain.reverse();

  // Assemble clean route polyline without backward backtracking spikes
  const rawPoints: GpsPoint[] = [{ x: startX, z: startZ }];
  if (Math.hypot(startEntry.x - startX, startEntry.z - startZ) > 3) {
    rawPoints.push(startEntry);
  }
  for (const pt of nodeChain) {
    const last = rawPoints[rawPoints.length - 1];
    if (Math.hypot(pt.x - last.x, pt.z - last.z) > 4) {
      rawPoints.push(pt);
    }
  }
  // Drop intermediate node if it makes a trivial hairpin right next to start or end
  if (rawPoints.length >= 3) {
    const p0 = rawPoints[0];
    const p1 = rawPoints[1];
    const p2 = rawPoints[2];
    if (Math.hypot(p2.x - p0.x, p2.z - p0.z) < Math.hypot(p2.x - p1.x, p2.z - p1.z)) {
      rawPoints.splice(1, 1);
    }
  }
  if (Math.hypot(endEntry.x - endX, endEntry.z - endZ) > 3) {
    rawPoints.push(endEntry);
  }
  rawPoints.push({ x: endX, z: endZ });

  // Deduplicate super-close points
  const points: GpsPoint[] = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length; i++) {
    const prevPt = points[points.length - 1];
    if (Math.hypot(rawPoints[i].x - prevPt.x, rawPoints[i].z - prevPt.z) > 2.5 || i === rawPoints.length - 1) {
      points.push(rawPoints[i]);
    }
  }

  let totalMeters = 0;
  for (let i = 1; i < points.length; i++) {
    totalMeters += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }

  const nextTurnPoint = points.length > 1 ? points[1] : points[0];
  return {
    points,
    distanceMeters: Math.round(totalMeters),
    nextTurnPoint,
    nextStreetName: getStreetLabel(nextTurnPoint.x, nextTurnPoint.z),
  };
}

export function estimateMissionDistance(mission: MissionDef): number {
  let total = 0;
  let cx = mission.startPos.x;
  let cz = mission.startPos.z;
  for (const st of mission.stages) {
    if (st.targets && st.targets.length > 0) {
      for (const tg of st.targets) {
        total += computeGpsRoute(cx, cz, tg.x, tg.z).distanceMeters;
        cx = tg.x;
        cz = tg.z;
      }
    } else {
      total += computeGpsRoute(cx, cz, st.x, st.z).distanceMeters;
      cx = st.x;
      cz = st.z;
    }
  }
  return Math.max(40, Math.round(total));
}
