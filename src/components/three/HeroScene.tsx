import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Lightformer, RoundedBox, Sparkles, ContactShadows } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { coinFace, chipFace } from './textures';
import { useVisible } from './useVisible';

function Coin({ position, rotation, scale = 1, speed = 1 }: { position: [number, number, number]; rotation?: [number, number, number]; scale?: number; speed?: number }) {
  const ref = useRef<THREE.Mesh>(null!);
  const face = coinFace('z');
  useFrame((_, d) => (ref.current.rotation.y += d * 0.8 * speed));
  return (
    <Float speed={2 * speed} rotationIntensity={1.2} floatIntensity={1.6}>
      <mesh ref={ref} position={position} rotation={rotation} scale={scale}>
        <cylinderGeometry args={[1, 1, 0.16, 64]} />
        <meshStandardMaterial attach="material-0" color="#e8a317" metalness={1} roughness={0.25} />
        <meshStandardMaterial attach="material-1" map={face} metalness={0.9} roughness={0.25} />
        <meshStandardMaterial attach="material-2" map={face} metalness={0.9} roughness={0.25} />
      </mesh>
    </Float>
  );
}

function Chip({ position, color, label, scale = 1 }: { position: [number, number, number]; color: string; label: string; scale?: number }) {
  const ref = useRef<THREE.Mesh>(null!);
  const face = chipFace(color, label);
  useFrame((s) => {
    ref.current.rotation.x = Math.PI / 2.4 + Math.sin(s.clock.elapsedTime * 0.7) * 0.25;
    ref.current.rotation.z += 0.004;
  });
  return (
    <Float speed={1.6} rotationIntensity={0.6} floatIntensity={1.2}>
      <mesh ref={ref} position={position} scale={scale}>
        <cylinderGeometry args={[1, 1, 0.18, 64]} />
        <meshStandardMaterial attach="material-0" color={color} roughness={0.4} />
        <meshStandardMaterial attach="material-1" map={face} roughness={0.35} />
        <meshStandardMaterial attach="material-2" map={face} roughness={0.35} />
      </mesh>
    </Float>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-0.25, -0.25], [0.25, 0.25]],
  3: [[-0.25, -0.25], [0, 0], [0.25, 0.25]],
  4: [[-0.25, -0.25], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25]],
  5: [[-0.25, -0.25], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [0, 0]],
  6: [[-0.25, -0.28], [-0.25, 0], [-0.25, 0.28], [0.25, -0.28], [0.25, 0], [0.25, 0.28]],
};

function Dice({ position, color = '#ff2bd6' }: { position: [number, number, number]; color?: string }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame((_, d) => {
    ref.current.rotation.x += d * 0.5;
    ref.current.rotation.y += d * 0.7;
  });
  const faces = useMemo(() => {
    const out: { pos: [number, number, number] }[] = [];
    const face = (n: number, map: (a: number, b: number) => [number, number, number]) => PIPS[n].forEach(([a, b]) => out.push({ pos: map(a, b) }));
    face(1, (a, b) => [a, b, 0.51]);
    face(6, (a, b) => [a, b, -0.51]);
    face(2, (a, b) => [0.51, a, b]);
    face(5, (a, b) => [-0.51, a, b]);
    face(3, (a, b) => [a, 0.51, b]);
    face(4, (a, b) => [a, -0.51, b]);
    return out;
  }, []);
  return (
    <Float speed={2.2} rotationIntensity={1} floatIntensity={1.5}>
      <group ref={ref} position={position} scale={1.1}>
        <RoundedBox args={[1, 1, 1]} radius={0.16} smoothness={4}>
          <meshPhysicalMaterial color={color} roughness={0.15} clearcoat={1} clearcoatRoughness={0.1} />
        </RoundedBox>
        {faces.map((f, i) => (
          <mesh key={i} position={f.pos}>
            <sphereGeometry args={[0.085, 12, 12]} />
            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

function Gem({ position, color, scale = 1 }: { position: [number, number, number]; color: string; scale?: number }) {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame((_, d) => (ref.current.rotation.y += d * 1.1));
  return (
    <Float speed={2.6} rotationIntensity={0.8} floatIntensity={2}>
      <mesh ref={ref} position={position} scale={scale}>
        <octahedronGeometry args={[0.7, 0]} />
        <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0.35} metalness={0.1} roughness={0.05} clearcoat={1} flatShading iridescence={1} iridescenceIOR={1.6} />
      </mesh>
    </Float>
  );
}

function Rig({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  useFrame((s) => {
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, s.pointer.x * 0.35, 0.05);
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -s.pointer.y * 0.2, 0.05);
  });
  return <group ref={g}>{children}</group>;
}

export default function HeroScene() {
  const [ref, visible] = useVisible<HTMLDivElement>();
  return (
    <div ref={ref} className="absolute inset-0">
      <Canvas frameloop={visible ? 'always' : 'never'} dpr={[1, 1.6]} camera={{ position: [0, 0, 10.5], fov: 38 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 5, 5]} intensity={2} color="#ffffff" />
        <pointLight position={[-4, 2, 3]} intensity={30} color="#ff2bd6" />
        <pointLight position={[4, -2, 3]} intensity={30} color="#22d3ee" />
        <Environment resolution={128}>
          <Lightformer intensity={4} color="#ff2bd6" position={[-5, 2, -2]} scale={[10, 2, 1]} />
          <Lightformer intensity={4} color="#22d3ee" position={[5, -1, -2]} scale={[10, 2, 1]} />
          <Lightformer intensity={6} color="#ffffff" position={[0, 5, 3]} scale={[6, 1, 1]} />
          <Lightformer intensity={2} color="#ffd34d" position={[0, -5, 2]} scale={[8, 2, 1]} />
        </Environment>
        <Rig>
          <Coin position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.6} />
          <Coin position={[-2.8, 1.6, -1.5]} rotation={[1.2, 0.3, 0]} scale={0.8} speed={1.4} />
          <Coin position={[2.9, -1.4, -0.8]} rotation={[0.8, 0.5, 0.2]} scale={0.7} speed={0.8} />
          <Dice position={[2.6, 1.6, 0.4]} />
          <Dice position={[-2.4, -1.6, 0.6]} color="#8b5cf6" />
          <Chip position={[-0.2, -2.2, -1.2]} color="#e11d48" label="100" scale={0.9} />
          <Chip position={[0.9, 2.4, -2]} color="#0891b2" label="500" scale={0.75} />
          <Gem position={[-3.4, 0.1, 0.5]} color="#22d3ee" scale={0.8} />
          <Gem position={[3.6, 0.2, -0.5]} color="#ff2bd6" scale={0.9} />
          <Gem position={[0.4, -0.2, 2.5]} color="#a3ff12" scale={0.35} />
          <Sparkles count={70} scale={[10, 6, 4]} size={3} speed={0.4} color="#ffd34d" />
        </Rig>
        <ContactShadows position={[0, -3.2, 0]} opacity={0.5} scale={14} blur={2.6} far={5} color="#8b5cf6" />
      </Canvas>
    </div>
  );
}
