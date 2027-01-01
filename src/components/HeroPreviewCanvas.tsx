import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createHeroModel, type HeroModelRefs } from '../game/models';
import { updateShowcaseIdle } from '../game/heroAnimator';
import { computeDragYaw, dampAngle, getStageHeroShiftX, type PreviewMode } from '../game/heroSelect';
import { HERO_PORTRAITS } from '../game/portraits';
import { applySkinToHeroModel, getSkinById } from '../game/skins';
import type { HeroId } from '../game/types';

interface HeroPreviewCanvasProps {
  heroId: HeroId;
  skinId: string;
  heroTitle: string;
  accentColor: string;
  previewMode: PreviewMode;
  onUserOrbit: () => void;
  /** Shift hero visually left-of-center on desktop for RoV lobby framing */
  offsetForLobby?: boolean;
}

const FRONT_YAW = -0.38; // Classic 3/4 hero showcase stance so face and weapon silhouette both read clearly

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        // Keep shared cached face canvas textures intact by not disposing map unless owned
        m.dispose();
      }
    }
  });
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.28)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function HeroPreviewCanvas({
  heroId,
  skinId,
  heroTitle,
  accentColor,
  previewMode,
  onUserOrbit,
  offsetForLobby = true,
}: HeroPreviewCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Refs synced from React props so Three.js renderer mounts strictly once
  const previewModeRef = useRef<PreviewMode>(previewMode);
  const accentColorRef = useRef<string>(accentColor);
  const skinIdRef = useRef<string>(skinId);
  const onUserOrbitRef = useRef(onUserOrbit);
  const offsetForLobbyRef = useRef(offsetForLobby);
  previewModeRef.current = previewMode;
  accentColorRef.current = accentColor;
  skinIdRef.current = skinId;
  onUserOrbitRef.current = onUserOrbit;
  offsetForLobbyRef.current = offsetForLobby;

  // Shared imperative handles for instant hero swaps, skin updates & drag orbit
  const apiRef = useRef<{
    loadHero: (id: HeroId, sId: string, hex: string) => void;
    applySkin: (id: HeroId, sId: string, hex: string) => void;
    requestRender: () => void;
    yaw: number;
    dragging: boolean;
    dragStartX: number;
    dragStartYaw: number;
  }>({
    loadHero: () => {},
    applySkin: () => {},
    requestRender: () => {},
    yaw: FRONT_YAW,
    dragging: false,
    dragStartX: 0,
    dragStartYaw: FRONT_YAW,
  });

  // Mount Three.js studio scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-label', 'ตัวอย่างฮีโร่ 3D');
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();

    // Subtle studio PBR environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const w0 = container.clientWidth || 640;
    const h0 = container.clientHeight || 480;
    const camera = new THREE.PerspectiveCamera(32, Math.max(0.4, w0 / Math.max(1, h0)), 0.1, 80);
    camera.position.set(0, 2.35, 7.6);
    camera.lookAt(0, 1.8, 0);
    renderer.setSize(w0, h0, false);

    // 3-point studio lighting (warm key + cool hemisphere fill + hero-tinted rim light)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff2dc, 1.34);
    keyLight.position.set(5.2, 6.8, 5.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.64);
    fillLight.position.set(-5.0, 3.0, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(new THREE.Color(accentColorRef.current), 1.85);
    rimLight.position.set(-2.2, 4.8, -5.6);
    scene.add(rimLight);

    const goldRim = new THREE.DirectionalLight(0xfbbf24, 0.78);
    goldRim.position.set(4.5, 2.8, -4.4);
    scene.add(goldRim);

    // Turntable group holding pedestal & hero
    const turntable = new THREE.Group();
    scene.add(turntable);

    // Grounded dark obsidian RoV arena pedestal
    const pedestalGeo = new THREE.CylinderGeometry(1.92, 2.34, 0.28, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.36,
      metalness: 0.72,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.14;
    scene.add(pedestal);

    const pedestalTopGeo = new THREE.CylinderGeometry(1.72, 1.72, 0.04, 48);
    const pedestalTopMat = new THREE.MeshStandardMaterial({
      color: 0x162238,
      roughness: 0.32,
      metalness: 0.58,
    });
    const pedestalTop = new THREE.Mesh(pedestalTopGeo, pedestalTopMat);
    pedestalTop.position.y = 0.01;
    scene.add(pedestalTop);

    const ringGeo = new THREE.TorusGeometry(1.8, 0.045, 12, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColorRef.current),
      emissive: new THREE.Color(accentColorRef.current),
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0.25,
    });
    const accentRing = new THREE.Mesh(ringGeo, ringMat);
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.y = 0.03;
    scene.add(accentRing);

    const goldRingGeo = new THREE.TorusGeometry(2.14, 0.025, 10, 64);
    const goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.7,
      roughness: 0.28,
      metalness: 0.85,
    });
    const goldRing = new THREE.Mesh(goldRingGeo, goldRingMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = -0.02;
    scene.add(goldRing);

    const outerRingGeo = new THREE.RingGeometry(2.26, 2.38, 64);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(accentColorRef.current),
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = -0.11;
    scene.add(outerRing);

    const shadowTex = createContactShadowTexture();
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.58, 32),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.035;
    scene.add(shadowDisc);

    let currentModel: HeroModelRefs | null = null;
    let activeHeroId: HeroId = heroId;
    let baseHeroY = 0;
    let entryProgress = 0;
    let modelCenterY = 1.65;
    let baseCamDist = 7.4;

    const computeVisibleBox = (root: THREE.Object3D): THREE.Box3 => {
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
    };

    const frameHeroCamera = (heroGroup: THREE.Group) => {
      heroGroup.updateMatrixWorld(true);
      const box = computeVisibleBox(heroGroup);
      if (box.isEmpty()) return;
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Anchor hero feet flush onto pedestal surface (y = 0.03)
      baseHeroY = heroGroup.position.y + (0.03 - box.min.y);
      heroGroup.position.y = baseHeroY;
      heroGroup.updateMatrixWorld(true);

      const seatedBox = computeVisibleBox(heroGroup);
      seatedBox.getCenter(center);
      seatedBox.getSize(size);

      // Keep hero + full gold-rimmed pedestal cleanly framed between top toggle and bottom action bar
      const viewW = container.clientWidth || window.innerWidth;
      const shiftX = offsetForLobbyRef.current ? getStageHeroShiftX(viewW) : 0;
      modelCenterY = center.y + 0.04;
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const fitHeightDist = (size.y * 0.78) / Math.tan(fovRad / 2);
      const aspect = Math.max(0.65, camera.aspect);
      const fitWidthDist = (size.x * 0.76) / (Math.tan(fovRad / 2) * aspect);
      baseCamDist = Math.max(7.2, Math.min(11.4, Math.max(fitHeightDist, fitWidthDist) + 1.55));

      camera.position.set(shiftX, modelCenterY + 0.58, baseCamDist);
      camera.lookAt(shiftX, modelCenterY, 0);
    };

    const applySkin = (id: HeroId, sId: string, hex: string) => {
      const skin = getSkinById(id, sId);
      const effectiveAccent = skin.isDefault ? hex : skin.palette.accent;
      const effectiveEmissive = skin.isDefault ? hex : skin.palette.emissive;

      const color = new THREE.Color(effectiveAccent);
      const emColor = new THREE.Color(effectiveEmissive);
      rimLight.color.copy(emColor);
      ringMat.color.copy(color);
      ringMat.emissive.copy(emColor);
      outerRingMat.color.copy(color);
      goldRingMat.color.copy(skin.isDefault ? new THREE.Color(0xf59e0b) : color);
      goldRingMat.emissive.copy(skin.isDefault ? new THREE.Color(0xb45309) : emColor);

      if (currentModel) {
        applySkinToHeroModel(currentModel.group, skin);
      }
      renderer.render(scene, camera);
    };

    const loadHero = (id: HeroId, sId: string, hex: string) => {
      if (currentModel) {
        turntable.remove(currentModel.group);
        disposeObjectTree(currentModel.group);
        currentModel = null;
      }

      const model = createHeroModel(id, 'blue');
      // Hide in-game flat team ring since studio pedestal already anchors the hero
      model.group.children.forEach((child) => {
        if ((child as THREE.Mesh).geometry?.type === 'RingGeometry') {
          child.visible = false;
        }
      });
      // Models in models.ts face -Z; rotate PI so the hero faces the preview camera (+Z)
      model.group.rotation.y = Math.PI;
      turntable.add(model.group);
      currentModel = model;
      activeHeroId = id;
      entryProgress = 0;

      frameHeroCamera(model.group);

      if (previewModeRef.current === 'front') {
        apiRef.current.yaw = FRONT_YAW;
      }
      turntable.rotation.y = apiRef.current.yaw;
      updateShowcaseIdle(model, activeHeroId, baseHeroY, elapsed, 1, 0);
      applySkin(id, sId, hex);
      apiRef.current.requestRender();
    };

    apiRef.current.loadHero = loadHero;
    apiRef.current.applySkin = applySkin;

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const renderOnce = () => {
      if (disposed) return;
      turntable.rotation.y = apiRef.current.yaw;
      renderer.render(scene, camera);
    };
    apiRef.current.requestRender = renderOnce;

    const step = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (!apiRef.current.dragging) {
        if (previewModeRef.current === 'orbit') {
          apiRef.current.yaw += dt * 0.62;
        } else {
          apiRef.current.yaw = dampAngle(apiRef.current.yaw, FRONT_YAW, dt * 6.5);
        }
      }

      turntable.rotation.y = apiRef.current.yaw;

      // Living hero idle breathing, head glance, weapon poise & entrance flourish
      if (currentModel) {
        entryProgress = Math.min(1, entryProgress + dt * 1.45);
        updateShowcaseIdle(currentModel, activeHeroId, baseHeroY, elapsed, entryProgress, dt);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        // Gentle pacing on software WebGL so UI stays ultra-responsive
        if (previewModeRef.current === 'orbit') {
          timerId = window.setTimeout(() => {
            if (!disposed) step(performance.now());
          }, 95);
        } else {
          // On Front mode under software WebGL, run entrance/re-center frames then settle cleanly
          const yawDiff = Math.abs(apiRef.current.yaw - FRONT_YAW);
          if (yawDiff > 0.01 || entryProgress < 1) {
            timerId = window.setTimeout(() => {
              if (!disposed) step(performance.now());
            }, 65);
          } else {
            rafId = 0;
            timerId = 0;
          }
        }
      } else {
        rafId = requestAnimationFrame(step);
      }
    };

    const wakeLoop = () => {
      if (disposed) return;
      if (!isSoftwareGl) {
        if (!rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(step);
        }
      } else {
        renderOnce();
        if ((previewModeRef.current === 'orbit' || entryProgress < 1) && !timerId) {
          lastTime = performance.now();
          timerId = window.setTimeout(() => {
            timerId = 0;
            step(performance.now());
          }, 80);
        }
      }
    };

    apiRef.current.requestRender = wakeLoop;

    const ro = new ResizeObserver((entries) => {
      if (disposed) return;
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(120, Math.floor(entry.contentRect.width));
      const h = Math.max(120, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (currentModel) {
        frameHeroCamera(currentModel.group);
      }
      renderOnce();
    });
    ro.observe(container);

    // Load initial hero & skin immediately
    loadHero(heroId, skinIdRef.current, accentColorRef.current);
    if (!isSoftwareGl) {
      rafId = requestAnimationFrame(step);
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (currentModel) {
        disposeObjectTree(currentModel.group);
      }
      pedestalGeo.dispose();
      pedestalMat.dispose();
      pedestalTopGeo.dispose();
      pedestalTopMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      goldRingGeo.dispose();
      goldRingMat.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
      shadowTex.dispose();
      (shadowDisc.material as THREE.Material).dispose();
      shadowDisc.geometry.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap 3D model cleanly whenever selected hero changes
  useEffect(() => {
    apiRef.current.loadHero(heroId, skinIdRef.current, accentColor);
  }, [heroId, accentColor]);

  // Apply skin colors/materials/lighting instantly in real time without rebuilding the model
  useEffect(() => {
    apiRef.current.applySkin(heroId, skinId, accentColor);
    apiRef.current.requestRender();
  }, [heroId, skinId, accentColor]);

  // Wake or re-center loop when preview mode toggles
  useEffect(() => {
    if (previewMode === 'front') {
      apiRef.current.yaw = FRONT_YAW;
    }
    apiRef.current.requestRender();
  }, [previewMode]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (webglFailed) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    apiRef.current.dragging = true;
    apiRef.current.dragStartX = e.clientX;
    apiRef.current.dragStartYaw = apiRef.current.yaw;
    setIsDragging(true);
    if (previewModeRef.current !== 'orbit') {
      onUserOrbitRef.current();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!apiRef.current.dragging) return;
    const dx = e.clientX - apiRef.current.dragStartX;
    apiRef.current.yaw = computeDragYaw(apiRef.current.dragStartYaw, dx, 0.011);
    apiRef.current.requestRender();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!apiRef.current.dragging) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
    apiRef.current.dragging = false;
    setIsDragging(false);
    apiRef.current.requestRender();
  };

  if (webglFailed) {
    const p = HERO_PORTRAITS[heroId];
    return (
      <div className="relative w-full h-full flex items-center justify-center p-6">
        <svg
          viewBox={p.viewBox}
          preserveAspectRatio="xMidYMid meet"
          className="w-64 h-64 max-w-full max-h-full rounded-2xl border border-slate-700/80 shadow-xl"
          style={{ backgroundColor: p.bg }}
          aria-label={heroTitle}
        >
          <image href={p.href} width={p.width} height={p.height} />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="hero-preview-3d"
      data-hero={heroId}
      data-skin={skinId}
      data-mode={previewMode}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`w-full h-full select-none touch-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    />
  );
}
