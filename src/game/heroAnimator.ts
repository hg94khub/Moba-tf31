import * as THREE from 'three';
import type { HeroModelRefs } from './heroModels';
import type { HeroId } from './types';

export type HeroActionKind = 'none' | 'primary' | 'rmb' | 'q' | 'e' | 'r';

export interface HeroAnimState {
  actionKind: HeroActionKind;
  actionTimer: number;
  actionDuration: number;
  comboStep: number;
  hitRecoil: number;
  airBlend: number;
  dashBlend: number;
  landSquash: number;
  prevGrounded: boolean;
  prevYaw: number;
  prevPitch: number;
  swayX: number;
  swayY: number;
  smoothForward: number;
  smoothRight: number;
  smoothSpeed: number;
  smoothTorsoX: number;
  smoothTorsoY: number;
  smoothTorsoZ: number;
  smoothWeaponX: number;
  smoothWeaponY: number;
  smoothWeaponZ: number;
  smoothWeaponPosZ: number;
  smoothLeftArmX: number;
  smoothLeftArmZ: number;
  smoothYOffset: number;
  smoothFlowX: number;
  smoothFlowZ: number;
  smoothSkirtX: number;
  smoothSkirtZ: number;
  smoothHairX: number;
  smoothHairZ: number;
  poseInitialized: boolean;
}

export interface HeroLocomotionParams {
  posX: number;
  posY: number;
  posZ: number;
  yaw: number;
  pitch: number;
  walkPhase: number;
  walkBlend: number;
  grounded: boolean;
  dashing: boolean;
  spinning: boolean;
  spinSpeed?: number;
  elapsed: number;
  phaseOffset: number;
  droneDeployed: boolean;
  localMoveForward?: number; // -1 (backward) .. +1 (forward along -Z)
  localMoveRight?: number;   // -1 (strafe left) .. +1 (strafe right along +X)
  moveSpeedRatio?: number;   // 0..~1.5 actual speed / base move speed
}

export interface ViewModelMotionParams {
  walkPhase: number;
  walkBlend: number;
  grounded: boolean;
  dashing: boolean;
  yaw: number;
  pitch: number;
  elapsed: number;
}

interface RestPose {
  leftArmX: number;
  leftArmY: number;
  leftArmZ: number;
  weaponX: number;
  weaponY: number;
  weaponZ: number;
  weaponPosX: number;
  weaponPosY: number;
  weaponPosZ: number;
  headX: number;
  headY: number;
  headZ: number;
  flowX: number;
  flowZ: number;
  skirtX: number;
  skirtZ: number;
  hairX: number;
  hairZ: number;
  droneY: number;
}

export function createHeroAnimState(yaw = 0, pitch = 0): HeroAnimState {
  return {
    actionKind: 'none',
    actionTimer: 0,
    actionDuration: 0.25,
    comboStep: 0,
    hitRecoil: 0,
    airBlend: 0,
    dashBlend: 0,
    landSquash: 0,
    prevGrounded: true,
    prevYaw: yaw,
    prevPitch: pitch,
    swayX: 0,
    swayY: 0,
    smoothForward: 0,
    smoothRight: 0,
    smoothSpeed: 0,
    smoothTorsoX: 0,
    smoothTorsoY: 0,
    smoothTorsoZ: 0,
    smoothWeaponX: 0,
    smoothWeaponY: 0,
    smoothWeaponZ: 0,
    smoothWeaponPosZ: 0,
    smoothLeftArmX: 0,
    smoothLeftArmZ: 0,
    smoothYOffset: 0,
    smoothFlowX: 0,
    smoothFlowZ: 0,
    smoothSkirtX: 0,
    smoothSkirtZ: 0,
    smoothHairX: 0,
    smoothHairZ: 0,
    poseInitialized: false,
  };
}

export function triggerHeroAction(
  state: HeroAnimState,
  kind: Exclude<HeroActionKind, 'none'>,
  duration: number,
  comboStep?: number
): void {
  state.actionKind = kind;
  state.actionDuration = Math.max(0.12, duration);
  state.actionTimer = state.actionDuration;
  if (comboStep !== undefined) {
    state.comboStep = comboStep;
  }
}

export function triggerHitRecoil(state: HeroAnimState, amount = 0.55): void {
  state.hitRecoil = Math.min(1.0, Math.max(state.hitRecoil, amount));
}

function getRestPose(model: HeroModelRefs): RestPose {
  const existing = model.group.userData.__restPose as RestPose | undefined;
  if (existing) return existing;

  const rest: RestPose = {
    leftArmX: (model.leftArm?.userData.baseRotX as number | undefined) ?? model.leftArm?.rotation.x ?? 0,
    leftArmY: model.leftArm?.rotation.y ?? 0,
    leftArmZ: model.leftArm?.rotation.z ?? 0,
    weaponX: model.weaponPivot.rotation.x,
    weaponY: model.weaponPivot.rotation.y,
    weaponZ: model.weaponPivot.rotation.z,
    weaponPosX: model.weaponPivot.position.x,
    weaponPosY: model.weaponPivot.position.y,
    weaponPosZ: model.weaponPivot.position.z,
    headX: model.headGroup?.rotation.x ?? 0,
    headY: model.headGroup?.rotation.y ?? 0,
    headZ: model.headGroup?.rotation.z ?? 0,
    flowX: model.flowPart?.rotation.x ?? 0,
    flowZ: model.flowPart?.rotation.z ?? 0,
    skirtX: model.skirtPart?.rotation.x ?? 0,
    skirtZ: model.skirtPart?.rotation.z ?? 0,
    hairX: model.hairFlow?.rotation.x ?? 0,
    hairZ: model.hairFlow?.rotation.z ?? 0,
    droneY: model.shoulderDrone?.position.y ?? 2.95,
  };
  model.group.userData.__restPose = rest;
  return rest;
}

function wrapAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Computes snappy attack envelope (fast wind-in, crisp extension peak around t=0.34, smooth follow-through decay).
 */
export function evaluateActionCurve(progress: number): {
  snap: number;
  windup: number;
  recoil: number;
} {
  const p = clamp(progress, 0, 1);
  const snap = p < 0.34
    ? Math.sin((p / 0.34) * (Math.PI * 0.5))
    : Math.pow(1 - (p - 0.34) / 0.66, 1.45);
  const windup = p < 0.22 ? Math.sin((p / 0.22) * Math.PI) : 0;
  const recoil = Math.pow(1 - p, 2.2);
  return { snap, windup, recoil };
}

export function updateHeroLocomotionAndAction(
  model: HeroModelRefs,
  heroId: HeroId,
  state: HeroAnimState,
  params: HeroLocomotionParams,
  dt: number
): void {
  const rest = getRestPose(model);

  if (state.actionTimer > 0) {
    state.actionTimer = Math.max(0, state.actionTimer - dt);
    if (state.actionTimer <= 0) {
      state.actionKind = 'none';
    }
  }
  if (state.hitRecoil > 0) {
    state.hitRecoil = THREE.MathUtils.damp(state.hitRecoil, 0, 14, dt);
    if (state.hitRecoil < 0.005) state.hitRecoil = 0;
  }

  if (!state.prevGrounded && params.grounded) {
    state.landSquash = 1.0;
  }
  state.prevGrounded = params.grounded;
  if (state.landSquash > 0) {
    state.landSquash = THREE.MathUtils.damp(state.landSquash, 0, 16, dt);
    if (state.landSquash < 0.005) state.landSquash = 0;
  }

  state.airBlend = THREE.MathUtils.damp(state.airBlend, params.grounded ? 0 : 1, 12, dt);
  state.dashBlend = THREE.MathUtils.damp(state.dashBlend, params.dashing ? 1 : 0, 14, dt);

  const rawFwd = params.localMoveForward !== undefined ? clamp(params.localMoveForward, -1.35, 1.35) : params.walkBlend;
  const rawRight = params.localMoveRight !== undefined ? clamp(params.localMoveRight, -1.35, 1.35) : 0;
  const rawSpeed = params.moveSpeedRatio !== undefined ? clamp(params.moveSpeedRatio, 0, 1.65) : params.walkBlend;

  state.smoothForward = THREE.MathUtils.damp(state.smoothForward, rawFwd, 12, dt);
  state.smoothRight = THREE.MathUtils.damp(state.smoothRight, rawRight, 12, dt);
  state.smoothSpeed = THREE.MathUtils.damp(state.smoothSpeed, rawSpeed, 11, dt);

  const wb = params.walkBlend;
  const ab = state.airBlend;
  const db = state.dashBlend;
  const fwd = state.smoothForward;
  const right = state.smoothRight;
  const spdMag = Math.max(wb * 0.65, state.smoothSpeed);
  const fwdMag = clamp(fwd, 0, 1.35);
  const backMag = clamp(-fwd, 0, 1.2);
  const idleFactor = (1 - wb) * (1 - ab);
  const t = params.elapsed + params.phaseOffset;

  const actionProgress =
    state.actionKind !== 'none' && state.actionDuration > 0
      ? 1 - state.actionTimer / state.actionDuration
      : 0;
  const { snap, windup, recoil } =
    state.actionKind !== 'none' ? evaluateActionCurve(actionProgress) : { snap: 0, windup: 0, recoil: 0 };

  const strideDir = fwd < -0.15 ? -1 : 1;
  const stride = Math.sin(params.walkPhase) * strideDir;
  const strideDouble = Math.abs(Math.sin(params.walkPhase));
  const strideCos = Math.cos(params.walkPhase);
  const breath = Math.sin(t * 2.2);
  const hoverHero = heroId === 'mage' || heroId === 'wisp';
  const hoverOffset = hoverHero ? Math.sin(t * 2.6) * 0.08 : 0;

  // Tailored leg swing limits so long skirts/robes/coats never clip when walking forward or backward
  const legSwingAmp =
    heroId === 'mage'
      ? 0.28
      : heroId === 'wisp'
        ? 0.35
        : heroId === 'gunner'
          ? 0.48
          : 0.56;

  // Natural forward lean, subtle backward upright posture on retreat, and strafe roll into turn/side-step
  const moveLean =
    params.localMoveForward !== undefined
      ? (-0.125 * fwdMag + 0.055 * backMag) * wb
      : -0.11 * wb;
  let torsoLeanX = moveLean - 0.28 * db - 0.06 * ab + state.hitRecoil * 0.16;
  const torsoRollZ = -right * 0.088 * wb + strideCos * (hoverHero ? 0.032 : 0.046) * wb;
  let torsoYawOffset = right * 0.08 * wb;

  const bobAmp = heroId === 'mage' ? 0.075 : heroId === 'wisp' ? 0.082 : heroId === 'tank' ? 0.078 : 0.105;
  let yOffset =
    (params.grounded ? strideDouble * bobAmp * Math.min(1.25, spdMag) * wb : 0) +
    hoverOffset * (0.45 + 0.55 * idleFactor) -
    state.landSquash * 0.11 +
    breath * 0.016 * idleFactor;

  const airLegFront = hoverHero ? -0.22 : -0.44;
  const airLegBack = hoverHero ? 0.16 : 0.32;
  const leftLegX = stride * legSwingAmp * wb * (1 - ab * 0.78) + airLegFront * ab - state.landSquash * 0.2 - 0.03 * idleFactor;
  const rightLegX = -stride * legSwingAmp * wb * (1 - ab * 0.78) + airLegBack * ab - state.landSquash * 0.2 + 0.03 * idleFactor;
  const leftLegZ = (hoverHero ? 0.025 : 0.045) * idleFactor - right * 0.04 * wb;
  const rightLegZ = -(hoverHero ? 0.025 : 0.045) * idleFactor - right * 0.04 * wb;

  const armSwing = hoverHero ? 0.42 : 0.74;
  let leftArmX = rest.leftArmX - stride * armSwing * wb + breath * 0.045 * idleFactor - ab * 0.4 - db * 0.35;
  const leftArmY = rest.leftArmY;
  let leftArmZ = rest.leftArmZ + 0.055 * idleFactor + ab * 0.22 - right * 0.06 * wb;

  let weaponX = rest.weaponX + stride * (hoverHero ? 0.26 : 0.42) * wb - breath * 0.038 * idleFactor - ab * 0.2;
  let weaponY = rest.weaponY;
  let weaponZ = rest.weaponZ - strideCos * 0.045 * wb;
  const weaponPosY = rest.weaponPosY;
  let weaponPosZ = rest.weaponPosZ;

  let headX = rest.headX + clamp(params.pitch * 0.38, -0.26, 0.24) + breath * 0.03 * idleFactor - state.hitRecoil * 0.18;
  let headY = rest.headY + Math.sin(t * 0.9) * 0.05 * idleFactor - strideCos * 0.045 * wb + right * 0.06 * wb;
  const headZ = rest.headZ;

  if (heroId === 'gunner') {
    if (idleFactor > 0.05) {
      weaponX += -0.04 + breath * 0.025;
      leftArmX += -0.08 + breath * 0.02;
    }
    if (state.actionKind === 'primary' || state.actionKind === 'rmb') {
      const kick = state.actionKind === 'rmb' ? 1.3 : 1.0;
      weaponX += 0.22 * recoil * kick;
      weaponPosZ += 0.14 * recoil * kick;
      torsoLeanX += 0.07 * recoil * kick;
      leftArmX += 0.14 * recoil * kick;
      headX += 0.05 * recoil * kick;
    } else if (state.actionKind === 'q') {
      leftArmX = rest.leftArmX + windup * 0.65 - snap * 1.35;
      torsoYawOffset += snap * 0.28;
      torsoLeanX += -0.14 * snap;
    } else if (state.actionKind === 'e') {
      torsoLeanX += 0.22 * snap;
      leftArmX += 0.55 * snap;
      weaponX += 0.28 * snap;
    } else if (state.actionKind === 'r') {
      yOffset -= 0.12 * snap;
      torsoLeanX += -0.12 * windup + 0.16 * recoil;
      weaponX += 0.34 * recoil;
      weaponPosZ += 0.22 * recoil;
      leftArmX = rest.leftArmX - 0.35 + 0.24 * recoil;
    }
  } else if (heroId === 'blade') {
    if (idleFactor > 0.05) {
      torsoYawOffset += -0.14 * idleFactor;
      weaponZ += 0.09 * idleFactor;
      leftArmX += -0.16 * idleFactor;
    }
    if (state.actionKind === 'primary') {
      const step = state.comboStep % 3;
      if (step === 0) {
        weaponX += windup * 0.55 - snap * 1.52;
        weaponZ += -0.35 * windup + 0.76 * snap;
        weaponY += 0.32 * snap;
        torsoYawOffset += -0.48 * snap;
        torsoLeanX += -0.2 * snap;
        leftArmX += 0.5 * snap;
      } else if (step === 1) {
        weaponX += windup * 0.45 - snap * 1.28;
        weaponZ += 0.4 * windup - 0.88 * snap;
        weaponY += -0.38 * snap;
        torsoYawOffset += 0.5 * snap;
        torsoLeanX += -0.22 * snap;
        leftArmX += -0.45 * snap;
      } else {
        weaponX += windup * 0.78 - snap * 1.9;
        torsoLeanX += 0.14 * windup - 0.32 * snap;
        yOffset += 0.14 * windup - 0.08 * snap;
        leftArmX += 0.54 * snap;
      }
    } else if (state.actionKind === 'rmb') {
      torsoLeanX += -0.34 * snap;
      torsoYawOffset += -0.36 * snap;
      weaponX += -1.35 * snap;
      weaponZ += 0.65 * snap;
      leftArmX += 0.65 * snap;
    } else if (state.actionKind === 'q') {
      weaponX += -0.68 * snap;
      weaponZ += 0.88 * snap;
      leftArmX += -0.75 * snap;
      leftArmZ += -0.38 * snap;
    } else if (state.actionKind === 'e') {
      weaponX += -1.25;
      weaponZ += 1.05;
      leftArmX += -0.5;
      leftArmZ += 0.65;
      torsoLeanX += -0.22;
    } else if (state.actionKind === 'r') {
      torsoLeanX += -0.38 * snap;
      torsoYawOffset += -0.58 * snap;
      weaponX += -1.55 * snap;
      weaponZ += 0.92 * snap;
      leftArmX += 0.75 * snap;
    }
  } else if (heroId === 'tank') {
    if (state.actionKind === 'primary') {
      weaponX += windup * 0.62 - snap * 1.55;
      weaponZ += -0.3 * windup + 0.52 * snap;
      torsoYawOffset += 0.25 * windup - 0.44 * snap;
      torsoLeanX += -0.22 * snap;
      leftArmX += 0.25 * snap;
    } else if (state.actionKind === 'rmb') {
      weaponX += windup * 0.55 - snap * 1.4;
      torsoLeanX += -0.26 * snap;
      leftArmX += -0.55 * snap;
    } else if (state.actionKind === 'q') {
      torsoLeanX += -0.3 * snap;
      leftArmX = rest.leftArmX - 1.25 * snap;
      leftArmZ -= 0.35 * snap;
      weaponX += 0.45 * snap;
    } else if (state.actionKind === 'e') {
      leftArmX = rest.leftArmX - 0.75 * snap;
      leftArmZ += 0.45 * snap;
      weaponZ -= 0.35 * snap;
      yOffset -= 0.08 * snap;
    } else if (state.actionKind === 'r') {
      const liftPhase = actionProgress < 0.32 ? Math.sin((actionProgress / 0.32) * (Math.PI * 0.5)) : 0;
      const slamPhase = actionProgress >= 0.32 ? evaluateActionCurve((actionProgress - 0.32) / 0.68).snap : 0;
      yOffset += 0.78 * liftPhase - 0.16 * slamPhase;
      torsoLeanX += 0.18 * liftPhase - 0.42 * slamPhase;
      weaponX += 0.85 * liftPhase - 1.85 * slamPhase;
      leftArmX += -0.95 * liftPhase + 0.35 * slamPhase;
    }
  } else if (heroId === 'mage') {
    if (idleFactor > 0.05) {
      weaponX += Math.sin(t * 1.8) * 0.045;
      weaponZ += Math.cos(t * 1.4) * 0.028;
      leftArmX += -0.1 + Math.cos(t * 1.8) * 0.055;
      leftArmZ += 0.04 + Math.sin(t * 1.5) * 0.03;
    }
    if (state.actionKind === 'primary' || state.actionKind === 'rmb') {
      const mult = state.actionKind === 'rmb' ? 1.26 : 1.0;
      weaponX += (windup * 0.36 - snap * 1.02 + recoil * 0.14) * mult;
      weaponZ += (windup * 0.14 - snap * 0.3) * mult;
      weaponPosZ += (windup * 0.08 - snap * 0.24 + recoil * 0.1) * mult;
      leftArmX += (windup * 0.2 - snap * 0.78) * mult;
      leftArmZ += 0.18 * snap * mult;
      torsoYawOffset += (windup * 0.16 - snap * 0.28) * mult;
      torsoLeanX += (windup * 0.06 - snap * 0.14) * mult;
      yOffset += 0.13 * snap * mult;
    } else if (state.actionKind === 'q') {
      weaponX += windup * 0.34 - snap * 1.18;
      weaponPosZ += -0.2 * snap;
      leftArmX += windup * 0.32 - snap * 1.26;
      leftArmZ += 0.36 * snap;
      torsoLeanX += -0.16 * snap;
      torsoYawOffset += 0.14 * snap;
      yOffset += 0.2 * snap;
    } else if (state.actionKind === 'e') {
      weaponX += 0.48 * windup - 1.28 * snap + 0.14 * recoil;
      weaponZ += -0.26 * snap;
      weaponPosZ += -0.24 * snap + 0.1 * recoil;
      leftArmX += 0.36 * windup - 1.12 * snap;
      torsoLeanX += 0.1 * windup - 0.22 * snap;
      torsoYawOffset += 0.2 * windup - 0.32 * snap;
      yOffset += 0.16 * snap;
    } else if (state.actionKind === 'r') {
      weaponX += -1.52 * snap;
      leftArmX += -1.62 * snap;
      leftArmZ += 0.5 * snap;
      weaponZ += -0.24 * snap;
      torsoLeanX += 0.18 * snap;
      headX += 0.22 * snap;
      yOffset += 0.42 * snap;
    }
  } else if (heroId === 'wisp') {
    if (idleFactor > 0.05) {
      weaponZ += Math.sin(t * 2.1) * 0.05;
      leftArmZ += -Math.cos(t * 2.1) * 0.04;
    }
    if (state.actionKind === 'primary' || state.actionKind === 'rmb' || state.actionKind === 'q') {
      const mult = state.actionKind === 'q' ? 1.3 : 1.0;
      weaponX += (windup * 0.24 - 0.78 * snap + 0.18 * recoil) * mult;
      weaponPosZ += -0.16 * snap + 0.09 * recoil;
      leftArmX += -0.64 * snap * mult;
      torsoYawOffset += -0.22 * snap * mult;
      torsoLeanX += -0.1 * snap * mult;
    } else if (state.actionKind === 'e') {
      leftArmX += -0.95 * snap;
      leftArmZ += 0.28 * snap;
      headY += -0.22 * snap;
    } else if (state.actionKind === 'r') {
      torsoYawOffset += snap * Math.PI * 0.65;
      leftArmX += -0.45 * snap;
      leftArmZ += 0.72 * snap;
      weaponZ += -0.68 * snap;
      yOffset += 0.26 * snap;
    }
  }

  // Hanging skirts, coats, capes & scarves point along -Y:
  // Negative rotX trails them BACKWARD (+Z) away from the legs when running forward (-Z)!
  const actionFlare = state.actionKind === 'r' ? 0.26 * snap : state.actionKind !== 'none' ? 0.12 * snap : 0;
  const targetFlowX =
    heroId === 'mage'
      ? rest.flowX - 0.06 - (0.14 * fwdMag + strideDouble * 0.07 * wb) - db * 0.22 + backMag * 0.06 - actionFlare - Math.sin(t * 2.3) * 0.035
      : heroId === 'wisp'
        ? rest.flowX - 0.04 - (0.12 * fwdMag + strideDouble * 0.06 * wb) - db * 0.22 + backMag * 0.05 - Math.sin(t * 3.1) * 0.055
        : rest.flowX - 0.07 - (0.2 * fwdMag + strideDouble * 0.11 * wb) - db * 0.34 + backMag * 0.08 - actionFlare - Math.sin(t * 2.4) * 0.04;
  const targetFlowZ =
    rest.flowZ -
    torsoRollZ * 1.45 +
    (heroId === 'mage' ? stride * 0.045 * wb : 0) +
    Math.cos(t * 1.9) * 0.028;

  const targetSkirtX =
    rest.skirtX - 0.035 - (0.12 * fwdMag + strideDouble * 0.06 * wb) - db * 0.18 + backMag * 0.045 - actionFlare * 0.65;
  const targetSkirtZ = rest.skirtZ - torsoRollZ * 1.15 + stride * 0.04 * wb + Math.cos(t * 2.0) * 0.022;

  // Mage's long cascading silver hair trails behind dynamically with velocity & cast impulse
  const targetHairX =
    rest.hairX - 0.05 - (0.26 * fwdMag + strideDouble * 0.08 * wb) - db * 0.28 + backMag * 0.04 - actionFlare * 0.85 - Math.sin(t * 2.7) * 0.038;
  const targetHairZ = rest.hairZ - right * 0.12 * wb - torsoRollZ * 1.2 + Math.cos(t * 2.1) * 0.032;

  // Smoothly blend Idle -> Walk -> Attack poses so transitions never snap or pop
  const poseLambda = state.actionKind !== 'none' ? 28 : 14;
  const clothLambda = 11;
  if (!state.poseInitialized) {
    state.poseInitialized = true;
    state.smoothTorsoX = torsoLeanX;
    state.smoothTorsoY = torsoYawOffset;
    state.smoothTorsoZ = torsoRollZ;
    state.smoothWeaponX = weaponX;
    state.smoothWeaponY = weaponY;
    state.smoothWeaponZ = weaponZ;
    state.smoothWeaponPosZ = weaponPosZ;
    state.smoothLeftArmX = leftArmX;
    state.smoothLeftArmZ = leftArmZ;
    state.smoothYOffset = yOffset;
    state.smoothFlowX = targetFlowX;
    state.smoothFlowZ = targetFlowZ;
    state.smoothSkirtX = targetSkirtX;
    state.smoothSkirtZ = targetSkirtZ;
    state.smoothHairX = targetHairX;
    state.smoothHairZ = targetHairZ;
  } else {
    state.smoothTorsoX = THREE.MathUtils.damp(state.smoothTorsoX, torsoLeanX, poseLambda, dt);
    state.smoothTorsoY = THREE.MathUtils.damp(state.smoothTorsoY, torsoYawOffset, poseLambda, dt);
    state.smoothTorsoZ = THREE.MathUtils.damp(state.smoothTorsoZ, torsoRollZ, 14, dt);
    state.smoothWeaponX = THREE.MathUtils.damp(state.smoothWeaponX, weaponX, poseLambda, dt);
    state.smoothWeaponY = THREE.MathUtils.damp(state.smoothWeaponY, weaponY, poseLambda, dt);
    state.smoothWeaponZ = THREE.MathUtils.damp(state.smoothWeaponZ, weaponZ, poseLambda, dt);
    state.smoothWeaponPosZ = THREE.MathUtils.damp(state.smoothWeaponPosZ, weaponPosZ, poseLambda, dt);
    state.smoothLeftArmX = THREE.MathUtils.damp(state.smoothLeftArmX, leftArmX, poseLambda, dt);
    state.smoothLeftArmZ = THREE.MathUtils.damp(state.smoothLeftArmZ, leftArmZ, poseLambda, dt);
    state.smoothYOffset = THREE.MathUtils.damp(state.smoothYOffset, yOffset, 18, dt);
    state.smoothFlowX = THREE.MathUtils.damp(state.smoothFlowX, targetFlowX, clothLambda, dt);
    state.smoothFlowZ = THREE.MathUtils.damp(state.smoothFlowZ, targetFlowZ, clothLambda, dt);
    state.smoothSkirtX = THREE.MathUtils.damp(state.smoothSkirtX, targetSkirtX, clothLambda, dt);
    state.smoothSkirtZ = THREE.MathUtils.damp(state.smoothSkirtZ, targetSkirtZ, clothLambda, dt);
    state.smoothHairX = THREE.MathUtils.damp(state.smoothHairX, targetHairX, 10, dt);
    state.smoothHairZ = THREE.MathUtils.damp(state.smoothHairZ, targetHairZ, 10, dt);
  }

  model.group.position.set(params.posX, params.posY + state.smoothYOffset, params.posZ);
  if (params.spinning) {
    model.group.rotation.y += dt * (params.spinSpeed ?? 22);
  } else {
    model.group.rotation.y = params.yaw + state.smoothTorsoY;
  }
  model.group.rotation.x = state.smoothTorsoX;
  model.group.rotation.z = state.smoothTorsoZ;

  model.leftLeg.rotation.x = leftLegX;
  model.rightLeg.rotation.x = rightLegX;
  model.leftLeg.rotation.z = leftLegZ;
  model.rightLeg.rotation.z = rightLegZ;

  if (model.leftArm) {
    model.leftArm.rotation.x = state.smoothLeftArmX;
    model.leftArm.rotation.y = leftArmY;
    model.leftArm.rotation.z = state.smoothLeftArmZ;
  }

  model.weaponPivot.rotation.set(state.smoothWeaponX, state.smoothWeaponY, state.smoothWeaponZ);
  model.weaponPivot.position.set(rest.weaponPosX, weaponPosY, state.smoothWeaponPosZ);

  if (model.headGroup) {
    model.headGroup.rotation.set(
      headX - state.smoothTorsoX * 0.52,
      headY - state.smoothTorsoY * 0.35,
      headZ - state.smoothTorsoZ * 0.5
    );
  }

  if (model.flowPart) {
    model.flowPart.rotation.x = state.smoothFlowX;
    model.flowPart.rotation.z = state.smoothFlowZ;
  }

  if (model.skirtPart) {
    model.skirtPart.rotation.x = state.smoothSkirtX;
    model.skirtPart.rotation.z = state.smoothSkirtZ;
  }

  if (model.hairFlow) {
    model.hairFlow.rotation.x = state.smoothHairX;
    model.hairFlow.rotation.z = state.smoothHairZ;
  }

  if (model.staffOrb) {
    const boost = state.actionKind !== 'none' ? 3.6 : 1.0 + spdMag * 0.45;
    model.staffOrb.rotation.y += dt * 2.6 * boost;
    model.staffOrb.rotation.x += dt * 1.15 * boost;
  }

  if (model.shoulderDrone) {
    model.shoulderDrone.visible = !params.droneDeployed;
    if (!params.droneDeployed) {
      model.shoulderDrone.position.y = rest.droneY + Math.sin(t * 3.3) * 0.14 + state.smoothYOffset * 0.3;
      model.shoulderDrone.rotation.y = Math.sin(t * 1.5) * 0.18;
      if (model.droneRotors) {
        for (const r of model.droneRotors) {
          r.rotation.y += dt * 28;
        }
      }
    }
  }
}

export function updateViewModelMotion(
  anchor: THREE.Group,
  heroId: HeroId,
  state: HeroAnimState,
  params: ViewModelMotionParams,
  dt: number
): void {
  const dyaw = wrapAngleDelta(params.yaw - state.prevYaw);
  const dpitch = params.pitch - state.prevPitch;
  state.prevYaw = params.yaw;
  state.prevPitch = params.pitch;

  const targetSwayX = clamp(-dyaw * 0.55, -0.08, 0.08);
  const targetSwayY = clamp(-dpitch * 0.55, -0.065, 0.065);
  state.swayX = THREE.MathUtils.damp(state.swayX, targetSwayX, 12, dt);
  state.swayY = THREE.MathUtils.damp(state.swayY, targetSwayY, 12, dt);

  const wb = params.walkBlend;
  const idleFactor = 1 - wb;
  const t = params.elapsed;

  const idleX = Math.sin(t * 1.8) * 0.004 * idleFactor;
  const idleY = Math.cos(t * 3.6) * 0.0045 * idleFactor;
  const bobX = Math.sin(params.walkPhase * 0.5) * 0.022 * wb;
  const bobY = Math.abs(Math.sin(params.walkPhase * 0.5)) * 0.028 * wb;
  const airDipY = params.grounded ? 0 : -0.025;

  let posX = idleX + bobX + state.swayX * 0.45;
  let posY = idleY - bobY + airDipY + state.swayY * 0.45;
  let posZ = params.dashing ? 0.06 : 0;

  let rotX = state.swayY * 0.85 - (params.dashing ? 0.06 : 0);
  let rotY = state.swayX * 0.95;
  let rotZ = -Math.sin(params.walkPhase * 0.5) * 0.025 * wb + state.swayX * 0.45;

  if (state.actionKind !== 'none' && state.actionDuration > 0) {
    const p = 1 - state.actionTimer / state.actionDuration;
    const { snap, windup, recoil } = evaluateActionCurve(p);

    if (heroId === 'gunner') {
      if (state.actionKind === 'r') {
        posZ += 0.16 * recoil;
        posY += 0.035 * recoil;
        rotX += 0.18 * recoil;
        rotZ += -0.06 * recoil;
      } else if (state.actionKind === 'q') {
        posY += -0.06 * snap;
        rotX += 0.14 * snap;
        rotZ += 0.18 * snap;
      } else {
        const kick = state.actionKind === 'rmb' ? 1.3 : 1.0;
        posZ += 0.095 * recoil * kick;
        posY += 0.015 * recoil * kick;
        rotX += 0.11 * recoil * kick;
        rotZ += -0.035 * recoil * kick;
      }
    } else if (heroId === 'blade') {
      const step = state.comboStep % 3;
      if (state.actionKind === 'e') {
        posX += -0.32 * Math.sin(p * Math.PI);
        posZ += -0.18 * snap;
        rotY += 0.95 * snap;
        rotZ += 0.78 * snap;
        rotX += -0.22 * snap;
      } else if (state.actionKind === 'r' || state.actionKind === 'rmb') {
        posZ += -0.22 * snap;
        posX += -0.18 * snap;
        rotX += -0.45 * snap;
        rotY += 0.65 * snap;
        rotZ += 0.62 * snap;
      } else if (step === 0) {
        posX += -0.22 * snap + 0.06 * windup;
        posY += -0.12 * snap + 0.06 * windup;
        posZ += -0.12 * snap;
        rotX += -0.52 * snap + 0.18 * windup;
        rotY += 0.56 * snap;
        rotZ += 0.64 * snap;
      } else if (step === 1) {
        posX += 0.18 * snap - 0.12 * windup;
        posY += 0.08 * snap;
        posZ += -0.12 * snap;
        rotX += -0.38 * snap;
        rotY += -0.55 * snap;
        rotZ += -0.68 * snap;
      } else {
        posY += 0.1 * windup - 0.22 * snap;
        posZ += -0.15 * snap;
        rotX += 0.26 * windup - 0.72 * snap;
      }
    } else if (heroId === 'tank') {
      if (state.actionKind === 'q' || state.actionKind === 'e') {
        posZ += -0.14 * snap;
        posX += -0.08 * snap;
        rotZ += 0.22 * snap;
        rotY += 0.18 * snap;
      } else if (state.actionKind === 'r') {
        posY += 0.12 * windup - 0.24 * snap;
        posZ += -0.16 * snap;
        rotX += 0.34 * windup - 0.68 * snap;
        rotZ += 0.24 * snap;
      } else {
        posX += -0.2 * snap;
        posZ += -0.1 * snap;
        rotX += -0.44 * snap + 0.16 * windup;
        rotY += 0.48 * snap;
        rotZ += 0.46 * snap;
      }
    } else if (heroId === 'mage') {
      if (state.actionKind === 'r' || state.actionKind === 'q') {
        posY += 0.11 * snap;
        posZ += -0.08 * snap;
        rotX += 0.24 * snap;
        rotZ += -0.14 * snap;
      } else {
        const m = state.actionKind === 'rmb' || state.actionKind === 'e' ? 1.28 : 1.0;
        posZ += (-0.12 * snap + 0.05 * windup) * m;
        posY += 0.04 * snap * m;
        rotX += -0.32 * snap * m;
        rotZ += 0.16 * snap * m;
      }
    } else if (heroId === 'wisp') {
      const m = state.actionKind === 'q' ? 1.25 : 1.0;
      posZ += (-0.09 * snap + 0.06 * recoil) * m;
      posY += 0.045 * recoil * m;
      rotX += -0.28 * snap * m + 0.12 * recoil;
      rotZ += 0.18 * snap * m;
    }
  }

  anchor.position.set(posX, posY, posZ);
  anchor.rotation.set(rotX, rotY, rotZ);
}

/**
 * Animates the 3D hero showcase pedestal in the lobby with a natural contrapposto stance,
 * smooth entrance poise, and living breathing/head/limb motion.
 */
export function updateShowcaseIdle(
  model: HeroModelRefs,
  heroId: HeroId,
  baseY: number,
  elapsed: number,
  entryProgress: number,
  dt: number
): void {
  const rest = getRestPose(model);
  const ep = clamp(entryProgress, 0, 1);
  const entryEase = 1 - Math.pow(1 - ep, 3);
  const settle = (1 - entryEase) * 0.24;

  const breath = Math.sin(elapsed * 2.0);
  const slowWave = Math.sin(elapsed * 1.15);
  const hoverOffset = heroId === 'mage' || heroId === 'wisp' ? Math.sin(elapsed * 2.3) * 0.06 : 0;

  model.group.position.y = baseY + hoverOffset + settle * 0.45;
  model.group.rotation.x = -0.02 + breath * 0.014 - settle * 0.22;
  model.group.rotation.z = slowWave * 0.014;

  if (model.headGroup) {
    model.headGroup.rotation.x = rest.headX + breath * 0.028 + settle * 0.18;
    model.headGroup.rotation.y = rest.headY + Math.sin(elapsed * 0.78) * 0.085;
    model.headGroup.rotation.z = rest.headZ + Math.cos(elapsed * 0.9) * 0.025;
  }

  if (model.leftArm) {
    const armBreath = heroId === 'mage' || heroId === 'wisp' ? 0.055 : 0.036;
    model.leftArm.rotation.x = rest.leftArmX - 0.06 + breath * armBreath - settle * 0.45;
    model.leftArm.rotation.z = rest.leftArmZ + 0.055 + slowWave * 0.028;
  }

  const weapSway = heroId === 'blade' ? 0.045 : heroId === 'tank' ? 0.028 : 0.038;
  model.weaponPivot.rotation.x = rest.weaponX - 0.05 - breath * weapSway - settle * 0.52;
  model.weaponPivot.rotation.z = rest.weaponZ + slowWave * 0.028;

  // Natural grounded contrapposto stance instead of parallel rigid legs
  model.leftLeg.rotation.x = -0.065 + breath * 0.016;
  model.rightLeg.rotation.x = 0.055 - breath * 0.016;
  model.leftLeg.rotation.z = 0.045;
  model.rightLeg.rotation.z = -0.045;

  if (model.flowPart) {
    model.flowPart.rotation.x = rest.flowX - 0.04 - Math.sin(elapsed * 2.2) * 0.035 - settle * 0.25;
    model.flowPart.rotation.z = rest.flowZ + Math.cos(elapsed * 1.7) * 0.025;
  }

  if (model.skirtPart) {
    model.skirtPart.rotation.x = rest.skirtX - 0.025 - Math.sin(elapsed * 2.0) * 0.022;
    model.skirtPart.rotation.z = rest.skirtZ + Math.cos(elapsed * 1.6) * 0.018;
  }

  if (model.hairFlow) {
    model.hairFlow.rotation.x = rest.hairX - 0.035 - Math.sin(elapsed * 2.4) * 0.03;
    model.hairFlow.rotation.z = rest.hairZ + Math.cos(elapsed * 1.8) * 0.024;
  }

  if (model.staffOrb) {
    model.staffOrb.rotation.y += dt * 1.5;
    model.staffOrb.rotation.x += dt * 0.7;
  }

  if (model.droneRotors) {
    for (const r of model.droneRotors) {
      r.rotation.y += dt * 14;
    }
  }

  if (model.shoulderDrone) {
    model.shoulderDrone.position.y = rest.droneY + Math.sin(elapsed * 2.8) * 0.085;
    model.shoulderDrone.rotation.y = Math.sin(elapsed * 1.4) * 0.14;
  }
}
