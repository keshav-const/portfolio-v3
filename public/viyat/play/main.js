// Viyat teaser: Mission Control and the four worlds, seen from orbit. A cut-down of the full game's space scene:
// the same star, planets, shaders, colours, station and graphics levels; no flight, landing, surfaces or sound.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { PLANET_VERT, PLANET_FRAG, BAKE_VERT, BAKE_FRAG, ATMO_FRAG, CLOUD_FRAG, AURORA_FRAG, STAR_FRAG, CORONA_FRAG, PROM_VERT, PROM_FRAG, RING_VERT, RING_FRAG } from './shaders.js';
import { buildStation } from './station.js';
import { VESSEL } from './vessel.js';
import { blinkLights } from './parts.js';
import { createQuality } from './quality.js';

const Q = new URLSearchParams(location.search);
const GFX = createQuality(Q);
const EMBEDDED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
if (EMBEDDED) document.body.classList.add('embedded');

// ---------- renderer, scene, camera, post ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = GFX.t.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
let pixelRatio = Math.min(devicePixelRatio, GFX.t.prMax);
renderer.setPixelRatio(pixelRatio);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.02, 3e6);
scene.add(camera);
// anti-aliasing comes from a multisampled render target (the canvas's own MSAA is bypassed by post-processing)
const rt0 = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: GFX.t.samples });
const composer = new EffectComposer(renderer, rt0);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.35, 1.8); bloom.enabled = GFX.t.bloom; composer.addPass(bloom);
composer.addPass(new OutputPass());

const SUN = new THREE.Vector3(0, 0, 0);
const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const clamp = THREE.MathUtils.clamp;

// ---------- the star ----------
function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const starTime = { value: 0 }, starGain = { value: 1 };
const STAR_R = 2500;
const starGroup = new THREE.Group(); scene.add(starGroup);
starGroup.add(new THREE.Mesh(new THREE.SphereGeometry(STAR_R, 128, 96), new THREE.ShaderMaterial({ vertexShader: PLANET_VERT, fragmentShader: STAR_FRAG, uniforms: { uTime: starTime, uGain: starGain } })));
scene.add(new THREE.Mesh(new THREE.SphereGeometry(STAR_R * 3.0, 64, 48), new THREE.ShaderMaterial({ vertexShader: PLANET_VERT, fragmentShader: CORONA_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: starTime, uGain: starGain, uCenter: { value: new THREE.Vector3() }, uR: { value: STAR_R }, uRs: { value: STAR_R * 3.0 } } })));
{ // prominences: loops of hot gas anchored in the surface, turning with it
  const rnd = (() => { let s = 4242; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  for (let k = 0; k < 14; k++) {
    const d = new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) * 0.9, rnd() - 0.5).normalize();
    const t = new THREE.Vector3().crossVectors(d, new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)).normalize();
    const w = 0.04 + rnd() * 0.08, H = STAR_R * (0.08 + rnd() * 0.22), twist = (rnd() - 0.5) * 0.4;
    const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; const dir = d.clone().addScaledVector(t, (u - 0.5) * 2 * w).normalize(); const side = new THREE.Vector3().crossVectors(dir, t).multiplyScalar(Math.sin(u * Math.PI) * twist * STAR_R * 0.05); pts.push(dir.multiplyScalar(STAR_R * 0.995 + Math.sin(u * Math.PI) * H).add(side)); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, STAR_R * (0.008 + rnd() * 0.012), 10, false);
    starGroup.add(new THREE.Mesh(tube, new THREE.ShaderMaterial({ vertexShader: PROM_VERT, fragmentShader: PROM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: starTime, uGain: starGain, uSeed: { value: k * 3.7 } } })));
  }
}
const starGlow = [];
for (const [size, op, stops] of [
  [26000, 0.28, [[0, 'rgba(255,250,240,1)'], [0.25, 'rgba(255,235,205,0.55)'], [1, 'rgba(255,220,180,0)']]],
  [140000, 0.14, [[0, 'rgba(255,240,220,0.6)'], [0.2, 'rgba(255,220,180,0.12)'], [1, 'rgba(255,200,150,0)']]]]) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(stops), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
  s.scale.set(size, size, 1); scene.add(s); starGlow.push([s, op]);
}
// close to the star the eye adapts: the surface is dimmed so its detail shows, and the glare fades
function adaptToStar(camPos) {
  const d = camPos.length(), ang = STAR_R / Math.max(d, STAR_R);
  starGain.value = clamp(0.07 / ang, 0.5, 1);
  for (const [s, op] of starGlow) s.material.opacity = op * clamp((d - 7000) / 25000, 0.12, 1);
}

// ---------- background stars and the galactic band ----------
const sky = new THREE.Group(); scene.add(sky);
{
  const temps = [[1.0, 0.71, 0.42], [1.0, 0.85, 0.69], [1.0, 0.96, 0.91], [0.87, 0.90, 1.0], [0.71, 0.78, 1.0]];
  const mk = (n, size, band) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); const v = new THREE.Vector3();
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9, 0.3, 0.4));
    for (let i = 0; i < n; i++) {
      if (band) { const a = Math.random() * Math.PI * 2; const y = (Math.random() + Math.random() + Math.random() - 1.5) * 0.12; v.set(Math.cos(a), y, Math.sin(a)).normalize().applyQuaternion(tilt); }
      else v.randomDirection();
      v.multiplyScalar(1.5e6); pos.set([v.x, v.y, v.z], i * 3);
      const t = temps[Math.floor(Math.random() ** 1.3 * 5)]; const b = band ? 0.06 + Math.random() * 0.18 : 0.12 + Math.random() ** 6 * 1.4;
      col.set([t[0] * b, t[1] * b, t[2] * b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
  };
  sky.add(mk(7000, 1.5, false), mk(500, 2.4, false), mk(22000, 1.1, true));
}

// ---------- planet maps: each surface is rendered once into cube maps, then only sampled ----------
function bakeTargets(size, clouds) {
  if (Q.has('bake')) size = Math.min(size, +Q.get('bake')); // test aid: small maps bake fast in software rendering
  const mk = (s) => new THREE.WebGLCubeRenderTarget(s, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  return { A: mk(size), B: mk(size), E: mk(Math.max(64, size / 2)), C: clouds ? mk(Math.min(GFX.t.cloudCube, size)) : null, size };
}
const blankCube = new THREE.WebGLCubeRenderTarget(4);
function planetMaterial(maps, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG, defines: GFX.t.detail ? { DETAIL: 1 } : {},
    uniforms: { ...uniforms, uA: { value: maps.A.texture }, uB: { value: maps.B.texture }, uE: { value: maps.E.texture }, uC: { value: (maps.C || blankCube).texture }, uNM: { value: new THREE.Matrix3() } },
  });
}
const bakeMat = new THREE.ShaderMaterial({ vertexShader: BAKE_VERT, fragmentShader: BAKE_FRAG, side: THREE.BackSide, depthTest: false, depthWrite: false,
  uniforms: { uType: { value: 0 }, uSeed: { value: 0 }, uBump: { value: 0 }, uOut: { value: 0 }, uTexel: { value: 0.002 }, uCScale: { value: 1 }, uCSeed: { value: 0 }, uSun: { value: SUN }, uR: { value: 1 }, uAtmo: { value: new THREE.Color() }, uAtmoK: { value: 0 }, uTime: { value: 0 }, uNear: { value: 0 }, uCloud: { value: new THREE.Vector3() } } });
const bakeScene = new THREE.Scene(); bakeScene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), bakeMat));
const bakeCam = new THREE.CubeCamera(0.1, 10, blankCube); bakeScene.add(bakeCam);

// ---------- planets: each on its own tilted orbit round the star (the game's table, unchanged) ----------
const BODIES = [
  { key: 'technova', name: 'Technova', num: 'I', what: 'Engineering', type: 0, R: 650, scale: [1.16, 0.93, 0.95], g: 0.62, moon: true, orbit: 40000, inc: 0.07, node: 0.4, period: 3600, ang: 1.25, tilt: 0.12, atmo: [0.50, 0.56, 0.68], atmoK: 0.25, rs: 1.03, bump: 0.035, clouds: { cov: 0.68, scale: 2.0 }, seed: 2.1, day: 1200, shine: [0.18, 0.16, 0.15] },
  { key: 'ekatva', name: 'Ekatva', num: 'II', what: 'Culture', type: 1, R: 1350, scale: [1, 0.95, 1], g: 1.08, orbit: 60000, inc: -0.13, node: 2.1, period: 4800, ang: 1.45, tilt: 0.36, atmo: [0.80, 0.56, 0.36], atmoK: 0.45, rs: 1.08, bump: 0.02, clouds: { cov: 0.55, scale: 3.4 }, seed: 5.3, day: 1800, shine: [0.4, 0.26, 0.14] },
  { key: 'arena', name: 'The Arena', num: 'III', what: 'Sport', type: 2, R: 1000, scale: [1.05, 0.86, 1.05], g: 0.94, orbit: 80000, inc: 0.2, node: 4.0, period: 6000, ang: 1.78, tilt: 0.18, atmo: [0.95, 0.80, 0.58], atmoK: 0.35, rs: 1.06, bump: 0.02, clouds: { cov: 0.60, scale: 6.0 }, seed: 8.7, day: 2400, aurora: true, shine: [0.22, 0.4, 0.14] },
  { key: 'cosmos', name: 'Cosmos', num: 'IV', what: 'Astronomy', type: 3, R: 460, scale: [1, 1, 1], g: 0.24, ring: [1.55, 2.7], orbit: 100000, inc: -0.3, node: 5.4, period: 7200, ang: 1.2, tilt: 0.5, atmo: [0.55, 0.70, 0.95], atmoK: 0.22, rs: 1.025, bump: 0.04, clouds: null, seed: 11.9, day: 1500, shine: [0.5, 0.55, 0.62] },
];
const clock = { value: 0 };
const orbitPoint = (b, a, out = new THREE.Vector3()) => out.set(Math.cos(a) * b.orbit, 0, Math.sin(a) * b.orbit).applyAxisAngle(new THREE.Vector3(Math.cos(b.node), 0, Math.sin(b.node)), b.inc);
const orbitLines = new THREE.Group(); scene.add(orbitLines);
for (const b of BODIES) {
  b.spin = 2 * Math.PI / b.day - 2 * Math.PI / b.period; // the spin runs against the orbit, so the solar day is set by both
  b.pos = orbitPoint(b, b.ang);
  const grp = new THREE.Group(); grp.position.copy(b.pos); grp.rotation.z = b.tilt; grp.scale.set(...b.scale); scene.add(grp); b.group = grp;
  b.Rmax = b.R * Math.max(...b.scale);
  const common = { uSun: { value: SUN }, uTime: clock };
  b.near = { value: 0 };
  b.maps = bakeTargets(GFX.t.planetCube, !!b.clouds);
  b.bake = { type: b.type, seed: b.seed, bump: b.bump, cloud: b.clouds ? [b.clouds.scale, b.seed + 3] : null };
  const [sw, sh] = GFX.t.planetSeg;
  const surf = new THREE.Mesh(new THREE.SphereGeometry(b.R, sw, sh), planetMaterial(b.maps, { ...common, uSeed: { value: b.seed }, uAtmo: { value: new THREE.Color(...b.atmo) }, uAtmoK: { value: b.atmoK }, uNear: b.near,
    uCloud: { value: new THREE.Vector3(b.clouds ? b.clouds.cov : -1, b.clouds ? b.clouds.scale : 1, b.seed + 3) } }));
  grp.add(surf); b.surf = surf;
  if (b.clouds) grp.add(new THREE.Mesh(new THREE.SphereGeometry(b.R * 1.012, Math.round(sw * 0.66), Math.round(sh * 0.7)), new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
    uniforms: { ...common, uCov: { value: b.clouds.cov }, uC: { value: b.maps.C.texture } },
  })));
  if (b.aurora) grp.add(new THREE.Mesh(new THREE.SphereGeometry(b.R * 1.035, 128, 90), new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT, fragmentShader: AURORA_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...common, uCenter: { value: b.pos } },
  })));
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(b.R * b.rs, 96, 64), new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT, fragmentShader: ATMO_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSun: { value: SUN }, uCenter: { value: b.pos }, uAtmo: { value: new THREE.Color(...b.atmo) }, uR: { value: b.R }, uRs: { value: b.R * b.rs }, uK: { value: b.atmoK * 2.0 }, uInvM: { value: new THREE.Matrix4() } },
  }));
  atmo.rotation.z = b.tilt; atmo.scale.set(...b.scale); scene.add(atmo); b.atmo = atmo;
  if (b.ring) { // the ring lies in the planet's equator
    const rg = new THREE.Mesh(new THREE.RingGeometry(b.R * b.ring[0], b.R * b.ring[1], 256, 4), new THREE.ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uSun: { value: SUN }, uCenter: { value: b.pos }, uR: { value: b.R }, uIn: { value: b.R * b.ring[0] }, uOut: { value: b.R * b.ring[1] }, uN: { value: new THREE.Vector3() } } }));
    rg.rotation.set(Math.PI / 2, 0, b.tilt, 'ZYX'); scene.add(rg); b.ringMesh = rg; rg.material.uniforms.uN.value.set(0, 0, 1).applyQuaternion(rg.quaternion);
  }
  if (b.moon) {
    const mg = new THREE.Group(); scene.add(mg); b.moonGroup = mg; mg.rotation.z = 0.25;
    const moon = { maps: bakeTargets(256, false), bake: { type: 4, seed: 17.3, bump: 0.05, cloud: null } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(95, 64, 48), planetMaterial(moon.maps, { uSun: { value: SUN }, uTime: clock, uSeed: { value: 17.3 }, uAtmo: { value: new THREE.Color(0, 0, 0) }, uAtmoK: { value: 0 }, uNear: { value: 0 }, uCloud: { value: new THREE.Vector3(-1, 1, 0) } }));
    m.scale.set(1.35, 0.85, 0.9); m.position.set(b.R * 4.2, 0, 0); mg.add(m); moon.surf = m; b.moon = moon;
  }
  const pts = []; for (let i = 0; i <= 512; i++) pts.push(orbitPoint(b, (i / 512) * Math.PI * 2));
  orbitLines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe8e6e1, transparent: true, opacity: 0.07, depthWrite: false })));
}
function showBody(b, on) { b.group.visible = on; b.atmo.visible = on; if (b.ringMesh) b.ringMesh.visible = on; if (b.moonGroup) b.moonGroup.visible = on; }
function updateOrbits(dt) {
  for (const b of BODIES) {
    b.ang += (2 * Math.PI / b.period) * dt;
    orbitPoint(b, b.ang, b.pos);
    b.group.position.copy(b.pos); b.group.rotation.y += b.spin * dt;
    b.atmo.position.copy(b.pos); b.atmo.updateMatrixWorld(true); b.atmo.material.uniforms.uInvM.value.copy(b.atmo.matrixWorld).invert();
    if (b.ringMesh) b.ringMesh.position.copy(b.pos);
    if (b.moonGroup) { b.moonGroup.position.copy(b.pos); b.moonGroup.rotation.y += dt * 0.03; b.moonGroup.updateMatrixWorld(true); b.moon.surf.material.uniforms.uNM.value.getNormalMatrix(b.moon.surf.matrixWorld); }
    b.group.updateMatrixWorld(true); b.surf.material.uniforms.uNM.value.getNormalMatrix(b.surf.matrixWorld);
  }
}
updateOrbits(0);

// ---------- Mission Control, with the vessel at its berth ----------
const STATION = { key: 'station', name: 'Mission Control', num: '', what: 'Base', R: 40, pos: new THREE.Vector3(5000, 18000, 125000) };
const STAR = { key: 'star', name: 'The Star', num: '', what: 'You', R: STAR_R, Rmax: STAR_R, pos: new THREE.Vector3(), star: true };
const WORLD_UP = new THREE.Vector3(0, 1, 0);
let vesselMesh = null;
function buildMissionControl() {
  STATION.group = buildStation(); STATION.group.position.copy(STATION.pos); scene.add(STATION.group);
  const port = STATION.group.userData.ports[0];
  const berth = STATION.pos.clone().add(port.pos);
  const pos = berth.clone().addScaledVector(port.dir, VESSEL.dock);
  vesselMesh = VESSEL.build(); vesselMesh.position.copy(pos);
  vesselMesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, berth, WORLD_UP)); scene.add(vesselMesh);
}

// ---------- light: the sun, and a simple space environment for the station's reflections ----------
const toSunAtStation = SUN.clone().sub(STATION.pos).normalize();
const sunLight = new THREE.DirectionalLight(0xfff2e2, 2.1);
sunLight.castShadow = GFX.t.shadows;
sunLight.shadow.mapSize.set(GFX.t.shadowMap, GFX.t.shadowMap);
sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.02;
{ // the shadow box sits round the station: nothing else in the teaser casts a shadow
  const S = 70, sc = sunLight.shadow.camera; sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 1; sc.far = S * 6; sc.updateProjectionMatrix();
  sunLight.position.copy(STATION.pos).addScaledVector(toSunAtStation, S * 3); sunLight.target.position.copy(STATION.pos);
}
scene.add(sunLight, sunLight.target);
scene.add(new THREE.AmbientLight(0x3a4050, 0.12));
{
  const pmrem = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.MeshBasicMaterial({ color: 0x050608, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3.5, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(10, 9, 7.5) })); sun.position.copy(toSunAtStation).multiplyScalar(60); s.add(sun);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.5, 0.4) })); halo.position.copy(toSunAtStation).multiplyScalar(80); s.add(halo);
  scene.environment = pmrem.fromScene(s, 0.02).texture; pmrem.dispose();
}

// ---------- what each destination says: the game's own inspect text ----------
const INFO = {
  station: ['Base', 'The base. A habitat wheel, three large ports and the vessel’s berth, solar arrays and radiators.'],
  technova: ['I · Engineering', 'Gravity 0.62 g. Sunrise to sunrise takes 20 minutes, a year an hour. Its orbit is tilted 4°. Oval: stretched by its moon. Engineering, software and projects. Basalt plateaus, iron flats, ore veins and terraced canyons under thin air and hard light.'],
  ekatva: ['II · Culture', 'Gravity 1.08 g. Sunrise to sunrise takes 30 minutes, a year 80. Orbit tilted 7° the other way. The largest world. History, heritage, forts, books, cinema, music, philosophy and mythology. Russet forest, gold grass, a sandstone belt and silt seas under amber air.'],
  arena: ['III · Sport', 'Gravity 0.94 g. Sunrise to sunrise takes 40 minutes, with long golden evenings, a year 100. Orbit tilted 11°. Flattened at the poles. Cricket and sport. Grassland, flower plains, salt flats and mineral lakes. Floodlit grounds and auroras on the night side.'],
  cosmos: ['IV · Astronomy', 'Gravity 0.24 g. Sunrise to sunrise takes 25 minutes, a year two hours. The steepest orbit, tilted 17°. The smallest world, with an ice ring. Astronomy and space science. Ice plains, fractures, crater basins and bare rock under thin, clear air.'],
  star: ['The centre of the system · You', 'The centre of the system, and it stands for you: everything else turns round it. A yellow-white star with boiling granules, dark spots, loops of glowing gas at the edge and a streaming corona. Too hot to land.'],
};
const ORDER = ['station', 'technova', 'ekatva', 'arena', 'cosmos', 'star'];
const byKey = (k) => (k === 'station' ? STATION : k === 'star' ? STAR : BODIES.find((b) => b.key === k));

// ---------- the camera: a short cinematic move to a destination, then a slow orbit round it ----------
const view = { key: null, yaw: 0, pitch: 0.22, zoom: 1, auto: true, idle: 0, travel: null, offX: 0, offY: 0, fit: 1 };
const _c = new THREE.Vector3(), _l = new THREE.Vector3(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
// framing: where the camera orbits, how far out, and the point it looks at
function frame(key, outPos, outLook) {
  const b = byKey(key); const c = _c.copy(b.pos);
  let d, minD, maxD;
  if (key === 'station') { d = 125; minD = 30; maxD = 420; }
  else if (key === 'star') { d = STAR_R * 3.2; minD = STAR_R * 1.7; maxD = d * 3; }
  else { d = b.Rmax * 2.7; minD = b.Rmax * 1.15; maxD = d * 3; }
  const fit = key === 'station' ? Math.min(view.fit, 1.5) : view.fit;
  const dist = clamp(d * fit * view.zoom, minD, Math.max(maxD, d * fit));
  outPos.set(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch)).multiplyScalar(dist).add(c);
  outLook.copy(c);
  if (key === 'station') outLook.addScaledVector(toSunAtStation, 60); // lean the frame toward the star, so the system shows beyond the station
  return { d, minD, maxD };
}
// the angle each destination is first seen from: the lit side, a little round from the sun (as the game's inspect view)
function startAngles(key) {
  const b = byKey(key);
  if (key === 'star') { const a = STATION.pos.clone().normalize(); return [Math.atan2(a.x, a.z) + 0.6, 0.22]; }
  const s = SUN.clone().sub(b.pos).normalize();
  if (key === 'station') { // from behind and to the side, the star beyond; on a tall screen from above, the star over the station
    const tall = innerWidth / innerHeight < 0.9;
    return [Math.atan2(-s.x, -s.z) + (tall ? 0.25 : 0.65), tall ? 0.5 : 0.22];
  }
  return [Math.atan2(s.x, s.z) + 0.75, 0.22];
}
function goTo(key, instant = false) {
  if (!INFO[key]) key = 'station';
  const same = key === view.key && !view.travel;
  view.key = key; [view.yaw, view.pitch] = startAngles(key); view.zoom = 1; view.auto = true; view.idle = 0;
  if (!instant && !same) {
    const P0 = camera.position.clone();
    view.travel = { P0, q0: camera.quaternion.clone(), t: 0, T: 0, fov0: camera.fov };
    frame(key, _p, _l); const D = P0.distanceTo(_p);
    view.travel.T = D < 500 ? 1.6 : 3.4 + Math.min(1.4, D / 90000);
  } else if (same) { view.travel = { P0: camera.position.clone(), q0: camera.quaternion.clone(), t: 0, T: 1.6, fov0: camera.fov }; }
  else view.travel = null;
  if (byKey(key).group && !byKey(key).group.visible && BAKE.queue) BAKE.prefer = byKey(key);
  showInfo(key);
  try { const u = new URL(location.href); u.searchParams.set('body', key); history.replaceState(null, '', u); } catch (e) { /* sandboxed */ }
}
const _ctrl = new THREE.Vector3(), _mid = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
function updateCamera(dt, realDt) {
  if (view.auto) view.yaw += dt * (view.key === 'station' ? 0.035 : 0.05);
  else if ((view.idle += dt) > 6 && !drag.on) view.auto = true; // after a while untouched the slow orbit resumes
  frame(view.key, _p, _l);
  const tr = view.travel;
  if (!tr) {
    camera.position.copy(_p); camera.quaternion.setFromRotationMatrix(_m.lookAt(_p, _l, WORLD_UP));
    if (camera.fov !== 58) { camera.fov = 58; camera.updateProjectionMatrix(); }
    return;
  }
  tr.t += realDt; const u = Math.min(1, tr.t / tr.T); // the move keeps real time even when frames are slow
  // the path: a gentle arc, lifted off the plane and kept clear of the star
  const pu = smoother(clamp((u - 0.1) / 0.9, 0, 1));
  _mid.copy(tr.P0).add(_p).multiplyScalar(0.5); const D = tr.P0.distanceTo(_p);
  if (_mid.length() < 20000 && D > 20000) _mid.setLength(20000);
  _ctrl.copy(_mid).addScaledVector(WORLD_UP, D * 0.12);
  _a.copy(tr.P0).lerp(_ctrl, pu); _b.copy(_ctrl).lerp(_p, pu); camera.position.copy(_a.lerp(_b, pu));
  // the gaze turns to the destination first, then holds it
  const lu = smoother(clamp(u / 0.42, 0, 1));
  _q.setFromRotationMatrix(_m.lookAt(camera.position, _l, WORLD_UP));
  camera.quaternion.slerpQuaternions(tr.q0, _q, lu);
  camera.fov = THREE.MathUtils.lerp(tr.fov0, 58, Math.min(1, u * 3)) + 6 * Math.sin(Math.PI * pu); camera.updateProjectionMatrix();
  if (u >= 1) view.travel = null;
}

// ---------- input: drag to orbit, wheel or pinch to zoom, keys 1–6 ----------
const drag = { on: false, lx: 0, ly: 0 };
const pinch = { ptrs: new Map(), d: 1 };
const pinchDist = () => { const [a, b] = [...pinch.ptrs.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
function zoomBy(k) { // true when the zoom actually changed (at a limit, the page may scroll instead)
  if (view.travel) return false;
  const z = clamp(view.zoom * k, 0.35, 3); const changed = Math.abs(z - view.zoom) > 1e-4; view.zoom = z; return changed;
}
canvas.addEventListener('pointerdown', (e) => {
  pinch.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch.ptrs.size === 2) { pinch.d = pinchDist(); drag.on = false; return; }
  drag.on = true; drag.lx = e.clientX; drag.ly = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (pinch.ptrs.has(e.pointerId)) pinch.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch.ptrs.size === 2) { const d = pinchDist(); zoomBy(pinch.d / Math.max(d, 1)); pinch.d = d; return; }
  if (!drag.on || view.travel) return;
  view.yaw -= (e.clientX - drag.lx) * 0.006; view.pitch = clamp(view.pitch + (e.clientY - drag.ly) * 0.005, -1.35, 1.35);
  view.auto = false; view.idle = 0; drag.lx = e.clientX; drag.ly = e.clientY;
});
const lift = (e) => { pinch.ptrs.delete(e.pointerId); drag.on = false; };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { if (zoomBy(Math.exp(e.deltaY * 0.0012))) { e.preventDefault(); view.idle = 0; } }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const n = /^Digit([1-6])$/.exec(e.code); if (n) goTo(ORDER[+n[1] - 1]);
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); const i = ORDER.indexOf(view.key); goTo(ORDER[(i + (e.code === 'ArrowRight' ? 1 : -1) + ORDER.length) % ORDER.length]); }
  if (e.code === 'KeyP' && !e.repeat) GFX.cycle();
});

// ---------- HUD ----------
const $ = (id) => document.getElementById(id);
const destBtns = [...document.querySelectorAll('.dest button')];
destBtns.forEach((el) => el.addEventListener('click', () => { goTo(el.dataset.key); }));
function showInfo(key) {
  const b = byKey(key);
  $('c-sub').textContent = INFO[key][0]; $('c-title').textContent = b.name; $('c-text').textContent = INFO[key][1];
  destBtns.forEach((el) => el.setAttribute('aria-checked', String(el.dataset.key === key)));
  layout();
}
// keep the destination clear of the card: shift the picture into the free space, and back off on narrow screens
function layout() {
  const W = innerWidth, H = innerHeight, r = $('card').getBoundingClientRect();
  let offX = 0, offY = 0, availW = W, availH = H;
  if (r.width < W * 0.9) { availW = W - r.right; offX = -Math.min(r.right * 0.5, W * 0.22); }
  else { availH = r.top + 40; offY = Math.min((H - availH) / 2, H * 0.3); }
  camera.setViewOffset(W, H, offX, offY, W, H);
  const want = Math.min(H / 3, 0.42 * availW, 0.42 * availH); // the game frames a world at a third of the screen's height
  view.fit = clamp((H / 3) / Math.max(want, 1), 1, 2.4);
}

// ---------- the planets' maps are rendered a few faces per frame, the destination you picked first ----------
const BAKE = { queue: null, prefer: null, done: 0, total: 0 };
async function bakeAll() {
  bakeCam.coordinateSystem = renderer.coordinateSystem; bakeCam.updateCoordinateSystem(); bakeCam.updateMatrixWorld(true);
  const jobsOf = (b) => {
    const list = [b, ...(b.moon && b.moon.maps ? [b.moon] : [])], jobs = [];
    for (const x of list) for (const [k, out] of [['A', 0], ['B', 1], ['E', 2], ['C', 3]]) if (x.maps[k]) jobs.push([x, x.maps[k], out]);
    return jobs;
  };
  BAKE.queue = [...BODIES];
  const first = byKey(view.key); if (BAKE.queue.includes(first)) BAKE.queue.unshift(...BAKE.queue.splice(BAKE.queue.indexOf(first), 1));
  BAKE.total = BODIES.reduce((n, b) => n + jobsOf(b).length * 6, 0);
  const loadEl = $('loading'); loadEl.hidden = false;
  let faces = 0;
  while (BAKE.queue.length) {
    let b = BAKE.queue[0];
    if (BAKE.prefer && BAKE.queue.includes(BAKE.prefer)) b = BAKE.prefer; BAKE.prefer = null;
    BAKE.queue.splice(BAKE.queue.indexOf(b), 1);
    for (const [x, rt, out] of jobsOf(b)) {
      const u = bakeMat.uniforms; u.uType.value = x.bake.type; u.uSeed.value = x.bake.seed; u.uBump.value = x.bake.bump; u.uOut.value = out; u.uTexel.value = 2 / rt.width;
      if (x.bake.cloud) { u.uCScale.value = x.bake.cloud[0]; u.uCSeed.value = x.bake.cloud[1]; }
      for (let f = 0; f < 6; f++) {
        const prevTM = renderer.toneMapping, prevRT = renderer.getRenderTarget();
        renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt, f); renderer.render(bakeScene, bakeCam.children[f]);
        renderer.setRenderTarget(prevRT); renderer.toneMapping = prevTM;
        BAKE.done++; loadEl.textContent = `Preparing the worlds · ${Math.round(BAKE.done / BAKE.total * 100)}%`;
        if (++faces % 2 === 0) await new Promise((r) => requestAnimationFrame(() => r()));
      }
    }
    showBody(b, true);
  }
  BAKE.queue = null; loadEl.hidden = true; document.body.classList.add('baked');
}

// ---------- graphics levels and adaptive resolution ----------
function resize() {
  renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight);
  const k = pixelRatio * GFX.t.bloomScale; bloom.setSize(Math.max(64, Math.round(innerWidth * k)), Math.max(64, Math.round(innerHeight * k)));
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); layout();
}
addEventListener('resize', resize);
function applyTier(t) {
  pixelRatio = Math.min(devicePixelRatio, t.prMax);
  bloom.enabled = t.bloom;
  for (const rt of [composer.renderTarget1, composer.renderTarget2]) if (rt.samples !== t.samples) { rt.samples = t.samples; rt.dispose(); }
  sunLight.castShadow = t.shadows; if (sunLight.shadow.mapSize.x !== t.shadowMap) { sunLight.shadow.mapSize.set(t.shadowMap, t.shadowMap); if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; } }
  for (const b of BODIES) { const m = b.surf.material; const want = !!t.detail; if (!!m.defines.DETAIL !== want) { if (want) m.defines.DETAIL = 1; else delete m.defines.DETAIL; m.needsUpdate = true; } }
  resize(); perf.slow = perf.fast = 0; perf.cool = 4;
}
const gfxBtn = $('btn-gfx');
function updateGfxLabel() { gfxBtn.textContent = `Graphics: ${GFX.label()}`; }
GFX.onChange((t) => { applyTier(t); updateGfxLabel(); });
gfxBtn.addEventListener('click', () => { GFX.cycle(); gfxBtn.blur(); });
// frame-time watch: lower the resolution when frames run long, raise it again when there is headroom;
// in Auto, drop a whole level if even the lowest resolution of this one is too slow
const perf = { ema: 16, best: 16, t: 0, slow: 0, fast: 0, cool: 3 };
function watchFrames(raw, dt) {
  if (raw > 250 || BAKE.queue) return; // a hitch, a resumed tab, or the bake says nothing about steady speed
  perf.ema = perf.ema * 0.92 + raw * 0.08; perf.best = Math.min(perf.best * 1.0005 + 0.0005, perf.ema);
  perf.t += dt; perf.cool -= dt;
  if (perf.t < 1.2 || Q.has('shot')) return;
  perf.t = 0;
  const t = GFX.t, budget = 1000 / 55; // aim to hold at least ~55 fps
  if (perf.ema > budget) { perf.slow++; perf.fast = 0; } else if (perf.ema < Math.max(perf.best * 1.15, 9)) { perf.fast++; perf.slow = 0; } else { perf.slow = perf.fast = 0; }
  const cap = Math.min(devicePixelRatio, t.prMax);
  if (perf.slow >= 2) {
    perf.slow = 0; perf.cool = 8;
    if (pixelRatio > t.prMin + 0.01) { pixelRatio = Math.max(t.prMin, pixelRatio * (perf.ema > budget * 1.5 ? 0.8 : 0.9)); resize(); }
    else GFX.stepDown();
  } else if (perf.fast >= 4 && perf.cool <= 0 && pixelRatio < cap - 0.01) {
    perf.fast = 0; pixelRatio = Math.min(cap, pixelRatio + 0.1); resize();
  }
}

// ---------- the loop: paused while the tab is hidden or the frame is scrolled out of view ----------
let inView = true, rafId = 0, lastT = 0, ready = false;
const running = () => ready && !document.hidden && inView;
function wake() { if (running() && !rafId) { lastT = performance.now(); rafId = requestAnimationFrame(tick); } }
document.addEventListener('visibilitychange', wake);
if ('IntersectionObserver' in window) new IntersectionObserver((es) => { inView = es[es.length - 1].isIntersecting; wake(); }).observe(document.documentElement);
addEventListener('message', (e) => { // the host page may also say when the frame is out of sight
  if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return;
  if (e.data.viyat === 'pause') { inView = false; } else if (e.data.viyat === 'resume') { inView = true; wake(); }
});
const _near = new THREE.Vector3();
function tick(now) {
  if (!running()) { rafId = 0; return; }
  rafId = requestAnimationFrame(tick);
  const raw = now - lastT; lastT = now;
  const dt = clamp(raw / 1000, 0.001, 0.05);
  watchFrames(raw, dt);
  clock.value += dt; starTime.value += dt;
  updateOrbits(dt); starGroup.rotation.y += dt * 0.004;
  STATION.group.userData.wheel.rotation.z += dt * 0.06;
  blinkLights(STATION.group, clock.value); blinkLights(vesselMesh, clock.value);
  updateCamera(dt, clamp(raw / 1000, 0.001, 0.12));
  sky.position.copy(camera.position);
  adaptToStar(camera.position);
  const h = innerHeight, tanF = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  for (const b of BODIES) b.near.value = (b.R / camera.position.distanceTo(b.pos)) / tanF * (h / 2) > 260 ? 1 : 0; // fine grain up close
  renderer.shadowMap.autoUpdate = sunLight.castShadow && camera.position.distanceTo(STATION.pos) < 2500; // the station's shadows only matter near it
  composer.render(dt);
}

// ---------- start ----------
const startKey = INFO[Q.get('body')] ? Q.get('body') : 'station';
for (const b of BODIES) showBody(b, false);
resize(); updateGfxLabel();
(async () => {
  // the station's name plate is drawn with the HUD font, so give it a moment to arrive
  try { await Promise.race([document.fonts.load('500 84px "JetBrains Mono"'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* fall back */ }
  buildMissionControl();
  goTo(startKey, true);
  ready = true; wake();
  bakeAll();
})();
if (Q.has('shot')) window.__teaser = { goTo, view, get info() { const r = renderer.info.render; return { calls: r.calls, tris: r.triangles, pr: pixelRatio, tier: GFX.key, baking: !!BAKE.queue, done: BAKE.done, total: BAKE.total }; } };
