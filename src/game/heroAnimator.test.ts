import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHeroModel } from './models';
import {
  createHeroAnimState,
  evaluateActionCurve,
  triggerHeroAction,
  triggerHitRecoil,
  updateHeroLocomotionAndAction,
  updateShowcaseIdle,
  updateViewModelMotion,
} from './heroAnimator';
import type { HeroId } from './types';

const HERO_IDS: HeroId[] = ['gunner', 'mage', 'tank', 'wisp', 'blade'];

describe('heroAnimator kinematics', () => {
  it('evaluateActionCurve peaks smoothly mid-swing and returns to zero', () => {
    const start = evaluateActionCurve(0);
    const peak = evaluateActionCurve(0.34);
    const end = evaluateActionCurve(1);

    assert.equal(start.snap, 0);
    assert.ok(peak.snap > 0.95, `expected snap peak near 1, got ${peak.snap}`);
    assert.ok(end.snap < 0.01, `expected snap end near 0, got ${end.snap}`);
    assert.ok(start.recoil > end.recoil);
  });

  it('animates torso lean, legs, head, and weapon across all 5 heroes without NaN or drift', () => {
    for (const heroId of HERO_IDS) {
      const model = createHeroModel(heroId, 'blue');
      const state = createHeroAnimState(0.5, 0.1);

      for (let step = 0; step < 6; step++) {
        updateHeroLocomotionAndAction(
          model,
          heroId,
          state,
          {
            posX: 4,
            posY: 1.2,
            posZ: -8,
            yaw: 0.5,
            pitch: 0.1,
            walkPhase: Math.PI * 0.4,
            walkBlend: 0.9,
            grounded: false,
            dashing: true,
            spinning: false,
            elapsed: 1.5 + step * 0.03,
            phaseOffset: 0.3,
            droneDeployed: false,
          },
          0.03
        );
      }

      assert.ok(model.group.rotation.x < -0.1, `${heroId} should lean forward when walking/dashing`);
      assert.ok(model.headGroup, `${heroId} exposes headGroup`);
      assert.ok(Math.abs(model.leftLeg.rotation.x) > 0.05, `${heroId} legs articulate`);

      triggerHeroAction(state, 'primary', 0.35, 1);
      triggerHitRecoil(state, 0.4);
      updateHeroLocomotionAndAction(
        model,
        heroId,
        state,
        {
          posX: 4,
          posY: 0,
          posZ: -8,
          yaw: 0.5,
          pitch: 0.1,
          walkPhase: Math.PI * 0.4,
          walkBlend: 0.5,
          grounded: true,
          dashing: false,
          spinning: false,
          elapsed: 1.8,
          phaseOffset: 0.3,
          droneDeployed: false,
        },
        0.05
      );
      assert.ok(Number.isFinite(model.group.rotation.x), `${heroId} group rotX finite`);
      assert.ok(Number.isFinite(model.weaponPivot.rotation.x), `${heroId} weapon rotX finite`);
    }
  });

  it('produces distinct viewmodel motion for Gunner recoil vs Blade 3-hit diagonal slashes', () => {
    const gunnerAnchor = new THREE.Group();
    const gState = createHeroAnimState(0, 0);
    triggerHeroAction(gState, 'primary', 0.24);
    updateViewModelMotion(
      gunnerAnchor,
      'gunner',
      gState,
      { walkPhase: 0, walkBlend: 0, grounded: true, dashing: false, yaw: 0.1, pitch: 0.05, elapsed: 2.0 },
      0.016
    );
    assert.ok(gunnerAnchor.position.z > 0.04, `gunner recoil z=${gunnerAnchor.position.z}`);
    assert.ok(gunnerAnchor.rotation.x > 0.04, `gunner muzzle climb rotX=${gunnerAnchor.rotation.x}`);

    const bladeAnchor0 = new THREE.Group();
    const bState0 = createHeroAnimState(0, 0);
    triggerHeroAction(bState0, 'primary', 0.34, 0);
    bState0.actionTimer = 0.22;
    updateViewModelMotion(
      bladeAnchor0,
      'blade',
      bState0,
      { walkPhase: 0, walkBlend: 0, grounded: true, dashing: false, yaw: 0, pitch: 0, elapsed: 2.0 },
      0.016
    );

    const bladeAnchor1 = new THREE.Group();
    const bState1 = createHeroAnimState(0, 0);
    triggerHeroAction(bState1, 'primary', 0.34, 1);
    bState1.actionTimer = 0.22;
    updateViewModelMotion(
      bladeAnchor1,
      'blade',
      bState1,
      { walkPhase: 0, walkBlend: 0, grounded: true, dashing: false, yaw: 0, pitch: 0, elapsed: 2.0 },
      0.016
    );

    assert.ok(bladeAnchor0.rotation.z > 0.2);
    assert.ok(bladeAnchor1.rotation.z < -0.2);
  });

  it('animates showcase idle breathing and entrance settle relative to pedestal baseY', () => {
    for (const heroId of HERO_IDS) {
      const model = createHeroModel(heroId, 'blue');
      const baseY = 0.03;
      updateShowcaseIdle(model, heroId, baseY, 1.2, 0.2, 0.016);
      const entryY = model.group.position.y;
      updateShowcaseIdle(model, heroId, baseY, 1.2, 1.0, 0.016);
      const settledY = model.group.position.y;

      assert.ok(entryY > settledY, `${heroId} entryY (${entryY}) settles down to ${settledY}`);
      assert.ok(Math.abs(settledY - baseY) < 0.15, `${heroId} remains anchored near pedestal`);
      if (model.headGroup) {
        assert.ok(Number.isFinite(model.headGroup.rotation.y));
      }
    }
  });

  it('trails Mage robe and hair backward when running forward, limits leg swing, leans on strafe, and thrusts on cast', () => {
    const model = createHeroModel('mage', 'blue');
    const state = createHeroAnimState(0, 0);

    for (let i = 0; i < 12; i++) {
      updateHeroLocomotionAndAction(
        model,
        'mage',
        state,
        {
          posX: 0,
          posY: 0,
          posZ: 0,
          yaw: 0,
          pitch: 0,
          walkPhase: Math.PI * 0.5,
          walkBlend: 1,
          grounded: true,
          dashing: false,
          spinning: false,
          elapsed: 1 + i * 0.04,
          phaseOffset: 0,
          droneDeployed: false,
          localMoveForward: 1,
          localMoveRight: 1,
          moveSpeedRatio: 1.0,
        },
        0.04
      );
    }

    assert.ok(model.flowPart && model.flowPart.rotation.x < -0.1, `Mage skirt must trail backward (-X), got ${model.flowPart?.rotation.x}`);
    assert.ok(model.hairFlow && model.hairFlow.rotation.x < -0.15, `Mage hair must trail backward (-X), got ${model.hairFlow?.rotation.x}`);
    assert.ok(Math.abs(model.leftLeg.rotation.x) <= 0.34, `Mage leg swing capped to prevent skirt clipping, got ${model.leftLeg.rotation.x}`);
    assert.ok(model.group.rotation.z < -0.02, `Strafing right should tilt torso right (-Z roll), got ${model.group.rotation.z}`);

    // Trigger spellcast and verify forward thrust / lift
    const restWeaponX = model.weaponPivot.rotation.x;
    triggerHeroAction(state, 'e', 0.4);
    state.actionTimer = 0.27;
    for (let i = 0; i < 5; i++) {
      updateHeroLocomotionAndAction(
        model,
        'mage',
        state,
        {
          posX: 0,
          posY: 0,
          posZ: 0,
          yaw: 0,
          pitch: 0,
          walkPhase: 0,
          walkBlend: 0,
          grounded: true,
          dashing: false,
          spinning: false,
          elapsed: 2 + i * 0.02,
          phaseOffset: 0,
          droneDeployed: false,
          localMoveForward: 0,
          localMoveRight: 0,
          moveSpeedRatio: 0,
        },
        0.02
      );
    }
    assert.ok(model.weaponPivot.rotation.x < restWeaponX - 0.15, `Mage cast should thrust orb arm forward, got ${model.weaponPivot.rotation.x} vs ${restWeaponX}`);
  });

  it('trails Wisp skirtPart backward and caps Wisp leg swing when running', () => {
    const model = createHeroModel('wisp', 'blue');
    const state = createHeroAnimState(0, 0);
    for (let i = 0; i < 10; i++) {
      updateHeroLocomotionAndAction(
        model,
        'wisp',
        state,
        {
          posX: 0,
          posY: 0,
          posZ: 0,
          yaw: 0,
          pitch: 0,
          walkPhase: Math.PI * 0.5,
          walkBlend: 1,
          grounded: true,
          dashing: false,
          spinning: false,
          elapsed: 1 + i * 0.04,
          phaseOffset: 0,
          droneDeployed: false,
          localMoveForward: 1,
          localMoveRight: 0,
          moveSpeedRatio: 1.0,
        },
        0.04
      );
    }
    assert.ok(model.skirtPart && model.skirtPart.rotation.x < -0.08, `Wisp skirtPart should trail backward, got ${model.skirtPart?.rotation.x}`);
    assert.ok(Math.abs(model.leftLeg.rotation.x) <= 0.4, `Wisp leg swing capped, got ${model.leftLeg.rotation.x}`);
  });
});
