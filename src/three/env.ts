import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';

const cache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();

/** A hand-built studio light box, pre-filtered once: big white softbox, acid + ember strip lights. */
export function studioEnv(gl: THREE.WebGLRenderer) {
  const hit = cache.get(gl);
  if (hit) return hit;
  const pmrem = new THREE.PMREMGenerator(gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040405');
  const plane = new THREE.PlaneGeometry(1, 1);
  const panel = (color: string, k: number, pos: [number, number, number], scale: [number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
    const m = new THREE.Mesh(plane, mat);
    m.position.set(...pos);
    m.scale.set(scale[0], scale[1], 1);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel('#ffffff', 4.2, [0, 7, 0.5], [9, 5]);
  panel('#ffffff', 1.2, [0, 1.2, 8], [7, 2.2]);
  panel('#d4ff3a', 3.2, [-7, 0.5, 1.5], [1.1, 9]);
  panel('#ff4d2d', 3.2, [7, -0.5, -1.5], [1.1, 9]);
  panel('#b9d6ff', 1.6, [0, 2.5, -8], [7, 1.6]);
  panel('#ffffff', 0.5, [0, -7, 0], [14, 6]);
  for (let i = 0; i < 6; i++) panel('#ffffff', 2.2, [Math.cos(i) * 6, 4.5, Math.sin(i) * 6], [0.4, 2]);
  const tex = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  cache.set(gl, tex);
  return tex;
}

export function useStudioEnv() {
  const gl = useThree((s) => s.gl);
  return useMemo(() => studioEnv(gl), [gl]);
}
