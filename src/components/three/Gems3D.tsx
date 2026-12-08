import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, Sparkles } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useVisible } from './useVisible';

import { GEM_COLORS } from './gemColors';

function useBrilliant() {
  return useMemo(() => {
    const pts = [new THREE.Vector2(0, -1.05), new THREE.Vector2(0.95, 0.12), new THREE.Vector2(0.98, 0.22), new THREE.Vector2(0.62, 0.55), new THREE.Vector2(0, 0.58)];
    const g = new THREE.LatheGeometry(pts, 10);
    g.computeVertexNormals();
    return g;
  }, []);
}

function Gem({ index, color, revealId, hot }: { index: number; color: string | null; revealId: number; hot: boolean }) {
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null!);
  const geo = useBrilliant();
  const start = useRef(0);
  const last = useRef(-1);
  const x = (index - 2) * 2.05;
  useFrame((s, d) => {
    const m = ref.current;
    if (last.current !== revealId) {
      last.current = revealId;
      start.current = s.clock.elapsedTime + index * 0.12;
    }
    const t = Math.max(0, Math.min(1, (s.clock.elapsedTime - start.current) / 0.7));
    const bounce = 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 2.5);
    m.position.y = color ? 6 * (1 - bounce) + (hot ? Math.sin(s.clock.elapsedTime * 4 + index) * 0.15 + 0.25 : 0) : 0;
    m.rotation.y += d * (hot ? 3 : 0.9);
    m.rotation.z = Math.sin(s.clock.elapsedTime + index) * 0.12;
    const target = hot ? 1.25 : 1;
    m.scale.lerp(new THREE.Vector3(target, target, target), 0.12);
    if (mat.current) mat.current.emissiveIntensity = hot ? 0.6 + Math.sin(s.clock.elapsedTime * 6) * 0.25 : 0.18;
  });
  const c = color ? GEM_COLORS[color] : '#3b3270';
  return (
    <mesh ref={ref} geometry={geo} position={[x, 0, 0]}>
      <meshPhysicalMaterial
        ref={mat}
        color={c}
        emissive={c}
        emissiveIntensity={0.2}
        roughness={0.04}
        metalness={0.15}
        clearcoat={1}
        iridescence={0.8}
        flatShading
        transparent={!color}
        opacity={color ? 1 : 0.35}
      />
    </mesh>
  );
}

export default function Gems3D({ gems, revealId, hot }: { gems: (string | null)[]; revealId: number; hot: boolean[] }) {
  const [ref, visible] = useVisible<HTMLDivElement>();
  return (
    <div ref={ref} className="absolute inset-0">
      <Canvas frameloop={visible ? 'always' : 'never'} dpr={[1, 1.75]} camera={{ position: [0, 1.2, 9.5], fov: 45 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[2, 5, 4]} intensity={3} />
        <pointLight position={[0, -2, 4]} intensity={20} color="#8b5cf6" />
        <Environment resolution={128}>
          <Lightformer intensity={6} color="#ffffff" position={[0, 5, 2]} scale={[10, 1, 1]} />
          <Lightformer intensity={4} color="#22d3ee" position={[-6, 0, 2]} scale={[2, 6, 1]} />
          <Lightformer intensity={4} color="#ff2bd6" position={[6, 0, 2]} scale={[2, 6, 1]} />
        </Environment>
        {gems.map((g, i) => (
          <Gem key={i} index={i} color={g} revealId={revealId} hot={hot[i]} />
        ))}
        <Sparkles count={50} scale={[12, 4, 3]} size={3} speed={0.6} color="#a5f3fc" />
      </Canvas>
    </div>
  );
}
