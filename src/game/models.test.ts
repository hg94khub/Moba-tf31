import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HERO_LIST } from './constants';
import { createHeroModel, createViewModel, createWispDroneModel } from './models';
import { applySkinToHeroModel, getHeroSkins } from './skins';
import type { Team } from './types';

function assertFiniteGeometry(root: THREE.Object3D, label: string): number {
  let meshCount = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount++;
    const pos = mesh.geometry?.attributes?.position;
    assert.ok(pos && pos.count > 0, `${label} mesh should have non-empty geometry`);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      assert.ok(
        Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z),
        `${label} contains non-finite vertex at index ${i}`
      );
    }
  });
  assert.ok(meshCount > 0, `${label} should contain at least one mesh`);
  return meshCount;
}

function computeVisibleBox(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  const childBox = new THREE.Box3();
  root.traverse((obj) => {
    if (!obj.visible) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        childBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        box.union(childBox);
      }
    }
  });
  return box;
}

test('createHeroModel builds grounded, finite, heroic-proportioned models for all 5 heroes', () => {
  const teams: Team[] = ['blue', 'red'];
  for (const team of teams) {
    for (const hero of HERO_LIST) {
      const refs = createHeroModel(hero.id, team);
      refs.group.updateMatrixWorld(true);
      const meshCount = assertFiniteGeometry(refs.group, `${hero.id}-${team}`);
      assert.ok(meshCount >= 12, `${hero.id}-${team} should have detailed sculpted parts (got ${meshCount})`);

      const box = computeVisibleBox(refs.group);
      assert.ok(!box.isEmpty(), `${hero.id}-${team} bounding box must not be empty`);
      const height = box.max.y - box.min.y;
      assert.ok(
        box.min.y >= -0.05 && box.min.y <= 0.05,
        `${hero.id}-${team} should be grounded near y=0 (min.y=${box.min.y.toFixed(3)})`
      );
      assert.ok(
        height >= 3.0 && height <= 3.8,
        `${hero.id}-${team} height should match sleek heroic scale (height=${height.toFixed(3)})`
      );

      assert.ok(refs.leftLeg, `${hero.id} requires leftLeg`);
      assert.ok(refs.rightLeg, `${hero.id} requires rightLeg`);
      assert.ok(refs.leftArm, `${hero.id} requires leftArm`);
      assert.ok(refs.weaponPivot, `${hero.id} requires weaponPivot`);
      assert.ok(refs.shieldMesh, `${hero.id} requires shieldMesh`);

      if (hero.id === 'mage') {
        assert.ok(refs.staffOrb, 'mage requires staffOrb');
      }
      if (hero.id === 'wisp') {
        assert.ok(refs.shoulderDrone, 'wisp requires shoulderDrone');
        assert.equal(refs.droneRotors?.length, 4, 'wisp shoulderDrone requires 4 rotors');
      }
    }
  }
});

test('createWispDroneModel and createViewModel produce valid finite geometry', () => {
  for (const team of ['blue', 'red'] as Team[]) {
    const drone = createWispDroneModel(team);
    assertFiniteGeometry(drone.group, `wisp-drone-${team}`);
    assert.equal(drone.rotors.length, 4);
    assert.ok(drone.eye);
    assert.ok(drone.syringe);

    for (const hero of HERO_LIST) {
      const vm = createViewModel(hero.id, team);
      const count = assertFiniteGeometry(vm, `viewmodel-${hero.id}-${team}`);
      assert.ok(count >= 3, `viewmodel-${hero.id} should contain weapon parts`);
    }
  }
});

test('applySkinToHeroModel updates outfits cleanly and preserves hero hair color', () => {
  for (const hero of HERO_LIST) {
    const refs = createHeroModel(hero.id, 'blue');
    const hairColors = new Map<THREE.MeshStandardMaterial, number>();

    refs.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial && mat.userData.__isHair) {
          hairColors.set(mat, mat.color.getHex());
        }
      }
    });

    if (hero.id !== 'tank') {
      assert.ok(hairColors.size > 0, `${hero.id} should have tagged hair materials`);
    }

    const primaryMats = new Set<THREE.MeshStandardMaterial>();
    refs.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial && mat.userData.__skinRole === 'primary') {
          primaryMats.add(mat);
        }
      }
    });
    assert.ok(primaryMats.size > 0, `${hero.id} should tag primary outfit material(s)`);

    const skins = getHeroSkins(hero.id);
    const seenPrimaryHex = new Set<number>();
    for (const skin of skins) {
      assert.doesNotThrow(() => applySkinToHeroModel(refs.group, skin));
      for (const [mat, originalHex] of hairColors.entries()) {
        assert.equal(
          mat.color.getHex(),
          originalHex,
          `${hero.id} hair color should remain preserved under skin ${skin.id}`
        );
      }
      const firstPrimary = [...primaryMats][0];
      seenPrimaryHex.add(firstPrimary.color.getHex());
    }
    assert.equal(
      seenPrimaryHex.size,
      skins.length,
      `${hero.id} should have distinct primary outfit colors across all ${skins.length} skins`
    );
  }
});
