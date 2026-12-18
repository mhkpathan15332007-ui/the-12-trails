import * as THREE from 'three';
import { PlayerSkin } from '../types/game';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'interact'
  | 'sit'
  | 'motorcycle'
  | 'vehicle';

export type HairStyle = 'sidepart' | 'fade' | 'wavy' | 'bob' | 'bun';

export interface HumanoidRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  phase: number;
  dispose: () => void;
}

export interface HumanoidOptions {
  jacketColor: string | number;
  trimColor: string | number;
  scarfColor: string | number;
  shirtColor?: string | number;
  pantsColor?: string | number;
  shoeColor?: string | number;
  skinTone?: number;
  hairColor?: number;
  hairStyle?: HairStyle;
  hasBackpack?: boolean;
  scale?: number;
}

export function createHumanoidRigFromSkin(skin: PlayerSkin): HumanoidRig {
  return createHumanoidRig({
    jacketColor: skin.cloakColor,
    trimColor: skin.trimColor,
    scarfColor: skin.scarfColor,
    shirtColor: '#e2e8f0',
    pantsColor: skin.bodyColor,
    shoeColor: '#1e293b',
    skinTone: 0xe8b996,
    hairColor: 0x221712,
    hairStyle: 'sidepart',
    hasBackpack: false,
    scale: 1,
  });
}

export function createHumanoidRig(opts: HumanoidOptions): HumanoidRig {
  const root = new THREE.Group();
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

  // Realistic PBR clothing & skin materials
  const jacketMat = tm(
    new THREE.MeshStandardMaterial({
      color: opts.jacketColor,
      roughness: 0.72,
      metalness: 0.06,
    })
  );
  const shirtMat = tm(
    new THREE.MeshStandardMaterial({
      color: opts.shirtColor ?? 0xf1f5f9,
      roughness: 0.85,
      metalness: 0.02,
    })
  );
  const trimMat = tm(
    new THREE.MeshStandardMaterial({
      color: opts.trimColor,
      roughness: 0.35,
      metalness: 0.6,
    })
  );
  const collarAccentMat = tm(
    new THREE.MeshStandardMaterial({
      color: opts.scarfColor,
      roughness: 0.76,
    })
  );
  const pantsMat = tm(
    new THREE.MeshStandardMaterial({
      color: opts.pantsColor ?? 0x1e293b,
      roughness: 0.86,
      metalness: 0.03,
    })
  );
  const skinMat = tm(
    new THREE.MeshStandardMaterial({
      color: opts.skinTone ?? 0xe8b996,
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  const hairMat = tm(
    new THREE.MeshStandardMaterial({
      color: opts.hairColor ?? 0x221712,
      roughness: 0.82,
      metalness: 0.05,
    })
  );
  const shoeUpperMat = tm(
    new THREE.MeshStandardMaterial({
      color: opts.shoeColor ?? 0x1f2937,
      roughness: 0.55,
      metalness: 0.08,
    })
  );
  const shoeSoleMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.65,
    })
  );
  const beltLeatherMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x1c140e,
      roughness: 0.52,
      metalness: 0.12,
    })
  );

  // Soft grounded contact shadow
  const shadowGeo = tg(new THREE.CircleGeometry(0.42, 20));
  const shadowMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  if (opts.scale && opts.scale !== 1) {
    bodyPivot.scale.setScalar(opts.scale);
  }
  root.add(bodyPivot);

  // =========================================================================
  // PELVIS & WAIST (y = 0.88 .. 0.99)
  // =========================================================================
  const pelvisGeo = tg(new THREE.CylinderGeometry(0.165, 0.175, 0.17, 14));
  pelvisGeo.scale(1.22, 1, 0.78);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.position.y = 0.9;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Leather belt + metallic buckle
  const beltGeo = tg(new THREE.CylinderGeometry(0.172, 0.172, 0.045, 16));
  beltGeo.scale(1.23, 1, 0.8);
  const belt = new THREE.Mesh(beltGeo, beltLeatherMat);
  belt.position.y = 0.99;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(tg(new THREE.BoxGeometry(0.065, 0.042, 0.024)), trimMat);
  buckle.position.set(0, 0.99, 0.135);
  bodyPivot.add(buckle);

  // =========================================================================
  // SCULPTED HUMAN TORSO (Anatomical Lathe Profile: Waist -> Chest -> Shoulders)
  // =========================================================================
  const torso = new THREE.Group();
  torso.position.set(0, 1.0, 0);
  bodyPivot.add(torso);

  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.165, 0.01),
    new THREE.Vector2(0.158, 0.14), // natural waist taper
    new THREE.Vector2(0.192, 0.34), // ribcage
    new THREE.Vector2(0.208, 0.45), // broad chest
    new THREE.Vector2(0.165, 0.54), // shoulder slope
    new THREE.Vector2(0.075, 0.57), // neck base
    new THREE.Vector2(0.0, 0.57),
  ];
  const torsoGeo = tg(new THREE.LatheGeometry(torsoPts, 18));
  torsoGeo.scale(1.18, 1, 0.72);
  const chest = new THREE.Mesh(torsoGeo, jacketMat);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Inner crew/henley shirt chest V-panel & front jacket lapels
  const shirtFrontGeo = tg(new THREE.CylinderGeometry(0.072, 0.055, 0.32, 10));
  shirtFrontGeo.scale(1.1, 1, 0.65);
  const shirtFront = new THREE.Mesh(shirtFrontGeo, shirtMat);
  shirtFront.position.set(0, 0.38, 0.095);
  torso.add(shirtFront);

  // Jacket collar + asymmetric zipper / seam line
  const collarGeo = tg(new THREE.TorusGeometry(0.105, 0.026, 8, 18, Math.PI * 1.45));
  const collar = new THREE.Mesh(collarGeo, collarAccentMat);
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 0.545, -0.005);
  torso.add(collar);

  const zipperStrip = new THREE.Mesh(tg(new THREE.BoxGeometry(0.016, 0.34, 0.015)), trimMat);
  zipperStrip.position.set(0, 0.18, 0.142);
  torso.add(zipperStrip);

  // Pocket flaps for realistic jacket detail
  for (const sx of [-0.115, 0.115]) {
    const pocket = new THREE.Mesh(tg(new THREE.BoxGeometry(0.085, 0.025, 0.022)), trimMat);
    pocket.position.set(sx, 0.15, 0.128);
    pocket.rotation.y = sx * 1.4;
    torso.add(pocket);
  }

  // Optional slim urban courier bag (when enabled)
  if (opts.hasBackpack) {
    const pack = new THREE.Mesh(tg(new THREE.BoxGeometry(0.28, 0.36, 0.11)), trimMat);
    pack.position.set(0, 0.28, -0.17);
    pack.castShadow = true;
    torso.add(pack);
  }

  // =========================================================================
  // NATURAL HUMAN HEAD, FACE & HAIRSTYLE (y ~ 1.62 .. 1.84)
  // =========================================================================
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  torso.add(head);

  const neck = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.056, 0.068, 0.11, 12)), skinMat);
  neck.position.set(0, 0.04, 0.005);
  head.add(neck);

  // Cranium + natural jaw taper
  const skullGeo = tg(new THREE.SphereGeometry(0.118, 18, 16));
  skullGeo.scale(0.88, 1.12, 0.96);
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.position.set(0, 0.185, 0.01);
  skull.castShadow = true;
  head.add(skull);

  // Chin / Jawline fullness
  const jawGeo = tg(new THREE.SphereGeometry(0.082, 12, 10));
  jawGeo.scale(0.86, 0.85, 0.88);
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.position.set(0, 0.125, 0.036);
  head.add(jaw);

  // Nose bridge
  const noseGeo = tg(new THREE.ConeGeometry(0.018, 0.048, 6));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.rotation.x = Math.PI * 0.44;
  nose.position.set(0, 0.175, 0.122);
  head.add(nose);

  // Ears (left & right)
  const earGeo = tg(new THREE.SphereGeometry(0.025, 8, 8));
  earGeo.scale(0.45, 1.15, 0.72);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.104, 0.18, 0.002);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.104, 0.18, 0.002);
  head.add(earL, earR);

  // Natural eyes (sclera + dark iris + subtle eyebrow)
  const scleraMat = tm(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }));
  const irisMat = tm(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 }));
  const lipMat = tm(new THREE.MeshStandardMaterial({ color: 0xb97a6b, roughness: 0.7 }));

  const scleraGeo = tg(new THREE.SphereGeometry(0.017, 8, 8));
  scleraGeo.scale(1.15, 0.75, 0.55);
  const irisGeo = tg(new THREE.SphereGeometry(0.01, 8, 8));
  const browGeo = tg(new THREE.BoxGeometry(0.036, 0.009, 0.012));

  for (const sx of [-0.038, 0.038]) {
    const sc = new THREE.Mesh(scleraGeo, scleraMat);
    sc.position.set(sx, 0.195, 0.106);
    const ir = new THREE.Mesh(irisGeo, irisMat);
    ir.position.set(sx, 0.195, 0.112);
    const br = new THREE.Mesh(browGeo, hairMat);
    br.position.set(sx, 0.218, 0.108);
    br.rotation.z = sx < 0 ? 0.06 : -0.06;
    head.add(sc, ir, br);
  }

  // Subtle natural mouth
  const mouth = new THREE.Mesh(tg(new THREE.BoxGeometry(0.042, 0.009, 0.012)), lipMat);
  mouth.position.set(0, 0.132, 0.104);
  head.add(mouth);

  // Realistic Layered Hairstyles
  const hairStyle = opts.hairStyle ?? 'sidepart';
  const hairCapGeo = tg(new THREE.SphereGeometry(0.125, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
  hairCapGeo.scale(0.91, 1.08, 1.0);
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.position.set(0, 0.205, -0.006);
  hairCap.rotation.x = -0.22;
  head.add(hairCap);

  const hairBackGeo = tg(new THREE.CylinderGeometry(0.102, 0.088, 0.11, 12, 1, false, Math.PI * 0.55, Math.PI * 0.9));
  const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
  hairBack.position.set(0, 0.18, -0.012);
  head.add(hairBack);

  if (hairStyle === 'sidepart' || hairStyle === 'wavy') {
    const crestGeo = tg(new THREE.SphereGeometry(0.085, 12, 10));
    crestGeo.scale(1.05, 0.58, 1.35);
    const crest = new THREE.Mesh(crestGeo, hairMat);
    crest.position.set(hairStyle === 'sidepart' ? -0.015 : 0, 0.285, 0.025);
    crest.rotation.x = 0.15;
    head.add(crest);
  } else if (hairStyle === 'bob') {
    const sideLockGeo = tg(new THREE.CapsuleGeometry(0.036, 0.12, 4, 8));
    const lockL = new THREE.Mesh(sideLockGeo, hairMat);
    lockL.position.set(-0.095, 0.16, -0.02);
    const lockR = new THREE.Mesh(sideLockGeo, hairMat);
    lockR.position.set(0.095, 0.16, -0.02);
    head.add(lockL, lockR);
  } else if (hairStyle === 'bun') {
    const bun = new THREE.Mesh(tg(new THREE.SphereGeometry(0.052, 10, 10)), hairMat);
    bun.position.set(0, 0.25, -0.115);
    head.add(bun);
  }

  // =========================================================================
  // ARMS WITH SLEEVES, FOREARMS & ARTICULATED HANDS
  // =========================================================================
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; forearm: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.242, 0.465, 0);
    torso.add(shoulder);

    // Shoulder deltoid cap
    const delt = new THREE.Mesh(tg(new THREE.SphereGeometry(0.068, 10, 10)), jacketMat);
    delt.castShadow = true;
    shoulder.add(delt);

    const upper = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.058, 0.05, 0.27, 12)), jacketMat);
    upper.position.y = -0.135;
    upper.castShadow = true;
    shoulder.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.27, 0);
    shoulder.add(forearm);

    const lower = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.049, 0.038, 0.23, 12)), jacketMat);
    lower.position.y = -0.115;
    forearm.add(lower);

    // Wrist skin + articulated palm + fingers + thumb
    const wrist = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.034, 0.03, 0.04, 10)), skinMat);
    wrist.position.y = -0.245;
    forearm.add(wrist);

    const palm = new THREE.Mesh(tg(new THREE.BoxGeometry(0.038, 0.078, 0.066)), skinMat);
    palm.position.set(0, -0.295, 0.008);
    forearm.add(palm);

    const fingers = new THREE.Mesh(tg(new THREE.BoxGeometry(0.032, 0.062, 0.056)), skinMat);
    fingers.position.set(0, -0.355, 0.012);
    fingers.rotation.x = 0.14;
    forearm.add(fingers);

    const thumb = new THREE.Mesh(tg(new THREE.CapsuleGeometry(0.012, 0.036, 4, 6)), skinMat);
    thumb.position.set(-side * 0.018, -0.295, 0.042);
    thumb.rotation.x = 0.45;
    forearm.add(thumb);

    return { shoulder, forearm };
  };

  const armL = makeArm(-1);
  const armR = makeArm(1);

  // =========================================================================
  // ARTICULATED LEGS & REALISTIC SNEAKERS / SHOES
  // =========================================================================
  const makeLeg = (
    side: -1 | 1
  ): { hip: THREE.Group; shin: THREE.Group; foot: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.108, 0.85, 0);
    bodyPivot.add(hip);

    const thigh = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.086, 0.068, 0.41, 12)), pantsMat);
    thigh.position.y = -0.205;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.41, 0);
    hip.add(shin);

    const knee = new THREE.Mesh(tg(new THREE.SphereGeometry(0.066, 10, 8)), pantsMat);
    shin.add(knee);

    const calf = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.065, 0.05, 0.36, 12)), pantsMat);
    calf.position.y = -0.18;
    calf.castShadow = true;
    shin.add(calf);

    // Ankle + Realistic Sneaker (Outsole + Midsole + Upper + Toe Cap)
    const foot = new THREE.Group();
    foot.position.set(0, -0.37, 0);
    shin.add(foot);

    const sole = new THREE.Mesh(tg(new THREE.BoxGeometry(0.112, 0.032, 0.255)), shoeSoleMat);
    sole.position.set(0, -0.052, 0.048);
    sole.castShadow = true;
    foot.add(sole);

    const upperShoe = new THREE.Mesh(tg(new THREE.BoxGeometry(0.108, 0.064, 0.225)), shoeUpperMat);
    upperShoe.position.set(0, -0.008, 0.036);
    upperShoe.castShadow = true;
    foot.add(upperShoe);

    const toeCap = new THREE.Mesh(
      tg(new THREE.SphereGeometry(0.055, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      shoeUpperMat
    );
    toeCap.scale.set(0.95, 0.72, 1.35);
    toeCap.position.set(0, -0.035, 0.125);
    foot.add(toeCap);

    return { hip, shin, foot };
  };

  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm: armL.shoulder,
    rightArm: armR.shoulder,
    leftForearm: armL.forearm,
    rightForearm: armR.forearm,
    leftLeg: legL.hip,
    rightLeg: legR.hip,
    leftShin: legL.shin,
    rightShin: legR.shin,
    leftFoot: legL.foot,
    rightFoot: legR.foot,
    phase: 0,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function animateHumanoidRig(
  rig: HumanoidRig,
  state: CharacterAnimState,
  dt: number,
  elapsed: number,
  steerLean = 0
): void {
  const k = Math.min(1, dt * 13);

  if (state === 'vehicle') {
    rig.root.visible = false;
    return;
  }
  rig.root.visible = true;

  if (state === 'motorcycle') {
    // Seated rider straddling the motorcycle frame, gripping handlebars
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, -0.22, k);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, steerLean, k);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.34, k);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, 0, k);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, -0.22, k);
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, -steerLean * 0.4, k);

    // Legs straddled out & knees bent on footpegs
    rig.leftLeg.rotation.set(-0.92, 0.14, -0.26);
    rig.rightLeg.rotation.set(-0.92, -0.14, 0.26);
    rig.leftShin.rotation.x = 1.15;
    rig.rightShin.rotation.x = 1.15;
    rig.leftFoot.rotation.x = -0.18;
    rig.rightFoot.rotation.x = -0.18;

    // Arms reaching forward to handlebars
    rig.leftArm.rotation.set(-0.95, 0, 0.12);
    rig.rightArm.rotation.set(-0.95, 0, -0.12);
    rig.leftForearm.rotation.x = -0.35;
    rig.rightForearm.rotation.x = -0.35;
    return;
  }

  rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, k);
  rig.leftLeg.rotation.y = THREE.MathUtils.lerp(rig.leftLeg.rotation.y, 0, k);
  rig.rightLeg.rotation.y = THREE.MathUtils.lerp(rig.rightLeg.rotation.y, 0, k);
  rig.leftLeg.rotation.z = THREE.MathUtils.lerp(rig.leftLeg.rotation.z, 0, k);
  rig.rightLeg.rotation.z = THREE.MathUtils.lerp(rig.rightLeg.rotation.z, 0, k);
  rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0, k);

  if (state === 'sit') {
    // Seated comfortably on park bench
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, -0.38, k);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, -0.06, k);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, 0, k);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, -1.45, k);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -1.45, k);
    rig.leftShin.rotation.x = THREE.MathUtils.lerp(rig.leftShin.rotation.x, 1.42, k);
    rig.rightShin.rotation.x = THREE.MathUtils.lerp(rig.rightShin.rotation.x, 1.42, k);
    rig.leftFoot.rotation.x = 0;
    rig.rightFoot.rotation.x = 0;
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.45, k);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.45, k);
    rig.leftForearm.rotation.x = THREE.MathUtils.lerp(rig.leftForearm.rotation.x, -0.55, k);
    rig.rightForearm.rotation.x = THREE.MathUtils.lerp(rig.rightForearm.rotation.x, -0.55, k);
    rig.head.rotation.y = Math.sin(elapsed * 0.7 + rig.phase) * 0.16;
    return;
  }

  if (state === 'walk' || state === 'run') {
    const speed = state === 'run' ? 12.2 : 7.6;
    const amp = state === 'run' ? 0.86 : 0.52;
    rig.phase += dt * speed;
    const s = Math.sin(rig.phase);
    const c = Math.cos(rig.phase);

    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, s * amp, k);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -s * amp, k);

    rig.leftShin.rotation.x = THREE.MathUtils.lerp(
      rig.leftShin.rotation.x,
      Math.max(0.05, -c * (state === 'run' ? 0.98 : 0.58)),
      k
    );
    rig.rightShin.rotation.x = THREE.MathUtils.lerp(
      rig.rightShin.rotation.x,
      Math.max(0.05, c * (state === 'run' ? 0.98 : 0.58)),
      k
    );
    rig.leftFoot.rotation.x = THREE.MathUtils.lerp(rig.leftFoot.rotation.x, -s * 0.22, k);
    rig.rightFoot.rotation.x = THREE.MathUtils.lerp(rig.rightFoot.rotation.x, s * 0.22, k);

    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -s * amp * 0.82, k);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, s * amp * 0.82, k);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, 0.04, k);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, -0.04, k);
    rig.leftForearm.rotation.x = THREE.MathUtils.lerp(
      rig.leftForearm.rotation.x,
      state === 'run' ? -1.05 : -0.38,
      k
    );
    rig.rightForearm.rotation.x = THREE.MathUtils.lerp(
      rig.rightForearm.rotation.x,
      state === 'run' ? -1.05 : -0.38,
      k
    );

    rig.torso.rotation.x = THREE.MathUtils.lerp(
      rig.torso.rotation.x,
      state === 'run' ? 0.19 : 0.05,
      k
    );
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, s * 0.07, k);
    rig.bodyPivot.position.y = Math.abs(c) * (state === 'run' ? 0.075 : 0.035);
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, 0, k);
  } else if (state === 'jump') {
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, -0.58, k);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0.34, k);
    rig.leftShin.rotation.x = THREE.MathUtils.lerp(rig.leftShin.rotation.x, 0.78, k);
    rig.rightShin.rotation.x = THREE.MathUtils.lerp(rig.rightShin.rotation.x, 0.36, k);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -1.25, k);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -1.25, k);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, -0.26, k);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, 0.26, k);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.12, k);
    rig.bodyPivot.position.y = 0;
  } else if (state === 'interact') {
    const wave = Math.sin(elapsed * 6.5) * 0.26;
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, 0, k);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0, k);
    rig.leftShin.rotation.x = THREE.MathUtils.lerp(rig.leftShin.rotation.x, 0, k);
    rig.rightShin.rotation.x = THREE.MathUtils.lerp(rig.rightShin.rotation.x, 0, k);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.95 + wave, k);
    rig.rightForearm.rotation.x = THREE.MathUtils.lerp(rig.rightForearm.rotation.x, -0.55, k);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, 0.04, k);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.03, k);
    rig.bodyPivot.position.y = 0;
  } else {
    // Natural human idle breathing + relaxed stance
    const breath = Math.sin(elapsed * 2.0 + rig.phase);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, 0.02, k);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -0.02, k);
    rig.leftShin.rotation.x = THREE.MathUtils.lerp(rig.leftShin.rotation.x, 0.02, k);
    rig.rightShin.rotation.x = THREE.MathUtils.lerp(rig.rightShin.rotation.x, 0.02, k);
    rig.leftFoot.rotation.x = THREE.MathUtils.lerp(rig.leftFoot.rotation.x, 0, k);
    rig.rightFoot.rotation.x = THREE.MathUtils.lerp(rig.rightFoot.rotation.x, 0, k);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, breath * 0.035, k);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -breath * 0.035, k);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, 0.06, k);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, -0.06, k);
    rig.leftForearm.rotation.x = THREE.MathUtils.lerp(rig.leftForearm.rotation.x, -0.14, k);
    rig.rightForearm.rotation.x = THREE.MathUtils.lerp(rig.rightForearm.rotation.x, -0.14, k);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, breath * 0.018, k);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, 0, k);
    rig.head.rotation.y = Math.sin(elapsed * 0.85 + rig.phase) * 0.12;
    rig.bodyPivot.position.y = (breath + 1) * 0.008;
  }
}

export interface DogCompanionHandle {
  group: THREE.Group;
  tail: THREE.Mesh;
  legs: THREE.Mesh[];
  dispose: () => void;
}

export function createDogCompanion(): DogCompanionHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const furMat = new THREE.MeshStandardMaterial({ color: 0xd99b4e, roughness: 0.78 });
  const earMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.82 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
  mats.push(furMat, earMat, noseMat, collarMat);

  const bodyGeo = new THREE.CapsuleGeometry(0.18, 0.44, 6, 12);
  bodyGeo.rotateX(Math.PI / 2);
  const headGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const snoutGeo = new THREE.CapsuleGeometry(0.068, 0.1, 4, 8);
  snoutGeo.rotateX(Math.PI / 2);
  const noseGeo = new THREE.SphereGeometry(0.032, 6, 6);
  const earGeo = new THREE.CapsuleGeometry(0.038, 0.09, 4, 6);
  const legGeo = new THREE.CylinderGeometry(0.048, 0.036, 0.3, 8);
  const tailGeo = new THREE.CylinderGeometry(0.025, 0.042, 0.32, 8);
  const collarGeo = new THREE.TorusGeometry(0.13, 0.025, 8, 14);
  geos.push(bodyGeo, headGeo, snoutGeo, noseGeo, earGeo, legGeo, tailGeo, collarGeo);

  const body = new THREE.Mesh(bodyGeo, furMat);
  body.position.y = 0.42;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(headGeo, furMat);
  head.position.set(0, 0.62, 0.34);
  head.castShadow = true;
  group.add(head);

  const snout = new THREE.Mesh(snoutGeo, furMat);
  snout.position.set(0, 0.56, 0.5);
  group.add(snout);

  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.57, 0.6);
  group.add(nose);

  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.rotation.x = Math.PI * 0.45;
  collar.position.set(0, 0.52, 0.25);
  group.add(collar);

  const earL = new THREE.Mesh(earGeo, earMat);
  earL.position.set(-0.135, 0.58, 0.32);
  earL.rotation.z = 0.22;
  const earR = new THREE.Mesh(earGeo, earMat);
  earR.position.set(0.135, 0.58, 0.32);
  earR.rotation.z = -0.22;
  group.add(earL, earR);

  const tail = new THREE.Mesh(tailGeo, furMat);
  tail.position.set(0, 0.54, -0.4);
  tail.rotation.x = -0.65;
  group.add(tail);

  const legs: THREE.Mesh[] = [];
  const legOffsets: Array<[number, number]> = [
    [-0.12, 0.24],
    [0.12, 0.24],
    [-0.12, -0.24],
    [0.12, -0.24],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 0.15, lz);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
  });

  return {
    group,
    tail,
    legs,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
