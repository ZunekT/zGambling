import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const memo = new Map<string, THREE.BufferGeometry>();
const once = <T extends THREE.BufferGeometry>(k: string, f: () => T): T => (memo.get(k) as T) ?? (memo.set(k, f()), memo.get(k) as T);

/** Condensed "Z" mark, extruded with a soft bevel. */
export const zGeometry = () =>
  once('z', () => {
    const s = new THREE.Shape();
    const P: [number, number][] = [
      [-0.62, 0.82], [0.64, 0.82], [0.64, 0.56], [-0.16, -0.56], [0.66, -0.56],
      [0.66, -0.82], [-0.66, -0.82], [-0.66, -0.56], [0.14, 0.56], [-0.62, 0.56],
    ];
    s.moveTo(...P[0]);
    P.slice(1).forEach((p) => s.lineTo(...p));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.045, bevelSegments: 6, curveSegments: 1 });
    g.center();
    g.computeVertexNormals();
    return g;
  });

export const coinGeometry = () => once('coin', () => new THREE.CylinderGeometry(1, 1, 0.13, 72, 1));
export const chipGeometry = () => once('chip', () => new THREE.CylinderGeometry(1, 1, 0.2, 48, 1));

/** Rounded die with each face mapped to its cell of a 3×2 atlas (opposite faces sum to 7). */
export const diceGeometry = () =>
  once('dice', () => {
    const g = new RoundedBoxGeometry(1, 1, 1, 4, 0.12);
    const faceValue = [3, 4, 1, 6, 2, 5]; // +x -x +y -y +z -z
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const index = g.getIndex();
    const done = new Set<number>();
    g.groups.forEach((grp) => {
      const v = faceValue[grp.materialIndex ?? 0];
      const col = (v - 1) % 3;
      const row = Math.floor((v - 1) / 3);
      for (let k = grp.start; k < grp.start + grp.count; k++) {
        const vi = index ? index.getX(k) : k;
        if (done.has(vi)) continue;
        done.add(vi);
        const u = uv.getX(vi), w = uv.getY(vi);
        uv.setXY(vi, (col + u) / 3, 1 - (row + 1 - w) / 2);
      }
    });
    uv.needsUpdate = true;
    g.clearGroups();
    return g;
  });

/** Brilliant-cut gem silhouette. */
export const gemGeometry = () =>
  once('gem', () => {
    const pts = [
      new THREE.Vector2(0, -1.05), new THREE.Vector2(0.95, 0.1), new THREE.Vector2(0.98, 0.2),
      new THREE.Vector2(0.62, 0.55), new THREE.Vector2(0, 0.58),
    ];
    const g = new THREE.LatheGeometry(pts, 10);
    g.computeVertexNormals();
    return g;
  });

export const cardGeometry = () => once('card', () => new THREE.BoxGeometry(0.72, 1, 0.012));

export const rocketBody = () =>
  once('rocket', () => {
    const pts = [
      [0, -1.1], [0.3, -1.08], [0.42, -0.7], [0.46, -0.1], [0.42, 0.45], [0.32, 0.85], [0.17, 1.15], [0, 1.3],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(pts, 48);
    g.computeVertexNormals();
    return g;
  });

export const finGeometry = () =>
  once('fin', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.55, -0.45);
    s.lineTo(0.5, -0.75);
    s.lineTo(0, -0.45);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
    g.translate(0, 0, -0.025);
    return g;
  });
