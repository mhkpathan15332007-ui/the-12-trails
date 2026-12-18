import * as THREE from 'three';
import { VehicleType } from '../types/game';
import {
  BoxCollider,
  getTrafficSignalPhase,
  resolveCircleBoxCollisions,
  ROAD_LINES,
} from './cityWorld';

export interface VehicleSpec {
  type: VehicleType;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  length: number;
  width: number;
  color: number;
  isBike?: boolean;
}

export function isMotorcycleType(type: VehicleType): boolean {
  return type === 'sportbike' || type === 'streetbike';
}

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  sedan: {
    type: 'sedan',
    maxSpeed: 29,
    accel: 22,
    turnSpeed: 2.35,
    length: 4.5,
    width: 1.94,
    color: 0x2563eb,
  },
  sports: {
    type: 'sports',
    maxSpeed: 42,
    accel: 34,
    turnSpeed: 2.75,
    length: 4.45,
    width: 2.02,
    color: 0xdc2626,
  },
  suv: {
    type: 'suv',
    maxSpeed: 27,
    accel: 20,
    turnSpeed: 2.15,
    length: 4.75,
    width: 2.12,
    color: 0x059669,
  },
  taxi: {
    type: 'taxi',
    maxSpeed: 31,
    accel: 24,
    turnSpeed: 2.45,
    length: 4.5,
    width: 1.94,
    color: 0xfacc15,
  },
  van: {
    type: 'van',
    maxSpeed: 24,
    accel: 17,
    turnSpeed: 1.95,
    length: 5.15,
    width: 2.12,
    color: 0xf1f5f9,
  },
  bus: {
    type: 'bus',
    maxSpeed: 22,
    accel: 15,
    turnSpeed: 1.7,
    length: 7.6,
    width: 2.38,
    color: 0x0284c7,
  },
  sportbike: {
    type: 'sportbike',
    maxSpeed: 44,
    accel: 38,
    turnSpeed: 3.1,
    length: 2.18,
    width: 0.78,
    color: 0xdc2626,
    isBike: true,
  },
  streetbike: {
    type: 'streetbike',
    maxSpeed: 36,
    accel: 30,
    turnSpeed: 2.95,
    length: 2.22,
    width: 0.82,
    color: 0x1e293b,
    isBike: true,
  },
};

export interface VehicleInstance {
  id: string;
  type: VehicleType;
  spec: VehicleSpec;
  group: THREE.Group;
  tiltGroup: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  frontWheelPivots: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  leanAngle: number;
  braking: boolean;
  isTraffic: boolean;
  trafficAxis?: 'x' | 'z';
  trafficDir?: 1 | -1;
  turnCooldown?: number;
  dispose: () => void;
}

function createContouredCarBodyGeometry(
  width: number,
  length: number,
  hoodH: number,
  roofH: number,
  isSports: boolean,
  isSuv: boolean
): THREE.ExtrudeGeometry {
  // Side profile in 2D (X = along Z length, Y = vertical height), extruded across width
  const halfL = length / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-halfL, 0.24);
  shape.lineTo(halfL - 0.12, 0.24);
  shape.quadraticCurveTo(halfL + 0.08, 0.35, halfL, hoodH * 0.78);
  shape.lineTo(halfL * 0.36, hoodH); // front hood edge
  // Raked windshield
  shape.lineTo(isSports ? halfL * 0.02 : halfL * 0.1, roofH);
  // Roofline
  shape.lineTo(isSuv ? -halfL * 0.82 : -halfL * 0.44, roofH);
  // Rear window slope / SUV tailgate
  shape.lineTo(isSuv ? -halfL * 0.96 : -halfL * 0.86, hoodH + 0.04);
  shape.lineTo(-halfL, hoodH * 0.85);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width * 0.88,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  // Rotate so X->Z (length) and extrusion Z->X (width), centered on X=0
  geo.translate(0, 0, -(width * 0.88) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildVehicleMesh(
  type: VehicleType,
  overrideColor?: number
): {
  group: THREE.Group;
  tiltGroup: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  frontWheelPivots: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const spec = VEHICLE_SPECS[type];
  const group = new THREE.Group();
  const tiltGroup = new THREE.Group();
  group.add(tiltGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const paintMat = tm(
    new THREE.MeshPhysicalMaterial({
      color: overrideColor ?? spec.color,
      roughness: 0.22,
      metalness: 0.48,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    })
  );
  const darkTrimMat = tm(
    new THREE.MeshStandardMaterial({ color: 0x181f2a, roughness: 0.68, metalness: 0.25 })
  );
  const leatherMat = tm(
    new THREE.MeshStandardMaterial({ color: 0x1f1916, roughness: 0.72, metalness: 0.05 })
  );
  const glassMat = tm(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1524,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.86,
    })
  );
  const chromeMat = tm(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 })
  );
  const alloyMat = tm(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.85 })
  );
  const tireMat = tm(
    new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.88 })
  );
  const mirrorMat = tm(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.08, metalness: 0.95 })
  );
  const headlightMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: 0xfef08a,
      emissiveIntensity: 0.55,
    })
  );
  const taillightMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.75,
    })
  );

  // Soft Grounded Contact Shadow
  const shadow = new THREE.Mesh(
    tg(new THREE.PlaneGeometry(spec.width * 1.18, spec.length * 1.05)),
    tm(
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    )
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  const wheelMeshes: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  // =========================================================================
  // REALISTIC MOTORCYCLES (`sportbike` & `streetbike`)
  // =========================================================================
  if (spec.isBike) {
    const isSport = type === 'sportbike';
    const wheelR = 0.34;
    const tireTube = isSport ? 0.1 : 0.09;

    const buildMotoWheel = (): THREE.Group => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(tg(new THREE.TorusGeometry(wheelR - tireTube * 0.5, tireTube, 12, 22)), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);

      const rim = new THREE.Mesh(tg(new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, 0.11, 16)), alloyMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(rim);

      // 5 alloy wheel spokes
      const spokeGeo = tg(new THREE.BoxGeometry(0.06, wheelR * 1.15, 0.03));
      for (let s = 0; s < 5; s++) {
        const sp = new THREE.Mesh(spokeGeo, darkTrimMat);
        sp.rotation.x = (s / 5) * Math.PI;
        wg.add(sp);
      }

      // Metallic disc brake rotor
      const disc = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14)), chromeMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.x = 0.065;
      wg.add(disc);
      return wg;
    };

    // Rear wheel + Swingarm
    const rearPivot = new THREE.Group();
    rearPivot.position.set(0, wheelR, -0.74);
    const rearWheel = buildMotoWheel();
    rearPivot.add(rearWheel);
    tiltGroup.add(rearPivot);
    wheelMeshes.push(rearWheel);

    const swingarm = new THREE.Mesh(tg(new THREE.BoxGeometry(0.22, 0.08, 0.68)), alloyMat);
    swingarm.position.set(0, 0.36, -0.44);
    tiltGroup.add(swingarm);

    // Engine Block & Crankcase + Cooling Cylinders
    const engineBlock = new THREE.Mesh(tg(new THREE.BoxGeometry(0.32, 0.34, 0.48)), darkTrimMat);
    engineBlock.position.set(0, 0.48, 0.02);
    engineBlock.castShadow = true;
    tiltGroup.add(engineBlock);

    const cylHead = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 12)), alloyMat);
    cylHead.position.set(0, 0.62, 0.12);
    cylHead.rotation.x = 0.35;
    tiltGroup.add(cylHead);

    // Twin / Chrome Exhaust Muffler angled up toward rear
    const muffler = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 12)), chromeMat);
    muffler.rotation.x = Math.PI / 2 - 0.22;
    muffler.position.set(0.21, 0.42, -0.46);
    tiltGroup.add(muffler);
    if (!isSport) {
      const mufflerL = muffler.clone();
      mufflerL.position.x = -0.21;
      tiltGroup.add(mufflerL);
    }

    // Sculpted Fuel Tank
    const tankGeo = tg(new THREE.CapsuleGeometry(0.16, 0.28, 6, 12));
    tankGeo.rotateX(Math.PI / 2);
    tankGeo.scale(1.15, 0.85, 1.0);
    const tank = new THREE.Mesh(tankGeo, paintMat);
    tank.position.set(0, 0.84, 0.16);
    tank.rotation.x = 0.14;
    tank.castShadow = true;
    tiltGroup.add(tank);

    // Ergonomic Rider Saddle & Passenger Tail
    const saddle = new THREE.Mesh(tg(new THREE.CapsuleGeometry(0.135, 0.34, 4, 10)), leatherMat);
    saddle.rotation.x = Math.PI / 2 - 0.06;
    saddle.scale.set(1.12, 0.65, 1.0);
    saddle.position.set(0, 0.74, -0.22);
    tiltGroup.add(saddle);

    const tailSection = new THREE.Mesh(tg(new THREE.BoxGeometry(0.24, 0.14, 0.46)), paintMat);
    tailSection.position.set(0, 0.84, -0.62);
    tailSection.rotation.x = 0.18;
    tiltGroup.add(tailSection);

    // Sport Fairing Side Panels vs Naked Frame Rails
    if (isSport) {
      const fairing = new THREE.Mesh(tg(new THREE.BoxGeometry(0.36, 0.42, 0.56)), paintMat);
      fairing.position.set(0, 0.72, 0.34);
      fairing.rotation.x = -0.22;
      fairing.castShadow = true;
      tiltGroup.add(fairing);
    } else {
      const frameBar = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8)), darkTrimMat);
      frameBar.rotation.x = Math.PI / 2 + 0.2;
      frameBar.position.set(0, 0.68, 0.1);
      tiltGroup.add(frameBar);
    }

    // Rear Fender + LED Taillight / Brake Light
    const rearFender = new THREE.Mesh(tg(new THREE.BoxGeometry(0.16, 0.05, 0.3)), darkTrimMat);
    rearFender.position.set(0, 0.72, -0.88);
    rearFender.rotation.x = -0.55;
    const tailLight = new THREE.Mesh(tg(new THREE.BoxGeometry(0.18, 0.08, 0.08)), taillightMat);
    tailLight.position.set(0, 0.86, -0.86);
    tiltGroup.add(rearFender, tailLight);

    // Steering Front Fork Assembly (steers left/right with handlebars, lamp, mirrors & front wheel!)
    const steerPivot = new THREE.Group();
    steerPivot.position.set(0, wheelR, 0.74);
    tiltGroup.add(steerPivot);
    frontWheelPivots.push(steerPivot);

    const frontWheel = buildMotoWheel();
    steerPivot.add(frontWheel);
    wheelMeshes.push(frontWheel);

    // Front mudguard
    const fender = new THREE.Mesh(
      tg(new THREE.CylinderGeometry(wheelR + 0.03, wheelR + 0.03, 0.18, 12, 1, true, -Math.PI * 0.35, Math.PI * 0.7)),
      paintMat
    );
    fender.rotation.z = Math.PI / 2;
    steerPivot.add(fender);

    // Twin chrome front fork tubes angled back
    for (const sx of [-0.11, 0.11]) {
      const fork = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.028, 0.026, 0.78, 10)), chromeMat);
      fork.position.set(sx, 0.35, -0.11);
      fork.rotation.x = -0.32;
      steerPivot.add(fork);
    }

    // Wide Handlebars + Grips + Left/Right Rear-View Mirrors
    const handlebar = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10)), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.68, -0.24);
    steerPivot.add(handlebar);

    for (const sx of [-0.33, 0.33]) {
      const grip = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.026, 0.026, 0.13, 8)), leatherMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(sx, 0.68, -0.24);
      const stalk = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 6)), darkTrimMat);
      stalk.position.set(sx * 0.85, 0.76, -0.22);
      stalk.rotation.z = sx < 0 ? 0.25 : -0.25;
      const mir = new THREE.Mesh(tg(new THREE.BoxGeometry(0.11, 0.065, 0.025)), mirrorMat);
      mir.position.set(sx * 0.96, 0.83, -0.22);
      steerPivot.add(grip, stalk, mir);
    }

    // Digital Dashboard Cluster
    const dash = new THREE.Mesh(tg(new THREE.BoxGeometry(0.16, 0.06, 0.1)), darkTrimMat);
    dash.position.set(0, 0.69, -0.16);
    dash.rotation.x = -0.45;
    steerPivot.add(dash);

    // Headlight & Aerodynamic Windscreen
    if (isSport) {
      const nose = new THREE.Mesh(tg(new THREE.BoxGeometry(0.32, 0.24, 0.28)), paintMat);
      nose.position.set(0, 0.56, -0.05);
      const hl = new THREE.Mesh(tg(new THREE.BoxGeometry(0.24, 0.11, 0.08)), headlightMat);
      hl.position.set(0, 0.55, 0.08);
      const screen = new THREE.Mesh(tg(new THREE.BoxGeometry(0.26, 0.24, 0.04)), glassMat);
      screen.position.set(0, 0.72, -0.08);
      screen.rotation.x = -0.65;
      steerPivot.add(nose, hl, screen);
    } else {
      const lampHousing = new THREE.Mesh(tg(new THREE.SphereGeometry(0.11, 12, 10)), chromeMat);
      lampHousing.position.set(0, 0.56, -0.04);
      const hlLens = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 14)), headlightMat);
      hlLens.rotation.x = Math.PI / 2;
      hlLens.position.set(0, 0.56, 0.05);
      steerPivot.add(lampHousing, hlLens);
    }

    return {
      group,
      tiltGroup,
      wheelMeshes,
      frontWheelPivots,
      headlightMat,
      taillightMat,
      dispose: () => {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  // =========================================================================
  // REALISTIC CARS, VANS & CITY BUSES
  // =========================================================================
  if (type === 'bus') {
    const chassis = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width, 0.9, spec.length)), paintMat);
    chassis.position.y = 0.7;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    const coach = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.97, 1.55, spec.length * 0.97)), paintMat);
    coach.position.y = 1.82;
    coach.castShadow = true;
    const busWindows = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.99, 0.78, spec.length * 0.89)), glassMat);
    busWindows.position.set(0, 1.94, 0.14);
    const goldStripe = new THREE.Mesh(
      tg(new THREE.BoxGeometry(spec.width * 0.99, 0.2, spec.length * 0.98)),
      tm(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35 }))
    );
    goldStripe.position.set(0, 1.28, 0);
    const roofAc = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.55, 0.26, 2.5)), chromeMat);
    roofAc.position.set(0, 2.7, -0.4);
    const routeBoard = new THREE.Mesh(
      tg(new THREE.BoxGeometry(1.35, 0.24, 0.1)),
      tm(new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.8 }))
    );
    routeBoard.position.set(0, 2.42, spec.length * 0.49);
    tiltGroup.add(chassis, coach, busWindows, goldStripe, roofAc, routeBoard);
  } else if (type === 'van') {
    const body = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width, 0.76, spec.length)), paintMat);
    body.position.y = 0.62;
    body.castShadow = true;
    const cab = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.93, 0.78, 1.55)), paintMat);
    cab.position.set(0, 1.32, 1.32);
    cab.castShadow = true;
    const cargo = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.98, 1.32, 3.15)), paintMat);
    cargo.position.set(0, 1.54, -0.88);
    cargo.castShadow = true;
    const stripe = new THREE.Mesh(
      tg(new THREE.BoxGeometry(spec.width * 0.99, 0.24, 3.17)),
      tm(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }))
    );
    stripe.position.set(0, 1.2, -0.88);
    const windshield = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.86, 0.58, 0.14)), glassMat);
    windshield.position.set(0, 1.34, 2.08);
    windshield.rotation.x = -0.22;
    tiltGroup.add(body, cab, cargo, stripe, windshield);
  } else {
    // Contoured Extruded Sedan / Sports Car / SUV / Taxi Silhouette
    const isSports = type === 'sports';
    const isSuv = type === 'suv';
    const hoodH = isSports ? 0.76 : isSuv ? 1.02 : 0.88;
    const roofH = isSports ? 1.24 : isSuv ? 1.66 : 1.44;

    const bodyGeo = tg(
      createContouredCarBodyGeometry(spec.width, spec.length, hoodH, roofH, isSports, isSuv)
    );
    const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    tiltGroup.add(bodyMesh);

    // Side & Front/Rear Glass Greenhouse Inset
    const glassGeo = tg(
      createContouredCarBodyGeometry(spec.width * 0.82, spec.length * 0.56, hoodH + 0.02, roofH - 0.03, isSports, isSuv)
    );
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.z = isSuv ? -0.22 : -0.15;
    tiltGroup.add(glassMesh);

    // Chrome Front Grille
    const grille = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.48, 0.24, 0.1)), chromeMat);
    grille.position.set(0, 0.48, spec.length / 2 + 0.02);
    tiltGroup.add(grille);

    // Side-View Mirrors
    for (const sx of [-spec.width * 0.51, spec.width * 0.51]) {
      const sideMir = new THREE.Mesh(tg(new THREE.BoxGeometry(0.18, 0.11, 0.14)), paintMat);
      sideMir.position.set(sx, hoodH + 0.08, spec.length * 0.16);
      tiltGroup.add(sideMir);
    }

    if (isSports) {
      const wing = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.94, 0.07, 0.34)), darkTrimMat);
      wing.position.set(0, hoodH + 0.24, -spec.length / 2 + 0.26);
      const strutL = new THREE.Mesh(tg(new THREE.BoxGeometry(0.08, 0.22, 0.14)), darkTrimMat);
      strutL.position.set(-0.62, hoodH + 0.11, -spec.length / 2 + 0.26);
      const strutR = strutL.clone();
      strutR.position.x = 0.62;
      tiltGroup.add(wing, strutL, strutR);
    }

    if (type === 'taxi') {
      const sign = new THREE.Mesh(
        tg(new THREE.BoxGeometry(0.68, 0.22, 0.3)),
        tm(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.75 }))
      );
      sign.position.set(0, roofH + 0.12, -0.05);
      tiltGroup.add(sign);
    }

    if (isSuv) {
      const rack = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 0.72, 0.08, 2.2)), darkTrimMat);
      rack.position.set(0, roofH + 0.08, -0.35);
      tiltGroup.add(rack);
    }
  }

  // Front & Rear Bumpers + Headlights & Reactive Brake Taillights
  const fBumper = new THREE.Mesh(tg(new THREE.BoxGeometry(spec.width * 1.0, 0.2, 0.18)), darkTrimMat);
  fBumper.position.set(0, 0.32, spec.length / 2 + 0.04);
  const rBumper = fBumper.clone();
  rBumper.position.z = -spec.length / 2 - 0.04;
  tiltGroup.add(fBumper, rBumper);

  const lightGeo = tg(new THREE.BoxGeometry(0.36, 0.15, 0.1));
  const lightY = type === 'suv' || type === 'bus' ? 0.66 : 0.56;
  for (const sx of [-spec.width * 0.34, spec.width * 0.34]) {
    const hl = new THREE.Mesh(lightGeo, headlightMat);
    hl.position.set(sx, lightY, spec.length / 2 + 0.04);
    const tl = new THREE.Mesh(lightGeo, taillightMat);
    tl.position.set(sx, lightY + 0.04, -spec.length / 2 - 0.04);
    tiltGroup.add(hl, tl);
  }

  // 4 Alloy-Spoked Wheels
  const wheelRadius = type === 'suv' || type === 'van' || type === 'bus' ? 0.43 : 0.36;
  const tireGeo = tg(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.26, 18));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = tg(new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, 0.28, 12));
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = tg(new THREE.CylinderGeometry(wheelRadius * 0.2, wheelRadius * 0.2, 0.29, 10));
  hubGeo.rotateZ(Math.PI / 2);

  const wx = spec.width / 2 - 0.04;
  const wzFront = spec.length / 2 - 0.85;
  const wzRear = -spec.length / 2 + 0.88;

  [
    { x: -wx, z: wzFront, isFront: true },
    { x: wx, z: wzFront, isFront: true },
    { x: -wx, z: wzRear, isFront: false },
    { x: wx, z: wzRear, isFront: false },
  ].forEach((wp) => {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wheelRadius, wp.z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, alloyMat);
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    tire.add(rim, hub);
    tire.castShadow = true;
    pivot.add(tire);
    tiltGroup.add(pivot);
    wheelMeshes.push(tire);
    if (wp.isFront) frontWheelPivots.push(pivot);
  });

  return {
    group,
    tiltGroup,
    wheelMeshes,
    frontWheelPivots,
    headlightMat,
    taillightMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function spawnVehicleInstance(
  scene: THREE.Scene,
  id: string,
  type: VehicleType,
  x: number,
  z: number,
  yaw: number,
  isTraffic = false,
  overrideColor?: number
): VehicleInstance {
  const built = buildVehicleMesh(type, overrideColor);
  built.group.position.set(x, 0, z);
  built.group.rotation.y = yaw;
  scene.add(built.group);

  return {
    id,
    type,
    spec: VEHICLE_SPECS[type],
    group: built.group,
    tiltGroup: built.tiltGroup,
    wheelMeshes: built.wheelMeshes,
    frontWheelPivots: built.frontWheelPivots,
    headlightMat: built.headlightMat,
    taillightMat: built.taillightMat,
    x,
    z,
    yaw,
    speed: 0,
    steerAngle: 0,
    leanAngle: 0,
    braking: false,
    isTraffic,
    turnCooldown: 0,
    dispose: () => {
      scene.remove(built.group);
      built.dispose();
    },
  };
}

export function createInitialCityVehicles(scene: THREE.Scene): VehicleInstance[] {
  const list: VehicleInstance[] = [
    // Parked usable Cars, SUVs, Taxis, Vans, Bus & Motorcycles across the city!
    spawnVehicleInstance(scene, 'park_sedan_downtown', 'sedan', 24, -32, Math.PI),
    spawnVehicleInstance(scene, 'park_sportbike_downtown', 'sportbike', 16, -18, -Math.PI * 0.35, false, 0xdc2626),
    spawnVehicleInstance(scene, 'park_streetbike_cafe', 'streetbike', 95, 22, -Math.PI * 0.5, false, 0x1e293b),
    spawnVehicleInstance(scene, 'park_sports_arcade', 'sports', 92, -24, 0),
    spawnVehicleInstance(scene, 'park_taxi_fuel', 'taxi', -88, 38, Math.PI * 0.5),
    spawnVehicleInstance(scene, 'park_sportbike_west', 'sportbike', -96, 40, Math.PI * 0.2, false, 0x0284c7),
    spawnVehicleInstance(scene, 'park_streetbike_oakwood', 'streetbike', -96, -34, 0, false, 0x059669),
    spawnVehicleInstance(scene, 'park_van_depot', 'van', 106, -98, Math.PI * 0.5),
    spawnVehicleInstance(scene, 'park_suv_shelter', 'suv', 34, 52, 0),
    spawnVehicleInstance(scene, 'park_sports_speedway', 'sports', 0, -186, Math.PI * 0.5),
    spawnVehicleInstance(scene, 'park_sedan_maple', 'sedan', -86, -34, 0),
    spawnVehicleInstance(scene, 'park_suv_park', 'suv', -86, 102, 0),
    spawnVehicleInstance(scene, 'park_taxi_plaza', 'taxi', 16, 22, -Math.PI * 0.5),
    spawnVehicleInstance(scene, 'park_bus_terminal', 'bus', 12, -52, Math.PI * 0.5),
  ];

  // Smart Moving City Traffic (obeys traffic lights, turns at intersections & avoids vehicles/player!)
  const trafficConfigs: Array<{
    type: VehicleType;
    x: number;
    z: number;
    axis: 'x' | 'z';
    dir: 1 | -1;
    color: number;
  }> = [
    { type: 'sedan', x: -73.2, z: -115, axis: 'z', dir: 1, color: 0x3b82f6 },
    { type: 'taxi', x: 73.2, z: 105, axis: 'z', dir: -1, color: 0xfacc15 },
    { type: 'suv', x: -115, z: 73.2, axis: 'x', dir: 1, color: 0x10b981 },
    { type: 'sedan', x: 115, z: -73.2, axis: 'x', dir: -1, color: 0x94a3b8 },
    { type: 'van', x: 143.2, z: -45, axis: 'z', dir: 1, color: 0xe2e8f0 },
    { type: 'sports', x: -45, z: 143.2, axis: 'x', dir: 1, color: 0xf97316 },
    { type: 'bus', x: -3.2, z: -120, axis: 'z', dir: 1, color: 0x0284c7 },
    { type: 'bus', x: 120, z: 73.2, axis: 'x', dir: -1, color: 0x0ea5e9 },
    { type: 'taxi', x: -143.2, z: 50, axis: 'z', dir: -1, color: 0xfacc15 },
    { type: 'sedan', x: 50, z: -184.5, axis: 'x', dir: 1, color: 0x6366f1 },
    { type: 'streetbike', x: -73.2, z: 32, axis: 'z', dir: 1, color: 0x334155 },
    { type: 'sportbike', x: 35, z: -73.2, axis: 'x', dir: -1, color: 0xdc2626 },
  ];

  trafficConfigs.forEach((tc, idx) => {
    const yaw =
      tc.axis === 'z'
        ? tc.dir === 1
          ? 0
          : Math.PI
        : tc.dir === 1
          ? Math.PI / 2
          : -Math.PI / 2;
    const v = spawnVehicleInstance(
      scene,
      `traffic_${idx}`,
      tc.type,
      tc.x,
      tc.z,
      yaw,
      true,
      tc.color
    );
    v.trafficAxis = tc.axis;
    v.trafficDir = tc.dir;
    v.speed = 9.5 + (idx % 3) * 1.5;
    v.turnCooldown = idx * 1.1;
    list.push(v);
  });

  return list;
}

export function updateTrafficVehicles(
  vehicles: VehicleInstance[],
  activePlayerVehicle: VehicleInstance | null,
  playerX: number,
  playerZ: number,
  dt: number,
  elapsed: number,
  isNight: boolean,
  colliders: BoxCollider[]
): void {
  const sig = getTrafficSignalPhase(elapsed);

  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    v.headlightMat.emissiveIntensity = isNight ? 1.85 : 0.45;

    if (v === activePlayerVehicle) {
      v.taillightMat.emissiveIntensity = v.braking ? 2.2 : 0.7;
      continue;
    }

    if (!v.isTraffic) {
      v.taillightMat.emissiveIntensity = 0.25;
      continue;
    }

    v.turnCooldown = Math.max(0, (v.turnCooldown ?? 0) - dt);

    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);
    let shouldYield = false;

    // 1. Check player ahead in forward cone
    const dxP = playerX - v.x;
    const dzP = playerZ - v.z;
    const distP = Math.hypot(dxP, dzP);
    if (distP < 12) {
      const dotP = (dxP * sinY + dzP * cosY) / Math.max(0.01, distP);
      if (dotP > 0.45) shouldYield = true;
    }

    // 2. Avoid other vehicles directly ahead in same direction
    if (!shouldYield) {
      for (let j = 0; j < vehicles.length; j++) {
        if (i === j) continue;
        const other = vehicles[j];
        const dxO = other.x - v.x;
        const dzO = other.z - v.z;
        const distO = Math.hypot(dxO, dzO);
        if (distO < 10.5) {
          const dotO = (dxO * sinY + dzO * cosY) / Math.max(0.01, distO);
          if (dotO > 0.65) {
            shouldYield = true;
            break;
          }
        }
      }
    }

    // 3. Stop cleanly before Red/Amber Traffic Signals at intersections (-70, 0, 70)
    if (!shouldYield && v.trafficAxis && v.trafficDir) {
      const coord = v.trafficAxis === 'z' ? v.z : v.x;
      const crossCoord = v.trafficAxis === 'z' ? v.x : v.z;
      const isSignalAllowed = v.trafficAxis === 'z' ? sig.nsGreen : sig.ewGreen;

      if (!isSignalAllowed && Math.abs(crossCoord) < 150) {
        for (const inter of [-70, 0, 70]) {
          if (Math.abs(crossCoord) < 12 && inter === 0) continue; // skip roundabout core
          const stopLine = inter - v.trafficDir * 11.5;
          const distToStop = (stopLine - coord) * v.trafficDir;
          if (distToStop > 0.5 && distToStop < 11.0) {
            shouldYield = true;
            break;
          }
        }
      }
    }

    const targetCruise = shouldYield ? 0 : v.spec.isBike ? 13.5 : 11.2;
    v.speed = THREE.MathUtils.lerp(v.speed, targetCruise, Math.min(1, dt * (shouldYield ? 6.5 : 3.2)));
    v.taillightMat.emissiveIntensity = shouldYield || v.speed < 2 ? 2.1 : 0.65;

    const nx = v.x + sinY * v.speed * dt;
    const nz = v.z + cosY * v.speed * dt;

    // 4. Turn smoothly onto cross avenues at select intersections (-70, 70, 140)
    if (
      (v.turnCooldown ?? 0) <= 0 &&
      v.speed > 4 &&
      v.trafficAxis &&
      v.trafficDir &&
      Math.abs(nx) < 155 &&
      Math.abs(nz) < 155
    ) {
      const curAxisPos = v.trafficAxis === 'z' ? nz : nx;
      for (const inter of ROAD_LINES) {
        if (inter === 0) continue;
        if (Math.abs(curAxisPos - inter) < 1.2 && ((i + Math.floor(elapsed)) % 3 === 0)) {
          // Turn 90 deg right onto cross avenue lane
          const newAxis = v.trafficAxis === 'z' ? 'x' : 'z';
          const newDir: 1 | -1 =
            v.trafficAxis === 'z' ? (v.trafficDir === 1 ? -1 : 1) : v.trafficDir === 1 ? 1 : -1;
          v.trafficAxis = newAxis;
          v.trafficDir = newDir;
          v.yaw =
            newAxis === 'z'
              ? newDir === 1
                ? 0
                : Math.PI
              : newDir === 1
                ? Math.PI / 2
                : -Math.PI / 2;
          v.turnCooldown = 7.5;
          break;
        }
      }
    }

    let loopedX = nx;
    let loopedZ = nz;
    if (loopedX > 174) loopedX = -174;
    if (loopedX < -174) loopedX = 174;
    if (loopedZ > 174) loopedZ = -174;
    if (loopedZ < -174) loopedZ = 174;

    const res = resolveCircleBoxCollisions(loopedX, loopedZ, v.spec.isBike ? 0.85 : 1.35, colliders, 0);
    v.x = res.x;
    v.z = res.z;
    v.group.position.set(v.x, 0, v.z);
    v.group.rotation.y = v.yaw;

    for (let w = 0; w < v.wheelMeshes.length; w++) {
      v.wheelMeshes[w].rotation.x += (v.speed * dt) / 0.36;
    }
  }
}
