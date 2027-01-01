import * as THREE from 'three';

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  grass: THREE.CanvasTexture;
  laneStone: THREE.CanvasTexture;
  rock: THREE.CanvasTexture;
  river: THREE.CanvasTexture;
  baseTile: THREE.CanvasTexture;
  redBaseTile: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // 1. Grass / Jungle floor
  const [gCanvas, g] = makeCanvas(512);
  g.fillStyle = '#3c5a3c';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 2 + Math.random() * 9;
    const shade = Math.random();
    if (shade < 0.35) g.fillStyle = 'rgba(42, 68, 43, 0.45)';
    else if (shade < 0.72) g.fillStyle = 'rgba(72, 102, 62, 0.38)';
    else g.fillStyle = 'rgba(92, 118, 70, 0.25)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // Subtle blade strokes
  g.lineWidth = 1.2;
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    g.strokeStyle = Math.random() > 0.5 ? 'rgba(110, 140, 82, 0.26)' : 'rgba(30, 50, 32, 0.28)';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 4, y - 5 - Math.random() * 7);
    g.stroke();
  }
  const grass = finalizeTexture(gCanvas, 26, 26, maxAniso);

  // 2. Lane carved sandstone/cobble
  const [sCanvas, s] = makeCanvas(512);
  s.fillStyle = '#6f6a5e';
  s.fillRect(0, 0, 512, 512);
  const rows = 8;
  const cols = 4;
  const rh = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const px = c * cw + offset + 3;
      const py = r * rh + 3;
      const lum = 152 + Math.floor(Math.random() * 24) - 12;
      const warm = Math.floor(Math.random() * 10);
      s.fillStyle = `rgb(${lum + warm}, ${lum + warm - 6}, ${lum - 18})`;
      s.fillRect(px, py, cw - 6, rh - 6);
      s.strokeStyle = 'rgba(255,250,235,0.14)';
      s.lineWidth = 2;
      s.strokeRect(px + 2, py + 2, cw - 10, rh - 10);
    }
  }
  for (let i = 0; i < 800; i++) {
    s.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    s.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  const laneStone = finalizeTexture(sCanvas, 2, 16, maxAniso);

  // 3. Rock / Cliff face
  const [rCanvas, rk] = makeCanvas(512);
  rk.fillStyle = '#535862';
  rk.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 24 + Math.random() * 78;
    const h = 14 + Math.random() * 44;
    const v = 64 + Math.floor(Math.random() * 48);
    rk.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, 0.45)`;
    rk.fillRect(x, y, w, h);
  }
  rk.strokeStyle = 'rgba(20, 24, 30, 0.35)';
  rk.lineWidth = 2;
  for (let i = 0; i < 36; i++) {
    const y = Math.random() * 512;
    rk.beginPath();
    rk.moveTo(0, y);
    rk.lineTo(256, y + (Math.random() - 0.5) * 32);
    rk.lineTo(512, y + (Math.random() - 0.5) * 26);
    rk.stroke();
  }
  const rock = finalizeTexture(rCanvas, 2, 2, maxAniso);

  // 4. River water
  const [wCanvas, w] = makeCanvas(512);
  const wGrad = w.createLinearGradient(0, 0, 512, 512);
  wGrad.addColorStop(0, '#1e6b8a');
  wGrad.addColorStop(0.5, '#2b8cad');
  wGrad.addColorStop(1, '#1a5a78');
  w.fillStyle = wGrad;
  w.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 30 + Math.random() * 65;
    w.strokeStyle = `rgba(186, 238, 255, ${0.12 + Math.random() * 0.16})`;
    w.lineWidth = 2 + Math.random() * 2;
    w.beginPath();
    w.moveTo(x, y);
    w.quadraticCurveTo(x + len * 0.5, y + (Math.random() - 0.5) * 14, x + len, y);
    w.stroke();
  }
  const river = finalizeTexture(wCanvas, 2, 12, maxAniso);

  // 5. Base plaza geometric tile
  const [bCanvas, b] = makeCanvas(512);
  b.fillStyle = '#334155';
  b.fillRect(0, 0, 512, 512);
  b.strokeStyle = 'rgba(203, 213, 225, 0.24)';
  b.lineWidth = 4;
  for (let i = 0; i <= 512; i += 64) {
    b.beginPath();
    b.moveTo(i, 0);
    b.lineTo(i, 512);
    b.stroke();
    b.beginPath();
    b.moveTo(0, i);
    b.lineTo(512, i);
    b.stroke();
  }
  b.fillStyle = 'rgba(148, 163, 184, 0.1)';
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      b.fillRect(x + 8, y + 8, 48, 48);
    }
  }
  const baseTile = finalizeTexture(bCanvas, 6, 6, maxAniso);

  // 6. Red Base volcanic basalt tile with subtle magma cracks (matching reference map)
  const [rbCanvas, rb] = makeCanvas(512);
  rb.fillStyle = '#2b2323';
  rb.fillRect(0, 0, 512, 512);
  rb.strokeStyle = 'rgba(220, 60, 38, 0.34)';
  rb.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    rb.beginPath();
    rb.moveTo(i, 0);
    rb.lineTo(i, 512);
    rb.stroke();
    rb.beginPath();
    rb.moveTo(0, i);
    rb.lineTo(512, i);
    rb.stroke();
  }
  // Irregular molten veins
  rb.strokeStyle = 'rgba(249, 115, 22, 0.55)';
  rb.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    let vx = Math.random() * 512;
    let vy = Math.random() * 512;
    rb.beginPath();
    rb.moveTo(vx, vy);
    for (let s = 0; s < 4; s++) {
      vx += (Math.random() - 0.5) * 90;
      vy += (Math.random() - 0.5) * 90;
      rb.lineTo(vx, vy);
    }
    rb.stroke();
  }
  const redBaseTile = finalizeTexture(rbCanvas, 6, 6, maxAniso);

  return {
    grass,
    laneStone,
    rock,
    river,
    baseTile,
    redBaseTile,
    dispose: () => {
      grass.dispose();
      laneStone.dispose();
      rock.dispose();
      river.dispose();
      baseTile.dispose();
      redBaseTile.dispose();
    },
  };
}
