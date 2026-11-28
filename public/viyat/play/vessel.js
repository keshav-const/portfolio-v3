// The docked vessel at Mission Control (design A · Survey only), from the full game's vessels.js. Static: no thrusters.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, makeMaterials, Builder, engine, label } from './parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function windowsRing(B, r, z, angles, w = 0.08, h = 0.055) {
  for (const a of angles) {
    B.add(new RoundedBoxGeometry(w, h, 0.03, 2, 0.012), MAT.glass, Math.sin(a) * r, Math.cos(a) * r, z, 0, 0, -a);
    B.add(new THREE.BoxGeometry(w + 0.025, h + 0.025, 0.02), MAT.darkAlu, Math.sin(a) * (r - 0.006), Math.cos(a) * (r - 0.006), z, 0, 0, -a);
  }
}
function handrail(B, r, a, z0, z1) {
  const p = (z) => V(Math.sin(a) * (r + 0.04), Math.cos(a) * (r + 0.04), z);
  B.beam(p(z0), p(z1), 0.006, MAT.alu);
  for (const z of [z0, (z0 + z1) / 2, z1]) B.beam(V(Math.sin(a) * r, Math.cos(a) * r, z), p(z), 0.005, MAT.alu);
}
function solarWing(B, side, x0, z, span, chord, panels = 3) {
  B.beam(V(side * 0.3, 0, z), V(side * x0, 0, z), 0.018, MAT.alu);
  B.add(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 16), MAT.darkAlu, side * x0, 0, z, 0, 0, Math.PI / 2);
  const pw = span / panels;
  for (let i = 0; i < panels; i++) {
    const cx = side * (x0 + 0.06 + pw * (i + 0.5));
    B.panel(pw - 0.03, chord, MAT.solar, MAT.alu, cx, 0.006, z);
    B.add(new THREE.BoxGeometry(pw - 0.03, 0.004, chord), MAT.solarBack, cx, -0.004, z);
  }
  B.beam(V(side * x0, 0, z), V(side * (x0 + span + 0.06), 0, z), 0.008, MAT.alu);
  return side * (x0 + span + 0.08);
}
function radiator(B, y0, h, z0, len, side = 1) {
  B.add(new THREE.BoxGeometry(0.02, h, len), MAT.rad, 0, side * (y0 + h / 2), z0);
  for (const dz of [-len / 2, len / 2]) B.add(new THREE.BoxGeometry(0.03, h, 0.025), MAT.alu, 0, side * (y0 + h / 2), z0 + dz);
  B.add(new THREE.BoxGeometry(0.03, 0.025, len), MAT.alu, 0, side * (y0 + h), z0);
  B.beam(V(0, side * 0.28, z0 - len * 0.3), V(0, side * y0, z0 - len * 0.3), 0.012, MAT.alu);
  B.beam(V(0, side * 0.28, z0 + len * 0.3), V(0, side * y0, z0 + len * 0.3), 0.012, MAT.alu);
}
function dish(B, x, y, z, r, ry = 0, rx = -0.6) {
  const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(r * t, r * 0.35 * t * t)); }
  const g = new THREE.LatheGeometry(prof, 40); g.rotateX(Math.PI / 2);
  const mat = MAT.white.clone(); mat.side = THREE.DoubleSide;
  B.add(g, mat, x, y, z, rx, ry, 0);
  const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), V(1, 1, 1));
  const f = V(0, 0, r * 0.75).applyMatrix4(m);
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; B.beam(V(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, r * 0.3).applyMatrix4(m), f, 0.005, MAT.alu); }
  const horn = new THREE.ConeGeometry(0.03, 0.06, 12); horn.rotateX(-Math.PI / 2);
  B.addM(horn, MAT.darkAlu, new THREE.Matrix4().compose(f, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), V(1, 1, 1)));
}
function decal(B, text, x, y, z, ry, w = 0.32) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), label(text)); m.position.set(x, y, z); m.rotation.y = ry; B.group.add(m);
}

// ---------- A · Survey: the general arrangement on the canvas, built properly ----------
function survey() {
  makeMaterials(); const B = new Builder();
  B.add(new THREE.TorusGeometry(0.13, 0.018, 10, 40), MAT.alu, 0, 0, -1.92);
  B.add(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 32), MAT.darkAlu, 0, 0, -1.87, Math.PI / 2);
  B.add(new THREE.ConeGeometry(0.03, 0.08, 12), MAT.alu, 0, 0, -1.99, -Math.PI / 2);
  // crew cabin (profile runs aft to nose so normals face out)
  B.lathe([[0.0, 0.97], [0.28, 0.97], [0.335, 1.0], [0.345, 1.05], [0.345, 1.5], [0.335, 1.6], [0.31, 1.7], [0.27, 1.77], [0.2, 1.83], [0.15, 1.86], [0.0, 1.86]], MAT.hull, 48);
  windowsRing(B, 0.322, -1.63, [-0.5, -0.17, 0.17, 0.5]);
  windowsRing(B, 0.345, -1.3, [Math.PI / 2, -Math.PI / 2], 0.06, 0.06);
  handrail(B, 0.345, 2.2, -1.48, -1.08); handrail(B, 0.345, -2.2, -1.48, -1.08);
  for (const a of [0.785, 2.356, -0.785, -2.356]) B.rcs(Math.sin(a) * 0.345, Math.cos(a) * 0.345, -1.1, -a);
  decal(B, 'K.№ 01', 0.352, 0.02, -1.25, Math.PI / 2);
  // service node in gold foil, with flanges
  B.add(new THREE.CylinderGeometry(0.3, 0.3, 0.36, 8), MAT.gold, 0, 0, -0.78, Math.PI / 2, 0, Math.PI / 8);
  for (const z of [-0.96, -0.6]) B.add(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 40), MAT.alu, 0, 0, z, Math.PI / 2);
  // truss and tanks
  B.truss(-0.6, 1.3, 0.31, 5, 0.014, MAT.alu);
  for (const z of [-0.12, 0.78]) {
    B.add(new THREE.SphereGeometry(0.3, 40, 24), MAT.white, 0, 0, z);
    B.add(new THREE.TorusGeometry(0.301, 0.008, 6, 48), MAT.darkAlu, 0, 0, z);
    for (const a of [0.785, 2.356, -0.785, -2.356]) B.beam(V(Math.sin(a) * 0.29, Math.cos(a) * 0.29, z), V(Math.sign(Math.sin(a)) * 0.31, Math.sign(Math.cos(a)) * 0.31, z), 0.008, MAT.alu);
  }
  B.beam(V(0.05, 0.3, -0.12), V(0.05, 0.3, 0.78), 0.012, MAT.silver);
  radiator(B, 0.42, 0.62, 0.35, 1.0, 1); radiator(B, 0.42, 0.62, 0.35, 1.0, -1);
  const tipR = solarWing(B, 1, 0.55, 0.35, 1.7, 0.62), tipL = solarWing(B, -1, 0.55, 0.35, 1.7, 0.62);
  B.beam(V(0.0, 0.3, -0.75), V(0.32, 0.62, -0.7), 0.012, MAT.alu);
  dish(B, 0.36, 0.68, -0.68, 0.22, 0.6, -0.5);
  // thrust structure and engine
  B.lathe([[0.0, -1.58], [0.22, -1.56], [0.33, -1.42], [0.33, -1.34], [0.31, -1.3]], MAT.gold, 32);
  B.add(new THREE.TorusGeometry(0.11, 0.02, 8, 32), MAT.darkAlu, 0, 0, 1.58);
  engine(B, 1.6, 0.08, 0.34, 0.62);
  B.light(MAT.beacon, 0, 0.37, -1.2, 0.03, 'beacon');
  B.light(MAT.strobe, tipR, 0.02, 0.35, 0.02, 'strobe', 0); B.light(MAT.strobe, tipL, 0.02, 0.35, 0.02, 'strobe', 0.55);
  const g = B.build(); g.userData.length = 4.2; return g;
}

export const VESSEL = { name: 'A · Survey', build: survey, dock: 1.97 };
