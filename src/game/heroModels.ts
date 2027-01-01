import * as THREE from 'three';
import {
  createAnimeHead,
  createStarEmblem,
  createTaperedTubeGeometry,
  curveGeometryOnX,
  makeHairMaterial,
} from './heroSculpt';
import type { Team } from './types';

export interface HeroModelRefs {
  group: THREE.Group;
  weaponPivot: THREE.Group;
  leftArm?: THREE.Group;
  headGroup?: THREE.Group;
  shieldMesh: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  flowPart?: THREE.Object3D;
  skirtPart?: THREE.Object3D;
  hairFlow?: THREE.Object3D;
  staffOrb?: THREE.Object3D;
  shoulderDrone?: THREE.Group;
  droneRotors?: THREE.Object3D[];
}

export interface WispDroneModelRefs {
  group: THREE.Group;
  rotors: THREE.Object3D[];
  eye: THREE.Mesh;
  syringe: THREE.Group;
}

/**
 * Ethereal Spirit Wisp Companion / Deployed Healing Lantern-Butterfly Drone.
 * Keeps the exact WispDroneModelRefs contract for both lobby shoulder hover and in-game E skill.
 */
export function createWispDroneModel(team: Team): WispDroneModelRefs {
  const isBlue = team === 'blue';
  const group = new THREE.Group();

  const glowHex = isBlue ? 0x38bdf8 : 0xfb7185;
  const glowEmissive = isBlue ? 0x06b6d4 : 0xe11d48;

  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0xeef8ff,
    roughness: 0.28,
    metalness: 0.35,
  });
  pearlMat.userData.__skinRole = 'primary';
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe3ae3c,
    roughness: 0.24,
    metalness: 0.85,
  });
  goldMat.userData.__skinRole = 'secondary';
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: glowEmissive,
    emissiveIntensity: 2.1,
    roughness: 0.08,
    metalness: 0.08,
    clearcoat: 1.0,
  });
  coreMat.userData.__skinRole = 'accent';
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: glowHex,
    emissive: glowEmissive,
    emissiveIntensity: 1.2,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  wingMat.userData.__skinRole = 'accent';

  // Luminous spirit orb core
  const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), coreMat);
  eye.scale.set(0.95, 1.18, 0.95);
  group.add(eye);

  // Delicate golden astrolabe ring framing the wisp core
  const haloA = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 12, 32), goldMat);
  haloA.rotation.x = Math.PI / 3;
  group.add(haloA);

  const haloB = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 12, 32), pearlMat);
  haloB.rotation.y = Math.PI / 3;
  group.add(haloB);

  // Top crown jewel
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 6), goldMat);
  crown.position.y = 0.26;
  group.add(crown);

  // 4 sculpted spirit butterfly wings spinning/fluttering as rotors
  const rotors: THREE.Object3D[] = [];
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.22, 0.24, 0.34, 0.14);
  wingShape.quadraticCurveTo(0.38, -0.02, 0.16, -0.1);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  wingGeo.translate(0, 0, -0.006);

  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group();
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    pivot.rotation.y = angle;
    const petal = new THREE.Mesh(wingGeo, wingMat);
    petal.position.set(0.14, 0.02, 0);
    petal.rotation.x = 0.24;
    pivot.add(petal);
    group.add(pivot);
    rotors.push(pivot);
  }

  // Hanging spirit crystal pendant (keeps syringe ref for engine compatibility)
  const syringe = new THREE.Group();
  syringe.position.set(0, -0.22, 0);
  const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), coreMat);
  pendant.scale.set(0.75, 1.5, 0.75);
  syringe.add(pendant);
  group.add(syringe);

  return { group, rotors, eye, syringe };
}

export function buildGunnerModel(team: Team, skinColor: number, goldMat: THREE.Material): HeroModelRefs {
  const isBlue = team === 'blue';
  const group = new THREE.Group();

  const cyanHex = isBlue ? 0x0ea5e9 : 0xf43f5e;
  const cyanEmissive = isBlue ? 0x06b6d4 : 0xe11d48;

  const coatMat = new THREE.MeshStandardMaterial({ color: 0x111622, roughness: 0.56, metalness: 0.18, side: THREE.DoubleSide });
  coatMat.userData.__skinRole = 'primary';
  const coatInnerMat = new THREE.MeshStandardMaterial({ color: 0x0a101d, roughness: 0.65, metalness: 0.14, side: THREE.DoubleSide });
  coatInnerMat.userData.__skinRole = 'secondary';
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x1b2333, roughness: 0.5, metalness: 0.34 });
  vestMat.userData.__skinRole = 'secondary';
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x141923, roughness: 0.72, metalness: 0.08 });
  pantMat.userData.__skinRole = 'secondary';
  const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x242e40, roughness: 0.28, metalness: 0.82 });
  gunMetalMat.userData.__skinRole = 'metal';
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.86 });
  steelMat.userData.__skinRole = 'primary';
  const hairMat = makeHairMaterial(0x101624, 0.54, 0.08);
  const hairShadeMat = makeHairMaterial(0x1e293b, 0.5, 0.1);
  const glowMat = new THREE.MeshStandardMaterial({
    color: cyanHex,
    emissive: cyanEmissive,
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.12,
  });
  glowMat.userData.__skinRole = 'accent';

  // --- Sleek Athletic Legs & Combat Boots (hip pivot y=1.46, sole at -1.46 => y=0.0) ---
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 1.46, 0);
  rightLeg.position.set(0.18, 1.46, 0);

  const legProfile = [
    new THREE.Vector2(0.0, -1.2),
    new THREE.Vector2(0.105, -1.16),
    new THREE.Vector2(0.115, -0.76),
    new THREE.Vector2(0.136, -0.45),
    new THREE.Vector2(0.152, -0.14),
    new THREE.Vector2(0.132, 0.04),
    new THREE.Vector2(0.0, 0.06),
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 24);

  const buildLeg = (leg: THREE.Group, side: number) => {
    const pant = new THREE.Mesh(legGeo, pantMat);
    pant.scale.set(0.95, 1.0, 1.02);
    pant.castShadow = true;
    leg.add(pant);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.018, 10, 24), vestMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = -0.26;
    leg.add(strap);

    const strapGlow = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 0.05), glowMat);
    strapGlow.position.set(side * 0.148, -0.26, -0.02);
    leg.add(strapGlow);

    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.16, 0.09), gunMetalMat);
    knee.position.set(0, -0.68, -0.11);
    leg.add(knee);

    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.108, 0.42, 20, 1), coatMat);
    bootShaft.position.y = -1.12;
    bootShaft.castShadow = true;
    leg.add(bootShaft);

    const bootGlow = new THREE.Mesh(new THREE.TorusGeometry(0.117, 0.012, 8, 24), glowMat);
    bootGlow.rotation.x = Math.PI / 2;
    bootGlow.position.y = -0.98;
    leg.add(bootGlow);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.24, 8, 18), coatMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.02, 0.92, 0.72);
    shoe.position.set(0, -1.385, -0.08);
    shoe.castShadow = true;
    leg.add(shoe);

    const soleStrip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.026, 0.4), glowMat);
    soleStrip.position.set(0, -1.442, -0.08);
    leg.add(soleStrip);
  };
  buildLeg(leftLeg, -1);
  buildLeg(rightLeg, 1);
  group.add(leftLeg, rightLeg);

  // --- Pelvis, Belt & V-Tapered Athletic Cyber Torso ---
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), pantMat);
  pelvis.scale.set(1.08, 0.56, 0.78);
  pelvis.position.set(0, 1.5, 0);
  group.add(pelvis);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.036, 12, 28), gunMetalMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.12, 0.8, 1);
  belt.position.y = 1.61;
  group.add(belt);

  const beltCore = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.05), glowMat);
  beltCore.position.set(0, 1.61, -0.21);
  group.add(beltCore);

  // Slim V-taper inner tech vest
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.04),
    new THREE.Vector2(0.24, 0.34),
    new THREE.Vector2(0.35, 0.66),
    new THREE.Vector2(0.38, 0.84),
    new THREE.Vector2(0.2, 0.94),
    new THREE.Vector2(0.0, 0.96),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 28), vestMat);
  torso.scale.set(1.06, 1.0, 0.72);
  torso.position.set(0, 1.58, 0);
  torso.castShadow = true;
  group.add(torso);

  // Sleek glowing cyan tech sternum crystal & subtle cyber circuit ribs
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), glowMat);
  chestCore.scale.set(0.85, 1.35, 0.38);
  chestCore.position.set(0, 2.2, -0.265);
  group.add(chestCore);

  for (const sx of [-1, 1]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.32, 0.03), glowMat);
    rib.position.set(sx * 0.068, 1.98, -0.235);
    rib.rotation.z = sx * -0.14;
    group.add(rib);
  }

  // --- Tailored Black High-Collar Cyber Trenchcoat with Glowing Cyan Lapels ---
  const coatUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.27, 0.84, 28, 1, true, Math.PI * 0.16, Math.PI * 1.68),
    coatMat
  );
  coatUpper.scale.set(1.08, 1.0, 0.76);
  coatUpper.position.set(0, 2.02, 0.01);
  coatUpper.castShadow = true;
  group.add(coatUpper);

  for (const side of [-1, 1]) {
    const lapelShape = new THREE.Shape();
    lapelShape.moveTo(0, 0);
    lapelShape.lineTo(0.095, 0.12);
    lapelShape.lineTo(0.11, 0.78);
    lapelShape.lineTo(0.015, 0.82);
    lapelShape.closePath();
    const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    const lapel = new THREE.Mesh(lapelGeo, coatMat);
    lapel.position.set(side * 0.13, 1.65, -0.22);
    lapel.rotation.y = side * 0.14;
    lapel.rotation.z = side * -0.09;
    if (side < 0) lapel.scale.x = -1;
    group.add(lapel);

    const lapelTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.76, 0.022), glowMat);
    lapelTrim.position.set(side * 0.145, 2.04, -0.245);
    lapelTrim.rotation.z = side * -0.1;
    group.add(lapelTrim);
  }

  // Open-V High-Collar cyber trench collar (wraps back & sides cleanly without blocking face)
  const collarShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.2, 0.24, 28, 1, true, -Math.PI * 0.74, Math.PI * 1.48),
    coatMat
  );
  collarShell.position.set(0, 2.52, 0.02);
  group.add(collarShell);

  const collarRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.235, 0.014, 10, 28, Math.PI * 1.44),
    glowMat
  );
  collarRim.rotation.x = Math.PI / 2;
  collarRim.rotation.z = -Math.PI * 0.22;
  collarRim.position.set(0, 2.63, 0.02);
  group.add(collarRim);

  // Sculpted tapered shoulder lapels with glowing cyan edge stripes
  for (const side of [-1, 1]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.078, 0.24), coatMat);
    ep.position.set(side * 0.39, 2.43, 0);
    ep.rotation.z = side * -0.24;
    ep.castShadow = true;
    group.add(ep);

    const epGlow = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.022, 0.04), glowMat);
    epGlow.position.set(side * 0.39, 2.465, -0.075);
    epGlow.rotation.z = side * -0.24;
    group.add(epGlow);
  }

  // Sweeping Split Trenchcoat Tails (`flowPart`)
  const flowPart = new THREE.Group();
  flowPart.position.set(0, 1.62, 0.03);
  group.add(flowPart);

  const tailShape = new THREE.Shape();
  tailShape.moveTo(-0.28, 0.0);
  tailShape.lineTo(0.28, 0.0);
  tailShape.lineTo(0.48, -1.06);
  tailShape.lineTo(0.11, -0.94);
  tailShape.lineTo(0.05, -0.44);
  tailShape.lineTo(-0.05, -0.44);
  tailShape.lineTo(-0.11, -0.94);
  tailShape.lineTo(-0.48, -1.06);
  tailShape.closePath();

  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  curveGeometryOnX(tailGeo, 0.42, 0.16);
  const coatTail = new THREE.Mesh(tailGeo, coatInnerMat);
  coatTail.position.set(0, 0, 0.25);
  coatTail.castShadow = true;
  flowPart.add(coatTail);

  for (const sx of [-1, 1]) {
    const hemGlow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.024, 0.035), glowMat);
    hemGlow.position.set(sx * 0.27, -0.98, 0.37);
    hemGlow.rotation.z = sx * 0.24;
    hemGlow.rotation.y = sx * -0.28;
    flowPart.add(hemGlow);
  }

  // --- Left Arm (trench sleeve + cyan cuff + dark tactical glove) ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 2.36, 0);
  leftArm.rotation.set(0.14, 0.12, 0.12);
  leftArm.userData.baseRotX = 0.14;
  group.add(leftArm);

  const upperArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.34, 10, 20), coatMat);
  upperArmL.position.y = -0.22;
  upperArmL.castShadow = true;
  leftArm.add(upperArmL);
  const forearmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.32, 10, 20), coatMat);
  forearmL.position.set(0, -0.56, -0.05);
  forearmL.rotation.x = 0.22;
  leftArm.add(forearmL);
  const cuffL = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 8, 20), glowMat);
  cuffL.rotation.x = Math.PI / 2;
  cuffL.position.set(0, -0.7, -0.09);
  leftArm.add(cuffL);
  const gloveL = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 14), vestMat);
  gloveL.position.set(0, -0.82, -0.11);
  leftArm.add(gloveL);

  // --- Neck & Sleek Anime Head + Full Layered Spiky Jet-Black Anime Hair ---
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.84, metalness: 0.0 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.106, 0.22, 18, 1), skinMat);
  neck.position.set(0, 2.54, 0);
  group.add(neck);

  const headGroup = createAnimeHead(0.24, skinColor, {
    irisHex: isBlue ? '#0284c7' : '#fb7185',
    irisBottomHex: '#bae6fd',
    browHex: '#0f172a',
    serious: true,
    sharpEyes: true,
  });
  headGroup.position.set(0, 2.83, -0.02);
  group.add(headGroup);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.254, 24, 20), hairMat);
  hairCap.scale.set(0.99, 1.07, 1.03);
  hairCap.position.set(0, 0.04, 0.03);
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  const addLock = (pts: Array<[number, number, number]>, rBase: number, rMid: number, shade = false) => {
    const geo = createTaperedTubeGeometry(
      pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      (t) => (t < 0.3 ? rBase * (0.85 + 0.3 * (t / 0.3)) : rMid * Math.pow(1 - (t - 0.3) / 0.7, 0.78)),
      14,
      10,
      0.56,
      'z'
    );
    const m = new THREE.Mesh(geo, shade ? hairShadeMat : hairMat);
    m.castShadow = true;
    headGroup.add(m);
  };

  // Cohesive layered crown spikes
  addLock([[0, 0.22, 0.0], [0.04, 0.34, 0.06], [0.1, 0.39, 0.16]], 0.085, 0.095, true);
  addLock([[-0.08, 0.21, 0.02], [-0.18, 0.32, 0.08], [-0.24, 0.34, 0.18]], 0.082, 0.09, false);
  addLock([[0.1, 0.21, 0.02], [0.2, 0.31, 0.08], [0.26, 0.33, 0.17]], 0.082, 0.09, false);
  addLock([[-0.18, 0.15, 0.06], [-0.28, 0.21, 0.12], [-0.32, 0.18, 0.22]], 0.075, 0.08, true);
  addLock([[0.18, 0.15, 0.06], [0.28, 0.21, 0.12], [0.32, 0.18, 0.22]], 0.075, 0.08, true);
  // Dense jagged anime bangs parted cleanly above eyes so both cyan eyes are visible
  addLock([[-0.18, 0.16, -0.11], [-0.21, 0.05, -0.21], [-0.22, -0.05, -0.21]], 0.058, 0.06, false);
  addLock([[-0.1, 0.19, -0.13], [-0.12, 0.08, -0.23], [-0.14, 0.01, -0.23]], 0.062, 0.064, true);
  addLock([[-0.02, 0.2, -0.14], [-0.01, 0.09, -0.24], [-0.02, 0.02, -0.24]], 0.06, 0.062, false);
  addLock([[0.06, 0.2, -0.14], [0.07, 0.09, -0.24], [0.05, 0.02, -0.24]], 0.06, 0.062, true);
  addLock([[0.14, 0.18, -0.12], [0.16, 0.08, -0.22], [0.18, 0.0, -0.22]], 0.058, 0.06, false);
  addLock([[0.2, 0.15, -0.1], [0.22, 0.04, -0.2], [0.22, -0.06, -0.2]], 0.056, 0.058, true);
  // Cheek/jaw side locks & full back nape spikes
  addLock([[-0.21, 0.08, -0.01], [-0.25, -0.06, -0.09], [-0.21, -0.21, -0.14]], 0.066, 0.068, false);
  addLock([[0.21, 0.08, -0.01], [0.25, -0.06, -0.09], [0.21, -0.21, -0.14]], 0.066, 0.068, false);
  addLock([[0, 0.15, 0.17], [0, 0.0, 0.28], [0, -0.19, 0.27]], 0.115, 0.12, false);
  addLock([[-0.14, 0.13, 0.15], [-0.2, -0.01, 0.26], [-0.22, -0.17, 0.24]], 0.095, 0.1, true);
  addLock([[0.14, 0.13, 0.15], [0.2, -0.01, 0.26], [0.22, -0.17, 0.24]], 0.095, 0.1, true);

  // --- Right Arm & Sleek Cyber Pulse Rail-Rifle (`weaponPivot`) held in dynamic ready angle ---
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.42, 2.36, 0);
  group.add(weaponPivot);

  const upperArmR = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.34, 10, 20), coatMat);
  upperArmR.position.set(-0.02, -0.18, -0.06);
  upperArmR.rotation.set(0.54, 0, -0.16);
  upperArmR.castShadow = true;
  weaponPivot.add(upperArmR);

  const forearmR = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.3, 10, 20), coatMat);
  forearmR.position.set(-0.1, -0.38, -0.24);
  forearmR.rotation.set(Math.PI / 2 - 0.38, 0.56, 0);
  weaponPivot.add(forearmR);

  const gloveR = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 14), vestMat);
  gloveR.position.set(-0.22, -0.44, -0.34);
  weaponPivot.add(gloveR);

  // Rifle group angled diagonally across waist/hip so full cyber railgun silhouette reads clearly
  const rifleGroup = new THREE.Group();
  rifleGroup.position.set(-0.18, -0.45, -0.36);
  rifleGroup.rotation.set(0.18, 1.04, -0.22);
  weaponPivot.add(rifleGroup);

  const rifleShape = new THREE.Shape();
  rifleShape.moveTo(-0.3, -0.065);
  rifleShape.lineTo(-0.3, 0.085);
  rifleShape.lineTo(0.76, 0.1);
  rifleShape.lineTo(1.12, 0.045);
  rifleShape.lineTo(1.12, -0.065);
  rifleShape.lineTo(0.25, -0.1);
  rifleShape.lineTo(0.11, -0.22);
  rifleShape.lineTo(0.01, -0.22);
  rifleShape.lineTo(-0.08, -0.045);
  rifleShape.closePath();

  const rifleGeo = new THREE.ExtrudeGeometry(rifleShape, {
    depth: 0.115,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  rifleGeo.translate(0, 0, -0.058);
  rifleGeo.rotateY(Math.PI / 2);
  const rifleBody = new THREE.Mesh(rifleGeo, gunMetalMat);
  rifleBody.castShadow = true;
  rifleGroup.add(rifleBody);

  const shroudSide = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.095, 0.8), coatMat);
  shroudSide.position.set(0, 0.02, -0.52);
  rifleGroup.add(shroudSide);

  const cyanRail = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.036, 0.84), glowMat);
  cyanRail.position.set(0, 0.025, -0.54);
  rifleGroup.add(cyanRail);

  const scope = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.072, 0.24), steelMat);
  scope.position.set(0, 0.135, -0.22);
  rifleGroup.add(scope);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.4, 16, 1), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, -1.24);
  rifleGroup.add(barrel);

  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 10, 20), glowMat);
  muzzleRing.position.set(0, 0.02, -1.42);
  rifleGroup.add(muzzleRing);

  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.95, 24, 24),
    new THREE.MeshBasicMaterial({
      color: isBlue ? 0x60a5fa : 0xf87171,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 1.7;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  return { group, weaponPivot, leftArm, headGroup, shieldMesh, leftLeg, rightLeg, flowPart };
}

export function buildMageModel(team: Team, skinColor: number, goldMat: THREE.Material): HeroModelRefs {
  const isBlue = team === 'blue';
  const group = new THREE.Group();

  const violetHex = isBlue ? 0x5b21b6 : 0x9f1239;
  const darkVioletHex = isBlue ? 0x22163b : 0x450a1e;
  const orbHex = isBlue ? 0xc084fc : 0xfb7185;
  const glowEmissive = isBlue ? 0x9333ea : 0xe11d48;

  const whiteRobeMat = new THREE.MeshStandardMaterial({ color: 0xece8fb, roughness: 0.68, metalness: 0.04, side: THREE.DoubleSide });
  whiteRobeMat.userData.__skinRole = 'primary';
  const violetMat = new THREE.MeshStandardMaterial({ color: violetHex, roughness: 0.56, metalness: 0.16, side: THREE.DoubleSide });
  violetMat.userData.__skinRole = 'secondary';
  const darkClothMat = new THREE.MeshStandardMaterial({ color: darkVioletHex, roughness: 0.68, metalness: 0.12 });
  darkClothMat.userData.__skinRole = 'secondary';
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd4dfee, roughness: 0.28, metalness: 0.78 });
  silverMat.userData.__skinRole = 'metal';
  const hairMat = makeHairMaterial(0xe6ecff, 0.56, 0.06);
  const hairShadeMat = makeHairMaterial(0xbec9ea, 0.58, 0.06);
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.84, metalness: 0.0 });
  const orbMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: glowEmissive,
    emissiveIntensity: 2.1,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  orbMat.userData.__skinRole = 'accent';
  const gemMat = new THREE.MeshStandardMaterial({
    color: orbHex,
    emissive: glowEmissive,
    emissiveIntensity: 1.55,
    roughness: 0.16,
  });
  gemMat.userData.__skinRole = 'accent';

  // --- Slender Legs + Dark Thigh-High Boots with Violet/Silver Cuffs (sole at y=0.0) ---
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.15, 1.48, 0);
  rightLeg.position.set(0.15, 1.48, 0);

  const buildMageLeg = (leg: THREE.Group) => {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.44, 10, 20), skinMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    leg.add(thigh);

    const stocking = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.072, 0.86, 20, 1), darkClothMat);
    stocking.position.y = -0.88;
    stocking.castShadow = true;
    leg.add(stocking);

    const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.016, 10, 24), violetMat);
    cuffTrim.rotation.x = Math.PI / 2;
    cuffTrim.position.y = -0.46;
    leg.add(cuffTrim);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.2, 8, 18), darkClothMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.0, 0.88, 0.7);
    shoe.position.set(0, -1.41, -0.07);
    leg.add(shoe);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), silverMat);
    toeCap.scale.set(0.95, 0.62, 1.1);
    toeCap.position.set(0, -1.415, -0.18);
    leg.add(toeCap);
  };
  buildMageLeg(leftLeg);
  buildMageLeg(rightLeg);
  group.add(leftLeg, rightLeg);

  // --- Graceful Hourglass Bodice + Violet Corset + Seamless Open-Slit Draped Robe Skirt ---
  const innerShorts = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), darkClothMat);
  innerShorts.scale.set(1.04, 0.62, 0.8);
  innerShorts.position.set(0, 1.48, 0);
  group.add(innerShorts);

  const bodiceProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.2, 0.04),
    new THREE.Vector2(0.185, 0.24),
    new THREE.Vector2(0.27, 0.56),
    new THREE.Vector2(0.23, 0.78),
    new THREE.Vector2(0.115, 0.88),
    new THREE.Vector2(0.0, 0.9),
  ];
  const bodice = new THREE.Mesh(new THREE.LatheGeometry(bodiceProfile, 28), darkClothMat);
  bodice.scale.set(1.04, 1.0, 0.8);
  bodice.position.set(0, 1.54, 0);
  bodice.castShadow = true;
  group.add(bodice);

  // Ruffled white-and-violet chest trim & glowing brooch
  const bustTrim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.022, 10, 28), whiteRobeMat);
  bustTrim.rotation.x = Math.PI / 2 - 0.14;
  bustTrim.scale.set(1.05, 0.8, 1);
  bustTrim.position.set(0, 2.22, -0.02);
  group.add(bustTrim);

  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), gemMat);
  chestGem.scale.set(0.85, 1.25, 0.5);
  chestGem.position.set(0, 2.21, -0.225);
  group.add(chestGem);

  // Violet & silver waist corset belt
  const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.026, 10, 28), silverMat);
  waistBelt.rotation.x = Math.PI / 2;
  waistBelt.scale.set(1.08, 0.84, 1);
  waistBelt.position.set(0, 1.62, 0);
  group.add(waistBelt);

  const waistGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), gemMat);
  waistGem.position.set(0, 1.62, -0.205);
  group.add(waistGem);

  // Seamless open-front V-slit Lathe robe skirt wrapping smoothly around hips (no stiff sticking-out planks!)
  const flowPart = new THREE.Group();
  flowPart.position.set(0, 1.6, 0);
  group.add(flowPart);

  // In Three.js LatheGeometry, phi=0 is +X, phi=PI/2 is -Z? Wait: Lathe vertex is (r*sin(phi), y, r*cos(phi)).
  // So phi=PI is -Z (front), phi=0 is +Z (back)! Open front gap is centered around phi=PI.
  // Thus wrap from -PI*0.76 to +PI*0.76 covers back (+Z) and both hips smoothly while opening at -Z!
  // Wider open-front V-slit Lathe robe skirt wrapping smoothly around hips & legs so boots never clip out during stride
  const outerSkirtProfile = [
    new THREE.Vector2(0.86, -1.26),
    new THREE.Vector2(0.72, -0.84),
    new THREE.Vector2(0.5, -0.38),
    new THREE.Vector2(0.245, 0.03),
  ];
  const outerSkirtGeo = new THREE.LatheGeometry(outerSkirtProfile, 32, -Math.PI * 0.78, Math.PI * 1.56);
  const outerSkirt = new THREE.Mesh(outerSkirtGeo, whiteRobeMat);
  outerSkirt.scale.set(1.12, 1.0, 1.08);
  outerSkirt.position.set(0, 0, 0.025);
  outerSkirt.castShadow = true;
  flowPart.add(outerSkirt);

  const violetLiningProfile = [
    new THREE.Vector2(0.82, -1.3),
    new THREE.Vector2(0.69, -0.85),
    new THREE.Vector2(0.475, -0.4),
    new THREE.Vector2(0.225, 0.02),
  ];
  const violetLiningGeo = new THREE.LatheGeometry(violetLiningProfile, 32, -Math.PI * 0.83, Math.PI * 1.66);
  const violetLining = new THREE.Mesh(violetLiningGeo, violetMat);
  violetLining.scale.set(1.12, 1.0, 1.08);
  violetLining.position.set(0, 0, 0.025);
  flowPart.add(violetLining);

  // Soft gold/violet waist overskirt ribbon tails
  for (const side of [-1, 1]) {
    const ribPts = [
      new THREE.Vector3(side * 0.14, 0.0, -0.14),
      new THREE.Vector3(side * 0.25, -0.28, -0.18),
      new THREE.Vector3(side * 0.3, -0.62, -0.14),
    ];
    flowPart.add(
      new THREE.Mesh(createTaperedTubeGeometry(ribPts, (t) => 0.042 * (1 - t * 0.65), 14, 8, 0.38, 'z'), violetMat)
    );
  }

  // --- Left Arm (bare upper arm + dark fingerless sleeve + violet rune band) ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 2.32, 0);
  leftArm.rotation.set(0.08, 0, 0.18);
  leftArm.userData.baseRotX = 0.08;
  group.add(leftArm);

  const upperL = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.28, 8, 16), skinMat);
  upperL.position.y = -0.18;
  leftArm.add(upperL);
  const sleeveL = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 8, 16), darkClothMat);
  sleeveL.position.set(0, -0.52, -0.03);
  sleeveL.rotation.x = 0.14;
  leftArm.add(sleeveL);
  const runeL = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 20), gemMat);
  runeL.rotation.x = Math.PI / 2;
  runeL.position.set(0, -0.38, -0.01);
  leftArm.add(runeL);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), skinMat);
  handL.position.set(0, -0.74, -0.06);
  leftArm.add(handL);

  // --- Neck & Anime Head + Long Cascading Silver-White Hair ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.096, 0.2, 16, 1), skinMat);
  neck.position.set(0, 2.5, 0);
  group.add(neck);

  const headGroup = createAnimeHead(0.232, skinColor, {
    irisHex: isBlue ? '#7c3aed' : '#f43f5e',
    irisBottomHex: '#f5d0fe',
    browHex: '#94a3b8',
    smile: true,
  });
  headGroup.position.set(0, 2.8, -0.02);
  group.add(headGroup);

  const hairDome = new THREE.Mesh(new THREE.SphereGeometry(0.244, 24, 20), hairMat);
  hairDome.scale.set(0.99, 1.07, 1.02);
  hairDome.position.set(0, 0.04, 0.03);
  hairDome.castShadow = true;
  headGroup.add(hairDome);

  const hairBand = new THREE.Mesh(new THREE.TorusGeometry(0.238, 0.015, 10, 28, Math.PI * 1.15), silverMat);
  hairBand.rotation.z = -Math.PI * 0.075;
  hairBand.position.set(0, 0.06, -0.02);
  headGroup.add(hairBand);

  const hairGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), gemMat);
  hairGem.position.set(-0.21, 0.14, -0.08);
  headGroup.add(hairGem);

  const addWave = (
    pts: Array<[number, number, number]>,
    rBase: number,
    shade = false,
    parent: THREE.Object3D = headGroup
  ) => {
    const geo = createTaperedTubeGeometry(
      pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      (t) => rBase * (t < 0.2 ? 0.88 + 0.25 * (t / 0.2) : 1.13 * Math.pow(1 - (t - 0.2) / 0.8, 0.72)),
      20,
      10,
      0.55,
      'z'
    );
    const mesh = new THREE.Mesh(geo, shade ? hairShadeMat : hairMat);
    mesh.castShadow = true;
    parent.add(mesh);
  };

  // Dedicated dynamic hair pivot for Mage's long cascading back hair waves (flows smoothly with velocity)
  const hairFlow = new THREE.Group();
  hairFlow.position.set(0, 0.14, 0.15);
  headGroup.add(hairFlow);

  // Long cascading silver-white hair waves relative to hairFlow pivot (0, 0.14, 0.15)
  addWave([[0, 0.0, 0.01], [0, -0.5, 0.13], [0.02, -1.1, 0.19], [0, -1.64, 0.27]], 0.125, false, hairFlow);
  addWave([[-0.12, 0.0, 0.0], [-0.18, -0.5, 0.11], [-0.24, -1.06, 0.17], [-0.3, -1.56, 0.23]], 0.115, true, hairFlow);
  addWave([[0.12, 0.0, 0.0], [0.18, -0.5, 0.11], [0.24, -1.06, 0.17], [0.3, -1.56, 0.23]], 0.115, true, hairFlow);
  addWave([[-0.2, -0.06, -0.05], [-0.28, -0.52, 0.05], [-0.34, -1.02, 0.11], [-0.38, -1.44, 0.15]], 0.095, false, hairFlow);
  addWave([[0.2, -0.06, -0.05], [0.28, -0.52, 0.05], [0.34, -1.02, 0.11], [0.38, -1.44, 0.15]], 0.095, false, hairFlow);
  // Framing temple locks & parted delicate bangs (stay anchored on headGroup)
  addWave([[-0.19, 0.12, -0.04], [-0.22, -0.18, -0.14], [-0.19, -0.54, -0.16]], 0.068, false);
  addWave([[0.19, 0.12, -0.04], [0.22, -0.18, -0.14], [0.19, -0.54, -0.16]], 0.068, false);
  addWave([[-0.14, 0.18, -0.12], [-0.17, 0.07, -0.21], [-0.2, -0.02, -0.22]], 0.054, true);
  addWave([[-0.05, 0.2, -0.14], [-0.07, 0.09, -0.23], [-0.09, 0.01, -0.24]], 0.052, false);
  addWave([[0.04, 0.2, -0.14], [0.06, 0.09, -0.23], [0.08, 0.01, -0.24]], 0.052, false);
  addWave([[0.14, 0.18, -0.12], [0.17, 0.07, -0.21], [0.2, -0.02, -0.22]], 0.054, true);

  // --- Right Arm (`weaponPivot`) & Raised Radiant Purple Arcane Orb ---
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.34, 2.32, 0);
  group.add(weaponPivot);

  const upperR = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.28, 8, 16), skinMat);
  upperR.position.set(0.06, -0.14, -0.08);
  upperR.rotation.set(0.68, 0, -0.24);
  weaponPivot.add(upperR);

  const sleeveR = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 8, 16), darkClothMat);
  sleeveR.position.set(0.14, -0.22, -0.32);
  sleeveR.rotation.set(Math.PI / 2 - 0.35, 0.18, 0);
  weaponPivot.add(sleeveR);

  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), skinMat);
  handR.position.set(0.18, -0.18, -0.5);
  weaponPivot.add(handR);

  const staffOrb = new THREE.Group();
  staffOrb.position.set(0.2, 0.08, -0.52);
  weaponPivot.add(staffOrb);

  const orbCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.155, 2), orbMat);
  staffOrb.add(orbCore);

  const runeRingA = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.016, 10, 28), goldMat);
  runeRingA.rotation.x = Math.PI / 3;
  staffOrb.add(runeRingA);

  const runeRingB = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.012, 10, 28), gemMat);
  runeRingB.rotation.y = Math.PI / 2.5;
  staffOrb.add(runeRingB);

  const orbAura = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 18, 16),
    new THREE.MeshBasicMaterial({ color: orbHex, transparent: true, opacity: 0.24, depthWrite: false })
  );
  staffOrb.add(orbAura);

  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.95, 24, 24),
    new THREE.MeshBasicMaterial({
      color: isBlue ? 0x60a5fa : 0xf87171,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 1.7;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  return { group, weaponPivot, leftArm, headGroup, shieldMesh, leftLeg, rightLeg, flowPart, hairFlow, staffOrb };
}

export function buildTankModel(team: Team, goldMat: THREE.Material): HeroModelRefs {
  const isBlue = team === 'blue';
  const group = new THREE.Group();

  const capeHex = isBlue ? 0x1e40af : 0xbe123c;
  const cyanHex = isBlue ? 0x0ea5e9 : 0xf43f5e;
  const cyanEmissive = isBlue ? 0x0284c7 : 0xe11d48;

  const whitePlateMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf4, roughness: 0.32, metalness: 0.45 });
  whitePlateMat.userData.__skinRole = 'primary';
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x1f2737, roughness: 0.46, metalness: 0.65 });
  slateMat.userData.__skinRole = 'secondary';
  const capeMat = new THREE.MeshStandardMaterial({ color: capeHex, roughness: 0.64, metalness: 0.1, side: THREE.DoubleSide });
  capeMat.userData.__skinRole = 'secondary';
  const glowMat = new THREE.MeshStandardMaterial({
    color: cyanHex,
    emissive: cyanEmissive,
    emissiveIntensity: 1.65,
    roughness: 0.14,
  });
  glowMat.userData.__skinRole = 'accent';

  // --- Broad Armored Paladin Legs (hip pivot y=1.48, sole at -1.48 => y=0.0) ---
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.26, 1.48, 0);
  rightLeg.position.set(0.26, 1.48, 0);

  const buildTankLeg = (leg: THREE.Group) => {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.38, 10, 20), slateMat);
    thigh.position.y = -0.32;
    thigh.castShadow = true;
    leg.add(thigh);

    const thighPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.25), whitePlateMat);
    thighPlate.position.set(0, -0.32, -0.05);
    leg.add(thighPlate);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 16), whitePlateMat);
    knee.scale.set(1.05, 0.95, 1.0);
    knee.position.set(0, -0.68, -0.08);
    leg.add(knee);

    const kneeGold = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), goldMat);
    kneeGold.scale.set(0.95, 1.3, 0.45);
    kneeGold.position.set(0, -0.68, -0.25);
    leg.add(kneeGold);

    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.205, 0.56, 20, 1), whitePlateMat);
    greave.position.y = -1.04;
    greave.castShadow = true;
    leg.add(greave);

    const greaveRim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.03, 10, 24), goldMat);
    greaveRim.rotation.x = Math.PI / 2;
    greaveRim.position.y = -0.82;
    leg.add(greaveRim);

    const sabaton = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.28, 8, 18), slateMat);
    sabaton.rotation.x = Math.PI / 2;
    sabaton.scale.set(1.08, 0.9, 0.72);
    sabaton.position.set(0, -1.36, -0.1);
    sabaton.castShadow = true;
    leg.add(sabaton);

    const toeGold = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), goldMat);
    toeGold.scale.set(1.08, 0.72, 0.95);
    toeGold.position.set(0, -1.36, -0.28);
    leg.add(toeGold);
  };
  buildTankLeg(leftLeg);
  buildTankLeg(rightLeg);
  group.add(leftLeg, rightLeg);

  // --- V-Tapered Ivory-White & Gold Paladin Cuirass + Glowing Cyan Chest Core ---
  const waistUndersuit = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.34, 24, 1), slateMat);
  waistUndersuit.scale.set(1.08, 1.0, 0.76);
  waistUndersuit.position.y = 1.62;
  group.add(waistUndersuit);

  const cuirassProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.06),
    new THREE.Vector2(0.36, 0.3),
    new THREE.Vector2(0.58, 0.74),
    new THREE.Vector2(0.54, 0.96),
    new THREE.Vector2(0.32, 1.06),
    new THREE.Vector2(0.0, 1.06),
  ];
  const cuirass = new THREE.Mesh(new THREE.LatheGeometry(cuirassProfile, 28), whitePlateMat);
  cuirass.scale.set(1.12, 1.0, 0.74);
  cuirass.position.y = 1.56;
  cuirass.castShadow = true;
  group.add(cuirass);

  // Sculpted angular gold V-collar armor & glowing cyan chest reactor core
  for (const sx of [-1, 1]) {
    const chestChevron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.08), goldMat);
    chestChevron.position.set(sx * 0.21, 2.34, -0.36);
    chestChevron.rotation.z = sx * 0.38;
    chestChevron.rotation.y = sx * -0.24;
    group.add(chestChevron);
  }

  const chestFrame = createStarEmblem(0.76, goldMat, glowMat);
  chestFrame.position.set(0, 2.2, -0.43);
  group.add(chestFrame);

  const collarGold = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 12, 28), goldMat);
  collarGold.rotation.x = Math.PI / 2;
  collarGold.scale.set(1.14, 0.82, 1);
  collarGold.position.y = 2.56;
  group.add(collarGold);

  // Heavy gold waist belt + layered royal-blue knightly tassets
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 12, 28), goldMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.12, 0.82, 1);
  belt.position.y = 1.66;
  group.add(belt);

  const beltCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
  beltCore.scale.set(1.0, 1.15, 0.45);
  beltCore.position.set(0, 1.66, -0.32);
  group.add(beltCore);

  const tabardShape = new THREE.Shape();
  tabardShape.moveTo(-0.18, 0);
  tabardShape.lineTo(0.18, 0);
  tabardShape.lineTo(0.24, -0.66);
  tabardShape.lineTo(0, -0.82);
  tabardShape.lineTo(-0.24, -0.66);
  tabardShape.closePath();
  const tabardGeo = new THREE.ExtrudeGeometry(tabardShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.024 });
  const tabardTrim = new THREE.Mesh(tabardGeo, goldMat);
  tabardTrim.position.set(0, 1.62, -0.31);
  tabardTrim.rotation.x = -0.1;
  group.add(tabardTrim);

  const tabardInnerGeo = new THREE.ExtrudeGeometry(tabardShape, { depth: 0.045, bevelEnabled: false });
  const tabard = new THREE.Mesh(tabardInnerGeo, capeMat);
  tabard.position.set(0, 1.62, -0.315);
  tabard.rotation.x = -0.1;
  group.add(tabard);

  // --- Ornate White & Gold Winged Shoulder Pauldrons ---
  const crestShape = new THREE.Shape();
  crestShape.moveTo(0, 0);
  crestShape.quadraticCurveTo(0.18, 0.16, 0.42, 0.48);
  crestShape.quadraticCurveTo(0.18, 0.32, 0.02, 0.16);
  crestShape.closePath();
  const crestGeo = new THREE.ExtrudeGeometry(crestShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008 });
  crestGeo.translate(0, 0, -0.02);

  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.68, 2.46, 0);
    pGroup.rotation.z = side * -0.34;
    group.add(pGroup);

    const pMain = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), whitePlateMat);
    pMain.scale.set(1.06, 0.86, 1.08);
    pMain.castShadow = true;
    pGroup.add(pMain);

    const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.052, 10, 28), goldMat);
    pRim.rotation.x = Math.PI / 2;
    pRim.scale.set(1.06, 1.08, 1);
    pRim.position.y = 0.02;
    pGroup.add(pRim);

    const pLower = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), slateMat);
    pLower.position.y = -0.18;
    pGroup.add(pLower);

    const pWing = new THREE.Mesh(crestGeo, goldMat);
    pWing.position.set(side * 0.18, 0.24, 0);
    if (side < 0) pWing.scale.x = -1;
    pGroup.add(pWing);

    const pGlow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.14), glowMat);
    pGlow.position.set(side * 0.36, 0.12, 0);
    pGroup.add(pGlow);
  }

  // --- Notched Royal-Blue Paladin Cape with Gold Trim (`flowPart`) ---
  const flowPart = new THREE.Group();
  flowPart.position.set(0, 2.52, 0.34);
  group.add(flowPart);

  const capeShape = new THREE.Shape();
  capeShape.moveTo(-0.46, 0);
  capeShape.lineTo(0.46, 0);
  capeShape.lineTo(0.64, -1.66);
  capeShape.lineTo(0.0, -1.38);
  capeShape.lineTo(-0.64, -1.66);
  capeShape.closePath();

  const capeGoldGeo = new THREE.ExtrudeGeometry(capeShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.042,
    bevelSegments: 2,
  });
  curveGeometryOnX(capeGoldGeo, 0.2, 0.18);
  const capeGold = new THREE.Mesh(capeGoldGeo, goldMat);
  capeGold.position.set(0, 0, 0.03);
  flowPart.add(capeGold);

  const capeMainGeo = new THREE.ExtrudeGeometry(capeShape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  curveGeometryOnX(capeMainGeo, 0.2, 0.18);
  const capeMain = new THREE.Mesh(capeMainGeo, capeMat);
  capeMain.position.set(0, 0, 0.035);
  capeMain.castShadow = true;
  flowPart.add(capeMain);

  const capeStar = createStarEmblem(1.05, goldMat, glowMat);
  capeStar.position.set(0, -0.66, 0.26);
  capeStar.rotation.x = 0.18;
  flowPart.add(capeStar);

  // --- Sculpted Angular Paladin Great Helm with Winged Crown & V-Shaped Cyan Visor ---
  const helmGroup = new THREE.Group();
  helmGroup.position.set(0, 2.92, -0.02);
  group.add(helmGroup);

  const helmProfile = [
    new THREE.Vector2(0.18, -0.28),
    new THREE.Vector2(0.25, -0.08),
    new THREE.Vector2(0.27, 0.12),
    new THREE.Vector2(0.23, 0.34),
    new THREE.Vector2(0.0, 0.44),
  ];
  const helmDome = new THREE.Mesh(new THREE.LatheGeometry(helmProfile, 8), whitePlateMat);
  helmDome.rotation.y = Math.PI / 8;
  helmDome.scale.set(0.96, 1.0, 1.12);
  helmDome.castShadow = true;
  helmGroup.add(helmDome);

  // Pointed armored faceplate chin-guard & gold brow crest
  const facePlateShape = new THREE.Shape();
  facePlateShape.moveTo(-0.22, 0.06);
  facePlateShape.lineTo(0, -0.02);
  facePlateShape.lineTo(0.22, 0.06);
  facePlateShape.lineTo(0.18, -0.22);
  facePlateShape.lineTo(0, -0.32);
  facePlateShape.lineTo(-0.18, -0.22);
  facePlateShape.closePath();
  const facePlateGeo = new THREE.ExtrudeGeometry(facePlateShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.014 });
  const facePlate = new THREE.Mesh(facePlateGeo, whitePlateMat);
  facePlate.position.set(0, 0.02, -0.28);
  helmGroup.add(facePlate);

  // Central gold sagittal crest & brow V-trim
  const ridgePts = [
    new THREE.Vector3(0, -0.24, -0.31),
    new THREE.Vector3(0, 0.16, -0.33),
    new THREE.Vector3(0, 0.42, -0.16),
    new THREE.Vector3(0, 0.52, 0.08),
    new THREE.Vector3(0, 0.36, 0.28),
  ];
  helmGroup.add(new THREE.Mesh(createTaperedTubeGeometry(ridgePts, () => 0.044, 18, 10, 0.5, 'x'), goldMat));

  // Sweeping feathered white & gold paladin helm wings
  const wingHornShape = new THREE.Shape();
  wingHornShape.moveTo(0, 0);
  wingHornShape.quadraticCurveTo(0.18, 0.08, 0.4, 0.56);
  wingHornShape.quadraticCurveTo(0.24, 0.44, 0.14, 0.28);
  wingHornShape.lineTo(0.24, 0.42);
  wingHornShape.quadraticCurveTo(0.08, 0.28, 0.02, 0.16);
  wingHornShape.closePath();
  const wingHornGeo = new THREE.ExtrudeGeometry(wingHornShape, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008 });
  wingHornGeo.translate(0, 0, -0.018);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(wingHornGeo, goldMat);
    horn.position.set(side * 0.2, 0.14, -0.04);
    horn.rotation.y = side * -0.32;
    if (side < 0) horn.scale.x = -1;
    helmGroup.add(horn);
  }

  // Recessed dark visor + angled glowing cyan knight eye slits
  const visorBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.09), slateMat);
  visorBase.position.set(0, 0.06, -0.265);
  helmGroup.add(visorBase);

  for (const side of [-1, 1]) {
    const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.042, 0.1), glowMat);
    eyeSlit.position.set(side * 0.08, 0.065, -0.275);
    eyeSlit.rotation.z = side * 0.18;
    helmGroup.add(eyeSlit);
  }

  // --- Left Arm & Angled Winged Kite Shield ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.72, 2.28, -0.04);
  leftArm.userData.baseRotX = 0;
  group.add(leftArm);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.44, 10, 20), whitePlateMat);
  armL.position.set(0, -0.3, 0);
  armL.castShadow = true;
  leftArm.add(armL);

  const gauntletL = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), slateMat);
  gauntletL.position.set(-0.02, -0.7, -0.02);
  leftArm.add(gauntletL);

  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.2, -0.36, -0.1);
  shieldGroup.rotation.set(0.08, 0.62, -0.06);
  leftArm.add(shieldGroup);

  const kiteShape = new THREE.Shape();
  kiteShape.moveTo(0.0, 0.88);
  kiteShape.lineTo(0.26, 0.7);
  kiteShape.lineTo(0.6, 0.62);
  kiteShape.lineTo(0.5, -0.12);
  kiteShape.quadraticCurveTo(0.36, -0.64, 0.0, -0.92);
  kiteShape.quadraticCurveTo(-0.36, -0.64, -0.5, -0.12);
  kiteShape.lineTo(-0.6, 0.62);
  kiteShape.lineTo(-0.26, 0.7);
  kiteShape.closePath();

  const shieldGoldGeo = new THREE.ExtrudeGeometry(kiteShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  shieldGoldGeo.center();
  shieldGoldGeo.rotateY(Math.PI / 2);
  const shieldGold = new THREE.Mesh(shieldGoldGeo, goldMat);
  shieldGold.castShadow = true;
  shieldGroup.add(shieldGold);

  const shieldPlateGeo = new THREE.ExtrudeGeometry(kiteShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: -0.06,
    bevelSegments: 2,
  });
  shieldPlateGeo.center();
  shieldPlateGeo.rotateY(Math.PI / 2);
  const shieldPlate = new THREE.Mesh(shieldPlateGeo, whitePlateMat);
  shieldPlate.position.x = -0.025;
  shieldGroup.add(shieldPlate);

  const shieldCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
  shieldCore.scale.set(0.42, 1.35, 0.95);
  shieldCore.position.set(-0.12, 0.1, 0);
  shieldGroup.add(shieldCore);

  // --- Right Arm (`weaponPivot`) & Angled Paladin Broadsword ---
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.72, 2.28, -0.04);
  group.add(weaponPivot);

  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.44, 10, 20), whitePlateMat);
  armR.position.set(0.03, -0.26, -0.08);
  armR.rotation.set(0.28, 0, -0.1);
  armR.castShadow = true;
  weaponPivot.add(armR);

  const gauntletR = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), slateMat);
  gauntletR.position.set(0.06, -0.66, -0.18);
  weaponPivot.add(gauntletR);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0.08, -0.66, -0.24);
  swordGroup.rotation.set(0.48, -0.18, -0.22);
  weaponPivot.add(swordGroup);

  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.13), goldMat);
  crossguard.rotation.y = Math.PI / 2;
  swordGroup.add(crossguard);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.13, 0.0);
  bladeShape.lineTo(0.13, 0.0);
  bladeShape.lineTo(0.085, 1.4);
  bladeShape.lineTo(0.0, 1.76);
  bladeShape.lineTo(-0.085, 1.4);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.03);
  bladeGeo.rotateX(-Math.PI / 2);
  bladeGeo.rotateZ(Math.PI / 2);
  const blade = new THREE.Mesh(bladeGeo, whitePlateMat);
  blade.position.z = -0.06;
  blade.castShadow = true;
  swordGroup.add(blade);

  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 1.26), glowMat);
  fuller.position.z = -0.74;
  swordGroup.add(fuller);

  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 24, 24),
    new THREE.MeshBasicMaterial({
      color: isBlue ? 0x60a5fa : 0xf87171,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 1.7;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  return { group, weaponPivot, leftArm, headGroup: helmGroup, shieldMesh, leftLeg, rightLeg, flowPart };
}

export function buildWispModel(team: Team, skinColor: number, goldMat: THREE.Material): HeroModelRefs {
  const isBlue = team === 'blue';
  const group = new THREE.Group();

  const cyanHex = isBlue ? 0x38bdf8 : 0xfb7185;
  const cyanEmissive = isBlue ? 0x0284c7 : 0xe11d48;
  const deepCyanHex = isBlue ? 0x0284c7 : 0xbe123c;

  const whiteDressMat = new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.64, metalness: 0.05, side: THREE.DoubleSide });
  whiteDressMat.userData.__skinRole = 'primary';
  const cyanClothMat = new THREE.MeshStandardMaterial({ color: cyanHex, roughness: 0.46, metalness: 0.14, side: THREE.DoubleSide });
  cyanClothMat.userData.__skinRole = 'secondary';
  const spiritWingMat = new THREE.MeshPhysicalMaterial({
    color: deepCyanHex,
    emissive: cyanEmissive,
    emissiveIntensity: 0.52,
    roughness: 0.16,
    metalness: 0.08,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  spiritWingMat.userData.__skinRole = 'accent';
  const hairMat = makeHairMaterial(0x7cc4fa, 0.5, 0.08);
  const hairShadeMat = makeHairMaterial(0x3b82f6, 0.52, 0.08);
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.84, metalness: 0.0 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: cyanEmissive,
    emissiveIntensity: 1.45,
    roughness: 0.16,
  });
  glowMat.userData.__skinRole = 'accent';

  // --- Petite Agile Legs + White Stockings w/ Cyan Bows & Spirit Slippers (sole at y=0.0) ---
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 1.4, 0);
  rightLeg.position.set(0.14, 1.4, 0);

  const buildWispLeg = (leg: THREE.Group) => {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.4, 10, 18), skinMat);
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    leg.add(thigh);

    const stocking = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.82, 18, 1), whiteDressMat);
    stocking.position.y = -0.82;
    stocking.castShadow = true;
    leg.add(stocking);

    const garter = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.016, 8, 22), cyanClothMat);
    garter.rotation.x = Math.PI / 2;
    garter.position.y = -0.44;
    leg.add(garter);

    const slipper = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 8, 16), cyanClothMat);
    slipper.rotation.x = Math.PI / 2;
    slipper.scale.set(1.0, 0.85, 0.72);
    slipper.position.set(0, -1.33, -0.06);
    leg.add(slipper);
  };
  buildWispLeg(leftLeg);
  buildWispLeg(rightLeg);
  group.add(leftLeg, rightLeg);

  // --- White & Sky-Cyan Spirit Maiden Dress ---
  const bodiceProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.185, 0.04),
    new THREE.Vector2(0.175, 0.24),
    new THREE.Vector2(0.245, 0.5),
    new THREE.Vector2(0.205, 0.72),
    new THREE.Vector2(0.11, 0.8),
    new THREE.Vector2(0.0, 0.82),
  ];
  const bodice = new THREE.Mesh(new THREE.LatheGeometry(bodiceProfile, 24), whiteDressMat);
  bodice.scale.set(1.02, 1.0, 0.8);
  bodice.position.y = 1.44;
  bodice.castShadow = true;
  group.add(bodice);

  const collarRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 10, 24), cyanClothMat);
  collarRibbon.rotation.x = Math.PI / 2;
  collarRibbon.position.set(0, 2.12, 0);
  group.add(collarRibbon);

  const chestCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), glowMat);
  chestCrystal.scale.set(0.85, 1.25, 0.5);
  chestCrystal.position.set(0, 2.07, -0.205);
  group.add(chestCrystal);

  // Layered flared skirt wrapped inside dedicated swaying skirtPart pivot so legs never clip out during stride
  const skirtPart = new THREE.Group();
  skirtPart.position.set(0, 1.54, 0);
  group.add(skirtPart);

  const innerSkirtProfile = [
    new THREE.Vector2(0.62, 0.0),
    new THREE.Vector2(0.49, 0.18),
    new THREE.Vector2(0.32, 0.42),
    new THREE.Vector2(0.205, 0.6),
  ];
  const innerSkirt = new THREE.Mesh(new THREE.LatheGeometry(innerSkirtProfile, 28), whiteDressMat);
  innerSkirt.position.y = -0.62;
  innerSkirt.scale.set(1.08, 1.0, 1.08);
  innerSkirt.castShadow = true;
  skirtPart.add(innerSkirt);

  const outerSkirtProfile = [
    new THREE.Vector2(0.7, 0.0),
    new THREE.Vector2(0.56, 0.2),
    new THREE.Vector2(0.38, 0.42),
    new THREE.Vector2(0.215, 0.54),
  ];
  const outerSkirt = new THREE.Mesh(new THREE.LatheGeometry(outerSkirtProfile, 28), cyanClothMat);
  outerSkirt.position.y = -0.5;
  outerSkirt.scale.set(1.08, 1.0, 1.08);
  skirtPart.add(outerSkirt);

  const waistRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.024, 10, 24), goldMat);
  waistRibbon.rotation.x = Math.PI / 2;
  waistRibbon.position.y = 1.54;
  group.add(waistRibbon);

  // --- Ethereal Translucent Sapphire-Cyan Butterfly Wings & Flowing Ribbons (`flowPart`) ---
  const flowPart = new THREE.Group();
  flowPart.position.set(0, 2.02, 0.2);
  group.add(flowPart);

  const buildButterflyWing = (upper: boolean) => {
    const s = new THREE.Shape();
    if (upper) {
      s.moveTo(0, 0);
      s.quadraticCurveTo(0.42, 0.56, 0.92, 0.5);
      s.quadraticCurveTo(1.0, 0.16, 0.58, -0.14);
      s.quadraticCurveTo(0.24, -0.18, 0, 0);
    } else {
      s.moveTo(0, -0.05);
      s.quadraticCurveTo(0.5, -0.14, 0.68, -0.5);
      s.quadraticCurveTo(0.42, -0.74, 0.12, -0.42);
      s.closePath();
    }
    return new THREE.ExtrudeGeometry(s, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 1,
    });
  };
  const upperWingGeo = buildButterflyWing(true);
  const lowerWingGeo = buildButterflyWing(false);

  for (const side of [-1, 1]) {
    const wUpper = new THREE.Mesh(upperWingGeo, spiritWingMat);
    wUpper.position.set(side * 0.08, 0.04, 0);
    wUpper.rotation.y = side * -0.44;
    if (side < 0) wUpper.scale.x = -1;
    flowPart.add(wUpper);

    // Wing filigree glowing spine
    const veinPts = [
      new THREE.Vector3(side * 0.08, 0.04, 0.02),
      new THREE.Vector3(side * 0.44, 0.3, 0.18),
      new THREE.Vector3(side * 0.78, 0.42, 0.32),
    ];
    flowPart.add(new THREE.Mesh(createTaperedTubeGeometry(veinPts, (t) => 0.018 * (1 - t * 0.7), 10, 6), glowMat));

    const wLower = new THREE.Mesh(lowerWingGeo, spiritWingMat);
    wLower.position.set(side * 0.08, 0.0, 0.02);
    wLower.rotation.y = side * -0.38;
    if (side < 0) wLower.scale.x = -1;
    flowPart.add(wLower);

    const ribPts = [
      new THREE.Vector3(side * 0.1, -0.46, 0.04),
      new THREE.Vector3(side * 0.28, -0.82, 0.22),
      new THREE.Vector3(side * 0.36, -1.24, 0.34),
    ];
    flowPart.add(new THREE.Mesh(createTaperedTubeGeometry(ribPts, (t) => 0.048 * (1 - t * 0.75), 14, 8, 0.35, 'z'), cyanClothMat));
  }

  // --- Left Arm ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.3, 2.16, 0);
  leftArm.rotation.set(0.08, 0, 0.22);
  leftArm.userData.baseRotX = 0.08;
  group.add(leftArm);

  const upperL = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.26, 8, 14), skinMat);
  upperL.position.y = -0.16;
  leftArm.add(upperL);
  const foreL = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.26, 8, 14), skinMat);
  foreL.position.set(0, -0.46, -0.02);
  foreL.rotation.x = 0.16;
  leftArm.add(foreL);
  const braceL = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 8, 18), cyanClothMat);
  braceL.rotation.x = Math.PI / 2;
  braceL.position.set(0, -0.56, -0.04);
  leftArm.add(braceL);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), skinMat);
  handL.position.set(0, -0.66, -0.05);
  leftArm.add(handL);

  // --- Neck & Cute Spirit Maiden Head + Flared Pointed Fox/Spirit Ears + Long Icy-Blue Hair ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.092, 0.2, 16, 1), skinMat);
  neck.position.set(0, 2.38, 0);
  group.add(neck);

  const headGroup = createAnimeHead(0.236, skinColor, {
    irisHex: isBlue ? '#0ea5e9' : '#fb7185',
    irisBottomHex: '#e0f2fe',
    browHex: '#2563eb',
    smile: true,
  });
  headGroup.position.set(0, 2.66, -0.02);
  group.add(headGroup);

  const hairDome = new THREE.Mesh(new THREE.SphereGeometry(0.248, 24, 20), hairMat);
  hairDome.scale.set(0.99, 1.07, 1.02);
  hairDome.position.set(0, 0.04, 0.03);
  hairDome.castShadow = true;
  headGroup.add(hairDome);

  const addSpiritLock = (pts: Array<[number, number, number]>, rBase: number, shade = false) => {
    const geo = createTaperedTubeGeometry(
      pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      (t) => rBase * (t < 0.22 ? 0.88 + 0.25 * (t / 0.22) : 1.13 * Math.pow(1 - (t - 0.22) / 0.78, 0.72)),
      18,
      10,
      0.55,
      'z'
    );
    const m = new THREE.Mesh(geo, shade ? hairShadeMat : hairMat);
    m.castShadow = true;
    headGroup.add(m);
  };

  // Long flowing icy-blue hair strands + full bangs + cheek locks
  addSpiritLock([[0, 0.14, 0.16], [0, -0.32, 0.28], [0, -0.84, 0.34], [0, -1.26, 0.42]], 0.12, false);
  addSpiritLock([[-0.12, 0.14, 0.15], [-0.18, -0.32, 0.26], [-0.24, -0.82, 0.32], [-0.28, -1.2, 0.38]], 0.108, true);
  addSpiritLock([[0.12, 0.14, 0.15], [0.18, -0.32, 0.26], [0.24, -0.82, 0.32], [0.28, -1.2, 0.38]], 0.108, true);
  addSpiritLock([[-0.19, 0.1, -0.02], [-0.23, -0.16, -0.12], [-0.2, -0.44, -0.15]], 0.066, false);
  addSpiritLock([[0.19, 0.1, -0.02], [0.23, -0.16, -0.12], [0.2, -0.44, -0.15]], 0.066, false);
  addSpiritLock([[-0.14, 0.18, -0.12], [-0.17, 0.07, -0.21], [-0.19, -0.01, -0.22]], 0.052, true);
  addSpiritLock([[-0.05, 0.2, -0.14], [-0.07, 0.09, -0.23], [-0.09, 0.02, -0.24]], 0.052, false);
  addSpiritLock([[0.04, 0.2, -0.14], [0.06, 0.09, -0.23], [0.08, 0.02, -0.24]], 0.052, false);
  addSpiritLock([[0.14, 0.18, -0.12], [0.17, 0.07, -0.21], [0.19, -0.01, -0.22]], 0.052, true);

  // Flared pointed icy-blue fox/spirit ears tilted cleanly outward at 25°
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.13, 0);
  earShape.quadraticCurveTo(-0.11, 0.22, 0.02, 0.4);
  earShape.quadraticCurveTo(0.13, 0.2, 0.13, 0);
  earShape.closePath();
  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  earGeo.translate(0, 0, -0.02);

  for (const side of [-1, 1]) {
    const earG = new THREE.Group();
    earG.position.set(side * 0.16, 0.18, -0.02);
    earG.rotation.set(-0.08, side * 0.22, side * -0.44);
    headGroup.add(earG);

    const earOuter = new THREE.Mesh(earGeo, hairMat);
    earOuter.castShadow = true;
    earG.add(earOuter);

    const earInner = new THREE.Mesh(earGeo, glowMat);
    earInner.scale.set(0.55, 0.72, 0.58);
    earInner.position.set(0, 0.03, -0.024);
    earG.add(earInner);
  }

  // --- Right Arm (`weaponPivot`) & Crystal Spirit Butterfly Sceptre ---
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.3, 2.16, 0);
  group.add(weaponPivot);

  const upperR = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.26, 8, 14), skinMat);
  upperR.position.set(0.04, -0.15, -0.08);
  upperR.rotation.set(0.68, 0, -0.14);
  weaponPivot.add(upperR);
  const foreR = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.26, 8, 14), skinMat);
  foreR.position.set(0.06, -0.28, -0.32);
  foreR.rotation.x = Math.PI / 2 - 0.18;
  weaponPivot.add(foreR);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), skinMat);
  handR.position.set(0.06, -0.32, -0.48);
  weaponPivot.add(handR);

  const wandShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 1.32, 14, 1), whiteDressMat);
  wandShaft.position.set(0.1, -0.08, -0.5);
  wandShaft.rotation.set(0.22, 0, -0.12);
  weaponPivot.add(wandShaft);

  const wandRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 10, 24), goldMat);
  wandRing.position.set(0.18, 0.6, -0.64);
  weaponPivot.add(wandRing);

  const wandOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), glowMat);
  wandOrb.position.set(0.18, 0.6, -0.64);
  weaponPivot.add(wandOrb);

  // --- Floating Shoulder Spirit Wisp Companion clearly visible beside head ---
  const droneRefs = createWispDroneModel(team);
  const shoulderDrone = droneRefs.group;
  const droneRotors = droneRefs.rotors;
  shoulderDrone.position.set(-0.7, 2.86, -0.12);
  shoulderDrone.scale.setScalar(0.92);
  group.add(shoulderDrone);

  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.95, 24, 24),
    new THREE.MeshBasicMaterial({
      color: isBlue ? 0x60a5fa : 0xf87171,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 1.7;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  return { group, weaponPivot, leftArm, headGroup, shieldMesh, leftLeg, rightLeg, flowPart, skirtPart, shoulderDrone, droneRotors };
}

export function buildBladeModel(team: Team, skinColor: number, goldMat: THREE.Material): HeroModelRefs {
  const isBlue = team === 'blue';
  const group = new THREE.Group();

  const crimsonHex = isBlue ? 0xdc2626 : 0xe11d48;
  const edgeHex = isBlue ? 0xf43f5e : 0x38bdf8;

  const blackClothMat = new THREE.MeshStandardMaterial({ color: 0x13161f, roughness: 0.72, metalness: 0.08, side: THREE.DoubleSide });
  blackClothMat.userData.__skinRole = 'primary';
  const armorPlateMat = new THREE.MeshStandardMaterial({ color: 0x222836, roughness: 0.36, metalness: 0.68 });
  armorPlateMat.userData.__skinRole = 'secondary';
  const crimsonMat = new THREE.MeshStandardMaterial({ color: crimsonHex, roughness: 0.52, metalness: 0.2, side: THREE.DoubleSide });
  crimsonMat.userData.__skinRole = 'accent';
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.24, metalness: 0.85 });
  steelMat.userData.__skinRole = 'metal';
  const hairMat = makeHairMaterial(0xe2e8f0, 0.54, 0.08);
  const hairShadeMat = makeHairMaterial(0x94a3b8, 0.56, 0.08);
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.84, metalness: 0.0 });
  const edgeGlowMat = new THREE.MeshStandardMaterial({
    color: edgeHex,
    emissive: edgeHex,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  edgeGlowMat.userData.__skinRole = 'accent';

  // --- Agile Shinobi Legs + Crimson-Strapped Greaves & Ninja Boots (sole at y=0.0) ---
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 1.46, 0);
  rightLeg.position.set(0.18, 1.46, 0);

  const buildBladeLeg = (leg: THREE.Group) => {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.46, 10, 20), blackClothMat);
    thigh.position.y = -0.32;
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.09), armorPlateMat);
    knee.position.set(0, -0.66, -0.1);
    leg.add(knee);

    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.095, 0.58, 18, 1), armorPlateMat);
    greave.position.y = -1.02;
    greave.castShadow = true;
    leg.add(greave);

    for (const sy of [-0.84, -1.06]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 22), crimsonMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = sy;
      leg.add(band);
    }

    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.094, 0.24, 8, 18), blackClothMat);
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(1.02, 0.9, 0.72);
    boot.position.set(0, -1.38, -0.08);
    boot.castShadow = true;
    leg.add(boot);

    const toeGuard = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), crimsonMat);
    toeGuard.scale.set(1.04, 0.62, 0.95);
    toeGuard.position.set(0, -1.39, -0.22);
    leg.add(toeGuard);
  };
  buildBladeLeg(leftLeg);
  buildBladeLeg(rightLeg);
  group.add(leftLeg, rightLeg);

  // --- Sleek Black & Crimson Shinobi Torso + Waist Sash + Katana Scabbard ---
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), blackClothMat);
  pelvis.scale.set(1.08, 0.58, 0.76);
  pelvis.position.set(0, 1.48, 0);
  group.add(pelvis);

  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.044, 12, 28), crimsonMat);
  sash.rotation.x = Math.PI / 2;
  sash.scale.set(1.1, 0.8, 1);
  sash.position.y = 1.61;
  group.add(sash);

  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.225, 0.04),
    new THREE.Vector2(0.25, 0.36),
    new THREE.Vector2(0.36, 0.7),
    new THREE.Vector2(0.38, 0.86),
    new THREE.Vector2(0.2, 0.94),
    new THREE.Vector2(0.0, 0.96),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 28), blackClothMat);
  torso.scale.set(1.06, 1.0, 0.72);
  torso.position.y = 1.56;
  torso.castShadow = true;
  group.add(torso);

  // Layered lamellar chest armor plates contoured tightly against chest
  for (let tier = 0; tier < 3; tier++) {
    const chestPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36 - tier * 0.03, 0.34 - tier * 0.03, 0.13, 24, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      tier === 1 ? crimsonMat : armorPlateMat
    );
    chestPlate.scale.set(1.06, 1.0, 0.74);
    chestPlate.position.set(0, 2.26 - tier * 0.15, -0.01);
    chestPlate.castShadow = true;
    group.add(chestPlate);
  }

  const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.48, 0.04), blackClothMat);
  tasset.position.set(0, 1.32, -0.24);
  tasset.rotation.x = 0.08;
  group.add(tasset);

  const tassetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.048), crimsonMat);
  tassetTrim.position.set(0, 1.1, -0.26);
  group.add(tassetTrim);

  // Hip katana scabbard
  const scabbard = new THREE.Group();
  scabbard.position.set(-0.32, 1.46, 0.15);
  scabbard.rotation.set(0.65, 0.18, -0.34);
  const scabBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 1.44, 14, 1), blackClothMat);
  scabBody.position.y = -0.32;
  scabbard.add(scabBody);
  const scabCap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 0.12, 14, 1), crimsonMat);
  scabCap.position.y = 0.4;
  scabbard.add(scabCap);
  group.add(scabbard);

  // --- Segmented Black & Crimson Lamellar Shoulder Pauldrons ---
  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.44, 2.38, 0);
    pGroup.rotation.z = side * -0.32;
    group.add(pGroup);

    for (let tier = 0; tier < 3; tier++) {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.22 - tier * 0.02, 0.07, 0.24 - tier * 0.02),
        tier === 1 ? crimsonMat : armorPlateMat
      );
      plate.position.set(side * tier * 0.028, 0.06 - tier * 0.08, 0);
      plate.rotation.z = side * -0.14;
      plate.castShadow = true;
      pGroup.add(plate);
    }
  }

  // --- Sculpted Wrapped Crimson Shinobi Neck Cowl + Flowing Scarf Tails (`flowPart`) ---
  const neckCowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225, 0.245, 0.18, 24, 1, false),
    crimsonMat
  );
  neckCowl.scale.set(1.04, 1.0, 0.92);
  neckCowl.position.set(0, 2.52, 0.0);
  group.add(neckCowl);

  const cowlFold = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.042, 10, 26), crimsonMat);
  cowlFold.rotation.set(Math.PI / 2 + 0.14, 0.16, 0);
  cowlFold.position.set(0, 2.59, -0.01);
  group.add(cowlFold);

  const flowPart = new THREE.Group();
  flowPart.position.set(0, 2.48, 0.2);
  group.add(flowPart);

  const scarfTailA = createTaperedTubeGeometry(
    [
      new THREE.Vector3(-0.08, 0.0, 0.0),
      new THREE.Vector3(-0.22, -0.38, 0.26),
      new THREE.Vector3(-0.34, -0.86, 0.42),
      new THREE.Vector3(-0.4, -1.28, 0.56),
    ],
    (t) => 0.115 * (1 - t * 0.65),
    18,
    10,
    0.38,
    'z'
  );
  const sMeshA = new THREE.Mesh(scarfTailA, crimsonMat);
  sMeshA.castShadow = true;
  flowPart.add(sMeshA);

  const scarfTailB = createTaperedTubeGeometry(
    [
      new THREE.Vector3(0.08, 0.0, 0.0),
      new THREE.Vector3(0.22, -0.34, 0.22),
      new THREE.Vector3(0.36, -0.78, 0.36),
    ],
    (t) => 0.092 * (1 - t * 0.65),
    16,
    10,
    0.38,
    'z'
  );
  flowPart.add(new THREE.Mesh(scarfTailB, crimsonMat));

  // --- Left Arm ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.43, 2.34, 0);
  leftArm.rotation.set(0.06, 0, 0.16);
  leftArm.userData.baseRotX = 0.06;
  group.add(leftArm);

  const upperL = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.32, 10, 18), blackClothMat);
  upperL.position.y = -0.22;
  leftArm.add(upperL);
  const bracerL = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, 0.36, 18, 1), armorPlateMat);
  bracerL.position.set(0, -0.58, -0.04);
  bracerL.rotation.x = 0.16;
  leftArm.add(bracerL);
  const wrapL = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.015, 8, 20), crimsonMat);
  wrapL.rotation.x = Math.PI / 2;
  wrapL.position.set(0, -0.66, -0.06);
  leftArm.add(wrapL);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 12), blackClothMat);
  handL.position.set(0, -0.82, -0.08);
  leftArm.add(handL);

  // --- Neck, Black Shinobi Mask & Layered Spiky Silver-White Anime Hair ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 16, 1), skinMat);
  neck.position.set(0, 2.58, 0);
  group.add(neck);

  const headGroup = createAnimeHead(0.236, skinColor, {
    irisHex: isBlue ? '#dc2626' : '#38bdf8',
    irisBottomHex: isBlue ? '#fda4af' : '#bae6fd',
    browHex: '#94a3b8',
    serious: true,
    sharpEyes: true,
    maskHex: '#13161f',
  });
  headGroup.position.set(0, 2.86, -0.02);
  group.add(headGroup);

  const jawMask = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.08, 22, 1), blackClothMat);
  jawMask.scale.set(0.92, 1.0, 0.94);
  jawMask.position.set(0, -0.17, -0.02);
  headGroup.add(jawMask);

  const hairDome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 20), hairMat);
  hairDome.scale.set(0.99, 1.07, 1.03);
  hairDome.position.set(0, 0.04, 0.03);
  hairDome.castShadow = true;
  headGroup.add(hairDome);

  const addSilverSpike = (pts: Array<[number, number, number]>, rBase: number, rMid: number, shade = false) => {
    const geo = createTaperedTubeGeometry(
      pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      (t) => (t < 0.3 ? rBase * (0.85 + 0.3 * (t / 0.3)) : rMid * Math.pow(1 - (t - 0.3) / 0.7, 0.78)),
      14,
      10,
      0.56,
      'z'
    );
    const m = new THREE.Mesh(geo, shade ? hairShadeMat : hairMat);
    m.castShadow = true;
    headGroup.add(m);
  };

  // Cohesive swept-back silver anime spikes & parted upper bangs exposing sharp crimson eyes
  addSilverSpike([[0, 0.22, 0.0], [0.05, 0.36, 0.08], [0.14, 0.42, 0.2]], 0.088, 0.098, false);
  addSilverSpike([[-0.1, 0.21, 0.02], [-0.22, 0.34, 0.1], [-0.3, 0.36, 0.22]], 0.082, 0.092, true);
  addSilverSpike([[0.1, 0.21, 0.02], [0.22, 0.33, 0.1], [0.3, 0.35, 0.21]], 0.082, 0.092, true);
  addSilverSpike([[-0.18, 0.15, 0.06], [-0.28, 0.21, 0.12], [-0.33, 0.18, 0.22]], 0.075, 0.08, false);
  addSilverSpike([[0.18, 0.15, 0.06], [0.28, 0.21, 0.12], [0.33, 0.18, 0.22]], 0.075, 0.08, false);
  // Crisp silver bangs framing brow above eyes
  addSilverSpike([[-0.17, 0.16, -0.11], [-0.21, 0.06, -0.21], [-0.22, -0.02, -0.21]], 0.058, 0.062, true);
  addSilverSpike([[-0.08, 0.19, -0.13], [-0.1, 0.09, -0.23], [-0.13, 0.02, -0.23]], 0.062, 0.064, false);
  addSilverSpike([[0.02, 0.2, -0.14], [0.03, 0.09, -0.24], [0.01, 0.02, -0.24]], 0.062, 0.064, true);
  addSilverSpike([[0.12, 0.19, -0.13], [0.14, 0.09, -0.23], [0.16, 0.02, -0.23]], 0.06, 0.062, false);
  addSilverSpike([[0.18, 0.15, -0.11], [0.21, 0.06, -0.21], [0.22, -0.02, -0.21]], 0.058, 0.062, true);
  addSilverSpike([[0, 0.15, 0.17], [0, 0.0, 0.3], [0, -0.19, 0.29]], 0.115, 0.12, false);
  addSilverSpike([[-0.14, 0.13, 0.15], [-0.21, -0.01, 0.28], [-0.23, -0.17, 0.26]], 0.095, 0.1, true);
  addSilverSpike([[0.14, 0.13, 0.15], [0.21, -0.01, 0.28], [0.23, -0.17, 0.26]], 0.095, 0.1, true);

  // --- Right Arm (`weaponPivot`) & Glowing Crimson Energy Katana in Duelist Ready Stance ---
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.43, 2.34, 0);
  group.add(weaponPivot);

  const upperR = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.32, 10, 18), blackClothMat);
  upperR.position.set(0.05, -0.19, -0.05);
  upperR.rotation.set(0.22, 0, 0.16);
  weaponPivot.add(upperR);

  const bracerR = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, 0.36, 18, 1), armorPlateMat);
  bracerR.position.set(0.11, -0.51, -0.14);
  bracerR.rotation.set(0.32, 0, 0.12);
  weaponPivot.add(bracerR);

  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), blackClothMat);
  handR.position.set(0.14, -0.71, -0.22);
  weaponPivot.add(handR);

  // Poised diagonal katana sweeping outward-downward like reference card while staying well above ground
  const sword = new THREE.Group();
  sword.position.set(0.16, -0.71, -0.24);
  sword.rotation.set(-0.18, 0.32, -2.18);
  weaponPivot.add(sword);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.42, 14, 1), crimsonMat);
  grip.position.y = -0.1;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), goldMat);
  pommel.position.y = -0.33;
  sword.add(pommel);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.138, 0.04, 16, 1), goldMat);
  tsuba.position.y = 0.12;
  sword.add(tsuba);

  const katanaShape = new THREE.Shape();
  katanaShape.moveTo(-0.04, 0);
  katanaShape.lineTo(0.048, 0);
  katanaShape.quadraticCurveTo(0.078, 0.82, 0.016, 1.54);
  katanaShape.lineTo(-0.036, 1.72);
  katanaShape.quadraticCurveTo(-0.008, 0.82, -0.04, 0);
  katanaShape.closePath();

  const katanaGeo = new THREE.ExtrudeGeometry(katanaShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  katanaGeo.translate(0, 0.14, -0.013);
  const bladeCore = new THREE.Mesh(katanaGeo, steelMat);
  bladeCore.castShadow = true;
  sword.add(bladeCore);

  const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 1.46, 0.044), edgeGlowMat);
  edgeStrip.position.set(0.042, 0.92, 0);
  edgeStrip.rotation.z = 0.018;
  sword.add(edgeStrip);

  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.95, 24, 24),
    new THREE.MeshBasicMaterial({
      color: isBlue ? 0x60a5fa : 0xf87171,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 1.7;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  return { group, weaponPivot, leftArm, headGroup, shieldMesh, leftLeg, rightLeg, flowPart };
}
