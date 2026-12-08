import { MeshReflectorMaterial, PerspectiveCamera, Sparkles, View } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { ViewLights } from '../ObjectView';
import { gemGeometry } from '../geometries';

export const GEM_HEX: Record<string, string> = {
  green: '#c8ff2e', purple: '#b99bff', yellow: '#ffe066', red: '#ff5a3a', cyan: '#7fd6ff', orange: '#ff9a3c', blue: '#6f8cff',
};

function Gem({ index, color, revealId, hot }: { index: number; color: string | null; revealId: number; hot: boolean }) {
  const m = useRef<THREE.Mesh>(null!);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null!);
  const start = useRef(0);
  const last = useRef(-1);
  const x = (index - 2) * 1.95;
  const target = new THREE.Vector3();
  useFrame((s, dt) => {
    if (last.current !== revealId) {
      last.current = revealId;
      start.current = s.clock.elapsedTime + index * 0.11;
    }
    const t = Math.max(0, Math.min(1, (s.clock.elapsedTime - start.current) / 0.75));
    const bounce = 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 2.5);
    const o = m.current;
    o.position.y = color ? 6 * (1 - bounce) + (hot ? 0.35 + Math.sin(s.clock.elapsedTime * 4 + index) * 0.12 : 0) : -0.1;
    o.rotation.y += dt * (hot ? 3 : 0.8);
    const k = hot ? 1.18 : 0.95;
    o.scale.lerp(target.set(k, k, k), 0.12);
    if (mat.current) mat.current.emissiveIntensity = hot ? 0.35 + Math.sin(s.clock.elapsedTime * 6) * 0.15 : 0.08;
  });
  const c = color ? GEM_HEX[color] : '#2a2a31';
  return (
    <mesh ref={m} geometry={gemGeometry()} position={[x, 0, 0]}>
      <meshPhysicalMaterial ref={mat} color={c} emissive={c} roughness={0.03} metalness={0.05} clearcoat={1} iridescence={0.7} flatShading envMapIntensity={2.4} transparent={!color} opacity={color ? 1 : 0.35} />
    </mesh>
  );
}

export function GemStage({ gems, revealId, hot, className }: { gems: (string | null)[]; revealId: number; hot: boolean[]; className?: string }) {
  return (
    <View className={className} index={2}>
      <PerspectiveCamera makeDefault position={[0, 0.5, 9.6]} fov={40} />
      <color attach="background" args={['#0b0b0d']} />
      <fog attach="fog" args={['#0b0b0d', 10, 22]} />
      <ViewLights />
      {gems.map((g, i) => (
        <Gem key={i} index={i} color={g} revealId={revealId} hot={hot[i]} />
      ))}
      <Sparkles count={40} scale={[11, 4, 3]} size={2.5} speed={0.5} color="#b9d6ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.25, 0]}>
        <planeGeometry args={[40, 40]} />
        <MeshReflectorMaterial blur={[400, 100]} resolution={512} mixBlur={1} mixStrength={2.5} roughness={0.9} depthScale={1} minDepthThreshold={0.4} maxDepthThreshold={1.3} color="#0c0c0e" metalness={0.5} mirror={0.6} />
      </mesh>
    </View>
  );
}
