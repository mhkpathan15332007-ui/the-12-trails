import * as THREE from 'three';
import { WeatherMode } from '../types/game';
import { CityTexturePack } from './materials';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface WorldCoin {
  id: string;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface TrafficSignalPhase {
  nsGreen: boolean;
  nsAmber: boolean;
  ewGreen: boolean;
  ewAmber: boolean;
}

export function getTrafficSignalPhase(elapsed: number): TrafficSignalPhase {
  const phase = elapsed % 12;
  if (phase < 4.8) {
    return { nsGreen: true, nsAmber: false, ewGreen: false, ewAmber: false };
  }
  if (phase < 6.0) {
    return { nsGreen: false, nsAmber: true, ewGreen: false, ewAmber: false };
  }
  if (phase < 10.8) {
    return { nsGreen: false, nsAmber: false, ewGreen: true, ewAmber: false };
  }
  return { nsGreen: false, nsAmber: false, ewGreen: false, ewAmber: true };
}

export interface CityWorldHandle {
  group: THREE.Group;
  colliders: BoxCollider[];
  coins: WorldCoin[];
  lampBulbMat: THREE.MeshStandardMaterial;
  skyscraperWindowMat: THREE.MeshPhysicalMaterial;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rainPoints: THREE.Points;
  updateEnvironment: (
    dt: number,
    elapsed: number,
    weather: WeatherMode,
    timeOfDay: number,
    playerX: number,
    playerZ: number,
    powerRestored: boolean
  ) => void;
  dispose: () => void;
}

export const ROAD_LINES = [-140, -70, 0, 70, 140];
export const RING_COORD = 188;
export const CITY_LIMIT = 208;

const _skyColor = new THREE.Color();
const _zenithColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();

export function resolveCircleBoxCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: BoxCollider[],
  entityY = 0
): { x: number; z: number; collided: boolean } {
  let rx = x;
  let rz = z;
  let collided = false;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (entityY > b.maxY - 0.15) continue;
    const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      collided = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        const toLeft = Math.abs(rx - b.minX);
        const toRight = Math.abs(b.maxX - rx);
        const toTop = Math.abs(rz - b.minZ);
        const toBottom = Math.abs(b.maxZ - rz);
        const m = Math.min(toLeft, toRight, toTop, toBottom);
        if (m === toLeft) rx = b.minX - radius;
        else if (m === toRight) rx = b.maxX + radius;
        else if (m === toTop) rz = b.minZ - radius;
        else rz = b.maxZ + radius;
      }
    }
  }

  if (rx < -CITY_LIMIT) {
    rx = -CITY_LIMIT;
    collided = true;
  }
  if (rx > CITY_LIMIT) {
    rx = CITY_LIMIT;
    collided = true;
  }
  if (rz < -CITY_LIMIT) {
    rz = -CITY_LIMIT;
    collided = true;
  }
  if (rz > CITY_LIMIT) {
    rz = CITY_LIMIT;
    collided = true;
  }

  return { x: rx, z: rz, collided };
}

export function createCityWorld(
  scene: THREE.Scene,
  textures: CityTexturePack,
  isSoftwareGl: boolean
): CityWorldHandle {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // =========================================================================
  // 1. REALISTIC SKY DOME (SHADER GRADIENT + SUN DISC + NIGHT STARS) & CLOUDS
  // =========================================================================
  const skyUniforms = {
    uZenith: { value: new THREE.Color(0x2d6cb5) },
    uHorizon: { value: new THREE.Color(0xaed9f4) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
    uSunColor: { value: new THREE.Color(0xfff4d4) },
    uNight: { value: 0.0 },
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNight;
        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * (pow(sunDot, 14.0) * 0.28 + smoothstep(0.996, 0.9995, sunDot) * 1.4) * (1.0 - uNight * 0.85);
          if (uNight > 0.25 && h > 0.08) {
            float star = step(0.9965, hash(floor(dir * 260.0)));
            col += vec3(0.85, 0.92, 1.0) * star * uNight * smoothstep(0.08, 0.35, h);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(520, 24, 16)), skyMat);
  group.add(skyDome);

  // Soft 3D Volumetric-Style Cloud Clusters drifting overhead
  const cloudGroup = new THREE.Group();
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
    })
  );
  const puffGeo = trackGeo(new THREE.SphereGeometry(1, 10, 8));
  for (let c = 0; c < 18; c++) {
    const cluster = new THREE.Group();
    const angle = (c / 18) * Math.PI * 2;
    const radius = 90 + (c % 4) * 55;
    cluster.position.set(
      Math.cos(angle) * radius,
      105 + (c % 3) * 14,
      Math.sin(angle) * radius
    );
    const puffCount = 4 + (c % 3);
    for (let p = 0; p < puffCount; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      const sx = 9 + ((c + p) % 4) * 3.5;
      const sy = 4.2 + (p % 2) * 1.8;
      const sz = 7 + (p % 3) * 2.5;
      puff.scale.set(sx, sy, sz);
      puff.position.set((p - puffCount / 2) * 7.5, (p % 2) * 2.2, ((p * 3) % 5) - 2);
      cluster.add(puff);
    }
    cloudGroup.add(cluster);
  }
  group.add(cloudGroup);

  // =========================================================================
  // 2. THREE-POINT DAYLIGHT & SHADOW RIG
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0xc2e5ff, 0x3b483d, 0.85);
  hemiLight.position.set(0, 90, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
  sunLight.position.set(95, 135, 75);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 360;
    const d = 145;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.025;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  scene.fog = new THREE.FogExp2(0x9fd0f0, 0.0031);
  scene.background = new THREE.Color(0x9fd0f0);

  // =========================================================================
  // 3. GROUND, URBAN PAVERS, CURBS, HARBOR BAY & PERIMETER MOUNTAINS
  // =========================================================================
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.grassTex,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const groundMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(860, 860)), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  const citySlabMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalkTex,
      color: 0xb6bec7,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  textures.sidewalkTex.repeat.set(52, 52);
  const citySlab = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(426, 426)), citySlabMat);
  citySlab.rotation.x = -Math.PI / 2;
  citySlab.position.y = 0.02;
  citySlab.receiveShadow = true;
  group.add(citySlab);

  // Harbor Bay Ocean Water along SW perimeter
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.waterTex,
      color: 0x0f7490,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    })
  );
  const waterMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(380, 290)), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(-225, 0.04, 295);
  group.add(waterMesh);

  // Harbor Concrete Seawall Edge & Guard Railings
  const seawallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }));
  const seawall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(190, 0.7, 3.2)), seawallMat);
  seawall.position.set(-148, 0.35, 198);
  group.add(seawall);

  // Scenic Harbor Overpass Cable Bridge extending across the bay (x=-164, z=184..242)
  {
    const br = new THREE.Group();
    const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.78 }));
    const deckMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.roadTex, roughness: 0.78 }));
    const cableMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.8 }));

    const bridgeDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13, 0.8, 72)), deckMat);
    bridgeDeck.position.set(-164, 1.4, 212);
    bridgeDeck.receiveShadow = true;
    br.add(bridgeDeck);

    for (const sx of [-6.2, 6.2]) {
      const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 1.0, 72)), steelMat);
      rail.position.set(-164 + sx, 2.2, 212);
      br.add(rail);
    }

    // Twin suspension pylons + angled stay cables
    for (const pz of [196, 228]) {
      for (const sx of [-6.4, 6.4]) {
        const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 18, 1.1)), steelMat);
        pylon.position.set(-164 + sx, 9.5, pz);
        pylon.castShadow = true;
        br.add(pylon);
      }
      const crossBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.8, 1.0, 1.1)), steelMat);
      crossBeam.position.set(-164, 16.5, pz);
      br.add(crossBeam);
      for (let k = -2; k <= 2; k++) {
        if (k === 0) continue;
        const cable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 17, 6)), cableMat);
        cable.position.set(-164 - 6.3, 9.8, pz + k * 4.5);
        cable.rotation.x = k * 0.25;
        br.add(cable);
        const cableR = cable.clone();
        cableR.position.x = -164 + 6.3;
        br.add(cableR);
      }
    }
    group.add(br);
  }

  // Natural rolling perimeter mountains & coastal hills (multi-layered silhouettes)
  const hillMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b6342, roughness: 0.94 }));
  const ridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5c6e, roughness: 0.88 }));
  const hillGeo = trackGeo(new THREE.ConeGeometry(46, 36, 9));
  const ridgeGeo = trackGeo(new THREE.ConeGeometry(84, 78, 8));
  for (let i = 0; i < 32; i++) {
    const angle = (i / 32) * Math.PI * 2;
    const isHarborOpening = angle > Math.PI * 0.58 && angle < Math.PI * 0.92;
    if (isHarborOpening) continue;
    const dist = 262 + (i % 4) * 26;
    const hill = new THREE.Mesh(i % 2 === 0 ? hillGeo : ridgeGeo, i % 2 === 0 ? hillMat : ridgeMat);
    hill.position.set(Math.cos(angle) * dist, i % 2 === 0 ? 15 : 33, Math.sin(angle) * dist);
    hill.scale.set(1.15 + (i % 3) * 0.22, 0.82 + (i % 4) * 0.2, 1.15);
    hill.rotation.y = i * 0.72;
    group.add(hill);
  }

  // =========================================================================
  // 4. REALISTIC ROADS, LANE LINES, EDGE STRIPES, CROSSWALKS & PARKING BAYS
  // =========================================================================
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roadTex,
      roughness: 0.76,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const stripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const whiteLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.58,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const nsRoadGeo = trackGeo(new THREE.PlaneGeometry(14, 392));
  const ewRoadGeo = trackGeo(new THREE.PlaneGeometry(392, 14));
  const nsEdgeGeo = trackGeo(new THREE.PlaneGeometry(0.24, 392));
  const ewEdgeGeo = trackGeo(new THREE.PlaneGeometry(392, 0.24));

  for (const coord of ROAD_LINES) {
    const ns = new THREE.Mesh(nsRoadGeo, roadMat);
    ns.rotation.x = -Math.PI / 2;
    ns.position.set(coord, 0.05, 0);
    ns.receiveShadow = true;
    group.add(ns);

    const ew = new THREE.Mesh(ewRoadGeo, roadMat);
    ew.rotation.x = -Math.PI / 2;
    ew.position.set(0, 0.052, coord);
    ew.receiveShadow = true;
    group.add(ew);

    // Crisp white shoulder curb markings
    for (const offset of [-6.6, 6.6]) {
      const eNS = new THREE.Mesh(nsEdgeGeo, whiteLineMat);
      eNS.rotation.x = -Math.PI / 2;
      eNS.position.set(coord + offset, 0.064, 0);
      group.add(eNS);

      const eEW = new THREE.Mesh(ewEdgeGeo, whiteLineMat);
      eEW.rotation.x = -Math.PI / 2;
      eEW.position.set(0, 0.065, coord + offset);
      group.add(eEW);
    }
  }

  // Grand Outer Ring Road (±188)
  const ringHorizGeo = trackGeo(new THREE.PlaneGeometry(394, 16));
  const ringVertGeo = trackGeo(new THREE.PlaneGeometry(16, 394));
  [-RING_COORD, RING_COORD].forEach((c) => {
    const h = new THREE.Mesh(ringHorizGeo, roadMat);
    h.rotation.x = -Math.PI / 2;
    h.position.set(0, 0.055, c);
    h.receiveShadow = true;
    group.add(h);

    const v = new THREE.Mesh(ringVertGeo, roadMat);
    v.rotation.x = -Math.PI / 2;
    v.position.set(c, 0.055, 0);
    v.receiveShadow = true;
    group.add(v);
  });

  // Central Roundabout & Raised Stone Plaza at (0,0)
  const roundabout = new THREE.Mesh(trackGeo(new THREE.RingGeometry(15, 25, 42)), roadMat);
  roundabout.rotation.x = -Math.PI / 2;
  roundabout.position.y = 0.06;
  roundabout.receiveShadow = true;
  group.add(roundabout);

  const plazaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 }));
  const centralPlaza = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(15, 15.6, 0.3, 36)), plazaMat);
  centralPlaza.position.y = 0.15;
  centralPlaza.receiveShadow = true;
  group.add(centralPlaza);

  // Dashed yellow lane lines
  const dashGeo = trackGeo(new THREE.PlaneGeometry(0.38, 3.6));
  const dashTransforms: Array<{ x: number; z: number; rotY: number }> = [];
  for (const r of [...ROAD_LINES, -RING_COORD, RING_COORD]) {
    for (let p = -180; p <= 180; p += 10) {
      if (ROAD_LINES.some((x) => Math.abs(p - x) < 9)) continue;
      if (r === 0 && Math.abs(p) < 26) continue;
      dashTransforms.push({ x: r, z: p, rotY: 0 });
      dashTransforms.push({ x: p, z: r, rotY: Math.PI / 2 });
    }
  }
  const dashInst = new THREE.InstancedMesh(dashGeo, stripeMat, dashTransforms.length);
  const dummy = new THREE.Object3D();
  dashTransforms.forEach((d, idx) => {
    dummy.position.set(d.x, 0.07, d.z);
    dummy.rotation.set(-Math.PI / 2, 0, d.rotY);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashInst.setMatrixAt(idx, dummy.matrix);
  });
  dashInst.computeBoundingSphere();
  group.add(dashInst);

  // Zebra Crosswalks at major city intersections
  const cwGeo = trackGeo(new THREE.PlaneGeometry(0.75, 3.1));
  const cwList: Array<{ x: number; z: number; rotY: number }> = [];
  for (const rx of [-70, 0, 70]) {
    for (const rz of [-70, 0, 70]) {
      if (rx === 0 && rz === 0) continue;
      for (let s = -4.5; s <= 4.5; s += 1.8) {
        cwList.push({ x: rx + s, z: rz + 9, rotY: 0 });
        cwList.push({ x: rx + s, z: rz - 9, rotY: 0 });
        cwList.push({ x: rx + 9, z: rz + s, rotY: Math.PI / 2 });
        cwList.push({ x: rx - 9, z: rz + s, rotY: Math.PI / 2 });
      }
    }
  }
  const cwInst = new THREE.InstancedMesh(cwGeo, whiteLineMat, cwList.length);
  cwList.forEach((c, idx) => {
    dummy.position.set(c.x, 0.072, c.z);
    dummy.rotation.set(-Math.PI / 2, 0, c.rotY);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cwInst.setMatrixAt(idx, dummy.matrix);
  });
  cwInst.computeBoundingSphere();
  group.add(cwInst);

  // Painted Parking Areas (Shopping Arcade & Downtown Plaza)
  const parkingBayMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 }));
  const addParkingLot = (px: number, pz: number, slots: number) => {
    const lotW = slots * 3.8 + 2;
    const pad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.5, lotW)), parkingBayMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px, 0.055, pz);
    pad.receiveShadow = true;
    group.add(pad);
    for (let i = 0; i <= slots; i++) {
      const line = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.8, 0.18)), whiteLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(px, 0.068, pz - lotW / 2 + 1 + i * 3.8);
      group.add(line);
    }
  };
  addParkingLot(92, -24, 4);
  addParkingLot(24, -30, 3);
  addParkingLot(-86, -34, 3);

  // =========================================================================
  // 5. ARCHITECTURAL PBR MATERIALS
  // =========================================================================
  const skyscraperWindowMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.skyscraperTex,
      roughness: 0.18,
      metalness: 0.55,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.25,
      emissive: new THREE.Color(0xffd27d),
      emissiveMap: textures.skyscraperEmissiveTex,
      emissiveIntensity: 0.12,
    })
  );
  const residentialMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.residentialTex,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const industrialWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.industrialTex,
      roughness: 0.68,
      metalness: 0.38,
    })
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.76, metalness: 0.06 })
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.34, metalness: 0.78 })
  );
  const aluminumMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26, metalness: 0.86 })
  );
  const roofSlateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 })
  );
  const lobbyGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
    })
  );
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.2,
      roughness: 0.18,
    })
  );

  // Architectural Multi-Part Glass Skyscraper Builder (Stepped Setbacks, Fins, Lobby Canopy & Roof Mechanicals)
  const addSkyscraper = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    tintColor: number,
    withSpire = false
  ) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(cx, 0, cz);

    const podiumMat = trackMat(
      new THREE.MeshStandardMaterial({ color: tintColor, roughness: 0.45, metalness: 0.28 })
    );

    // Ground-floor double-height atrium podium + glass entrance
    const podium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 4.8, d)), podiumMat);
    podium.position.y = 2.4;
    podium.castShadow = true;
    podium.receiveShadow = true;
    bGroup.add(podium);

    const lobbyBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.94, 3.2, d * 1.01)), lobbyGlassMat);
    lobbyBand.position.y = 2.0;
    bGroup.add(lobbyBand);

    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.48, 0.35, 2.4)), aluminumMat);
    canopy.position.set(0, 3.9, d / 2 + 1.1);
    bGroup.add(canopy);

    // Lower main glass curtain-wall shaft
    const lowerH = (h - 4.8) * 0.65;
    const shaft = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.88, lowerH, d * 0.88)),
      skyscraperWindowMat
    );
    shaft.position.y = 4.8 + lowerH / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    bGroup.add(shaft);

    // Structural aluminum corner fins along shaft
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, h - 4.8, 0.65)), aluminumMat);
        fin.position.set(sx * (w * 0.44), 4.8 + (h - 4.8) / 2, sz * (d * 0.44));
        bGroup.add(fin);
      }
    }

    // Stepped upper architectural setback tier
    const upperH = (h - 4.8) * 0.35;
    const upper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.72, upperH, d * 0.72)),
      skyscraperWindowMat
    );
    upper.position.y = 4.8 + lowerH + upperH / 2;
    upper.castShadow = true;
    bGroup.add(upper);

    // Rooftop mechanical penthouse + glowing parapet trim
    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.5, 2.6, d * 0.5)),
      darkMetalMat
    );
    crown.position.y = h + 1.3;
    bGroup.add(crown);

    const hvac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.3, 2.2)), aluminumMat);
    hvac.position.set(w * 0.16, h + 0.65, -d * 0.16);
    bGroup.add(hvac);

    if (withSpire) {
      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.55, 11, 10)), aluminumMat);
      mast.position.y = h + 8.1;
      const beacon = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.32, 8, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.2 }))
      );
      beacon.position.y = h + 13.7;
      bGroup.add(mast, beacon);
    }

    group.add(bGroup);
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY: h,
    });
  };

  // =========================================================================
  // 6. DISTRICT 1 — DOWNTOWN LANDMARKS & SKYLINE
  // =========================================================================
  // Meridian Clock Tower at (0, 0)
  {
    const ct = new THREE.Group();
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.6, 4.2, 6.6)), stoneMat);
    base.position.y = 2.1;
    ct.add(base);
    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 15.5, 4.4)), stoneMat);
    tower.position.y = 11.8;
    tower.castShadow = true;
    ct.add(tower);
    const clockFaceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde68a,
        emissiveIntensity: 0.45,
      })
    );
    const dialGeo = trackGeo(new THREE.CylinderGeometry(1.35, 1.35, 0.25, 20));
    [0, Math.PI / 2].forEach((rot) => {
      const dial = new THREE.Mesh(dialGeo, clockFaceMat);
      dial.rotation.x = Math.PI / 2;
      dial.rotation.z = rot;
      dial.position.y = 16.8;
      ct.add(dial);
    });
    const spireRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.8, 5.8, 4)), goldTrimMat);
    spireRoof.position.y = 22.4;
    spireRoof.rotation.y = Math.PI / 4;
    ct.add(spireRoof);
    group.add(ct);
    colliders.push({ minX: -3.4, maxX: 3.4, minZ: -3.4, maxZ: 3.4, maxY: 25 });
  }

  // City Hall at (-38, -40)
  {
    const ch = new THREE.Group();
    ch.position.set(-38, 0, -40);
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 1.2, 18.5)), stoneMat);
    plinth.position.y = 0.6;
    ch.add(plinth);
    const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 10.8, 16)), residentialMat);
    hall.position.y = 6.2;
    hall.castShadow = true;
    hall.receiveShadow = true;
    ch.add(hall);
    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(23, 0.9, 17)), stoneMat);
    cornice.position.y = 11.8;
    ch.add(cornice);
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(5.4, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      goldTrimMat
    );
    dome.position.y = 12.1;
    ch.add(dome);
    for (let cx = -8; cx <= 8; cx += 4) {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.5, 9.8, 12)), stoneMat);
      col.position.set(cx, 5.8, 8.9);
      col.castShadow = true;
      ch.add(col);
    }
    group.add(ch);
    colliders.push({ minX: -49, maxX: -27, minZ: -48, maxZ: -31, maxY: 17 });
  }

  // Downtown Archive & Library at (-38, 42) (doorway faces z=34.8)
  {
    const ar = new THREE.Group();
    ar.position.set(-38, 0, 42);
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 10, 14)), residentialMat);
    body.position.y = 5;
    body.castShadow = true;
    ar.add(body);
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19.6, 1.3, 15.6)), roofSlateMat);
    roof.position.y = 10.6;
    ar.add(roof);
    const glassEntry = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 4.6, 0.9)), lobbyGlassMat);
    glassEntry.position.set(0, 2.3, -7.2);
    const portalFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 5.1, 0.5)), aluminumMat);
    portalFrame.position.set(0, 2.55, -7.1);
    ar.add(portalFrame, glassEntry);
    group.add(ar);
    colliders.push({ minX: -47, maxX: -29, minZ: 35, maxZ: 49, maxY: 11.5 });
  }

  // City Medical Clinic at (40, 42)
  {
    const cl = new THREE.Group();
    cl.position.set(40, 0, 42);
    const clinicMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 }));
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 12, 16)), clinicMat);
    body.position.y = 6;
    body.castShadow = true;
    cl.add(body);
    const glassFacade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 7.5, 16.2)), lobbyGlassMat);
    glassFacade.position.y = 5.5;
    cl.add(glassFacade);
    const crossMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.55 })
    );
    const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 1.0, 0.4)), crossMat);
    crossH.position.set(0, 10.2, -8.3);
    const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 3.8, 0.4)), crossMat);
    crossV.position.set(0, 10.2, -8.3);
    cl.add(crossH, crossV);
    group.add(cl);
    colliders.push({ minX: 30, maxX: 50, minZ: 34, maxZ: 50, maxY: 12 });
  }

  // High-Rise Office & Luxury Glass Skyscrapers + Pedestrian Skybridge
  addSkyscraper(44, -44, 16, 16, 38, 0x334155, true);
  addSkyscraper(-48, -108, 18, 18, 32, 0x475569, false);
  addSkyscraper(38, -108, 16, 18, 30, 0x1e293b, true);
  addSkyscraper(-18, -110, 14, 14, 24, 0x3b4d63, false);
  addSkyscraper(162, -105, 16, 16, 28, 0x334155, false);
  addSkyscraper(162, 105, 16, 16, 26, 0x334155, false);

  // Elevated Modern Glass Skybridge spanning across East Downtown Avenue (y=12, z=-70, x=41)
  {
    const sb = new THREE.Group();
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 1.1, 48)), aluminumMat);
    deck.position.set(41, 11.5, -75);
    const tunnel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 3.2, 47.6)), lobbyGlassMat);
    tunnel.position.set(41, 13.6, -75);
    const roofS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.5, 48)), darkMetalMat);
    roofS.position.set(41, 15.4, -75);
    sb.add(deck, tunnel, roofS);
    group.add(sb);
  }

  // =========================================================================
  // 7. DISTRICT 2 — SHOPPING ARCADE, RESTAURANTS & SKY SPIRE
  // =========================================================================
  {
    const sp = new THREE.Group();
    sp.position.set(105, 0, -42);
    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7, 8, 2.5, 18)), stoneMat);
    plinth.position.y = 1.25;
    sp.add(plinth);
    const column = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 3.5, 27, 16)), aluminumMat);
    column.position.y = 16;
    column.castShadow = true;
    sp.add(column);
    const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.8, 0.5, 12, 28)), goldTrimMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 25;
    sp.add(halo);
    group.add(sp);
    colliders.push({ minX: 98, maxX: 112, minZ: -49, maxZ: -35, maxY: 28 });
  }

  // Multi-Story Open Shops & Restaurants with Glass Storefronts, Upper Apartments & Outdoor Café Seating
  const awningColors = [0xb91c1c, 0x0369a1, 0x047857];
  const warmInteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.42,
      roughness: 0.22,
    })
  );
  const umbrellaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 }));
  for (let i = 0; i < 3; i++) {
    const sx = 116;
    const sz = 20 + i * 16;
    const shop = new THREE.Group();
    shop.position.set(sx, 0, sz);

    const lowerBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(11, 4.0, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xe7dcc8 : 0xdbe2ea, roughness: 0.75 }))
    );
    lowerBody.position.y = 2.0;
    lowerBody.castShadow = true;
    shop.add(lowerBody);

    // Upper apartment story above shop with cornice
    const upperBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 4.8, 11.6)), residentialMat);
    upperBody.position.y = 6.4;
    upperBody.castShadow = true;
    shop.add(upperBody);

    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.4, 0.55, 12.4)), stoneMat);
    cornice.position.y = 8.95;
    shop.add(cornice);

    // Illuminated glass storefront & shop sign fascia
    const storefront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 2.9, 8.6)), warmInteriorMat);
    storefront.position.set(-5.55, 1.8, 0);
    shop.add(storefront);

    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.85, 9.6)), darkMetalMat);
    fascia.position.set(-5.7, 3.85, 0);
    shop.add(fascia);

    const awning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.1, 0.35, 10.2)),
      trackMat(new THREE.MeshStandardMaterial({ color: awningColors[i], roughness: 0.65 }))
    );
    awning.position.set(-6.9, 3.35, 0);
    awning.rotation.z = 0.24;
    shop.add(awning);

    // Outdoor Restaurant Café Table + 2 Bistro Chairs + Parasol
    const table = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 14)), stoneMat);
    table.position.set(-8.6, 0.88, 2.2);
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 0.88, 8)), darkMetalMat);
    leg.position.set(-8.6, 0.44, 2.2);
    const poleU = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8)), darkMetalMat);
    poleU.position.set(-8.6, 1.4, 2.2);
    const canopyU = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.55, 0.55, 10)), umbrellaMat);
    canopyU.position.set(-8.6, 2.68, 2.2);
    const chairL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.5, 0.45)), darkMetalMat);
    chairL.position.set(-8.6, 0.25, 1.15);
    const chairR = chairL.clone();
    chairR.position.z = 3.25;
    shop.add(table, leg, poleU, canopyU, chairL, chairR);

    group.add(shop);
    colliders.push({ minX: sx - 5.5, maxX: sx + 5.5, minZ: sz - 6, maxZ: sz + 6, maxY: 9.2 });
  }

  // =========================================================================
  // 8. DISTRICT 3 — MODERN APARTMENTS & TOWNHOUSES WITH BALCONIES
  // =========================================================================
  const addHouse = (hx: number, hz: number, roofColor: number, rotY = 0) => {
    const hg = new THREE.Group();
    hg.position.set(hx, 0, hz);
    hg.rotation.y = rotY;

    // 2-story modern residence with protruding balcony, door, and pitched eaves
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.2, 6.8, 10.2)), residentialMat);
    body.position.y = 3.4;
    body.castShadow = true;
    body.receiveShadow = true;
    hg.add(body);

    const roof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(8.8, 3.8, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.72 }))
    );
    roof.position.y = 8.7;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    hg.add(roof);

    // Front Porch & Entry Door
    const porch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.35, 2.2)), stoneMat);
    porch.position.set(0, 0.18, 5.8);
    const door = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 2.4, 0.2)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.6 }))
    );
    door.position.set(0, 1.35, 5.15);
    hg.add(porch, door);

    // Upper Story Balcony + Glass/Steel Railings
    const balconyFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.25, 1.7)), stoneMat);
    balconyFloor.position.set(0, 3.7, 5.85);
    const balcRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.85, 0.12)), darkMetalMat);
    balcRail.position.set(0, 4.25, 6.65);
    hg.add(balconyFloor, balcRail);

    group.add(hg);
    colliders.push({ minX: hx - 5.8, maxX: hx + 5.8, minZ: hz - 5.5, maxZ: hz + 5.5, maxY: 9.2 });
  };

  addHouse(-112, -40, 0x9a3412);
  addHouse(-96, -46, 0x7f1d1d);
  addHouse(-114, -112, 0x1e3a8a);
  addHouse(-96, -112, 0x064e3b);
  addHouse(-114, -92, 0x78350f);
  addHouse(-162, -40, 0x7c2d12);
  addHouse(-162, -105, 0x1e3a8a);

  // =========================================================================
  // 9. DISTRICT 4 — CENTRAL PARK, FOUNTAIN & LOTUS PAVILION
  // =========================================================================
  {
    const parkGrass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 0.16, 56)), groundMat);
    parkGrass.position.set(-35, 0.08, 105);
    parkGrass.receiveShadow = true;
    group.add(parkGrass);

    // Crushed stone walking paths across park
    const pathMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.86 }));
    const pathEW = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(54, 4.2)), pathMat);
    pathEW.rotation.x = -Math.PI / 2;
    pathEW.position.set(-35, 0.17, 105);
    const pathNS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 54)), pathMat);
    pathNS.rotation.x = -Math.PI / 2;
    pathNS.position.set(-35, 0.175, 105);
    group.add(pathEW, pathNS);

    const fg = new THREE.Group();
    fg.position.set(-35, 0, 105);
    const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.6, 6.2, 1.1, 24)), stoneMat);
    basin.position.y = 0.55;
    fg.add(basin);
    const pool = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.9, 4.9, 0.2, 24)), waterMat);
    pool.position.y = 1.05;
    fg.add(pool);
    const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.85, 1.5, 4.2, 16)), stoneMat);
    spire.position.y = 2.6;
    fg.add(spire);
    const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.85, 14, 14)), goldTrimMat);
    cap.position.y = 5.1;
    fg.add(cap);
    group.add(fg);
    colliders.push({ minX: -41, maxX: -29, minZ: 99, maxZ: 111, maxY: 5.5 });

    // Scenic Lotus Terrace Pavilion at (-54, 122)
    const pav = new THREE.Group();
    pav.position.set(-54, 0, 122);
    const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.2, 4.6, 0.35, 8)), stoneMat);
    pad.position.y = 0.18;
    const pavRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.5, 2.2, 8)), goldTrimMat);
    pavRoof.position.y = 4.4;
    pav.add(pad, pavRoof);
    for (let k = 0; k < 4; k++) {
      const pa = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const pcol = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 3.5, 10)), stoneMat);
      pcol.position.set(Math.cos(pa) * 3.1, 1.9, Math.sin(pa) * 3.1);
      pav.add(pcol);
    }
    group.add(pav);
  }

  // =========================================================================
  // 10. INDUSTRIAL SECTOR, FUEL STATIONS, GARAGES, HARBOR & CITADEL
  // =========================================================================
  {
    const ps = new THREE.Group();
    ps.position.set(105, 0, 105);
    const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 10, 12)), industrialWallMat);
    hall.position.set(0, 5, -16);
    hall.castShadow = true;
    ps.add(hall);
    for (const sx of [-5, 5]) {
      const stack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.5, 2.2, 18, 14)), darkMetalMat);
      stack.position.set(sx, 9, -16);
      ps.add(stack);
    }
    group.add(ps);
    colliders.push({ minX: 97, maxX: 113, minZ: 83, maxZ: 95, maxY: 18 });
  }

  const containerColors = [0xb91c1c, 0x0369a1, 0xb45309, 0x047857];
  for (let i = 0; i < 4; i++) {
    const cx = 24 + (i % 2) * 18;
    const cz = 94 + Math.floor(i / 2) * 20;
    const cMat = trackMat(
      new THREE.MeshStandardMaterial({ color: containerColors[i], roughness: 0.55, metalness: 0.42 })
    );
    const cont = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 3.6, 4.2)), cMat);
    cont.position.set(cx, 1.8, cz);
    cont.castShadow = true;
    group.add(cont);
    colliders.push({ minX: cx - 5.5, maxX: cx + 5.5, minZ: cz - 2.1, maxZ: cz + 2.1, maxY: 3.6 });
  }

  const addFuelStation = (fx: number, fz: number) => {
    const fg = new THREE.Group();
    fg.position.set(fx, 0, fz);
    const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.36 }));
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.9, 10)), canopyMat);
    canopy.position.y = 5.4;
    canopy.castShadow = true;
    fg.add(canopy);
    for (const px of [-6, 6]) {
      for (const pz of [-3.5, 3.5]) {
        const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 5.4, 10)), darkMetalMat);
        pillar.position.set(px, 2.7, pz);
        fg.add(pillar);
      }
    }
    for (const px of [-3, 3]) {
      const pump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 2.2, 1.2)), stoneMat);
      pump.position.set(px, 1.1, 0);
      fg.add(pump);
    }
    group.add(fg);
    colliders.push({ minX: fx - 4.2, maxX: fx + 4.2, minZ: fz - 1.0, maxZ: fz + 1.0, maxY: 2.5 });
  };
  addFuelStation(-105, 42);
  addFuelStation(105, -112);

  const addGaragePortal = (gx: number, gz: number) => {
    const gg = new THREE.Group();
    gg.position.set(gx, 0, gz);
    const postL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 4.5, 0.6)), darkMetalMat);
    postL.position.set(-4.2, 2.25, 0);
    const postR = postL.clone();
    postR.position.x = 4.2;
    const header = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.2, 1.0, 0.9)), goldTrimMat);
    header.position.set(0, 4.6, 0);
    gg.add(postL, postR, header);
    group.add(gg);
  };
  addGaragePortal(24, -36);
  addGaragePortal(106, -93);

  // Harbor Archway & Wooden Pier (-164, 164)
  {
    const hb = new THREE.Group();
    hb.position.set(-164, 0, 164);
    const legL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 10, 2.6)), stoneMat);
    legL.position.set(-5, 5, 0);
    const legR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 10, 2.6)), stoneMat);
    legR.position.set(5, 5, 0);
    const archTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 2.4, 3.2)), goldTrimMat);
    archTop.position.set(0, 10.5, 0);
    hb.add(legL, legR, archTop);
    const pierMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
    const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 0.5, 22)), pierMat);
    pier.position.set(0, 0.25, 14);
    hb.add(pier);
    group.add(hb);
    colliders.push({ minX: -170.5, maxX: -167.5, minZ: 162.5, maxZ: 165.5, maxY: 10 });
    colliders.push({ minX: -160.5, maxX: -157.5, minZ: 162.5, maxZ: 165.5, maxY: 10 });
  }

  // Citadel Sky Sanctuary (164, 0)
  {
    const cs = new THREE.Group();
    cs.position.set(164, 0, 0);
    const tier1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(12, 13.5, 1.0, 12)), stoneMat);
    tier1.position.y = 0.5;
    cs.add(tier1);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(9, 0.45, 10, 28)), goldTrimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.1;
    cs.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const obelisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.8, 9, 8)), stoneMat);
      obelisk.position.set(Math.cos(a) * 9.5, 4.5, Math.sin(a) * 9.5);
      cs.add(obelisk);
    }
    group.add(cs);
  }

  // =========================================================================
  // 11. REALISTIC MULTI-CLUSTER TREES, STREET PLANTERS, LAMPS & SIGNALS
  // =========================================================================
  const treePositions: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    treePositions.push({
      x: -35 + Math.cos(a) * 21,
      z: 105 + Math.sin(a) * 21,
      scale: 0.95 + (i % 4) * 0.14,
    });
  }
  for (let i = 0; i < 18; i++) {
    const p = -132 + i * 16;
    if (ROAD_LINES.some((r) => Math.abs(p - r) < 12)) continue;
    treePositions.push({ x: -129, z: p, scale: 0.9 + (i % 3) * 0.15 });
    treePositions.push({ x: 80, z: p, scale: 0.95 + ((i + 1) % 3) * 0.14 });
    treePositions.push({ x: p, z: 129, scale: 0.92 + (i % 2) * 0.15 });
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.44, 3.2, 10));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 }));
  const leafGeo = trackGeo(new THREE.IcosahedronGeometry(1.75, 1));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b7f44, roughness: 0.86 }));

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  // 4 organic overlapping canopy spheres per tree!
  const canopyInst = new THREE.InstancedMesh(leafGeo, leafMat, treePositions.length * 4);
  const foliageColor = new THREE.Color();
  const canopyOffsets: Array<[number, number, number, number]> = [
    [0, 4.1, 0, 1.15],
    [-1.05, 3.55, 0.65, 0.82],
    [1.05, 3.6, -0.55, 0.84],
    [0.1, 5.15, 0.1, 0.76],
  ];

  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, 1.6 * tp.scale, tp.z);
    dummy.rotation.set(0, idx * 0.6, 0);
    dummy.scale.set(tp.scale, tp.scale, tp.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    canopyOffsets.forEach(([ox, oy, oz, sc], ci) => {
      const cIdx = idx * 4 + ci;
      const rot = idx * 0.9 + ci;
      dummy.position.set(
        tp.x + (ox * Math.cos(rot) - oz * Math.sin(rot)) * tp.scale,
        oy * tp.scale,
        tp.z + (ox * Math.sin(rot) + oz * Math.cos(rot)) * tp.scale
      );
      dummy.rotation.set(ci * 0.4, rot, 0);
      dummy.scale.set(sc * tp.scale, sc * tp.scale * 0.88, sc * tp.scale);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(cIdx, dummy.matrix);

      foliageColor.setHSL(0.31 + ((idx + ci) % 5 - 2) * 0.015, 0.46, 0.28 + ((idx + ci) % 3) * 0.045);
      canopyInst.setColorAt(cIdx, foliageColor);
    });
  });
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, canopyInst);

  // Roadside Planter Boxes with Green Shrubs along Shopping Street & City Hall
  const planterGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.7, 1.2));
  const shrubGeo = trackGeo(new THREE.SphereGeometry(0.62, 10, 8));
  for (let i = 0; i < 6; i++) {
    const pz = -20 + i * 16;
    if (ROAD_LINES.some((r) => Math.abs(pz - r) < 10)) continue;
    const pl = new THREE.Mesh(planterGeo, stoneMat);
    pl.position.set(106, 0.35, pz);
    const sh = new THREE.Mesh(shrubGeo, leafMat);
    sh.scale.set(1.4, 0.85, 0.85);
    sh.position.set(106, 0.9, pz);
    group.add(pl, sh);
  }

  // Gooseneck Modern Street Lights (Instanced poles + cantilevered arms + bulbs)
  const lampPositions: Array<{ x: number; z: number; rotY: number }> = [];
  for (const r of [-70, 0, 70]) {
    for (let p = -126; p <= 126; p += 28) {
      if (ROAD_LINES.some((x) => Math.abs(p - x) < 12)) continue;
      lampPositions.push({ x: r + 8.5, z: p, rotY: Math.PI });
      lampPositions.push({ x: p, z: r + 8.5, rotY: -Math.PI / 2 });
    }
  }
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.18, 6.4, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.12, 1.8));
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.16, 0.35));
  const poleInst = new THREE.InstancedMesh(poleGeo, aluminumMat, lampPositions.length);
  const armInst = new THREE.InstancedMesh(armGeo, aluminumMat, lampPositions.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPositions.length);
  lampPositions.forEach((lp, idx) => {
    dummy.position.set(lp.x, 3.2, lp.z);
    dummy.rotation.set(0, lp.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    const fwdX = Math.sin(lp.rotY) * 0.8;
    const fwdZ = Math.cos(lp.rotY) * 0.8;
    dummy.position.set(lp.x + fwdX, 6.35, lp.z + fwdZ);
    dummy.updateMatrix();
    armInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lp.x + fwdX * 1.75, 6.26, lp.z + fwdZ * 1.75);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  group.add(poleInst, armInst, bulbInst);

  // Animated 3-Light Traffic Signals at major intersections
  const signalCoords = [
    { x: -79, z: -79 },
    { x: 79, z: -79 },
    { x: -79, z: 79 },
    { x: 79, z: 79 },
    { x: -9, z: -79 },
    { x: 9, z: 79 },
    { x: -79, z: 9 },
    { x: 79, z: -9 },
  ];
  const sigPoleGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 5.6, 8));
  const sigHeadGeo = trackGeo(new THREE.BoxGeometry(0.7, 2.0, 0.7));
  const sigBulbGeo = trackGeo(new THREE.SphereGeometry(0.19, 8, 8));

  const sigRedMatA = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.1 }));
  const sigAmberMatA = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.1 }));
  const sigGreenMatA = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.9 }));

  const sigRedMatB = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 }));
  const sigAmberMatB = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.1 }));
  const sigGreenMatB = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.1 }));

  signalCoords.forEach((sc, idx) => {
    const sp = new THREE.Mesh(sigPoleGeo, darkMetalMat);
    sp.position.set(sc.x, 2.8, sc.z);
    const sh = new THREE.Mesh(sigHeadGeo, darkMetalMat);
    sh.position.set(sc.x, 5.2, sc.z);
    const useNS = idx % 2 === 0;
    const redB = new THREE.Mesh(sigBulbGeo, useNS ? sigRedMatA : sigRedMatB);
    redB.position.set(sc.x, 5.8, sc.z + 0.37);
    const ambB = new THREE.Mesh(sigBulbGeo, useNS ? sigAmberMatA : sigAmberMatB);
    ambB.position.set(sc.x, 5.2, sc.z + 0.37);
    const grnB = new THREE.Mesh(sigBulbGeo, useNS ? sigGreenMatA : sigGreenMatB);
    grnB.position.set(sc.x, 4.6, sc.z + 0.37);
    group.add(sp, sh, redB, ambB, grnB);
  });

  // Road Signs, Street Furniture & Park Benches
  const signPostGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 8));
  const signBoardGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.9, 0.14));
  const signBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.4 }));
  const signGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 }));
  const signAmberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4 }));
  [
    { x: 18, z: 9, rot: 0, mat: signBlueMat },
    { x: -18, z: -9, rot: Math.PI / 2, mat: signBlueMat },
    { x: 78, z: 12, rot: Math.PI / 2, mat: signAmberMat },
    { x: -78, z: 82, rot: 0, mat: signGreenMat },
    { x: 78, z: 82, rot: Math.PI / 2, mat: signAmberMat },
    { x: -148, z: 148, rot: Math.PI / 4, mat: signBlueMat },
    { x: 148, z: 9, rot: Math.PI / 2, mat: signAmberMat },
  ].forEach((rs) => {
    const post = new THREE.Mesh(signPostGeo, aluminumMat);
    post.position.set(rs.x, 1.8, rs.z);
    const board = new THREE.Mesh(signBoardGeo, rs.mat);
    board.position.set(rs.x, 3.2, rs.z);
    board.rotation.y = rs.rot;
    group.add(post, board);
  });

  // Realistic Slatted Wood & Cast-Iron Benches + Trash Bins
  const woodBenchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.78 }));
  const seatGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.12, 0.65));
  const backGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.45, 0.1));
  const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.48, 0.62));
  const binGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.25, 0.82, 10));

  [
    { x: -25, z: 98, r: 0.3 },
    { x: -45, z: 98, r: -0.3 },
    { x: -25, z: 112, r: -0.3 },
    { x: 96, z: 24, r: Math.PI / 2 },
    { x: 96, z: 46, r: Math.PI / 2 },
    { x: -24, z: -24, r: 0 },
  ].forEach((b) => {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);
    bg.rotation.y = b.r;
    const seat = new THREE.Mesh(seatGeo, woodBenchMat);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(backGeo, woodBenchMat);
    back.position.set(0, 0.74, -0.28);
    back.rotation.x = -0.15;
    const legL = new THREE.Mesh(benchLegGeo, darkMetalMat);
    legL.position.set(-0.95, 0.24, 0);
    const legR = legL.clone();
    legR.position.x = 0.95;
    const bin = new THREE.Mesh(binGeo, darkMetalMat);
    bin.position.set(1.65, 0.41, 0);
    bg.add(seat, back, legL, legR, bin);
    group.add(bg);
  });

  // =========================================================================
  // 12. AMBIENT COLLECTIBLE GOLD COINS AROUND THE CITY (36 COINS)
  // =========================================================================
  const coinGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 16));
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.85,
    })
  );
  const coinSpots: Array<[number, number]> = [
    [10, 18], [18, -14], [-18, 16], [-18, -18], [32, -16], [50, 0],
    [-50, 0], [0, 50], [0, -50], [88, 18], [88, 48], [88, -28],
    [-88, -28], [-88, -48], [-88, 22], [-30, 88], [-44, 118], [-22, 118],
    [-92, 92], [-115, 112], [28, 92], [44, 115], [94, 114], [120, 96],
    [100, -96], [-100, -96], [-152, 152], [-164, 174], [154, 14], [154, -14],
    [70, -172], [-70, -172], [174, 70], [-174, -70], [174, -70], [-174, 70],
  ];
  const coins: WorldCoin[] = coinSpots.map(([cx, cz], idx) => {
    const mesh = new THREE.Mesh(coinGeo, coinMat);
    mesh.position.set(cx, 1.15, cz);
    group.add(mesh);
    return { id: `city_coin_${idx}`, mesh, x: cx, y: 1.15, z: cz, collected: false };
  });

  // =========================================================================
  // 13. RAIN WEATHER PARTICLE SYSTEM
  // =========================================================================
  const rainCount = isSoftwareGl ? 320 : 950;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 90;
    rainPositions[i * 3 + 1] = Math.random() * 28;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const rainGeo = trackGeo(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xbfe6ff,
      size: 0.24,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
  );
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  scene.add(rainPoints);

  scene.add(group);

  const updateEnvironment = (
    dt: number,
    elapsed: number,
    weather: WeatherMode,
    timeOfDay: number,
    playerX: number,
    playerZ: number,
    powerRestored: boolean
  ) => {
    // Drift clouds gently
    cloudGroup.rotation.y = elapsed * 0.004;
    skyDome.position.set(playerX, 0, playerZ);

    // Rotate coins gently
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (!c.collected) {
        c.mesh.rotation.y = elapsed * 2.4 + i * 0.4;
        c.mesh.position.y = 1.1 + Math.sin(elapsed * 3 + i) * 0.16;
      }
    }

    let targetNightFactor = 0;
    if (weather === 'night') targetNightFactor = 1.0;
    else if (weather === 'sunset') targetNightFactor = 0.42;
    else if (weather === 'rain') targetNightFactor = 0.52;
    else {
      const wave = Math.sin(timeOfDay * Math.PI * 2);
      targetNightFactor = wave < 0 ? Math.min(0.85, -wave * 0.85) : 0;
    }

    if (weather === 'rain') {
      _zenithColor.setHex(0x3a4a5e);
      _skyColor.setHex(0x61758a);
      _fogColor.setHex(0x5a6e82);
      _sunColor.setHex(0xa8bdd4);
      sunLight.intensity = 0.72;
      hemiLight.intensity = 0.65;
    } else if (weather === 'sunset') {
      _zenithColor.setHex(0x3b3561);
      _skyColor.setHex(0xe07a5f);
      _fogColor.setHex(0xc96b59);
      _sunColor.setHex(0xffb76b);
      sunLight.intensity = 1.32;
      hemiLight.intensity = 0.72;
    } else if (targetNightFactor > 0.5) {
      _zenithColor.setHex(0x050914);
      _skyColor.setHex(0x101c38);
      _fogColor.setHex(0x0f1a36);
      _sunColor.setHex(0x94b8e8);
      sunLight.intensity = 0.56;
      hemiLight.intensity = 0.48;
    } else {
      _zenithColor.setHex(0x2867b2);
      _skyColor.setHex(0x9bd0f2);
      _fogColor.setHex(0x9fd2f0);
      _sunColor.setHex(0xfff1d6);
      sunLight.intensity = 1.56;
      hemiLight.intensity = 0.88;
    }

    skyUniforms.uZenith.value.lerp(_zenithColor, Math.min(1, dt * 3));
    skyUniforms.uHorizon.value.lerp(_skyColor, Math.min(1, dt * 3));
    skyUniforms.uSunColor.value.lerp(_sunColor, Math.min(1, dt * 3));
    skyUniforms.uNight.value = THREE.MathUtils.lerp(
      skyUniforms.uNight.value,
      targetNightFactor,
      Math.min(1, dt * 3)
    );
    skyUniforms.uSunDir.value
      .set(0.6, weather === 'sunset' ? 0.25 : 0.78, 0.42)
      .normalize();

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(_fogColor, Math.min(1, dt * 3));
      scene.fog.density = weather === 'rain' ? 0.0058 : 0.0029;
    }
    sunLight.color.lerp(_sunColor, Math.min(1, dt * 3));
    _hemiSky.copy(_skyColor).lerp(new THREE.Color(0xffffff), 0.25);
    _hemiGround.setHex(targetNightFactor > 0.5 ? 0x1e293b : 0x3f5e43);
    hemiLight.color.lerp(_hemiSky, Math.min(1, dt * 3));
    hemiLight.groundColor.lerp(_hemiGround, Math.min(1, dt * 3));

    sunLight.position.set(playerX + 80, weather === 'sunset' ? 46 : 120, playerZ + 58);
    sunLight.target.position.set(playerX, 0, playerZ);
    sunLight.target.updateMatrixWorld();

    const lampBoost =
      targetNightFactor > 0.35 || weather === 'rain' ? (powerRestored ? 1.65 : 0.25) : 0.1;
    lampBulbMat.emissiveIntensity = lampBoost;
    skyscraperWindowMat.emissiveIntensity =
      (targetNightFactor > 0.35 ? 0.82 : 0.08) * (powerRestored ? 1 : 0.25);

    // Cycle Traffic Signal Lights smoothly (12s period)
    const sig = getTrafficSignalPhase(elapsed);
    sigGreenMatA.emissiveIntensity = sig.nsGreen ? 1.25 : 0.08;
    sigAmberMatA.emissiveIntensity = sig.nsAmber ? 1.25 : 0.08;
    sigRedMatA.emissiveIntensity = !sig.nsGreen && !sig.nsAmber ? 1.25 : 0.08;

    sigGreenMatB.emissiveIntensity = sig.ewGreen ? 1.25 : 0.08;
    sigAmberMatB.emissiveIntensity = sig.ewAmber ? 1.25 : 0.08;
    sigRedMatB.emissiveIntensity = !sig.ewGreen && !sig.ewAmber ? 1.25 : 0.08;

    rainPoints.visible = weather === 'rain';
    if (rainPoints.visible) {
      rainPoints.position.set(playerX, 0, playerZ);
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        arr[i * 3 + 1] -= dt * 28;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 28;
        }
      }
      posAttr.needsUpdate = true;
    }
  };

  const dispose = () => {
    scene.remove(group);
    scene.remove(hemiLight);
    scene.remove(sunLight);
    scene.remove(sunLight.target);
    scene.remove(rainPoints);
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  };

  return {
    group,
    colliders,
    coins,
    lampBulbMat,
    skyscraperWindowMat,
    sunLight,
    hemiLight,
    rainPoints,
    updateEnvironment,
    dispose,
  };
}
