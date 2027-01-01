import * as THREE from 'three';
import { TOWER_RANGE } from './constants';
import {
  buildBladeModel,
  buildGunnerModel,
  buildMageModel,
  buildTankModel,
  buildWispModel,
  createWispDroneModel,
  type HeroModelRefs,
  type WispDroneModelRefs,
} from './heroModels';
import type { HeroId, JungleCampKind, Team } from './types';

export { createWispDroneModel, type HeroModelRefs, type WispDroneModelRefs };

function teamHex(team: Team): { main: number; glow: number; dark: number } {
  if (team === 'blue') {
    return { main: 0x2563eb, glow: 0x38bdf8, dark: 0x1e3a8a };
  }
  return { main: 0xdc2626, glow: 0xf87171, dark: 0x7f1d1d };
}

export interface TowerModelRefs {
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  rangeRing: THREE.Mesh;
  rangeFill: THREE.Mesh;
  rangeRingMat: THREE.MeshBasicMaterial;
  rangeFillMat: THREE.MeshBasicMaterial;
  shieldDome: THREE.Mesh;
  shieldRing: THREE.Mesh;
  shieldMat: THREE.MeshBasicMaterial;
  muzzleOffset: THREE.Vector3;
}

export function createTowerModel(team: Team): TowerModelRefs {
  const colors = teamHex(team);
  const group = new THREE.Group();

  const whiteStoneMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    roughness: 0.72,
    metalness: 0.08,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.36,
    metalness: 0.65,
  });
  const teamTrimMat = new THREE.MeshStandardMaterial({
    color: colors.main,
    roughness: 0.32,
    metalness: 0.45,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: colors.glow,
    emissive: colors.main,
    emissiveIntensity: 1.5,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
  });

  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.6, 0.9, 8), teamTrimMat);
  base1.position.y = 0.45;
  base1.castShadow = true;
  base1.receiveShadow = true;
  group.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.05, 0.85, 8), whiteStoneMat);
  base2.position.y = 1.3;
  base2.castShadow = true;
  base2.receiveShadow = true;
  group.add(base2);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.25, 7.2, 8), whiteStoneMat);
  shaft.position.y = 5.3;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  const finGeo = new THREE.BoxGeometry(0.42, 5.8, 0.95);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, darkMetalMat);
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    fin.position.set(Math.cos(angle) * 1.65, 4.3, Math.sin(angle) * 1.65);
    fin.rotation.y = -angle;
    fin.castShadow = true;
    group.add(fin);
  }

  const stripeGeo = new THREE.BoxGeometry(0.28, 4.6, 0.25);
  for (let i = 0; i < 4; i++) {
    const stripe = new THREE.Mesh(stripeGeo, crystalMat);
    const angle = (i * Math.PI) / 2;
    stripe.position.set(Math.cos(angle) * 1.82, 4.2, Math.sin(angle) * 1.82);
    stripe.rotation.y = -angle;
    group.add(stripe);
  }

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 1.85, 0.9, 8), darkMetalMat);
  collar.position.y = 9.15;
  collar.castShadow = true;
  group.add(collar);

  const trimBand = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.65, 0.34, 8), teamTrimMat);
  trimBand.position.y = 9.72;
  group.add(trimBand);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), crystalMat);
  crystal.position.y = 11.35;
  crystal.scale.set(0.88, 1.32, 0.88);
  group.add(crystal);

  const roofCap = new THREE.Mesh(new THREE.ConeGeometry(2.45, 1.5, 8), teamTrimMat);
  roofCap.position.y = 13.1;
  roofCap.castShadow = true;
  group.add(roofCap);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.14, 10, 24), teamTrimMat);
  ring.position.y = 11.35;
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  const rangeColor = team === 'blue' ? 0x38bdf8 : 0xef4444;
  const rangeFillMat = new THREE.MeshBasicMaterial({
    color: rangeColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: team === 'blue' ? 0.045 : 0.075,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const rangeFill = new THREE.Mesh(new THREE.CircleGeometry(TOWER_RANGE, 48), rangeFillMat);
  rangeFill.rotation.x = -Math.PI / 2;
  rangeFill.position.y = 0.08;
  group.add(rangeFill);

  const rangeRingMat = new THREE.MeshBasicMaterial({
    color: rangeColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: team === 'blue' ? 0.34 : 0.56,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const rangeRing = new THREE.Mesh(new THREE.RingGeometry(TOWER_RANGE - 0.42, TOWER_RANGE, 56), rangeRingMat);
  rangeRing.rotation.x = -Math.PI / 2;
  rangeRing.position.y = 0.1;
  group.add(rangeRing);

  // RoV-style invulnerability energy shield dome & spinning barrier halo
  const shieldColor = team === 'blue' ? 0x67e8f9 : 0xfde047;
  const shieldMat = new THREE.MeshBasicMaterial({
    color: shieldColor,
    transparent: true,
    opacity: 0.16,
    wireframe: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shieldDome = new THREE.Mesh(new THREE.SphereGeometry(5.2, 22, 16), shieldMat);
  shieldDome.position.y = 6.2;
  shieldDome.scale.set(1, 1.48, 1);
  shieldDome.visible = false;
  group.add(shieldDome);

  const shieldRingMat = new THREE.MeshBasicMaterial({
    color: shieldColor,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(4.85, 0.22, 10, 32), shieldRingMat);
  shieldRing.position.y = 5.4;
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.visible = false;
  group.add(shieldRing);

  return {
    group,
    crystal,
    ring,
    rangeRing,
    rangeFill,
    rangeRingMat,
    rangeFillMat,
    shieldDome,
    shieldRing,
    shieldMat,
    muzzleOffset: new THREE.Vector3(0, 11.35, 0),
  };
}

export interface NexusModelRefs {
  group: THREE.Group;
  core: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  shieldDome: THREE.Mesh;
  shieldRing: THREE.Mesh;
  shieldMat: THREE.MeshBasicMaterial;
}

export function createNexusModel(team: Team): NexusModelRefs {
  const colors = teamHex(team);
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: colors.main, roughness: 0.28, metalness: 0.7 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.82 });
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: colors.glow,
    emissive: colors.main,
    emissiveIntensity: 1.9,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
  });

  const p1 = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.6, 1.0, 12), stoneMat);
  p1.position.y = 0.5;
  p1.receiveShadow = true;
  p1.castShadow = true;
  group.add(p1);

  const p2 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.1, 1.1, 12), trimMat);
  p2.position.y = 1.5;
  p2.receiveShadow = true;
  p2.castShadow = true;
  group.add(p2);

  const p3 = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.6, 1.0, 8), metalMat);
  p3.position.y = 2.4;
  p3.castShadow = true;
  group.add(p3);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 1.1), metalMat);
    pillar.position.set(Math.cos(angle) * 3.8, 4.0, Math.sin(angle) * 3.8);
    pillar.rotation.y = -angle;
    pillar.rotation.z = 0.26;
    pillar.castShadow = true;
    group.add(pillar);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
    gem.position.set(Math.cos(angle) * 3.1, 7.2, Math.sin(angle) * 3.1);
    group.add(gem);
  }

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.45, 0), coreMat);
  core.position.y = 6.2;
  core.scale.set(0.9, 1.4, 0.9);
  group.add(core);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.22, 12, 32), trimMat);
  ringA.position.y = 6.2;
  group.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.16, 12, 32), coreMat);
  ringB.position.y = 6.2;
  ringB.rotation.x = Math.PI / 2.6;
  group.add(ringB);

  // RoV-style Nexus / Core barrier dome (visible while all 3 Tier-3 base turrets still stand)
  const nexusShieldColor = team === 'blue' ? 0x67e8f9 : 0xfbbf24;
  const shieldMat = new THREE.MeshBasicMaterial({
    color: nexusShieldColor,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shieldDome = new THREE.Mesh(new THREE.IcosahedronGeometry(7.8, 2), shieldMat);
  shieldDome.position.y = 5.4;
  shieldDome.visible = false;
  group.add(shieldDome);

  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(8.2, 0.3, 12, 42),
    new THREE.MeshBasicMaterial({ color: nexusShieldColor, transparent: true, opacity: 0.8, depthWrite: false })
  );
  shieldRing.position.y = 5.4;
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.visible = false;
  group.add(shieldRing);

  return { group, core, ringA, ringB, shieldDome, shieldRing, shieldMat };
}

/**
 * Builds one of the 5 stylized anime-fantasy 3D hero models matching the reference roster.
 */
export function createHeroModel(heroId: HeroId, team: Team): HeroModelRefs {
  const isBlue = team === 'blue';
  const skinColor = 0xf6d3ba;
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe3ae3c, roughness: 0.28, metalness: 0.84 });

  let refs: HeroModelRefs;
  if (heroId === 'gunner') {
    refs = buildGunnerModel(team, skinColor, goldMat);
  } else if (heroId === 'mage') {
    refs = buildMageModel(team, skinColor, goldMat);
  } else if (heroId === 'tank') {
    refs = buildTankModel(team, goldMat);
  } else if (heroId === 'wisp') {
    refs = buildWispModel(team, skinColor, goldMat);
  } else {
    refs = buildBladeModel(team, skinColor, goldMat);
  }

  const teamCircle = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.12, 32),
    new THREE.MeshBasicMaterial({
      color: isBlue ? 0x38bdf8 : 0xf87171,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  teamCircle.rotation.x = -Math.PI / 2;
  teamCircle.position.y = 0.06;
  refs.group.add(teamCircle);

  return refs;
}

let cachedMinionAssets: {
  rangedBody: THREE.CylinderGeometry;
  meleeBody: THREE.CylinderGeometry;
  head: THREE.SphereGeometry;
  crest: THREE.BoxGeometry;
  wand: THREE.BoxGeometry;
  shield: THREE.BoxGeometry;
  sword: THREE.BoxGeometry;
  mats: Record<
    string,
    { body: THREE.MeshStandardMaterial; metal: THREE.MeshStandardMaterial; trim: THREE.MeshStandardMaterial }
  >;
} | null = null;

function getMinionAssets(team: Team, ranged: boolean) {
  if (!cachedMinionAssets) {
    cachedMinionAssets = {
      rangedBody: new THREE.CylinderGeometry(0.36, 0.46, 1.1, 24, 1),
      meleeBody: new THREE.CylinderGeometry(0.44, 0.52, 1.1, 24, 1),
      head: new THREE.SphereGeometry(0.34, 20, 16),
      crest: new THREE.BoxGeometry(0.14, 0.28, 0.42),
      wand: new THREE.BoxGeometry(0.14, 0.14, 0.78),
      shield: new THREE.BoxGeometry(0.14, 0.68, 0.55),
      sword: new THREE.BoxGeometry(0.1, 0.72, 0.14),
      mats: {},
    };
  }
  const key = `${team}-${ranged ? 'r' : 'm'}`;
  if (!cachedMinionAssets.mats[key]) {
    const colors = teamHex(team);
    cachedMinionAssets.mats[key] = {
      body: new THREE.MeshStandardMaterial({ color: colors.main, roughness: 0.55, metalness: 0.2 }),
      metal: new THREE.MeshStandardMaterial({
        color: ranged ? 0x475569 : 0x334155,
        roughness: 0.45,
        metalness: 0.55,
      }),
      trim: new THREE.MeshStandardMaterial({
        color: colors.glow,
        emissive: colors.main,
        emissiveIntensity: ranged ? 0.8 : 0.35,
        roughness: 0.35,
      }),
    };
  }
  return { geos: cachedMinionAssets, mats: cachedMinionAssets.mats[key] };
}

export function createMinionModel(team: Team, ranged: boolean): THREE.Group {
  const { geos, mats } = getMinionAssets(team, ranged);
  const group = new THREE.Group();

  const body = new THREE.Mesh(ranged ? geos.rangedBody : geos.meleeBody, mats.body);
  body.position.y = 0.55;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(geos.head, mats.metal);
  head.position.y = 1.28;
  head.castShadow = true;
  group.add(head);

  const crest = new THREE.Mesh(geos.crest, mats.trim);
  crest.position.y = 1.56;
  group.add(crest);

  if (ranged) {
    const wand = new THREE.Mesh(geos.wand, mats.trim);
    wand.position.set(0.44, 0.86, -0.3);
    group.add(wand);
  } else {
    const shield = new THREE.Mesh(geos.shield, mats.metal);
    shield.position.set(-0.52, 0.72, -0.18);
    group.add(shield);
    const sword = new THREE.Mesh(geos.sword, mats.trim);
    sword.position.set(0.52, 0.88, -0.25);
    sword.rotation.x = 0.4;
    group.add(sword);
  }

  return group;
}

/**
 * Stylized 3D models for Jungle Creeps, Blue/Red Buff Sentinels, Dragon, and Baron / Ancient Beast.
 */
export function createJungleMonsterModel(kind: JungleCampKind, scale = 1): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'dragon') {
    const scaleMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.35 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.48, metalness: 0.2 });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.35,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 1.5, 8, 16), scaleMat);
    body.rotation.x = Math.PI / 2.6;
    body.position.set(0, 1.65, 0);
    body.castShadow = true;
    group.add(body);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 12), bellyMat);
    chest.position.set(0, 1.6, 0.72);
    chest.scale.set(0.95, 1.0, 0.8);
    group.add(chest);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 1.25, 10), scaleMat);
    neck.position.set(0, 2.55, 0.92);
    neck.rotation.x = 0.42;
    group.add(neck);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 6), scaleMat);
    head.position.set(0, 3.05, 1.45);
    head.rotation.x = Math.PI / 2 + 0.12;
    head.castShadow = true;
    group.add(head);

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 6), bellyMat);
      horn.position.set(s * 0.32, 3.42, 1.08);
      horn.rotation.x = -0.65;
      horn.rotation.z = -s * 0.25;
      group.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), eyeMat);
      eye.position.set(s * 0.26, 3.16, 1.66);
      group.add(eye);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.55), wingMat);
      wing.position.set(s * 1.55, 2.45, -0.15);
      wing.rotation.z = s * 0.42;
      wing.rotation.y = -s * 0.25;
      wing.castShadow = true;
      group.add(wing);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.1, 8), scaleMat);
    tail.position.set(0, 1.0, -1.55);
    tail.rotation.x = -Math.PI / 2.2;
    group.add(tail);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 2.05, 32),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.08;
    group.add(halo);
  } else if (kind === 'baron') {
    const hideMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.52, metalness: 0.28 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.38, metalness: 0.62 });
    const voidMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 1.5,
      roughness: 0.18,
    });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.9, 2.6, 8), hideMat);
    torso.position.y = 1.65;
    torso.castShadow = true;
    group.add(torso);

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), voidMat);
    chestCore.position.set(0, 2.15, 0.98);
    group.add(chestCore);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), armorMat);
    head.position.set(0, 3.35, 0.25);
    head.castShadow = true;
    group.add(head);

    for (const s of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), armorMat);
      pauldron.position.set(s * 1.45, 2.85, 0);
      pauldron.castShadow = true;
      group.add(pauldron);

      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 6), voidMat);
      horn.position.set(s * 0.62, 4.1, 0.1);
      horn.rotation.z = -s * 0.42;
      group.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf0abfc }));
      eye.position.set(s * 0.34, 3.45, 0.92);
      group.add(eye);
    }

    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.12, 10, 28), voidMat);
    crownRing.position.y = 2.6;
    crownRing.rotation.x = Math.PI / 2.2;
    group.add(crownRing);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.3, 32),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.08;
    group.add(halo);
  } else if (kind === 'blue_buff' || kind === 'red_buff') {
    const isBlue = kind === 'blue_buff';
    const stoneMat = new THREE.MeshStandardMaterial({ color: isBlue ? 0x334155 : 0x3f1d1d, roughness: 0.7, metalness: 0.25 });
    const glowColor = isBlue ? 0x38bdf8 : 0xf97316;
    const emissive = isBlue ? 0x0284c7 : 0xdc2626;
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: glowColor,
      emissive,
      emissiveIntensity: 1.55,
      roughness: 0.14,
      clearcoat: 1.0,
    });

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.02, 0), stoneMat);
    torso.position.y = 1.45;
    torso.scale.set(1.15, 1.2, 0.95);
    torso.castShadow = true;
    group.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), gemMat);
    core.position.set(0, 1.6, 0.8);
    group.add(core);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.9), stoneMat);
    head.position.set(0, 2.68, 0.15);
    head.castShadow = true;
    group.add(head);

    for (const s of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), gemMat);
      shoulder.position.set(s * 1.18, 2.25, 0);
      group.add(shoulder);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: glowColor }));
      eye.position.set(s * 0.24, 2.75, 0.62);
      group.add(eye);
    }

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.45, 1.72, 28),
      new THREE.MeshBasicMaterial({ color: glowColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.08;
    group.add(halo);
  } else {
    // Jungle Creep (mossy stone forest golem)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6b705c, roughness: 0.86, metalness: 0.1 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.92 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), bodyMat);
    body.position.y = 0.92;
    body.scale.set(1.05, 1.12, 0.92);
    body.castShadow = true;
    group.add(body);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), mossMat);
    cap.position.y = 1.62;
    cap.scale.set(1.0, 0.48, 0.95);
    group.add(cap);

    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.42), bodyMat);
      arm.position.set(s * 0.95, 0.95, 0.15);
      arm.rotation.z = s * 0.25;
      arm.castShadow = true;
      group.add(arm);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), eyeMat);
      eye.position.set(s * 0.28, 1.15, 0.72);
      group.add(eye);
    }
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * First-person camera-attached weapon viewmodel matching the sculpted anime-fantasy hero models
 * (oriented down -Z toward the crosshair).
 */
export function createViewModel(heroId: HeroId, team: Team): THREE.Group {
  const isBlue = team === 'blue';
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe3ae3c, roughness: 0.24, metalness: 0.86 });

  if (heroId === 'gunner') {
    const cyanHex = isBlue ? 0x22d3ee : 0xfb7185;
    const cyanEmissive = isBlue ? 0x06b6d4 : 0xe11d48;
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x131824, roughness: 0.56, metalness: 0.2 });
    const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x232c3d, roughness: 0.28, metalness: 0.82 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.86 });
    const glowMat = new THREE.MeshStandardMaterial({ color: cyanHex, emissive: cyanEmissive, emissiveIntensity: 1.9, roughness: 0.14 });

    const rifle = new THREE.Group();
    rifle.position.set(0.32, -0.28, -0.58);
    g.add(rifle);

    const shape = new THREE.Shape();
    shape.moveTo(-0.28, -0.06);
    shape.lineTo(-0.28, 0.08);
    shape.lineTo(0.42, 0.09);
    shape.lineTo(0.68, 0.04);
    shape.lineTo(0.68, -0.06);
    shape.lineTo(0.08, -0.08);
    shape.lineTo(-0.04, -0.18);
    shape.lineTo(-0.14, -0.18);
    shape.lineTo(-0.18, -0.04);
    shape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    bodyGeo.translate(0, 0, -0.05);
    bodyGeo.rotateY(Math.PI / 2);
    rifle.add(new THREE.Mesh(bodyGeo, gunMetalMat));

    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.54), coatMat);
    shroud.position.set(0, 0.01, -0.34);
    rifle.add(shroud);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.036, 0.56), glowMat);
    rail.position.set(0, 0.01, -0.35);
    rifle.add(rail);

    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.064, 0.2), steelMat);
    scope.position.set(0, 0.11, -0.16);
    rifle.add(scope);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.36, 16, 1), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.0, -0.82);
    rifle.add(barrel);

    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.01, 10, 20), glowMat);
    muzzle.position.set(0, 0.0, -0.97);
    rifle.add(muzzle);
  } else if (heroId === 'mage') {
    const violetHex = isBlue ? 0x5b21b6 : 0x9f1239;
    const orbHex = isBlue ? 0xc084fc : 0xfb7185;
    const glowEmissive = isBlue ? 0x9333ea : 0xe11d48;
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x22163b, roughness: 0.62, metalness: 0.14 });
    const gemMat = new THREE.MeshStandardMaterial({ color: orbHex, emissive: glowEmissive, emissiveIntensity: 1.8, roughness: 0.14 });
    const orbMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: glowEmissive,
      emissiveIntensity: 2.3,
      roughness: 0.06,
      clearcoat: 1.0,
    });

    const catalyst = new THREE.Group();
    catalyst.position.set(0.36, -0.32, -0.58);
    catalyst.rotation.set(-0.18, -0.14, 0.1);
    g.add(catalyst);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.32, 8, 16), sleeveMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, -0.12, 0.12);
    catalyst.add(forearm);

    const runeBand = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.014, 8, 20), gemMat);
    runeBand.position.set(0, -0.1, 0.02);
    catalyst.add(runeBand);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 10, 28), goldMat);
    ring.position.set(0, 0.16, -0.04);
    ring.rotation.x = Math.PI / 3;
    catalyst.add(ring);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.014, 10, 28), new THREE.MeshStandardMaterial({ color: violetHex, roughness: 0.35, metalness: 0.4 }));
    ring2.position.set(0, 0.16, -0.04);
    ring2.rotation.y = Math.PI / 2.6;
    catalyst.add(ring2);

    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 2), orbMat);
    orb.position.set(0, 0.16, -0.04);
    catalyst.add(orb);
  } else if (heroId === 'wisp') {
    const cyanHex = isBlue ? 0x38bdf8 : 0xfb7185;
    const cyanEmissive = isBlue ? 0x06b6d4 : 0xe11d48;
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.48, metalness: 0.1 });
    const glowMat = new THREE.MeshStandardMaterial({ color: cyanHex, emissive: cyanEmissive, emissiveIntensity: 1.95, roughness: 0.12 });

    const wand = new THREE.Group();
    wand.position.set(0.32, -0.3, -0.56);
    wand.rotation.set(-0.22, 0.08, -0.1);
    g.add(wand);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.95, 16, 1), whiteMat);
    shaft.position.y = -0.12;
    wand.add(shaft);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 10, 24), goldMat);
    halo.position.y = 0.42;
    wand.add(halo);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), glowMat);
    crystal.position.y = 0.42;
    wand.add(crystal);

    // Subtle left floating spirit lantern
    const leftWisp = new THREE.Group();
    leftWisp.position.set(-0.4, -0.34, -0.54);
    g.add(leftWisp);
    const lOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), glowMat);
    leftWisp.add(lOrb);
    const lRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 20), goldMat);
    lRing.rotation.x = Math.PI / 3;
    leftWisp.add(lRing);
  } else if (heroId === 'blade') {
    const crimsonHex = isBlue ? 0xdc2626 : 0xe11d48;
    const edgeHex = isBlue ? 0xf43f5e : 0x38bdf8;
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x13151c, roughness: 0.65, metalness: 0.14 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.36, metalness: 0.68 });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: crimsonHex, roughness: 0.48, metalness: 0.24 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.22, metalness: 0.88 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: edgeHex, emissiveIntensity: 2.1, roughness: 0.12 });

    const sword = new THREE.Group();
    sword.position.set(0.32, -0.32, -0.56);
    sword.rotation.set(-0.34, 0.22, -0.18);
    g.add(sword);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.28, 12, 1), crimsonMat);
    grip.position.y = -0.16;
    sword.add(grip);

    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.032, 16, 1), goldMat);
    tsuba.position.y = -0.02;
    sword.add(tsuba);

    const katanaShape = new THREE.Shape();
    katanaShape.moveTo(-0.03, 0);
    katanaShape.lineTo(0.036, 0);
    katanaShape.quadraticCurveTo(0.06, 0.45, 0.015, 0.88);
    katanaShape.lineTo(-0.025, 0.96);
    katanaShape.quadraticCurveTo(-0.006, 0.45, -0.03, 0);
    katanaShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(katanaShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.01);
    sword.add(new THREE.Mesh(bladeGeo, steelMat));

    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.84, 0.034), edgeMat);
    edge.position.set(0.03, 0.46, 0);
    sword.add(edge);

    const leftBracer = new THREE.Group();
    leftBracer.position.set(-0.42, -0.4, -0.5);
    leftBracer.rotation.set(0.32, -0.35, 0.28);
    g.add(leftBracer);
    const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 8, 16), blackMat);
    lArm.rotation.x = Math.PI / 2;
    leftBracer.add(lArm);
    const lPlate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.2), armorMat);
    lPlate.position.set(0, 0.05, -0.04);
    leftBracer.add(lPlate);
    const lBand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.05), crimsonMat);
    lBand.position.set(0, 0.05, -0.08);
    leftBracer.add(lBand);
  } else {
    // Tank Paladin broadsword + white/gold/cyan kite shield corner peek
    const cyanHex = isBlue ? 0x38bdf8 : 0xfb7185;
    const cyanEmissive = isBlue ? 0x0ea5e9 : 0xe11d48;
    const whitePlateMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.26, metalness: 0.44 });
    const glowMat = new THREE.MeshStandardMaterial({ color: cyanHex, emissive: cyanEmissive, emissiveIntensity: 1.9, roughness: 0.14 });

    const sword = new THREE.Group();
    sword.position.set(0.38, -0.34, -0.58);
    sword.rotation.set(-0.24, 0.12, -0.18);
    g.add(sword);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.065, 0.08), goldMat);
    guard.position.y = -0.02;
    sword.add(guard);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.075, 0);
    bladeShape.lineTo(0.075, 0);
    bladeShape.lineTo(0.052, 0.62);
    bladeShape.lineTo(0, 0.78);
    bladeShape.lineTo(-0.052, 0.62);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.018);
    sword.add(new THREE.Mesh(bladeGeo, whitePlateMat));

    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.075), glowMat);
    fuller.position.y = 0.28;
    sword.add(fuller);

    const shield = new THREE.Group();
    shield.position.set(-0.44, -0.38, -0.56);
    shield.rotation.set(0.18, 0.42, 0.08);
    g.add(shield);

    const shFrame = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.055), goldMat);
    shield.add(shFrame);
    const shInner = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.4, 0.068), whitePlateMat);
    shield.add(shInner);
    const shGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), glowMat);
    shGem.scale.set(0.9, 1.25, 0.5);
    shGem.position.z = 0.03;
    shield.add(shGem);
  }

  return g;
}
