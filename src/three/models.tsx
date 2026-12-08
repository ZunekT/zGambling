import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { coinGeometry, diceGeometry, gemGeometry, rocketBody, finGeometry, zGeometry, chipGeometry } from './geometries';
import { coinEdge, coinFace, diceAtlas, wheelFace, reelStrip, chipFace, chipEdge, type CoinTone } from './textures';
import { input } from './state';

/** `active` (hover) is read every frame from a ref so models never re-render on hover. */
export type ModelProps = { active?: { current: boolean } };
const ease = (cur: number, to: number, dt: number, k = 6) => cur + (to - cur) * Math.min(1, dt * k);

export function coinMaterials(tone: CoinTone = 'gold', top = 'Z', bottom = top) {
  return [
    new THREE.MeshStandardMaterial({ map: coinEdge(tone), metalness: 1, roughness: 0.3 }),
    new THREE.MeshStandardMaterial({ map: coinFace(top, tone), metalness: 0.95, roughness: 0.22 }),
    new THREE.MeshStandardMaterial({ map: coinFace(bottom, tone), metalness: 0.95, roughness: 0.22 }),
  ];
}

/* ------------------------------------------------------------------ coin */
export function CoinModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const spin = useRef(0);
  const mats = useMemo(() => coinMaterials('gold', 'Z', '✦'), []);
  useFrame((s, dt) => {
    const a = active?.current ? 1 : 0;
    spin.current = ease(spin.current, 0.8 + a * 9, dt, 3);
    g.current.rotation.x += dt * spin.current;
    g.current.rotation.y = input.nx * 0.4;
    g.current.position.y = Math.abs(Math.sin(s.clock.elapsedTime * (1.4 + a * 2))) * 0.25 - 0.1;
  });
  return (
    <group ref={g} scale={1.08}>
      <mesh geometry={coinGeometry()} material={mats} rotation={[Math.PI / 2, 0, 0]} />
    </group>
  );
}

/* ------------------------------------------------------------------ bomb */
export function BombModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const spark = useRef<THREE.Mesh>(null!);
  const light = useRef<THREE.PointLight>(null!);
  const fuse = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.18, 1.1, 0), new THREE.Vector3(0.3, 1.42, 0.05), new THREE.Vector3(0.62, 1.6, 0.12), new THREE.Vector3(0.86, 1.5, 0.18),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.045, 8, false);
  }, []);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const a = active?.current ? 1 : 0;
    g.current.rotation.y += dt * (0.35 + a * 1.4);
    g.current.rotation.z = Math.sin(t * 1.3) * 0.08 + (a ? Math.sin(t * 40) * 0.03 : 0);
    const f = 0.7 + Math.random() * 0.6;
    spark.current.scale.setScalar(f * (1 + a));
    light.current.intensity = f * (6 + a * 14);
  });
  return (
    <group ref={g} scale={0.98} position={[0, -0.25, 0]}>
      <mesh>
        <sphereGeometry args={[1, 64, 64]} />
        <meshPhysicalMaterial color="#121215" roughness={0.3} metalness={0.25} clearcoat={1} clearcoatRoughness={0.12} />
      </mesh>
      <mesh position={[0.1, 0.96, 0]} rotation={[0, 0, -0.18]}>
        <cylinderGeometry args={[0.3, 0.36, 0.32, 32]} />
        <meshStandardMaterial color="#8d8d96" metalness={1} roughness={0.28} />
      </mesh>
      <mesh geometry={fuse}>
        <meshStandardMaterial color="#c9b48a" roughness={0.85} />
      </mesh>
      <mesh ref={spark} position={[0.88, 1.5, 0.18]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial color="#ffd27a" />
      </mesh>
      <pointLight ref={light} position={[0.9, 1.55, 0.3]} color="#ff7a2d" distance={4} />
      <Sparkles position={[0.88, 1.55, 0.18]} count={14} scale={0.7} size={5} speed={2.4} color="#ffcf6a" />
    </group>
  );
}

/* ------------------------------------------------------------------ chick */
export function ChickModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const wl = useRef<THREE.Mesh>(null!);
  const wr = useRef<THREE.Mesh>(null!);
  const yellow = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.62 }), []);
  const wing = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f5bd12', roughness: 0.6 }), []);
  const orange = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.4 }), []);
  const ink = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#0b0b0c', roughness: 0.15, clearcoat: 1 }), []);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const a = active?.current ? 1 : 0;
    const hop = Math.abs(Math.sin(t * (3 + a * 3)));
    body.current.position.y = hop * (0.28 + a * 0.2) - 0.2;
    body.current.scale.set(1 + (1 - hop) * 0.06, 1 - (1 - hop) * 0.08, 1);
    g.current.rotation.y = ease(g.current.rotation.y, input.nx * 0.6 + (a ? Math.sin(t * 2) * 0.4 : -0.35), dt, 3);
    const flap = Math.sin(t * (a ? 22 : 4)) * (0.2 + a * 0.5);
    wl.current.rotation.z = 0.35 + flap;
    wr.current.rotation.z = -0.35 - flap;
  });
  return (
    <group ref={g} scale={0.95}>
      <group ref={body}>
        <mesh material={yellow} scale={[1, 0.93, 0.96]}>
          <sphereGeometry args={[1, 48, 48]} />
        </mesh>
        <mesh ref={wl} material={wing} position={[0.92, -0.05, 0]} scale={[0.22, 0.46, 0.6]}>
          <sphereGeometry args={[1, 24, 24]} />
        </mesh>
        <mesh ref={wr} material={wing} position={[-0.92, -0.05, 0]} scale={[0.22, 0.46, 0.6]}>
          <sphereGeometry args={[1, 24, 24]} />
        </mesh>
        {[-1, 1].map((x) => (
          <group key={x}>
            <mesh material={ink} position={[x * 0.32, 0.27, 0.84]}>
              <sphereGeometry args={[0.1, 20, 20]} />
            </mesh>
            <mesh position={[x * 0.32 + 0.035, 0.31, 0.93]}>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshBasicMaterial color="#fff" />
            </mesh>
            <mesh position={[x * 0.56, 0.02, 0.74]} scale={[0.14, 0.08, 0.05]}>
              <sphereGeometry args={[1, 12, 12]} />
              <meshStandardMaterial color="#ff6a4a" transparent opacity={0.65} />
            </mesh>
            <mesh material={orange} position={[x * 0.3, -0.93, 0.25]} scale={[0.22, 0.06, 0.3]}>
              <sphereGeometry args={[1, 16, 16]} />
            </mesh>
          </group>
        ))}
        <mesh material={orange} position={[0, 0.08, 1.02]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.15, 0.3, 20]} />
        </mesh>
        {[-0.14, 0, 0.14].map((x, i) => (
          <mesh key={i} material={wing} position={[x, 0.96, -0.05]} rotation={[0.2, 0, x * -2]}>
            <coneGeometry args={[0.07, 0.3, 10]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ gems */
const GEMS = { acid: '#c8ff2e', ice: '#7fd6ff', ember: '#ff5a3a', violet: '#b99bff', paper: '#f2efe8' };
export function GemMaterial({ color }: { color: string }) {
  return (
    <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0.12} roughness={0.03} metalness={0.05} clearcoat={1} iridescence={0.7} iridescenceIOR={1.6} flatShading envMapIntensity={2.4} />
  );
}
export function GemsModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const items = useRef<THREE.Mesh[]>([]);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const a = active?.current ? 1 : 0;
    g.current.rotation.y += dt * (0.25 + a * 0.8);
    items.current.forEach((m, i) => {
      if (!m) return;
      m.rotation.y += dt * (0.8 + i * 0.3 + a * 2);
      m.position.y = Math.sin(t * 1.5 + i * 2) * 0.15 + (i === 0 ? 0.1 : -0.25);
    });
  });
  const defs: [string, [number, number, number], number][] = [
    [GEMS.acid, [0, 0.1, 0.2], 0.95],
    [GEMS.ice, [-1.05, -0.3, -0.4], 0.6],
    [GEMS.ember, [1.05, -0.3, -0.3], 0.62],
  ];
  return (
    <group ref={g}>
      {defs.map(([c, p, s], i) => (
        <mesh key={i} ref={(m) => { if (m) items.current[i] = m; }} geometry={gemGeometry()} position={p} scale={s}>
          <GemMaterial color={c} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ dice */
export function DiceModel({ active }: ModelProps) {
  const a1 = useRef<THREE.Mesh>(null!);
  const a2 = useRef<THREE.Mesh>(null!);
  const ivory = useMemo(() => new THREE.MeshPhysicalMaterial({ map: diceAtlas(), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.18 }), []);
  const ink = useMemo(() => new THREE.MeshPhysicalMaterial({ map: diceAtlas('#17171b', '#ece8df'), roughness: 0.25, clearcoat: 1 }), []);
  useFrame((s, dt) => {
    const k = active?.current ? 5 : 1;
    const t = s.clock.elapsedTime;
    a1.current.rotation.x += dt * 0.7 * k;
    a1.current.rotation.y += dt * 0.5 * k;
    a2.current.rotation.x -= dt * 0.4 * k;
    a2.current.rotation.z += dt * 0.6 * k;
    a1.current.position.y = 0.25 + Math.sin(t * 1.4) * 0.15;
    a2.current.position.y = -0.35 + Math.sin(t * 1.4 + 2) * 0.15;
  });
  return (
    <group>
      <mesh ref={a1} geometry={diceGeometry()} material={ivory} position={[-0.6, 0.25, 0.2]} scale={1.05} />
      <mesh ref={a2} geometry={diceGeometry()} material={ink} position={[0.65, -0.35, -0.2]} scale={0.95} />
    </group>
  );
}

/* ------------------------------------------------------------------ rocket */
export function RocketModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const flame = useRef<THREE.Group>(null!);
  const body = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#ece8df', roughness: 0.35, clearcoat: 0.8 }), []);
  const ember = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ff4d2d', roughness: 0.35, metalness: 0.2 }), []);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const a = active?.current ? 1 : 0;
    g.current.position.y = Math.sin(t * 2) * 0.08 + a * Math.sin(t * 30) * 0.02;
    g.current.position.x = a * Math.sin(t * 37) * 0.02;
    const f = 0.8 + Math.random() * 0.4 + a * 0.9;
    flame.current.scale.set(1, f, 1);
  });
  return (
    <group rotation={[0, 0, -0.6]}>
      <group ref={g} scale={0.95}>
        <mesh geometry={rocketBody()} material={body} />
        <mesh position={[0, 1.08, 0]} material={ember}>
          <sphereGeometry args={[0.2, 24, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh position={[0, 0.42, 0.4]}>
          <torusGeometry args={[0.15, 0.035, 12, 32]} />
          <meshStandardMaterial color="#9a9aa2" metalness={1} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.42, 0.395]}>
          <circleGeometry args={[0.13, 32]} />
          <meshPhysicalMaterial color="#0c1a24" roughness={0.05} clearcoat={1} metalness={0.3} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} geometry={finGeometry()} material={ember} rotation={[0, (i / 3) * Math.PI * 2, 0]} position={[0, -0.55, 0]} />
        ))}
        <group ref={flame} position={[0, -1.12, 0]}>
          <mesh position={[0, -0.45, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.28, 0.9, 24, 1, true]} />
            <meshBasicMaterial color="#ff4d2d" transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.3, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.15, 0.6, 24, 1, true]} />
            <meshBasicMaterial color="#d4ff3a" transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ plinko */
export function PlinkoModel({ active }: ModelProps) {
  const ball = useRef<THREE.Mesh>(null!);
  const rows = 7;
  const sp = 0.32;
  const pegs = useMemo(() => {
    const a: [number, number][] = [];
    for (let r = 0; r < rows; r++) for (let j = 0; j < r + 3; j++) a.push([(j - (r + 2) / 2) * sp, 1.05 - r * sp]);
    return a;
  }, []);
  const path = useRef<number[]>([]);
  const t0 = useRef(0);
  useFrame((s) => {
    const speed = active?.current ? 0.07 : 0.14;
    const t = s.clock.elapsedTime;
    if (!path.current.length || t - t0.current > speed * (rows + 2)) {
      path.current = Array.from({ length: rows }, () => (Math.random() < 0.5 ? -1 : 1));
      t0.current = t;
    }
    const seg = (t - t0.current) / speed;
    const i = Math.min(rows, Math.floor(seg));
    const f = Math.min(1, seg - i);
    const x0 = path.current.slice(0, Math.max(0, i - 1)).reduce((a, b) => a + b * 0.5, 0) * sp;
    const x1 = path.current.slice(0, i).reduce((a, b) => a + b * 0.5, 0) * sp;
    const y0 = 1.05 - (i - 1) * sp + 0.14;
    const y1 = 1.05 - i * sp + 0.14;
    ball.current.position.set(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f * f - Math.sin(f * Math.PI) * 0.12, 0.12);
  });
  return (
    <group scale={0.88} position={[0, 0.12, 0]}>
      <mesh position={[0, -0.1, -0.12]}>
        <boxGeometry args={[3, 3.1, 0.1]} />
        <meshStandardMaterial color="#141418" roughness={0.6} />
      </mesh>
      {pegs.map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshStandardMaterial color="#ece8df" metalness={0.6} roughness={0.25} />
        </mesh>
      ))}
      {Array.from({ length: rows + 1 }).map((_, i) => {
        const d = Math.abs(i - rows / 2) / (rows / 2);
        return (
          <mesh key={i} position={[(i - rows / 2) * sp, 1.05 - rows * sp - 0.05, 0]}>
            <boxGeometry args={[sp * 0.86, 0.16, 0.12]} />
            <meshStandardMaterial color={new THREE.Color('#d4ff3a').lerp(new THREE.Color('#ff4d2d'), d)} roughness={0.4} emissive={new THREE.Color('#ff4d2d')} emissiveIntensity={d * 0.3} />
          </mesh>
        );
      })}
      <mesh ref={ball}>
        <sphereGeometry args={[0.1, 24, 24]} />
        <meshStandardMaterial color="#d4ff3a" emissive="#d4ff3a" emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ wheel */
export function WheelModel({ active }: ModelProps) {
  const disc = useRef<THREE.Group>(null!);
  const speed = useRef(0.5);
  const top = useMemo(() => {
    const p = ['#d4ff3a', '#1d1d22', '#ff4d2d', '#2a2a31', '#ece8df', '#1d1d22', '#e6c27a', '#2a2a31'];
    return wheelFace(Array.from({ length: 24 }, (_, i) => p[i % p.length]));
  }, []);
  useFrame((_, dt) => {
    speed.current = ease(speed.current, active?.current ? 9 : 0.6, dt, 2);
    disc.current.rotation.y -= dt * speed.current;
  });
  return (
    <group rotation={[0.95, 0, 0]} scale={1.15}>
      <group ref={disc}>
        <mesh>
          <cylinderGeometry args={[1.2, 1.2, 0.1, 96]} />
          <meshStandardMaterial attach="material-0" color="#26262c" metalness={0.8} roughness={0.3} />
          <meshStandardMaterial attach="material-1" map={top} roughness={0.45} />
          <meshStandardMaterial attach="material-2" color="#111" />
        </mesh>
      </group>
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.22, 0.05, 16, 120]} />
        <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <sphereGeometry args={[0.22, 32, 32]} />
        <meshStandardMaterial color="#d9d9de" metalness={1} roughness={0.12} />
      </mesh>
      <mesh position={[0, 0.12, -1.32]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.1, 0.3, 4]} />
        <meshStandardMaterial color="#ff4d2d" />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ slots (reels) */
export function ReelsModel({ active }: ModelProps) {
  const reels = useRef<THREE.Mesh[]>([]);
  const strip = useMemo(() => reelStrip(), []);
  const speeds = useRef([0.6, 0.6, 0.6]);
  useFrame((_, dt) => {
    reels.current.forEach((m, i) => {
      if (!m) return;
      speeds.current[i] = ease(speeds.current[i], active?.current ? 14 - i * 2 : 0.4 + i * 0.1, dt, 2);
      m.rotation.x += dt * speeds.current[i];
    });
  });
  return (
    <group rotation={[0.08, -0.35, 0]}>
      <mesh position={[0, 0, -0.45]}>
        <boxGeometry args={[2.6, 1.6, 0.6]} />
        <meshStandardMaterial color="#141418" metalness={0.6} roughness={0.35} />
      </mesh>
      {[-0.78, 0, 0.78].map((x, i) => (
        <mesh key={i} ref={(m) => { if (m) reels.current[i] = m; }} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.62, 0.62, 0.66, 48, 1, true]} />
          <meshStandardMaterial map={strip} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh position={[0, 0.83, -0.1]}>
        <boxGeometry args={[2.6, 0.06, 0.9]} />
        <meshStandardMaterial color="#d4ff3a" emissive="#d4ff3a" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0, -0.83, -0.1]}>
        <boxGeometry args={[2.6, 0.06, 0.9]} />
        <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.2} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ chips stack / z mark */
export function ChipsModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const mats = useMemo(
    () =>
      [
        ['#ff4d2d', '#ece8df', '#ece8df', '100'],
        ['#141417', '#d4ff3a', '#d4ff3a', '500'],
        ['#ece8df', '#141417', '#141417', '25'],
      ].map(([b, s, i, l]) => [
        new THREE.MeshStandardMaterial({ map: chipEdge(b, s), roughness: 0.45 }),
        new THREE.MeshStandardMaterial({ map: chipFace(b, s, i, l), roughness: 0.4 }),
        new THREE.MeshStandardMaterial({ map: chipFace(b, s, i, l), roughness: 0.4 }),
      ]),
    []
  );
  useFrame((s, dt) => {
    g.current.rotation.y += dt * (active?.current ? 2.4 : 0.4);
    g.current.children.forEach((c, i) => (c.position.y = -0.9 + i * 0.22 + (active?.current ? Math.sin(s.clock.elapsedTime * 6 + i) * 0.04 : 0)));
  });
  return (
    <group ref={g} rotation={[0.35, 0, 0.12]}>
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} geometry={chipGeometry()} material={mats[i % 3]} position={[Math.sin(i * 1.7) * 0.05, -0.9 + i * 0.22, Math.cos(i * 2.1) * 0.05]} rotation={[0, i * 0.7, 0]} />
      ))}
    </group>
  );
}

export function ZModel({ active }: ModelProps) {
  const m = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#f4f4f8', metalness: 0.92, roughness: 0.16, clearcoat: 1, envMapIntensity: 2.2 }), []);
  useFrame((s, dt) => {
    m.current.rotation.y = ease(m.current.rotation.y, input.nx * 0.8 + Math.sin(s.clock.elapsedTime * 0.6) * 0.4 + (active?.current ? Math.PI * 2 : 0), dt, 2);
    m.current.rotation.x = -input.ny * 0.3;
  });
  return <mesh ref={m} geometry={zGeometry()} material={mat} scale={1.5} />;
}

export const MODELS = {
  coinflip: CoinModel,
  mines: BombModel,
  crossing: ChickModel,
  diamonds: GemsModel,
  dice: DiceModel,
  limbo: RocketModel,
  plinko: PlinkoModel,
  wheel: WheelModel,
  slots: ReelsModel,
  chips: ChipsModel,
  z: ZModel,
} as const;
export type ModelKind = keyof typeof MODELS;
