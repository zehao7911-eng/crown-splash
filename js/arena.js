import * as THREE from '../vendor/three.module.min.js';

export const CHARACTER_SPECS = [
  { id: 0, kind: 'duck',     name: 'SUNNY',   color: '#ffbe0b', accent: '#ff6d14', uiHex: '#ffbe0b', emoji: '🐤' },
  { id: 1, kind: 'flamingo', name: 'PINKY',   color: '#ff3b84', accent: '#fff4e6', uiHex: '#ff3b84', emoji: '🦩' },
  { id: 2, kind: 'frog',     name: 'RIBBIT',  color: '#18c978', accent: '#d8ff66', uiHex: '#18c978', emoji: '🐸' },
  { id: 3, kind: 'shark',    name: 'CHOMP',   color: '#1696f2', accent: '#eef9ff', uiHex: '#1696f2', emoji: '🦈' },
];

// Crystal-Clear Sunlit Tropical Pool GLSL Caustic Water Shader!
function createPoolWaterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWavePos: { value: -30.0 },
      uWaveActive: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWavePos;
      uniform float uWaveActive;
      varying vec3 vWorldPos;

      float causticLayer(vec2 p, float t) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = sin(p.x * 2.1 + t * 1.4 + sin(p.y * 1.8 - t * 1.1));
        float b = cos(p.y * 2.3 - t * 1.3 + cos(p.x * 1.9 + t * 1.2));
        return pow(max(0.0, 1.0 - abs(a + b) * 0.55), 4.0);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float distCenter = length(p);

        // Rich Mediterranean resort pool turquoise gradient (deeper azure toward outer edges!)
        vec3 shallow = vec3(0.11, 0.84, 0.88);
        vec3 deep    = vec3(0.03, 0.50, 0.78);
        vec3 col = mix(shallow, deep, smoothstep(3.5, 16.0, distCenter));

        // Dual animated caustic web patterns shimmering across the pool floor!
        float c1 = causticLayer(p * 0.52, uTime * 1.15);
        float c2 = causticLayer(p * 0.78 + vec2(3.1, -2.4), -uTime * 0.95);
        float caustics = clamp((c1 + c2) * 0.55, 0.0, 1.0);
        col += vec3(0.32, 0.62, 0.58) * caustics * 0.62;

        // Crisp white foam halo softly hugging the circular floating raft rim!
        float rimFoam = exp(-pow((distCenter - 5.35) * 2.4, 2.0));
        float rimWave = sin(atan(p.y, p.x) * 14.0 + uTime * 3.0) * 0.25 + 0.75;
        col = mix(col, vec3(0.92, 0.99, 1.0), rimFoam * rimWave * 0.45);

        // Organic flowing midday tropical sun ribbons dancing across wave crests (zero regular grid dots!)
        float wx = p.x * 0.95 + sin(p.y * 0.85 + uTime * 1.4) * 1.35;
        float wz = p.y * 1.15 + cos(p.x * 0.72 - uTime * 1.2) * 1.15;
        float shimmer = pow(max(0.0, sin(wx * 2.1 + uTime * 1.9) * cos(wz * 1.8 - uTime * 1.5)), 5.0);
        col += vec3(0.88, 0.99, 1.0) * shimmer * 0.42;

        // Passing Pool Wave foam highlight band when Wave Event sweeps across!
        if (uWaveActive > 0.01) {
          float wf = exp(-pow((p.y - uWavePos) * 0.65, 2.0)) * uWaveActive;
          col = mix(col, vec3(0.92, 1.0, 1.0), clamp(wf * 0.72, 0.0, 0.72));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// Sculpted Glossy 3D Golden Party Crown with Ruby & Turquoise Gem Studs!
function createCrownGroup() {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: '#ffe044', emissive: '#ff9810', emissiveIntensity: 0.45,
    roughness: 0.14, metalness: 0.94, clearcoat: 0.9,
  });
  const rubyMat = new THREE.MeshBasicMaterial({ color: '#ff3666' });
  const aquaMat = new THREE.MeshBasicMaterial({ color: '#3cf2ff' });

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.22, 16), goldMat);
  band.position.y = 0.11;
  g.add(band);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 8), goldMat);
    spike.position.set(Math.cos(a) * 0.31, 0.34, Math.sin(a) * 0.31);
    spike.rotation.z = -Math.cos(a) * 0.18;
    spike.rotation.x = Math.sin(a) * 0.18;
    g.add(spike);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), i % 2 === 0 ? rubyMat : aquaMat);
    orb.position.set(Math.cos(a) * 0.35, 0.50, Math.sin(a) * 0.35);
    g.add(orb);
  }
  return g;
}

// Sculpted 3D Inflatable Vinyl Animal Pool Floatie (Duck / Flamingo / Frog / Shark) — Pixar Glossy Toy Craft!
function buildAnimalFloatie(spec, glowTex) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group(); // Squash-and-stretch + wobble pivot!
  root.add(bodyPivot);

  const vinylMat = new THREE.MeshPhysicalMaterial({
    color: spec.color,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.10,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: spec.accent,
    roughness: 0.20,
    metalness: 0.04,
    clearcoat: 0.95,
  });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: '#141828' });
  const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff7098' });

  // Ground contact shadow + glossy inner cushion + chubby inflatable Torus tube!
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.84, 24),
    new THREE.MeshBasicMaterial({ color: '#0d2638', transparent: true, opacity: 0.32, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Subtle colored base indicator ring so P1 (Gold) & P2 (Pink) are unmistakable in chaotic collisions!
  const ringHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 0.90, 28),
    new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: spec.id === 0 ? 0.85 : 0.45, side: THREE.DoubleSide })
  );
  ringHalo.rotation.x = -Math.PI / 2;
  ringHalo.position.y = 0.03;
  root.add(ringHalo);

  const tube = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.25, 16, 28), vinylMat);
  tube.rotation.x = Math.PI / 2;
  tube.position.y = 0.28;
  bodyPivot.add(tube);

  // Inflatable seat center plug
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 18), accentMat);
  seat.position.y = 0.22;
  bodyPivot.add(seat);

  const eyeL = new THREE.Group();
  const eyeR = new THREE.Group();
  let crownHeight = 1.38;

  const makeEye = (r = 0.095) => {
    const eg = new THREE.Group();
    const w = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), eyeWhiteMat);
    const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.64, 10, 8), eyePupilMat);
    p.position.z = r * 0.56;
    const glint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.24, 6, 6), eyeWhiteMat);
    glint.position.set(r * 0.22, r * 0.24, r * 0.98);
    eg.add(w, p, glint);
    return eg;
  };

  if (spec.kind === 'duck') {
    // SUNNY GOLDEN RUBBER DUCK FLOATIE!
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.26, 0.42, 14), vinylMat);
    neck.position.set(0, 0.58, 0.46);
    neck.rotation.x = 0.18;
    bodyPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), vinylMat);
    head.position.set(0, 0.94, 0.54);
    bodyPivot.add(head);

    // Cute rubber bill (flattened orange ellipsoid)
    const bill = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), accentMat);
    bill.scale.set(1.15, 0.46, 1.35);
    bill.position.set(0, 0.87, 0.88);
    bodyPivot.add(bill);

    // Cheeky little wings & upturned tail
    [-1, 1].forEach((s) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), vinylMat);
      wing.scale.set(0.45, 0.72, 1.35);
      wing.position.set(s * 0.76, 0.40, 0.0);
      wing.rotation.z = s * -0.25;
      bodyPivot.add(wing);
    });
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 10), vinylMat);
    tail.position.set(0, 0.50, -0.72);
    tail.rotation.x = -0.78;
    bodyPivot.add(tail);

    eyeL.add(makeEye(0.095));
    eyeR.add(makeEye(0.095));
    eyeL.position.set(-0.15, 1.00, 0.79);
    eyeR.position.set( 0.15, 1.00, 0.79);
    bodyPivot.add(eyeL, eyeR);

    [-0.22, 0.22].forEach((cx) => {
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), cheekMat);
      ch.scale.set(1.1, 0.7, 0.5);
      ch.position.set(cx, 0.89, 0.79);
      bodyPivot.add(ch);
    });
    crownHeight = 1.40;
  } else if (spec.kind === 'flamingo') {
    // SASSY PINK FLAMINGO FLOATIE!
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.40, 0.48),
      new THREE.Vector3(0, 0.78, 0.64),
      new THREE.Vector3(0, 1.12, 0.46),
      new THREE.Vector3(0, 1.24, 0.60),
    ]);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 16, 0.135, 10, false), vinylMat);
    bodyPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), vinylMat);
    head.position.set(0, 1.24, 0.64);
    bodyPivot.add(head);

    const beakBase = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 10), accentMat);
    beakBase.position.set(0, 1.18, 0.88);
    beakBase.rotation.x = Math.PI * 0.62;
    bodyPivot.add(beakBase);

    const beakTip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 8), eyePupilMat);
    beakTip.position.set(0, 1.06, 0.96);
    beakTip.rotation.x = Math.PI * 0.86;
    bodyPivot.add(beakTip);

    // Sassy ruffled wings & tail plume
    [-1, 1].forEach((s) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), vinylMat);
      wing.scale.set(0.40, 0.80, 1.45);
      wing.position.set(s * 0.76, 0.44, -0.06);
      bodyPivot.add(wing);
    });
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.42, 10), vinylMat);
    tail.position.set(0, 0.52, -0.74);
    tail.rotation.x = -0.82;
    bodyPivot.add(tail);

    eyeL.add(makeEye(0.082));
    eyeR.add(makeEye(0.082));
    eyeL.position.set(-0.13, 1.28, 0.82);
    eyeR.position.set( 0.13, 1.28, 0.82);
    bodyPivot.add(eyeL, eyeR);
    crownHeight = 1.58;
  } else if (spec.kind === 'frog') {
    // BOUNCY MINT FROG FLOATIE WITH BIG GOOGLY EYES!
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), vinylMat);
    head.scale.set(1.22, 0.82, 1.02);
    head.position.set(0, 0.64, 0.48);
    bodyPivot.add(head);

    // Big adorable frog eye bumps on top!
    [-0.22, 0.22].forEach((ex, idx) => {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), vinylMat);
      bump.position.set(ex, 0.94, 0.56);
      bodyPivot.add(bump);
      const eg = idx === 0 ? eyeL : eyeR;
      eg.add(makeEye(0.125));
      eg.position.set(ex, 0.96, 0.69);
      bodyPivot.add(eg);
    });

    [-0.28, 0.28].forEach((cx) => {
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), cheekMat);
      ch.scale.set(1.2, 0.7, 0.5);
      ch.position.set(cx, 0.62, 0.79);
      bodyPivot.add(ch);
    });
    crownHeight = 1.32;
  } else {
    // CHEEKY SKY-BLUE SHARK FLOATIE WITH DORSAL FIN!
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), vinylMat);
    snout.scale.set(1.02, 0.86, 1.36);
    snout.position.set(0, 0.62, 0.54);
    bodyPivot.add(snout);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), accentMat);
    belly.scale.set(0.95, 0.52, 1.20);
    belly.position.set(0, 0.48, 0.66);
    bodyPivot.add(belly);

    // Iconic curved dorsal shark fin on top!
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.56, 8), vinylMat);
    fin.scale.set(0.35, 1.0, 1.15);
    fin.position.set(0, 0.74, -0.35);
    fin.rotation.x = -0.35;
    bodyPivot.add(fin);

    // Shark tail fin
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.48, 8), vinylMat);
    tail.scale.set(0.32, 1.0, 1.0);
    tail.position.set(0, 0.52, -0.78);
    tail.rotation.x = -0.75;
    bodyPivot.add(tail);

    eyeL.add(makeEye(0.095));
    eyeR.add(makeEye(0.095));
    eyeL.position.set(-0.22, 0.72, 0.84);
    eyeR.position.set( 0.22, 0.72, 0.84);
    bodyPivot.add(eyeL, eyeR);
    crownHeight = 1.34;
  }

  // Orbiting 3D Dizzy Stars Halo (pops up when knocked out or stunned!)
  const dizzyGroup = new THREE.Group();
  dizzyGroup.position.set(0, crownHeight + 0.15, 0.25);
  dizzyGroup.visible = false;
  const dizzyMat = new THREE.MeshBasicMaterial({ color: '#ffea54' });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), dizzyMat);
    st.position.set(Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46);
    dizzyGroup.add(st);
  }
  bodyPivot.add(dizzyGroup);

  // Subtle crown-holder golden spotlight glow halo
  const crownGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex, color: '#ffe478', transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const crownGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), crownGlowMat);
  crownGlow.rotation.x = -Math.PI / 2;
  crownGlow.position.y = 0.06;
  root.add(crownGlow);

  return {
    root,
    bodyPivot,
    shadow,
    ringHalo,
    eyeL,
    eyeR,
    dizzyGroup,
    crownGlowMat,
    crownHeight,
  };
}

export class PoolArenaScene {
  constructor(renderer, textures) {
    this.renderer = renderer;
    this.textures = textures;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#64d2ff');
    this.scene.fog = new THREE.Fog('#58c6f8', 26, 58);
    this.scene.environment = textures.envMap;

    // Crisp 9:16 Portrait Elevated Tropical Pool Vista (full circular tilting raft + bright resort surround!)
    this.baseFov = 46;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, 390 / 844, 0.1, 100);
    this.baseCamPos = new THREE.Vector3(0, 14.8, 12.2);
    this.baseLookAt = new THREE.Vector3(0, 0.2, 0.3);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseLookAt);

    this.raftPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35);
    this.raycaster = new THREE.Raycaster();

    // Dynamic World & Camera State
    this.raftTiltX = 0;
    this.raftTiltZ = 0;
    this.targetTiltX = 0;
    this.targetTiltZ = 0;
    this.arenaRadius = 5.2;
    this.targetRadius = 5.2;
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.fovPunch = 0;
    this.podiumProgress = 0;

    // Entities
    this.palms = [];
    this.umbrellas = [];
    this.rimBumpers = [];
    this.floatieVisuals = [];
    this.bonusStars = [];
    this.splashRings = [];

    // 3D Water Foam Splash + Sparkle Particle Engine (600 crisp particles!)
    this.maxParticles = 640;
    this.particles = [];
    this.particleCursor = 0;

    // 3D Tumbling Metallic Party Confetti Engine (180 pieces!)
    this.maxConfetti = 180;
    this.confetti = [];
    this.confettiCursor = 0;
    this._dummy = new THREE.Object3D();

    this._initLighting();
    this._buildPoolAndResortSurround();
    this._buildFloatingRaftArena();
    this._buildPodium();
    this._buildSpecialProps();
    this._buildFloaties();
    this._buildParticlesAndConfetti();
  }

  _initLighting() {
    const hemi = new THREE.HemisphereLight('#fffdf4', '#16a8c4', 0.80);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2cc', 1.12);
    sun.position.set(8, 18, 9);
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#74e0ff', 0.48);
    rim.position.set(-10, 9, -8);
    this.scene.add(rim);
  }

  _buildPoolAndResortSurround() {
    // 1. Animated GLSL Caustic Pool Water Plane
    this.waterMat = createPoolWaterMaterial();
    const water = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), this.waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    this.scene.add(water);

    // 2. Sunlit Mediterranean Pool Coping Deck framing top & far corners (cleanly outside gameplay circle!)
    const tileMat = new THREE.MeshStandardMaterial({ map: this.textures.poolTile, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });

    // Top Resort Terrace Wall behind the pool
    const backDeck = new THREE.Mesh(new THREE.BoxGeometry(30, 0.8, 7.5), tileMat);
    backDeck.position.set(0, 0.25, -11.8);
    this.scene.add(backDeck);
    const backLip = new THREE.Mesh(new THREE.BoxGeometry(30, 0.16, 0.55), trimMat);
    backLip.position.set(0, 0.68, -8.15);
    this.scene.add(backLip);

    // Side poolside terraces (visible gracefully in corners without intruding!)
    [-11.2, 11.2].forEach((sx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.8, 30), tileMat);
      side.position.set(sx, 0.25, 0);
      this.scene.add(side);
    });

    // 3. Gently Rotating Candy-Striped Resort Beach Umbrellas on the Sun Deck!
    const umbrellaConfigs = [
      { x: -3.8, z: -9.8, tex: this.textures.stripeCoral },
      { x:  3.8, z: -9.8, tex: this.textures.stripeSky },
      { x: -8.6, z: -3.2, tex: this.textures.stripeSun },
      { x:  8.6, z: -3.2, tex: this.textures.stripeCoral },
    ];
    const poleMat = new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.35 });
    umbrellaConfigs.forEach((cfg, idx) => {
      const g = new THREE.Group();
      g.position.set(cfg.x, 0.65, cfg.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.7, 8), poleMat);
      pole.position.y = 1.35;
      g.add(pole);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.95, 0.72, 14),
        new THREE.MeshStandardMaterial({ map: cfg.tex, roughness: 0.62, side: THREE.DoubleSide })
      );
      canopy.position.y = 2.65;
      g.add(canopy);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), poleMat);
      finial.position.y = 3.04;
      g.add(finial);
      this.scene.add(g);
      this.umbrellas.push({ group: g, canopy, phase: idx * 1.4 });
    });

    // 4. Gently Swaying 3D Tropical Palm Trees Framing Upper Portrait Corners!
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#8f5a30', roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#1eb84e', roughness: 0.52, side: THREE.DoubleSide });
    [
      { x: -5.4, z: -9.0 },
      { x:  5.4, z: -9.0 },
    ].forEach((cfg, idx) => {
      const p = new THREE.Group();
      p.position.set(cfg.x, 0.65, cfg.z);
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(cfg.x < 0 ? 0.65 : -0.65, 2.5, 0.55),
        new THREE.Vector3(cfg.x < 0 ? 1.25 : -1.25, 4.6, 1.15),
      ]);
      p.add(new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.22, 8, false), trunkMat));

      const crown = new THREE.Group();
      crown.position.set(cfg.x < 0 ? 1.25 : -1.25, 4.6, 1.15);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.54, 2.7, 5), leafMat);
        frond.scale.set(1.0, 1.0, 0.14);
        frond.rotation.z = -1.12;
        frond.position.set(Math.cos(a) * 1.10, 0.05, Math.sin(a) * 1.10);
        frond.rotation.y = -a;
        crown.add(frond);
      }
      p.add(crown);
      this.scene.add(p);
      this.palms.push({ crown, phase: idx * 2.1 });
    });

    // 5. Expanding White Foam Water Splash Rings Pool!
    for (let i = 0; i < 12; i++) {
      const rm = new THREE.MeshBasicMaterial({
        color: '#ffffff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
      });
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 32), rm);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.y = 0.04;
      rMesh.visible = false;
      this.scene.add(rMesh);
      this.splashRings.push({ mesh: rMesh, mat: rm, life: 0, maxScale: 4.0 });
    }
  }

  _buildFloatingRaftArena() {
    this.raftGroup = new THREE.Group();
    this.raftGroup.position.set(0, 0.14, 0);
    this.scene.add(this.raftGroup);

    // Circular Teak Floating Sun-Deck!
    const deckMat = new THREE.MeshStandardMaterial({ map: this.textures.raftDeck, roughness: 0.56 });
    const hullMat = new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.35 });
    const coralMat = new THREE.MeshPhysicalMaterial({ color: '#ff5c6c', roughness: 0.25, clearcoat: 0.8 });

    this.raftDeckMesh = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.05, 0.42, 44), [hullMat, deckMat, hullMat]);
    this.raftDeckMesh.position.y = 0.05;
    this.raftGroup.add(this.raftDeckMesh);

    // Bright Glowing Dynamic Shrink Danger Ring resting flush on the deck!
    this.shrinkRingMat = new THREE.MeshBasicMaterial({ color: '#fff8de', transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    this.shrinkRing = new THREE.Mesh(new THREE.RingGeometry(0.955, 1.0, 48), this.shrinkRingMat);
    this.shrinkRing.rotation.x = -Math.PI / 2;
    this.shrinkRing.position.y = 0.28;
    this.shrinkRing.scale.setScalar(5.15);
    this.raftGroup.add(this.shrinkRing);

    // 12 Candy-Striped Inflatable Rim Bumpers around the edge (POP OFF dramatically during Final 10s Shrink!)
    const bumperMat = new THREE.MeshPhysicalMaterial({ map: this.textures.stripeCoral, roughness: 0.22, clearcoat: 0.9 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.17, 10, 18), i % 2 === 0 ? bumperMat : coralMat);
      b.rotation.x = Math.PI / 2;
      const bx = Math.cos(a) * 5.25;
      const bz = Math.sin(a) * 5.25;
      b.position.set(bx, 0.18, bz);
      this.raftGroup.add(b);
      this.rimBumpers.push({
        mesh: b,
        angle: a,
        homeX: bx,
        homeZ: bz,
        popped: false,
        vx: 0, vy: 0, vz: 0,
      });
    }
  }

  resetRimBumpers() {
    this.arenaRadius = 5.2;
    this.targetRadius = 5.2;
    this.raftDeckMesh.scale.set(1, 1, 1);
    this.shrinkRing.scale.setScalar(5.15);
    this.shrinkRingMat.color.set('#fff8de');
    this.rimBumpers.forEach((b) => {
      b.popped = false;
      b.mesh.visible = true;
      b.mesh.position.set(b.homeX, 0.18, b.homeZ);
      b.mesh.rotation.set(Math.PI / 2, 0, 0);
      b.vx = 0; b.vy = 0; b.vz = 0;
    });
  }

  popAllRimBumpers() {
    this.rimBumpers.forEach((b) => {
      if (b.popped) return;
      b.popped = true;
      b.vx = Math.cos(b.angle) * (5.2 + Math.random() * 2.5);
      b.vz = Math.sin(b.angle) * (5.2 + Math.random() * 2.5);
      b.vy = 4.5 + Math.random() * 2.2;
    });
    this.shrinkRingMat.color.set('#ff4c5e');
    this.triggerShake(0.28, 0.34);
  }

  _buildPodium() {
    // 3D Animated Sunlit Winners' Podium that physically rises from the raft at Finish!
    this.podiumGroup = new THREE.Group();
    this.podiumGroup.position.set(0, -2.6, -0.4);
    this.podiumGroup.visible = false;
    this.raftGroup.add(this.podiumGroup);

    const steps = [
      { x:  0.0,  h: 1.55, col: '#ffca28', top: '#fff5b2' }, // 1st Gold!
      { x: -1.52, h: 1.05, col: '#cdddf0', top: '#ffffff' }, // 2nd Silver!
      { x:  1.52, h: 0.72, col: '#e28848', top: '#ffd8b0' }, // 3rd Bronze!
    ];
    steps.forEach((st) => {
      const m = new THREE.MeshPhysicalMaterial({ color: st.col, roughness: 0.24, metalness: 0.35, clearcoat: 0.8 });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, st.h, 24), m);
      cyl.position.set(st.x, st.h * 0.5, 0);
      this.podiumGroup.add(cyl);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.08, 24), new THREE.MeshBasicMaterial({ color: st.top }));
      cap.position.set(st.x, st.h + 0.02, 0);
      this.podiumGroup.add(cap);
    });
  }

  _buildSpecialProps() {
    // 1. 3D Jeweled Golden Party Crown!
    this.crownGroup = createCrownGroup();
    this.crownGroup.position.set(0, 1.0, 0);
    this.raftGroup.add(this.crownGroup);

    this.crownHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: this.textures.glow, color: '#ffe066', transparent: true, opacity: 0.65,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    this.crownGroup.add(this.crownHalo);

    // 2. Giant Glossy Candy-Striped 3D Beach Ball (Party Event Pinball Hazard!)
    this.beachBallMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 24, 18),
      new THREE.MeshPhysicalMaterial({
        map: this.textures.beachBall, roughness: 0.14, metalness: 0.02, clearcoat: 1.0, clearcoatRoughness: 0.08,
      })
    );
    this.beachBallMesh.visible = false;
    this.raftGroup.add(this.beachBallMesh);

    // 3. Dramatic 3D Cresting Turquoise Pool Wave (Party Wave Tilt Event!)
    this.waveGroup = new THREE.Group();
    this.waveGroup.visible = false;
    const waveMat = new THREE.MeshPhysicalMaterial({
      color: '#46ecff', emissive: '#18a8cc', emissiveIntensity: 0.25,
      transparent: true, opacity: 0.78, roughness: 0.15, clearcoat: 1.0,
    });
    const waveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 17, 14, 1, false, 0, Math.PI), waveMat);
    waveBody.rotation.z = Math.PI / 2;
    this.waveGroup.add(waveBody);

    const foamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 });
    for (let i = -7; i <= 7; i += 1.4) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.45 + Math.random() * 0.18, 10, 8), foamMat);
      puff.position.set(i, 0.72, 0.22);
      this.waveGroup.add(puff);
    }
    this.scene.add(this.waveGroup);
  }

  _buildFloaties() {
    CHARACTER_SPECS.forEach((spec) => {
      const vis = buildAnimalFloatie(spec, this.textures.glow);
      this.raftGroup.add(vis.root);
      this.floatieVisuals.push(vis);
    });
  }

  spawnBonusStarMesh(x, z) {
    const g = new THREE.Group();
    const starMat = new THREE.MeshPhysicalMaterial({
      color: '#fff068', emissive: '#ffaa18', emissiveIntensity: 0.85, roughness: 0.15, metalness: 0.85,
    });
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), starMat);
    mesh.scale.set(1.0, 1.25, 0.48);
    g.add(mesh);
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({
        map: this.textures.glow, color: '#ffe470', transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    g.add(halo);
    g.position.set(x, 0.85, z);
    this.raftGroup.add(g);
    return g;
  }

  removeBonusStarMesh(mesh) {
    this.raftGroup.remove(mesh);
  }

  _buildParticlesAndConfetti() {
    // 1. 3D Water Splash & Impact Starburst Particle System
    this.pPos = new Float32Array(this.maxParticles * 3);
    this.pCol = new Float32Array(this.maxParticles * 3);
    for (let i = 0; i < this.maxParticles; i++) {
      this.pPos[i * 3 + 1] = -999;
      this.particles.push({
        active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0,
        grav: 12, life: 0, maxLife: 0.8, r: 1, g: 1, b: 1,
      });
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    const pMat = new THREE.PointsMaterial({
      map: this.textures.splash, size: 0.65, vertexColors: true,
      transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.particlePoints = new THREE.Points(pGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.particlePoints.renderOrder = 25;
    this.scene.add(this.particlePoints);

    // 2. 180-piece Real 3D Tumbling Party Confetti (`InstancedMesh`)
    const cGeo = new THREE.PlaneGeometry(0.24, 0.12);
    const cMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.confettiMesh = new THREE.InstancedMesh(cGeo, cMat, this.maxConfetti);
    this.confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.confettiMesh.frustumCulled = false;
    this.confettiMesh.renderOrder = 26;

    const cols = ['#ffe44c', '#ff5492', '#34d8ff', '#44f0a2', '#ffffff', '#ff9438'];
    const c = new THREE.Color();
    for (let i = 0; i < this.maxConfetti; i++) {
      c.set(cols[i % cols.length]);
      this.confettiMesh.setColorAt(i, c);
      this._dummy.position.set(0, -999, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
      this.confetti.push({
        active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0, life: 0, maxLife: 2.5, wobble: Math.random() * 6.28,
      });
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.confettiMesh);
  }

  _allocParticle(x, y, z, vx, vy, vz, hex, maxLife = 0.75, grav = 13) {
    const pt = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
    const c = new THREE.Color(hex);
    pt.active = true;
    pt.x = x; pt.y = y; pt.z = z;
    pt.vx = vx; pt.vy = vy; pt.vz = vz;
    pt.r = c.r; pt.g = c.g; pt.b = c.b;
    pt.life = 0; pt.maxLife = maxLife; pt.grav = grav;
  }

  // HUGE 3D FOAM WATER SPLASH COLUMN + EXPANDING RIPPLE RING!
  spawnWaterSplash(x, z, big = true) {
    const count = big ? 48 : 22;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (big ? 2.4 : 1.5) * (0.3 + Math.random() * 0.9);
      this._allocParticle(
        x + (Math.random() - 0.5) * 0.4,
        0.15,
        z + (Math.random() - 0.5) * 0.4,
        Math.cos(a) * spd,
        (big ? 6.8 : 4.2) + Math.random() * (big ? 4.4 : 2.2),
        Math.sin(a) * spd,
        i % 3 === 0 ? '#ffffff' : '#9cf8ff',
        0.75 + Math.random() * 0.45,
        15.5
      );
    }

    for (let i = 0; i < this.splashRings.length; i++) {
      const r = this.splashRings[i];
      if (r.life <= 0) {
        r.life = 1.0;
        r.maxScale = big ? 4.8 : 2.6;
        r.mesh.visible = true;
        r.mesh.position.set(x, 0.05, z);
        r.mesh.scale.setScalar(0.5);
        break;
      }
    }
  }

  // Crisp Comic Impact Starburst on Floatie-to-Floatie Bounce!
  spawnImpactBurst(x, y, z, hex = '#fff488', count = 20) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 3.8;
      this._allocParticle(
        x, y, z,
        Math.cos(a) * spd, 2.2 + Math.random() * 3.2, Math.sin(a) * spd,
        i % 2 === 0 ? '#ffffff' : hex,
        0.45 + Math.random() * 0.25,
        9.0
      );
    }
  }

  spawnConfettiBurst(x, y, z, count = 32, spread = 5.4) {
    for (let i = 0; i < count; i++) {
      const cf = this.confetti[this.confettiCursor];
      this.confettiCursor = (this.confettiCursor + 1) % this.maxConfetti;
      const a = Math.random() * Math.PI * 2;
      const spd = spread * (0.35 + Math.random() * 0.8);
      cf.active = true;
      cf.x = x + (Math.random() - 0.5) * 0.5;
      cf.y = y + (Math.random() - 0.5) * 0.5;
      cf.z = z + (Math.random() - 0.5) * 0.5;
      cf.vx = Math.cos(a) * spd;
      cf.vy = 3.8 + Math.random() * 4.4;
      cf.vz = Math.sin(a) * spd;
      cf.rx = Math.random() * 6.28; cf.ry = Math.random() * 6.28; cf.rz = Math.random() * 6.28;
      cf.vrx = (Math.random() - 0.5) * 14; cf.vry = (Math.random() - 0.5) * 14; cf.vrz = (Math.random() - 0.5) * 10;
      cf.life = 0; cf.maxLife = 2.2 + Math.random() * 1.4;
    }
  }

  // ---- COORDINATES, PROJECTION & CAMERA ----

  updateCameraAspect(aspect) {
    this.camera.aspect = aspect;
    // Frame entire circular pool raft comfortably on both 360x640 and 390x844 portrait phones!
    const distScale = THREE.MathUtils.clamp(1.22 - (aspect - 0.46) * 0.82, 0.90, 1.24);
    this.baseCamPos.set(0, 14.8 * distScale, 12.2 * distScale);
    this.baseLookAt.set(0, 0.15, 0.35);
    this.camera.updateProjectionMatrix();
  }

  screenToRaftPoint(nx, ny) {
    const ndc = new THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    const out = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(this.raftPlane, out);
    return out;
  }

  projectToScreen(worldPos) {
    const v = worldPos.clone();
    v.project(this.camera);
    return { nx: v.x * 0.5 + 0.5, ny: -v.y * 0.5 + 0.5 };
  }

  triggerShake(amp = 0.22, dur = 0.22) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  triggerFovPunch(amount = 2.8) {
    this.fovPunch = Math.max(this.fovPunch, amount);
  }

  // ---- MAIN 3D SCENE ANIMATION UPDATE ----

  update(dt, time, opts = {}) {
    const tiltX = opts.tiltX ?? 0;
    const tiltZ = opts.tiltZ ?? 0;
    const targetRadius = opts.arenaRadius ?? 5.2;
    const isPodium = !!opts.isPodium;
    const waveZ = opts.waveZ ?? -30;
    const waveActive = opts.waveActive ?? 0;

    // 1. Pool water shader + sweeping Wave visual!
    this.waterMat.uniforms.uTime.value = time;
    this.waterMat.uniforms.uWavePos.value = waveZ;
    this.waterMat.uniforms.uWaveActive.value = waveActive;

    this.waveGroup.visible = waveActive > 0.02;
    if (this.waveGroup.visible) {
      this.waveGroup.position.set(0, 0.25 + waveActive * 0.45, waveZ);
      if (Math.random() < 0.75) {
        this._allocParticle(
          (Math.random() - 0.5) * 11, 0.85, waveZ + 0.3,
          (Math.random() - 0.5) * 1.4, 2.2 + Math.random() * 2.0, 2.5,
          '#ffffff', 0.45, 9.5
        );
      }
    }

    // 2. Smooth Floating Raft Tilt, Bobbing & Shrink Ring Scaling!
    this.arenaRadius = THREE.MathUtils.lerp(this.arenaRadius, targetRadius, Math.min(1, dt * 4.5));
    const radScale = this.arenaRadius / 5.2;
    this.raftDeckMesh.scale.set(radScale, 1, radScale);
    this.shrinkRing.scale.setScalar(this.arenaRadius - 0.04);

    this.raftTiltX = THREE.MathUtils.lerp(this.raftTiltX, tiltX, Math.min(1, dt * 5));
    this.raftTiltZ = THREE.MathUtils.lerp(this.raftTiltZ, tiltZ, Math.min(1, dt * 5));
    this.raftGroup.rotation.x = this.raftTiltX + Math.sin(time * 1.6) * 0.014;
    this.raftGroup.rotation.z = this.raftTiltZ + Math.cos(time * 1.3) * 0.014;
    this.raftGroup.position.y = 0.14 + Math.sin(time * 2.1) * 0.045;

    // 3. Pop-off Rim Bumpers Flying into Pool!
    for (let i = 0; i < this.rimBumpers.length; i++) {
      const b = this.rimBumpers[i];
      if (!b.popped || !b.mesh.visible) continue;
      b.vy -= 14 * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.rotation.x += dt * 7;
      b.mesh.rotation.z += dt * 5;
      if (b.mesh.position.y < -0.3) {
        b.mesh.visible = false;
        this.spawnWaterSplash(b.mesh.position.x, b.mesh.position.z, false);
      }
    }

    // 4. Winners' Podium Rising Smoothly from Center of Raft!
    this.podiumProgress = THREE.MathUtils.lerp(this.podiumProgress, isPodium ? 1 : 0, Math.min(1, dt * 4.5));
    this.podiumGroup.visible = this.podiumProgress > 0.02;
    this.podiumGroup.position.y = THREE.MathUtils.lerp(-2.5, 0.22, this.podiumProgress);

    // 5. Swaying Palm Fronds & Rotating Candy Beach Umbrellas!
    for (let i = 0; i < this.palms.length; i++) {
      this.palms[i].crown.rotation.z = Math.sin(time * 1.5 + this.palms[i].phase) * 0.09;
    }
    for (let i = 0; i < this.umbrellas.length; i++) {
      this.umbrellas[i].canopy.rotation.y += dt * (0.28 + (i % 2) * 0.12);
    }

    // 6. Expanding Foam Splash Rings
    for (let i = 0; i < this.splashRings.length; i++) {
      const r = this.splashRings[i];
      if (r.life <= 0) continue;
      r.life -= dt * 1.5;
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      const u = 1 - r.life;
      r.mesh.scale.setScalar(0.5 + u * r.maxScale);
      r.mat.opacity = r.life * 0.72;
    }

    // 7. Update 3D Foam Splash & Sparkle Particles
    let pDirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pDirty = true;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        this.pPos[i * 3 + 1] = -999;
        continue;
      }
      pt.vy -= pt.grav * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      const fade = Math.max(0, 1 - pt.life / pt.maxLife);
      const i3 = i * 3;
      this.pPos[i3] = pt.x; this.pPos[i3 + 1] = pt.y; this.pPos[i3 + 2] = pt.z;
      this.pCol[i3] = pt.r * fade; this.pCol[i3 + 1] = pt.g * fade; this.pCol[i3 + 2] = pt.b * fade;
    }
    if (pDirty) {
      this.particlePoints.geometry.attributes.position.needsUpdate = true;
      this.particlePoints.geometry.attributes.color.needsUpdate = true;
    }

    // 8. Update 3D Tumbling Metallic Foil Confetti!
    let cDirty = false;
    for (let i = 0; i < this.maxConfetti; i++) {
      const cf = this.confetti[i];
      if (!cf.active) continue;
      cDirty = true;
      cf.life += dt;
      if (cf.life >= cf.maxLife || cf.y < 0.05) {
        cf.active = false;
        this._dummy.position.set(0, -999, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      const d = Math.pow(0.955, dt * 60);
      cf.vx *= d; cf.vy = cf.vy * d - 4.2 * dt; cf.vz *= d;
      cf.x += (cf.vx + Math.sin(time * 5 + cf.wobble) * 0.8) * dt;
      cf.y += cf.vy * dt; cf.z += cf.vz * dt;
      cf.rx += cf.vrx * dt; cf.ry += cf.vry * dt; cf.rz += cf.vrz * dt;
      const fade = cf.life > cf.maxLife * 0.7 ? (1 - (cf.life - cf.maxLife * 0.7) / (cf.maxLife * 0.3)) : 1.0;
      this._dummy.position.set(cf.x, cf.y, cf.z);
      this._dummy.rotation.set(cf.rx, cf.ry, cf.rz);
      this._dummy.scale.setScalar(Math.max(0.01, fade));
      this._dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (cDirty) this.confettiMesh.instanceMatrix.needsUpdate = true;

    // 9. Dynamic Cinematic Camera (Podium Close-Up Orbit vs. Action Pool View + Impact Shake!)
    this.fovPunch = THREE.MathUtils.lerp(this.fovPunch, 0, Math.min(1, dt * 6));
    const targetFov = this.baseFov + this.fovPunch;
    if (Math.abs(this.camera.fov - targetFov) > 0.04) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 8));
      this.camera.updateProjectionMatrix();
    }

    let sx = 0; let sy = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const amp = this.shakeAmp * (this.shakeTime / 0.24);
      sx = (Math.random() - 0.5) * amp;
      sy = (Math.random() - 0.5) * amp;
    }

    const goalPos = isPodium
      ? new THREE.Vector3(Math.sin(time * 0.65) * 0.95, 6.4, 12.6)
      : new THREE.Vector3(this.baseCamPos.x + Math.sin(time * 0.5) * 0.25 + sx, this.baseCamPos.y + sy, this.baseCamPos.z);
    const goalLook = isPodium ? new THREE.Vector3(0, 1.35, -0.3) : this.baseLookAt;

    this.camera.position.lerp(goalPos, Math.min(1, dt * 5.5));
    this.camera.lookAt(goalLook);
  }
}
