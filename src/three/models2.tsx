import { useFrame, type ThreeElements } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cardGeometry, diceGeometry, gemGeometry } from './geometries';
import { cardBack, cardFace, diceAtlas, rouletteFace, dartFace, ballFace, footballFace, ticketFace, crateFace } from './textures';
import { input } from './state';
import type { ModelProps } from './models';

const ease = (cur: number, to: number, dt: number, k = 6) => cur + (to - cur) * Math.min(1, dt * k);

function useCardMats(i: number) {
  return useMemo(() => {
    const edge = new THREE.MeshStandardMaterial({ color: '#d9d4c8', roughness: 0.6 });
    return [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: cardFace(i), roughness: 0.45 }), new THREE.MeshStandardMaterial({ map: cardBack(), roughness: 0.35 })];
  }, [i]);
}

function Card({ i, ...props }: { i: number } & ThreeElements['mesh']) {
  const mats = useCardMats(i);
  return <mesh geometry={cardGeometry()} material={mats} {...props} />;
}

/* ------------------------------------------------------------------ cards (fan of two) */
export function CardsModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const spread = useRef(0.25);
  const a = useRef<THREE.Group>(null!);
  const b = useRef<THREE.Group>(null!);
  useFrame((s, dt) => {
    spread.current = ease(spread.current, active?.current ? 0.55 : 0.22, dt, 4);
    a.current.rotation.z = spread.current;
    b.current.rotation.z = -spread.current;
    g.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.6) * 0.35 + input.nx * 0.3;
    g.current.position.y = Math.sin(s.clock.elapsedTime * 1.2) * 0.06;
  });
  return (
    <group ref={g} scale={1.9}>
      <group ref={a} position={[-0.12, -0.3, 0]}>
        <Card i={0} position={[0, 0.5, 0]} />
      </group>
      <group ref={b} position={[0.12, -0.3, 0.02]}>
        <Card i={1} position={[0, 0.5, 0]} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ five card fan */
export function Cards5Model({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const items = useRef<THREE.Group[]>([]);
  const spread = useRef(0.12);
  useFrame((s, dt) => {
    spread.current = ease(spread.current, active?.current ? 0.3 : 0.14, dt, 4);
    items.current.forEach((it, k) => it && (it.rotation.z = (2 - k) * spread.current));
    g.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.5) * 0.3 + input.nx * 0.3;
  });
  return (
    <group ref={g} scale={1.55} position={[0, -0.15, 0]}>
      {[0, 1, 2, 3, 4].map((k) => (
        <group key={k} ref={(el) => { if (el) items.current[k] = el; }} position={[0, -0.45, k * 0.015]}>
          <Card i={k === 4 ? 3 : k} position={[0, 0.55, 0]} />
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ single flipping card */
export function Card1Model({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const spin = useRef(0.6);
  useFrame((s, dt) => {
    spin.current = ease(spin.current, active?.current ? 7 : 0.8, dt, 3);
    g.current.rotation.y += dt * spin.current;
    g.current.position.y = Math.sin(s.clock.elapsedTime * 1.3) * 0.08;
  });
  return (
    <group ref={g} scale={2.2}>
      <Card i={2} />
    </group>
  );
}

/* ------------------------------------------------------------------ roulette */
export function RouletteModel({ active }: ModelProps) {
  const wheel = useRef<THREE.Group>(null!);
  const ball = useRef<THREE.Mesh>(null!);
  const speed = useRef(0.4);
  const tex = useMemo(() => rouletteFace(), []);
  useFrame((s, dt) => {
    speed.current = ease(speed.current, active?.current ? 4 : 0.4, dt, 2);
    wheel.current.rotation.y += dt * speed.current;
    const t = s.clock.elapsedTime;
    const a = -t * (speed.current * 1.6 + 0.6);
    ball.current.position.set(Math.cos(a) * 1.05, 0.12 + Math.abs(Math.sin(t * 9)) * 0.02, Math.sin(a) * 1.05);
  });
  return (
    <group rotation={[0.85, 0, 0]} scale={1.2}>
      <group ref={wheel}>
        <mesh>
          <cylinderGeometry args={[1.25, 1.35, 0.14, 96]} />
          <meshStandardMaterial attach="material-0" color="#3b2a18" roughness={0.5} />
          <meshStandardMaterial attach="material-1" map={tex} roughness={0.35} />
          <meshStandardMaterial attach="material-2" color="#111" />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <coneGeometry args={[0.3, 0.35, 32]} />
          <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.15} />
        </mesh>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} position={[0, 0.3, 0]} rotation={[0, (k * Math.PI) / 2, Math.PI / 2]}>
            <cylinderGeometry args={[0.02, 0.02, 0.6, 8]} />
            <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.15} />
          </mesh>
        ))}
      </group>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
        <torusGeometry args={[1.38, 0.08, 16, 120]} />
        <meshStandardMaterial color="#5a3a1c" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh ref={ball}>
        <sphereGeometry args={[0.065, 20, 20]} />
        <meshStandardMaterial color="#ffffff" metalness={0.2} roughness={0.1} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ keno balls */
export function BallsModel({ active }: ModelProps) {
  const items = useRef<THREE.Mesh[]>([]);
  const nums = [7, 13, 21, 28, 34, 40];
  const cols = ['#d4ff3a', '#ff4d2d', '#7fd6ff', '#e6c27a', '#d4ff3a', '#ff4d2d'];
  const mats = useMemo(() => nums.map((n, i) => new THREE.MeshPhysicalMaterial({ map: ballFace(n, cols[i]), roughness: 0.2, clearcoat: 1 })), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const k = active?.current ? 3 : 1;
    items.current.forEach((m, i) => {
      if (!m) return;
      const a = t * 0.5 * k + (i / nums.length) * Math.PI * 2;
      m.position.set(Math.cos(a) * 1.15, Math.sin(t * 2 * k + i) * 0.35, Math.sin(a) * 0.6);
      m.rotation.x += dt * 1.5 * k;
      m.rotation.y += dt * k;
    });
  });
  return (
    <group>
      {nums.map((n, i) => (
        <mesh key={n} ref={(m) => { if (m) items.current[i] = m; }} material={mats[i]}>
          <sphereGeometry args={[0.42, 40, 40]} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ tower */
export function TowerModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const gem = useRef<THREE.Mesh>(null!);
  const tile = useMemo(() => new RoundedBoxGeometry(0.62, 0.26, 0.62, 3, 0.05), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#24242b', roughness: 0.4, metalness: 0.3 }), []);
  const lit = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d4ff3a', emissive: '#d4ff3a', emissiveIntensity: 0.35 }), []);
  useFrame((s, dt) => {
    g.current.rotation.y += dt * (active?.current ? 1.4 : 0.3);
    gem.current.rotation.y += dt * 2;
    gem.current.position.y = 1.35 + Math.sin(s.clock.elapsedTime * 2) * 0.08;
  });
  return (
    <group ref={g} position={[0, -0.6, 0]}>
      {Array.from({ length: 5 }).map((_, row) =>
        [-1, 0, 1].map((col) => (
          <mesh key={`${row}${col}`} geometry={tile} material={(row + col + 5) % 3 === 0 && row < 4 ? lit : dark} position={[col * 0.68, row * 0.32, 0]} />
        ))
      )}
      <mesh ref={gem} geometry={gemGeometry()} scale={0.35}>
        <meshPhysicalMaterial color="#d4ff3a" emissive="#d4ff3a" emissiveIntensity={0.3} roughness={0.05} clearcoat={1} flatShading />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ balloon */
export function BalloonModel({ active }: ModelProps) {
  const b = useRef<THREE.Group>(null!);
  const size = useRef(0.8);
  const string = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1.05, 0), new THREE.Vector3(0.1, -1.5, 0), new THREE.Vector3(-0.08, -1.95, 0), new THREE.Vector3(0.05, -2.3, 0)]);
    return new THREE.TubeGeometry(curve, 24, 0.012, 6, false);
  }, []);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const target = active?.current ? 1.05 + Math.sin(t * 6) * 0.04 : 0.82 + Math.sin(t * 1.5) * 0.05;
    size.current = ease(size.current, target, dt, 3);
    b.current.scale.set(size.current, size.current * 1.12, size.current);
    b.current.rotation.z = Math.sin(t * 1.1) * 0.08;
    b.current.position.y = 0.35 + Math.sin(t * 1.4) * 0.06;
  });
  return (
    <group>
      <group ref={b}>
        <mesh>
          <sphereGeometry args={[1, 64, 64]} />
          <meshPhysicalMaterial color="#ff4d2d" roughness={0.18} clearcoat={1} clearcoatRoughness={0.05} sheen={0.5} />
        </mesh>
        <mesh position={[0, -1.02, 0]}>
          <coneGeometry args={[0.09, 0.14, 16]} />
          <meshStandardMaterial color="#c83a1f" />
        </mesh>
      </group>
      <mesh geometry={string}>
        <meshStandardMaterial color="#ece8df" />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ crate */
export function CrateModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const lid = useRef<THREE.Group>(null!);
  const glow = useRef<THREE.Mesh>(null!);
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ map: crateFace(), roughness: 0.45, metalness: 0.3 });
    return [side, side, side, side, side, side];
  }, []);
  const lidMats = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#e6c27a', metalness: 0.9, roughness: 0.25 });
    return m;
  }, []);
  useFrame((s, dt) => {
    const open = active?.current ? 1 : 0;
    lid.current.rotation.x = ease(lid.current.rotation.x, -open * 1.1, dt, 4);
    (glow.current.material as THREE.MeshBasicMaterial).opacity = ease((glow.current.material as THREE.MeshBasicMaterial).opacity, open * 0.6, dt, 4);
    g.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.5) * 0.5 + 0.6 + input.nx * 0.2;
  });
  return (
    <group ref={g} position={[0, -0.25, 0]}>
      <mesh material={mats}>
        <boxGeometry args={[1.5, 1.1, 1.1]} />
      </mesh>
      <group ref={lid} position={[0, 0.55, -0.55]}>
        <mesh position={[0, 0.06, 0.55]} material={lidMats}>
          <boxGeometry args={[1.56, 0.12, 1.16]} />
        </mesh>
      </group>
      <mesh ref={glow} position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.65, 0.3, 1.5, 32, 1, true]} />
        <meshBasicMaterial color="#e6c27a" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Sparkles position={[0, 0.9, 0]} count={18} scale={[1.2, 1.2, 1.2]} size={4} speed={1.2} color="#e6c27a" />
    </group>
  );
}

/* ------------------------------------------------------------------ dartboard */
export function DartboardModel({ active }: ModelProps) {
  const dart = useRef<THREE.Group>(null!);
  const board = useRef<THREE.Group>(null!);
  const tex = useMemo(() => dartFace(), []);
  const t0 = useRef(0);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    board.current.rotation.y = Math.sin(t * 0.5) * 0.25 + input.nx * 0.25;
    if (active?.current) {
      if (t - t0.current > 1.1) t0.current = t;
      const k = Math.min(1, (t - t0.current) / 0.35);
      dart.current.position.set(0.25 + (1 - k) * 2.5, 0.2 + (1 - k) * 1.2, 0.5 + (1 - k) * 3);
    } else dart.current.position.set(0.25, 0.2, 0.5);
  });
  return (
    <group ref={board}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.3, 1.3, 0.12, 80]} />
        <meshStandardMaterial attach="material-0" color="#1b1b20" />
        <meshStandardMaterial attach="material-1" map={tex} roughness={0.7} />
        <meshStandardMaterial attach="material-2" color="#1b1b20" />
      </mesh>
      <group ref={dart} rotation={[0.35, -0.5, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.25]}>
          <cylinderGeometry args={[0.035, 0.035, 0.55, 12]} />
          <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.2} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.08]}>
          <coneGeometry args={[0.035, 0.18, 12]} />
          <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.2} />
        </mesh>
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[0, 0, 0.55]} rotation={[0, 0, (k * Math.PI * 2) / 3]}>
            <boxGeometry args={[0.005, 0.22, 0.2]} />
            <meshStandardMaterial color="#d4ff3a" side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ three dice */
export function Dice3Model({ active }: ModelProps) {
  const ds = useRef<THREE.Mesh[]>([]);
  const ivory = useMemo(() => new THREE.MeshPhysicalMaterial({ map: diceAtlas(), roughness: 0.3, clearcoat: 1 }), []);
  const ember = useMemo(() => new THREE.MeshPhysicalMaterial({ map: diceAtlas('#ff4d2d', '#ece8df'), roughness: 0.3, clearcoat: 1 }), []);
  useFrame((s, dt) => {
    const k = active?.current ? 5 : 1;
    ds.current.forEach((d, i) => {
      if (!d) return;
      d.rotation.x += dt * (0.5 + i * 0.2) * k;
      d.rotation.y += dt * (0.4 + i * 0.15) * k;
      d.position.y = [0.45, -0.35, -0.2][i] + Math.sin(s.clock.elapsedTime * 1.5 + i * 2) * 0.12;
    });
  });
  return (
    <group>
      {[[-0.85, 0.45, 0], [0.75, -0.35, 0.2], [-0.1, -0.2, -0.6]].map((p, i) => (
        <mesh key={i} ref={(m) => { if (m) ds.current[i] = m; }} geometry={diceGeometry()} material={i === 1 ? ember : ivory} position={p as [number, number, number]} scale={0.85} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ cups */
export function CupsModel({ active }: ModelProps) {
  const cups = useRef<THREE.Group[]>([]);
  const ball = useRef<THREE.Mesh>(null!);
  const geo = useMemo(() => {
    const pts = [new THREE.Vector2(0.001, 0.75), new THREE.Vector2(0.28, 0.75), new THREE.Vector2(0.33, 0.68), new THREE.Vector2(0.5, -0.38), new THREE.Vector2(0.56, -0.45), new THREE.Vector2(0.5, -0.45)];
    return new THREE.LatheGeometry(pts, 48);
  }, []);
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#b9d6ff', roughness: 0.2, metalness: 0.4, clearcoat: 1, side: THREE.DoubleSide }), []);
  const order = useRef([0, 1, 2]);
  const last = useRef(0);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const period = active?.current ? 0.35 : 1.4;
    if (t - last.current > period) {
      last.current = t;
      const a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      [order.current[a], order.current[b]] = [order.current[b], order.current[a]];
    }
    cups.current.forEach((c, i) => {
      if (!c) return;
      const slot = order.current.indexOf(i);
      c.position.x = ease(c.position.x, (slot - 1) * 1.15, dt, 8);
      c.position.y = i === 1 && !active?.current ? 0.25 + Math.sin(t * 2) * 0.15 : 0;
    });
    ball.current.position.x = cups.current[1]?.position.x ?? 0;
  });
  return (
    <group position={[0, -0.2, 0]} rotation={[0.25, 0, 0]}>
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(g) => { if (g) cups.current[i] = g; }} position={[(i - 1) * 1.15, 0, 0]}>
          <mesh geometry={geo} material={mat} />
        </group>
      ))}
      <mesh ref={ball} position={[0, -0.32, 0]}>
        <sphereGeometry args={[0.14, 24, 24]} />
        <meshStandardMaterial color="#d4ff3a" emissive="#d4ff3a" emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ drone */
export function DroneModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const rotors = useRef<THREE.Mesh[]>([]);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const k = active?.current ? 3 : 1;
    rotors.current.forEach((r) => r && (r.rotation.y += dt * 40 * k));
    g.current.position.y = Math.sin(t * 2) * 0.12;
    g.current.rotation.z = Math.sin(t * 1.3) * 0.1 - input.nx * 0.2;
    g.current.rotation.x = 0.35 + (active?.current ? Math.sin(t * 8) * 0.05 : 0);
    g.current.rotation.y = Math.sin(t * 0.5) * 0.5;
  });
  const arms: [number, number][] = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  return (
    <group ref={g} scale={1.1}>
      <mesh>
        <boxGeometry args={[0.7, 0.22, 0.9]} />
        <meshStandardMaterial color="#1b1b20" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.02, 0.46]}>
        <boxGeometry args={[0.36, 0.08, 0.04]} />
        <meshStandardMaterial color="#d4ff3a" emissive="#d4ff3a" emissiveIntensity={1} />
      </mesh>
      {arms.map(([x, z], i) => (
        <group key={i}>
          <mesh position={[x * 0.5, 0, z * 0.55]} rotation={[0, Math.atan2(x, z), 0]}>
            <boxGeometry args={[0.08, 0.06, 0.75]} />
            <meshStandardMaterial color="#2a2a31" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[x * 0.85, 0.08, z * 0.9]}>
            <cylinderGeometry args={[0.07, 0.07, 0.14, 16]} />
            <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.2} />
          </mesh>
          <mesh ref={(m) => { if (m) rotors.current[i] = m; }} position={[x * 0.85, 0.17, z * 0.9]}>
            <boxGeometry args={[0.7, 0.01, 0.07]} />
            <meshStandardMaterial color={i % 2 ? '#ff4d2d' : '#ece8df'} transparent opacity={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ football + goal */
export function FootballModel({ active }: ModelProps) {
  const ball = useRef<THREE.Mesh>(null!);
  const tex = useMemo(() => footballFace(), []);
  const t0 = useRef(0);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    ball.current.rotation.x += dt * (active?.current ? 9 : 1);
    ball.current.rotation.y += dt * 0.6;
    if (active?.current) {
      if (t - t0.current > 1.2) t0.current = t;
      const k = Math.min(1, (t - t0.current) / 0.7);
      ball.current.position.set(-0.2 + k * 1.1, -0.9 + Math.sin(k * Math.PI) * 1.1 + k * 0.6, 1.2 - k * 2.2);
    } else ball.current.position.set(0, -0.6 + Math.abs(Math.sin(t * 3)) * 0.35, 0.6);
  });
  const post = (x: number, y: number, rot: [number, number, number], len: number) => (
    <mesh position={[x, y, -1.2]} rotation={rot}>
      <cylinderGeometry args={[0.045, 0.045, len, 12]} />
      <meshStandardMaterial color="#ece8df" roughness={0.3} />
    </mesh>
  );
  return (
    <group>
      {post(-1.6, 0.1, [0, 0, 0], 2.2)}
      {post(1.6, 0.1, [0, 0, 0], 2.2)}
      {post(0, 1.2, [0, 0, Math.PI / 2], 3.25)}
      <mesh position={[0, 0.1, -1.35]}>
        <planeGeometry args={[3.2, 2.2, 16, 10]} />
        <meshBasicMaterial color="#ece8df" wireframe transparent opacity={0.18} />
      </mesh>
      <mesh ref={ball}>
        <sphereGeometry args={[0.36, 40, 40]} />
        <meshStandardMaterial map={tex} roughness={0.45} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ comet (crash) */
export function CometModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const tail = useRef<THREE.Mesh>(null!);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const k = active?.current ? 1 : 0;
    g.current.position.x = Math.sin(t * 0.8) * 0.2 + (active?.current ? Math.sin(t * 40) * 0.03 : 0);
    g.current.position.y = Math.sin(t * 1.3) * 0.15;
    tail.current.scale.y = ease(tail.current.scale.y, 1 + k * 0.8 + Math.random() * 0.15, dt, 10);
  });
  return (
    <group rotation={[0, 0, -0.7]}>
      <group ref={g}>
        <mesh>
          <icosahedronGeometry args={[0.45, 2]} />
          <meshStandardMaterial color="#ff8a3d" emissive="#ff4d2d" emissiveIntensity={1.2} flatShading />
        </mesh>
        <mesh ref={tail} position={[0, -1.15, 0]}>
          <coneGeometry args={[0.42, 1.8, 32, 1, true]} />
          <meshBasicMaterial color="#ff4d2d" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, -0.8, 0]}>
          <coneGeometry args={[0.24, 1.1, 32, 1, true]} />
          <meshBasicMaterial color="#d4ff3a" transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <Sparkles count={30} scale={[1, 2.4, 1]} position={[0, -1.1, 0]} size={4} speed={3} color="#ffcf6a" />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ rock paper scissors */
export function RpsModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const rock = useMemo(() => new THREE.DodecahedronGeometry(0.42, 0), []);
  useFrame((s, dt) => {
    g.current.rotation.y += dt * (active?.current ? 3 : 0.6);
    g.current.children.forEach((c, i) => {
      c.rotation.x += dt * (0.6 + i * 0.3);
      c.position.y = Math.sin(s.clock.elapsedTime * 1.5 + i * 2) * 0.15;
    });
  });
  return (
    <group ref={g}>
      <group position={[1, 0, 0]}>
        <mesh geometry={rock}>
          <meshStandardMaterial color="#6b6b75" roughness={0.85} flatShading />
        </mesh>
      </group>
      <group position={[-0.5, 0, 0.87]}>
        <mesh rotation={[0.3, 0.2, 0.1]}>
          <boxGeometry args={[0.75, 0.95, 0.02]} />
          <meshStandardMaterial color="#ece8df" roughness={0.7} />
        </mesh>
      </group>
      <group position={[-0.5, 0, -0.87]}>
        <mesh rotation={[0, 0, 0.45]}>
          <boxGeometry args={[0.08, 0.95, 0.03]} />
          <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.15} />
        </mesh>
        <mesh rotation={[0, 0, -0.45]}>
          <boxGeometry args={[0.08, 0.95, 0.03]} />
          <meshStandardMaterial color="#cfd0d6" metalness={1} roughness={0.15} />
        </mesh>
        {[-1, 1].map((x) => (
          <mesh key={x} position={[x * 0.24, -0.5, 0]}>
            <torusGeometry args={[0.13, 0.04, 10, 24]} />
            <meshStandardMaterial color="#d4ff3a" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ scratch ticket */
export function TicketModel({ active }: ModelProps) {
  const g = useRef<THREE.Group>(null!);
  const mats = useMemo(() => {
    const edge = new THREE.MeshStandardMaterial({ color: '#b8d832' });
    return [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: ticketFace(), roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: '#141417' })];
  }, []);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    g.current.rotation.y = ease(g.current.rotation.y, (active?.current ? 0 : Math.sin(t * 0.6) * 0.4) + input.nx * 0.3, dt, 3);
    g.current.rotation.x = -0.25 + Math.sin(t * 0.8) * 0.06;
    g.current.position.y = Math.sin(t * 1.2) * 0.08;
  });
  return (
    <group ref={g}>
      <mesh material={mats}>
        <boxGeometry args={[2.6, 1.62, 0.03]} />
      </mesh>
    </group>
  );
}
