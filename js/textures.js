import * as THREE from '../vendor/three.module.min.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function createRng(seed = 2027) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 1. Sunlit Teak Wooden Floating Party Raft Deck with Golden Crown Center Medallion & Shrink Rings!
function createRaftDeckTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = createRng(7711);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Warm sun-bleached teak deck planks
  ctx.fillStyle = '#d9a468';
  ctx.fillRect(0, 0, size, size);

  const plankCount = 14;
  const ph = size / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const shade = 0.90 + rng() * 0.18;
    ctx.fillStyle = `rgb(${Math.floor(228 * shade)}, ${Math.floor(172 * shade)}, ${Math.floor(108 * shade)})`;
    ctx.fillRect(0, i * ph + 2, size, ph - 4);

    // Subtle wood grain fibers
    for (let g = 0; g < 16; g++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 244, 215, 0.12)' : 'rgba(128, 72, 28, 0.10)';
      ctx.fillRect(0, i * ph + 3 + rng() * (ph - 6), size, 1.8);
    }

    // Plank seam
    ctx.fillStyle = 'rgba(104, 58, 22, 0.42)';
    ctx.fillRect(0, i * ph, size, 2.5);
  }

  // Concentric bright turquoise & coral party arena rings (clear visual depth & shrink boundary!)
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.72)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.stroke();

  // Inner Final-10s Showdown Shrink Ring (coral-gold dashed circle!)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 110, 86, 0.75)';
  ctx.lineWidth = 7;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Center Sunburst Crown Pedestal Medallion
  const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 76);
  g.addColorStop(0, '#fff4be');
  g.addColorStop(0.55, '#ffd052');
  g.addColorStop(1, '#e89624');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#fff9de';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Crisp painted golden crown silhouette in the dead center of the raft
  ctx.fillStyle = '#a84e0c';
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy + 16);
  ctx.lineTo(cx - 32, cy - 14);
  ctx.lineTo(cx - 12, cy + 2);
  ctx.lineTo(cx, cy - 22);
  ctx.lineTo(cx + 12, cy + 2);
  ctx.lineTo(cx + 32, cy - 14);
  ctx.lineTo(cx + 28, cy + 16);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 2. Glossy 6-Panel Candy-Striped Giant Beach Ball Texture!
function createBeachBallTexture() {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const cols = ['#ff4c6a', '#fffef8', '#22b8ff', '#fffef8', '#ffd230', '#fffef8'];
  const sw = w / cols.length;
  cols.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(i * sw, 0, sw + 1, h);
  });
  // Top & bottom glossy red pole caps
  ctx.fillStyle = '#ff4c6a';
  ctx.fillRect(0, 0, w, 24);
  ctx.fillRect(0, h - 24, w, 24);
  ctx.fillStyle = '#fffef8';
  ctx.fillRect(0, 24, w, 5);
  ctx.fillRect(0, h - 29, w, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 3. Candy-Striped Lifebuoy / Beach Umbrella Texture
function createStripeTexture(colA = '#ff5c6c', colB = '#fffaf0', count = 8) {
  const w = 256;
  const h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const sw = w / count;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 2 === 0 ? colA : colB;
    ctx.fillRect(i * sw, 0, sw + 1, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 4. Sunlit Mediterranean Warm Terracotta-Sandstone Poolside Tile Deck
function createPoolTileTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = createRng(404);
  ctx.fillStyle = '#c48d5a';
  ctx.fillRect(0, 0, size, size);

  const cells = 4;
  const step = size / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      const s = 0.92 + rng() * 0.12;
      ctx.fillStyle = `rgb(${Math.floor(222 * s)}, ${Math.floor(178 * s)}, ${Math.floor(132 * s)})`;
      ctx.fillRect(col * step + 4, r * step + 4, step - 8, step - 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 5. Crisp Radial Water Foam / Spark Sprite
function createSplashSpriteTexture() {
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.55, 'rgba(225,252,255,0.85)');
  g.addColorStop(0.85, 'rgba(130,235,255,0.28)');
  g.addColorStop(1.0, 'rgba(130,235,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 6. Soft Golden Glow Sprite
function createGlowTexture() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.4, 'rgba(255,244,196,0.45)');
  g.addColorStop(1.0, 'rgba(255,220,140,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 7. Bright Sunlit Tropical Poolside PMREM Environment Map (gives Pixar glossy clearcoat shine on vinyl floaties!)
function createTropicalEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.background = new THREE.Color('#66d4ff');

  // Bright warm tropical midday sun disc overhead
  const sun = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fffbe0').multiplyScalar(3.2), side: THREE.DoubleSide })
  );
  sun.position.set(5, 11, 6);
  sun.lookAt(0, 0, 0);
  s.add(sun);

  // Turquoise pool bounce light underneath
  const poolBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#28e0d8').multiplyScalar(1.8), side: THREE.DoubleSide })
  );
  poolBounce.position.set(0, -8, 0);
  poolBounce.lookAt(0, 0, 0);
  s.add(poolBounce);

  // Warm sunset-peach fill panel on left
  const warmFill = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd89c').multiplyScalar(1.9), side: THREE.DoubleSide })
  );
  warmFill.position.set(-10, 4, 4);
  warmFill.lookAt(0, 0, 0);
  s.add(warmFill);

  const rt = pmrem.fromScene(s, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export function createPoolTextures(renderer) {
  return {
    raftDeck: createRaftDeckTexture(),
    beachBall: createBeachBallTexture(),
    stripeCoral: createStripeTexture('#ff5a6e', '#fffbf2', 12),
    stripeSky: createStripeTexture('#24b4ff', '#fffbf2', 10),
    stripeSun: createStripeTexture('#ffba26', '#fffbf2', 10),
    poolTile: createPoolTileTexture(),
    splash: createSplashSpriteTexture(),
    glow: createGlowTexture(),
    envMap: createTropicalEnvMap(renderer),
  };
}
