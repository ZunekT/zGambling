import { MeshReflectorMaterial, PerspectiveCamera, Sparkles, View } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ViewLights } from '../ObjectView';
import { coinGeometry } from '../geometries';
import { coinMaterials } from '../models';
import { input } from '../state';

type Props = { flipId: number; result: 'heads' | 'tails'; onDone?: () => void };

function FlipCoin({ flipId, result, onDone }: Props) {
  const g = useRef<THREE.Group>(null!);
  const anim = useRef<{ start: number; from: number; to: number } | null>(null);
  const mats = useMemo(() => {
    const m = coinMaterials('gold', 'Z', '✦');
    return m;
  }, []);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!flipId) return;
    const cur = g.current.rotation.x;
    const base = Math.ceil(cur / (Math.PI * 2)) * Math.PI * 2;
    anim.current = { start: performance.now(), from: cur, to: base + Math.PI * 2 * 6 + (result === 'tails' ? Math.PI : 0) };
  }, [flipId, result]);
  useFrame((s) => {
    const a = anim.current;
    const o = g.current;
    if (a) {
      const t = Math.min(1, (performance.now() - a.start) / 1900);
      const e = 1 - Math.pow(1 - t, 4);
      o.rotation.x = a.from + (a.to - a.from) * e;
      const arc = Math.sin(Math.PI * Math.min(1, t * 1.12));
      o.position.y = arc * 1.25 + 0.1;
      o.position.z = arc * 1.2;
      o.rotation.z = Math.sin(t * Math.PI * 4) * 0.2 * (1 - t);
      if (t >= 1) {
        anim.current = null;
        done.current?.();
      }
    } else {
      o.position.y = 0.1 + Math.sin(s.clock.elapsedTime * 1.4) * 0.07;
      o.rotation.y = THREE.MathUtils.lerp(o.rotation.y, input.nx * 0.35, 0.05);
    }
  });
  return (
    <group ref={g}>
      <mesh geometry={coinGeometry()} material={mats} rotation={[Math.PI / 2, 0, 0]} scale={1.5} />
    </group>
  );
}

export function CoinStage(props: Props & { className?: string }) {
  return (
    <View className={props.className} index={2}>
      <PerspectiveCamera makeDefault position={[0, 0.7, 8.2]} fov={36} />
      <color attach="background" args={['#0b0b0d']} />
      <fog attach="fog" args={['#0b0b0d', 8, 18]} />
      <ViewLights />
      <spotLight position={[0, 6, 2]} angle={0.5} penumbra={0.8} intensity={60} color="#fff4d6" />
      <FlipCoin {...props} />
      <Sparkles count={30} scale={[7, 4, 3]} size={2.2} speed={0.4} color="#e6c27a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.75, 0]}>
        <planeGeometry args={[40, 40]} />
        <MeshReflectorMaterial
          blur={[400, 100]}
          resolution={512}
          mixBlur={1}
          mixStrength={3}
          roughness={0.9}
          depthScale={1.1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.3}
          color="#0c0c0e"
          metalness={0.6}
          mirror={0.7}
        />
      </mesh>
    </View>
  );
}
