import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { coinGeometry } from './geometries';
import { coinMaterials } from './models';
import { useStudioEnv } from './env';
import { reducedMotion } from './state';

import { fx } from './fxBus';
export { fx };

const MAX = 220;

function CoinBurst() {
  const { camera, size, invalidate, scene } = useThree();
  const env = useStudioEnv();
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const mats = useMemo(() => coinMaterials('gold', 'Z', 'Z'), []);
  const P = useMemo(
    () => ({
      alive: new Uint8Array(MAX),
      pos: new Float32Array(MAX * 3),
      vel: new Float32Array(MAX * 3),
      rot: new Float32Array(MAX * 3),
      av: new Float32Array(MAX * 3),
      life: new Float32Array(MAX),
      ttl: new Float32Array(MAX),
      delay: new Float32Array(MAX),
      scale: new Float32Array(MAX),
    }),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    scene.environment = env;
  }, [env, scene]);
  useLayoutEffect(() => {
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    for (let i = 0; i < MAX; i++) mesh.current.setMatrixAt(i, dummy.matrix);
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  const toWorld = (x: number, y: number) => {
    tmp.set((x / size.width) * 2 - 1, -(y / size.height) * 2 + 1, 0.5).unproject(camera);
    tmp.sub(camera.position).normalize();
    const t = -camera.position.z / tmp.z;
    return camera.position.clone().add(tmp.multiplyScalar(t));
  };
  const slot = () => {
    for (let i = 0; i < MAX; i++) if (!P.alive[i]) return i;
    return Math.floor(Math.random() * MAX);
  };

  useEffect(() => {
    fx.coins = (x, y, n = 24, power = 1) => {
      if (reducedMotion) return;
      const o = toWorld(x, y);
      for (let k = 0; k < n; k++) {
        const i = slot();
        P.alive[i] = 1;
        P.pos.set([o.x, o.y, o.z], i * 3);
        const a = Math.random() * Math.PI * 2;
        const sp = (2 + Math.random() * 6) * power;
        P.vel.set([Math.cos(a) * sp * 0.7, (5 + Math.random() * 8) * power, (Math.random() - 0.5) * 5], i * 3);
        P.rot.set([Math.random() * 6, Math.random() * 6, Math.random() * 6], i * 3);
        P.av.set([(Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 10], i * 3);
        P.life[i] = 0;
        P.ttl[i] = 1.6 + Math.random() * 0.8;
        P.delay[i] = k * 0.008;
        P.scale[i] = 0.28 + Math.random() * 0.22;
      }
      invalidate();
    };
    fx.rain = (n = 120) => {
      if (reducedMotion) return;
      for (let k = 0; k < n; k++) {
        const i = slot();
        const o = toWorld(Math.random() * size.width, -40 - Math.random() * 60);
        P.alive[i] = 1;
        P.pos.set([o.x, o.y + Math.random() * 2, (Math.random() - 0.5) * 4], i * 3);
        P.vel.set([(Math.random() - 0.5) * 1.5, -(1 + Math.random() * 4), 0], i * 3);
        P.rot.set([Math.random() * 6, Math.random() * 6, Math.random() * 6], i * 3);
        P.av.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 8], i * 3);
        P.life[i] = 0;
        P.ttl[i] = 3.4 + Math.random();
        P.delay[i] = Math.random() * 1.6;
        P.scale[i] = 0.3 + Math.random() * 0.3;
      }
      invalidate();
    };
    return () => {
      fx.coins = () => {};
      fx.rain = () => {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, size]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.04);
    let any = false;
    for (let i = 0; i < MAX; i++) {
      if (!P.alive[i]) {
        dummy.position.set(0, 0, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(i, dummy.matrix);
        continue;
      }
      any = true;
      if (P.delay[i] > 0) {
        P.delay[i] -= dt;
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const i3 = i * 3;
      P.life[i] += dt;
      P.vel[i3 + 1] -= 24 * dt;
      P.vel[i3] *= 0.995;
      P.pos[i3] += P.vel[i3] * dt;
      P.pos[i3 + 1] += P.vel[i3 + 1] * dt;
      P.pos[i3 + 2] += P.vel[i3 + 2] * dt;
      P.rot[i3] += P.av[i3] * dt;
      P.rot[i3 + 1] += P.av[i3 + 1] * dt;
      P.rot[i3 + 2] += P.av[i3 + 2] * dt;
      const l = P.life[i], ttl = P.ttl[i];
      const s = P.scale[i] * Math.min(1, l / 0.12) * Math.min(1, Math.max(0, (ttl - l) / 0.35));
      if (l > ttl) P.alive[i] = 0;
      dummy.position.set(P.pos[i3], P.pos[i3 + 1], P.pos[i3 + 2]);
      dummy.rotation.set(P.rot[i3], P.rot[i3 + 1], P.rot[i3 + 2]);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (any) invalidate();
  });

  return <instancedMesh ref={mesh} args={[coinGeometry(), mats as unknown as THREE.Material, MAX]} frustumCulled={false} />;
}

export default function FxCanvas() {
  return (
    <Canvas
      frameloop="demand"
      style={{ position: 'fixed', inset: 0, zIndex: 95, pointerEvents: 'none' }}
      dpr={[1, 1.5]}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0, 14], fov: 45 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
      }}
    >
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 6, 5]} intensity={2.4} />
      <CoinBurst />
    </Canvas>
  );
}
