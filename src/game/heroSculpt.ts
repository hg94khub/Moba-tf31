import * as THREE from 'three';

export interface AnimeFaceOptions {
  irisHex: string;
  irisBottomHex?: string;
  browHex: string;
  smile?: boolean;
  serious?: boolean;
  sharpEyes?: boolean;
  maskHex?: string;
  lashHex?: string;
}

const _faceTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates a high-contrast 512x512 stylized anime face texture.
 * Returns null when running in a headless Node test environment without DOM Canvas.
 */
export function getAnimeFaceTexture(opts: AnimeFaceOptions): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const key = `v3:${JSON.stringify(opts)}`;
  const cached = _faceTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm porcelain-peach anime skin shaded slightly deeper so studio front light preserves facial definition
  ctx.fillStyle = '#f2c7aa';
  ctx.fillRect(0, 0, 512, 512);

  // Forehead hair-cast shadow & subtle lower-jaw gradient
  const topShade = ctx.createLinearGradient(0, 0, 0, 230);
  topShade.addColorStop(0, 'rgba(155, 86, 64, 0.42)');
  topShade.addColorStop(0.58, 'rgba(175, 104, 80, 0.2)');
  topShade.addColorStop(1, 'rgba(175, 104, 80, 0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 512, 230);

  // Soft cheek blush
  if (!opts.maskHex) {
    const drawBlush = (cx: number, cy: number) => {
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
      grad.addColorStop(0, opts.smile ? 'rgba(232, 92, 114, 0.42)' : 'rgba(216, 102, 98, 0.24)');
      grad.addColorStop(1, 'rgba(232, 92, 114, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBlush(136, 352);
    drawBlush(376, 352);
  }

  // Expressive high-contrast anime eyes
  const drawEye = (cx: number, cy: number, flip: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    const eyeH = opts.sharpEyes ? 48 : 60;
    const eyeW = opts.sharpEyes ? 62 : 58;

    // Upper eyelid crease shadow
    ctx.strokeStyle = 'rgba(122, 66, 52, 0.56)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -12, eyeW * 0.94, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Crisp sclera
    ctx.fillStyle = '#fffaf7';
    ctx.beginPath();
    ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich vertical gradient iris
    const irisGrad = ctx.createLinearGradient(0, -eyeH * 0.82, 0, eyeH * 0.88);
    irisGrad.addColorStop(0, '#070914');
    irisGrad.addColorStop(0.32, opts.irisHex);
    irisGrad.addColorStop(1, opts.irisBottomHex ?? '#bae6fd');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(0, 4, 42, eyeH * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lower iris inner glow crescent
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, eyeH * 0.44, 26, eyeH * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep pupil
    ctx.fillStyle = '#070512';
    ctx.beginPath();
    ctx.ellipse(0, 2, 19, eyeH * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp anime catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-14 * flip, -16, 14, 15, 0.22 * flip, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14 * flip, 16, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Bold sculpted upper lash wing
    ctx.strokeStyle = opts.lashHex ?? '#0d0a16';
    ctx.lineWidth = opts.sharpEyes ? 17 : 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (opts.sharpEyes) {
      ctx.moveTo(-64 * flip, -10);
      ctx.quadraticCurveTo(0, -52, 66 * flip, -18);
    } else {
      ctx.arc(0, 8, 62, Math.PI * 1.1, Math.PI * 1.9);
    }
    ctx.stroke();

    // Lower delicate lash shadow
    ctx.strokeStyle = 'rgba(28, 16, 26, 0.56)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, -4, 52, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();

    // Expressive eyebrow
    ctx.strokeStyle = opts.browHex;
    ctx.lineWidth = 11;
    ctx.beginPath();
    if (opts.serious) {
      ctx.moveTo(-48 * flip, -68);
      ctx.quadraticCurveTo(0, -72, 48 * flip, -54);
    } else {
      ctx.moveTo(-44 * flip, -74);
      ctx.quadraticCurveTo(0, -86, 44 * flip, -68);
    }
    ctx.stroke();

    ctx.restore();
  };

  drawEye(158, 276, 1);
  drawEye(354, 276, -1);

  if (opts.maskHex) {
    // Contoured black shinobi half-mask over nose & lower jaw
    const maskGrad = ctx.createLinearGradient(0, 316, 0, 512);
    maskGrad.addColorStop(0, '#222836');
    maskGrad.addColorStop(0.24, opts.maskHex);
    maskGrad.addColorStop(1, '#090b10');
    ctx.fillStyle = maskGrad;
    ctx.beginPath();
    ctx.moveTo(0, 344);
    ctx.quadraticCurveTo(154, 322, 256, 306);
    ctx.quadraticCurveTo(358, 322, 512, 344);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();

    // Subtle bridge fold & center seam
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(256, 310);
    ctx.lineTo(256, 495);
    ctx.stroke();
  } else {
    // Crisp anime nose shadow
    ctx.fillStyle = 'rgba(155, 86, 68, 0.58)';
    ctx.beginPath();
    ctx.moveTo(252, 332);
    ctx.lineTo(261, 348);
    ctx.lineTo(248, 350);
    ctx.closePath();
    ctx.fill();

    // Mouth
    ctx.strokeStyle = '#994b42';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (opts.smile) {
      ctx.moveTo(228, 386);
      ctx.quadraticCurveTo(256, 404, 284, 386);
    } else {
      ctx.moveTo(230, 390);
      ctx.quadraticCurveTo(256, 394, 282, 388);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _faceTexCache.set(key, tex);
  return tex;
}

/**
 * Builds a sleek tapered anime head (oval cranium + sculpted chin, ears, and curved face patch).
 * Head faces -Z cleanly in local coordinates.
 */
export function createAnimeHead(
  radius: number,
  skinColor: number,
  faceOpts: AnimeFaceOptions
): THREE.Group {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.84,
    metalness: 0.0,
  });

  // Oval anime cranium
  const skull = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 24), skinMat);
  skull.scale.set(0.92, 1.05, 0.94);
  skull.castShadow = true;
  g.add(skull);

  // Tapered anime chin
  const chin = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.62, 20, 16), skinMat);
  chin.scale.set(0.86, 0.86, 0.88);
  chin.position.set(0, -radius * 0.44, -radius * 0.1);
  g.add(chin);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.17, 14, 12), skinMat);
    ear.position.set(side * radius * 0.88, -radius * 0.06, radius * 0.02);
    ear.scale.set(0.5, 1.02, 0.68);
    g.add(ear);
  }

  // Tightly framed front face patch so anime eyes & mouth align naturally above the chin
  const faceGeo = new THREE.SphereGeometry(
    radius * 1.015,
    28,
    24,
    Math.PI * 1.22,
    Math.PI * 0.56,
    Math.PI * 0.28,
    Math.PI * 0.5
  );
  const faceTex = getAnimeFaceTexture(faceOpts);
  const faceMat = new THREE.MeshStandardMaterial({
    color: faceTex ? 0xffffff : skinColor,
    ...(faceTex ? { map: faceTex } : {}),
    roughness: 0.84,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const facePatch = new THREE.Mesh(faceGeo, faceMat);
  facePatch.scale.set(0.92, 1.05, 0.94);
  g.add(facePatch);

  return g;
}

/**
 * Builds a smooth, tapered, curved organic lock (anime hair strand, plume, scarf tail, ribbon).
 */
export function createTaperedTubeGeometry(
  points: THREE.Vector3[],
  radiusFn: (t: number) => number,
  tubularSegs = 18,
  radialSegs = 12,
  flattenRatio = 1.0,
  flattenAxis: 'x' | 'z' = 'z'
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = Math.max(0.002, radiusFn(t));

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const sx = flattenAxis === 'x' ? flattenRatio : 1.0;
      const sz = flattenAxis === 'z' ? flattenRatio : 1.0;

      const x = p.x + r * (cos * sx * N.x + sin * sz * B.x);
      const y = p.y + r * (cos * sx * N.y + sin * sz * B.y);
      const z = p.z + r * (cos * sx * N.z + sin * sz * B.z);
      positions.push(x, y, z);
      uvs.push(j / radialSegs, t);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createStarShape(outerR: number, innerR: number, numPoints = 4): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < numPoints * 2; i++) {
    const a = (i / (numPoints * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/**
 * Adds cylindrical wrap/curve displacement along Z so capes, coat panels, skirts, and chest plates drape naturally.
 */
export function curveGeometryOnX(geo: THREE.BufferGeometry, curveStrength: number, tiltBack = 0): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    pos.setZ(i, z - x * x * curveStrength - y * tiltBack);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export function createStarEmblem(scale: number, goldMat: THREE.Material, coreMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const outerShape = createStarShape(0.22 * scale, 0.072 * scale, 4);
  const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.045 * scale,
    bevelEnabled: true,
    bevelThickness: 0.018 * scale,
    bevelSize: 0.014 * scale,
    bevelSegments: 2,
  });
  outerGeo.center();
  g.add(new THREE.Mesh(outerGeo, goldMat));

  const innerShape = createStarShape(0.135 * scale, 0.046 * scale, 4);
  const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
    depth: 0.055 * scale,
    bevelEnabled: true,
    bevelThickness: 0.016 * scale,
    bevelSize: 0.009 * scale,
    bevelSegments: 1,
  });
  innerGeo.center();
  const inner = new THREE.Mesh(innerGeo, coreMat);
  inner.position.z = 0.016 * scale;
  g.add(inner);

  return g;
}

/**
 * Creates a standard hair material marked with __isHair so skin tinting keeps hero hair recognizable.
 */
export function makeHairMaterial(color: number, roughness = 0.52, metalness = 0.08): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.__isHair = true;
  return mat;
}
