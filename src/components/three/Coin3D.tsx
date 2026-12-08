import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, Sparkles } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { coinFace } from './textures';
import { useVisible } from './useVisible';

type Props = { flipId: number; result: 'heads' | 'tails'; onDone?: () => void; duration?: number };

function Coin({ flipId, result, onDone, duration = 1.8 }: Props) {
  const mesh = useRef<THREE.Group>(null!);
  const anim = useRef<{ start: number; from: number; to: number } | null>(null);
  const heads = coinFace('Z', ['#fff6c9', '#ffd34d', '#b45309'], '#7c2d12');
  const tails = coinFace('★', ['#e0f2fe', '#a5b4fc', '#4338ca'], '#1e1b4b');
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (!flipId) return;
    const cur = mesh.current.rotation.x;
    const base = Math.ceil(cur / (Math.PI * 2)) * Math.PI * 2;
    const to = base + Math.PI * 2 * 5 + (result === 'tails' ? Math.PI : 0);
    anim.current = { start: performance.now(), from: cur, to };
  }, [flipId, result]);

  useFrame((s) => {
    const g = mesh.current;
    const a = anim.current;
    if (a) {
      const t = Math.min(1, (performance.now() - a.start) / (duration * 1000));
      const e = 1 - Math.pow(1 - t, 4);
      g.rotation.x = a.from + (a.to - a.from) * e;
      g.position.y = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 1.6;
      g.position.z = Math.sin(Math.PI * t) * 1.5;
      g.rotation.z = Math.sin(t * Math.PI * 3) * 0.25 * (1 - t);
      if (t >= 1) {
        anim.current = null;
        doneRef.current?.();
      }
    } else {
      g.position.y = Math.sin(s.clock.elapsedTime * 1.6) * 0.08;
      g.rotation.y = Math.sin(s.clock.elapsedTime * 0.8) * 0.25;
    }
  });

  return (
    <group ref={mesh}>
      <group rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[1.6, 1.6, 0.22, 96]} />
          <meshStandardMaterial attach="material-0" color="#d4a017" metalness={1} roughness={0.3} />
          <meshStandardMaterial attach="material-1" map={heads} metalness={0.85} roughness={0.22} />
          <meshStandardMaterial attach="material-2" map={tails} metalness={0.85} roughness={0.22} />
        </mesh>
      </group>
      <mesh>
        <torusGeometry args={[1.6, 0.07, 12, 96]} />
        <meshStandardMaterial color="#fde68a" metalness={1} roughness={0.2} />
      </mesh>
    </group>
  );
}

export default function Coin3D(props: Props) {
  const [ref, visible] = useVisible<HTMLDivElement>();
  return (
    <div ref={ref} className="absolute inset-0">
      <Canvas frameloop={visible ? 'always' : 'never'} dpr={[1, 1.75]} camera={{ position: [0, 0, 7], fov: 40 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 4, 5]} intensity={2.5} />
        <pointLight position={[-4, -2, 3]} intensity={25} color="#ff2bd6" />
        <pointLight position={[4, 2, 3]} intensity={25} color="#22d3ee" />
        <Environment resolution={128}>
          <Lightformer intensity={5} color="#ffffff" position={[0, 4, 4]} scale={[8, 1, 1]} />
          <Lightformer intensity={3} color="#ff2bd6" position={[-5, 0, 0]} scale={[2, 8, 1]} />
          <Lightformer intensity={3} color="#22d3ee" position={[5, 0, 0]} scale={[2, 8, 1]} />
        </Environment>
        <Coin {...props} />
        <Sparkles count={40} scale={[8, 5, 3]} size={2.5} speed={0.5} color="#ffd34d" />
      </Canvas>
    </div>
  );
}
