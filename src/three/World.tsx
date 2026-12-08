import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useStudioEnv } from './env';
import { coinGeometry, chipGeometry, diceGeometry, cardGeometry, zGeometry } from './geometries';
import { coinFace, coinEdge, chipFace, chipEdge, diceAtlas, cardFace, cardBack } from './textures';
import { input, useScene, reducedMotion, worldBoost, type WorldMode } from './state';

/* ------------------------------------------------------------------------------------------------
 * The world: an endless drift of casino debris (coins, chips, dice, cards) the camera flies through.
 * Reacts to the cursor (objects are pushed off the cursor ray), scroll (camera dollies forward),
 * route changes (warp jump) and big wins (flash).
 * ---------------------------------------------------------------------------------------------- */

const DEPTH = 64;
const shared = {
  rayO: new THREE.Vector3(),
  rayD: new THREE.Vector3(0, 0, -1),
  speed: 0.35,
  warp: 0,
  travel: 0,
  heroScale: 1,
};

type Cam = { pos: [number, number, number]; look: [number, number, number]; fov: number };
const MODES: Record<WorldMode, Cam> = {
  home: { pos: [0, 0, 9], look: [0, 0, 0], fov: 36 },
  lobby: { pos: [-1.5, 1.2, 9], look: [1, -0.5, 0], fov: 42 },
  game: { pos: [0, -1, 11], look: [0, 0, -4], fov: 30 },
  quiet: { pos: [2, 0.5, 10], look: [0, 0, -2], fov: 34 },
};

function CameraRig() {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3());
  const tmp = useRef(new THREE.Vector3());
  const ray = useRef(new THREE.Raycaster());
  const ndc = useRef(new THREE.Vector2());
  const lastWarp = useRef(0);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const { mode, warpAt } = useScene.getState();
    const cfg = MODES[mode];
    // warp impulse
    if (warpAt !== lastWarp.current) {
      lastWarp.current = warpAt;
      if (!reducedMotion) shared.warp = 1;
    }
    shared.warp = Math.max(0, shared.warp - dt * 1.25);
    const w = shared.warp * shared.warp * (3 - 2 * shared.warp);
    shared.speed = (reducedMotion ? 0.05 : 0.35) + w * 46 + (reducedMotion ? 0 : Math.min(30, worldBoost.value * 6));
    shared.travel += shared.speed * dt;

    const scrollZ = mode === 'home' ? input.scrollY * 0.0085 : input.scrollY * 0.002;
    const mobile = size.width < 768;
    const px = reducedMotion ? 0 : input.nx * (mobile ? 0.3 : 0.9);
    const py = reducedMotion ? 0 : input.ny * 0.45;
    tmp.current.set(cfg.pos[0] + px, cfg.pos[1] + py, cfg.pos[2] - scrollZ);
    const k = 1 - Math.exp(-dt * 2.2);
    camera.position.lerp(tmp.current, k);
    look.current.lerp(tmp.current.set(cfg.look[0] + px * 0.3, cfg.look[1] + py * 0.3, camera.position.z - 9), k);
    camera.lookAt(look.current);
    const cam = camera as THREE.PerspectiveCamera;
    const fov = cfg.fov + w * 28 + (mobile ? 8 : 0);
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 6);
      cam.updateProjectionMatrix();
    }
    // cursor ray for the repel effect
    ndc.current.set(input.nx, input.ny);
    ray.current.setFromCamera(ndc.current, camera);
    shared.rayO.copy(ray.current.ray.origin);
    shared.rayD.copy(ray.current.ray.direction);
    shared.heroScale += ((mode === 'home' ? 1 : 0) - shared.heroScale) * Math.min(1, dt * 3);
  });
  return null;
}

/* ----------------------------------------- swarm ------------------------------------------ */

type SwarmProps = {
  count: number;
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  scale: [number, number];
  spin?: number;
  seed: number;
  flat?: boolean;
};

function rand(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function Swarm({ count, geometry, material, scale, spin = 1, seed, flat }: SwarmProps) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const data = useMemo(() => {
    const r = rand(seed);
    const pos = new Float32Array(count * 3);
    const off = new Float32Array(count * 3);
    const rot = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const scl = new Float32Array(count);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      let x = (r() * 2 - 1) * 17;
      let y = (r() * 2 - 1) * 10;
      if (Math.abs(x) < 3.2 && Math.abs(y) < 2.2) x += Math.sign(x || 1) * 3.5;
      pos.set([x, y, 6 - r() * DEPTH], i * 3);
      rot.set([r() * 6.28, r() * 6.28, r() * 6.28], i * 3);
      vel.set([(r() - 0.5) * spin, (r() - 0.5) * spin, (r() - 0.5) * spin * (flat ? 0.3 : 1)], i * 3);
      scl[i] = scale[0] + r() * (scale[1] - scale[0]);
      phase[i] = r() * 100;
    }
    return { pos, off, rot, vel, scl, phase, r };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, seed, spin, scale[0], scale[1], flat]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const c = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    const camZ = state.camera.position.z;
    const { pos, off, rot, vel, scl, phase, r } = data;
    const m = mesh.current;
    const spinBoost = 1 + shared.warp * 6;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      pos[i3 + 2] += shared.speed * dt;
      if (pos[i3 + 2] > camZ + 4) {
        pos[i3 + 2] -= DEPTH;
        let x = (r() * 2 - 1) * 17;
        const y = (r() * 2 - 1) * 10;
        if (Math.abs(x) < 3.2 && Math.abs(y) < 2.2) x += Math.sign(x || 1) * 3.5;
        pos[i3] = x;
        pos[i3 + 1] = y;
      } else if (pos[i3 + 2] < camZ + 4 - DEPTH) pos[i3 + 2] += DEPTH;
      const px = pos[i3], py = pos[i3 + 1] + Math.sin(t * 0.4 + phase[i]) * 0.35, pz = pos[i3 + 2];
      // push away from the cursor ray
      v.set(px, py, pz).sub(shared.rayO);
      const along = v.dot(shared.rayD);
      let tx = 0, ty = 0, tz = 0;
      if (along > 0) {
        c.copy(shared.rayD).multiplyScalar(along).add(shared.rayO);
        const dx = px - c.x, dy = py - c.y, dz = pz - c.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const R = 2.4;
        if (d < R && d > 0.0001) {
          const f = ((R - d) / R) ** 2 * 2.6;
          tx = (dx / d) * f;
          ty = (dy / d) * f;
          tz = (dz / d) * f;
        }
      }
      const k = 1 - Math.exp(-dt * 5);
      off[i3] += (tx - off[i3]) * k;
      off[i3 + 1] += (ty - off[i3 + 1]) * k;
      off[i3 + 2] += (tz - off[i3 + 2]) * k;
      rot[i3] += vel[i3] * dt * spinBoost;
      rot[i3 + 1] += vel[i3 + 1] * dt * spinBoost;
      rot[i3 + 2] += vel[i3 + 2] * dt * spinBoost;
      dummy.position.set(px + off[i3], py + off[i3 + 1], pz + off[i3 + 2]);
      dummy.rotation.set(rot[i3], rot[i3 + 1], rot[i3 + 2]);
      // shrink as objects reach the lens so nothing smears across the UI
      const ahead = camZ - pz;
      const near = ahead < 7 ? Math.max(0, (ahead - 1.5) / 5.5) : 1;
      dummy.scale.setScalar(scl[i] * near);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, material as THREE.Material, count]} frustumCulled={false} />;
}

/* ----------------------------------------- streaks (warp) ------------------------------------- */

function Streaks({ count = 220 }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ece8df', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const geo = useMemo(() => new THREE.BoxGeometry(0.012, 0.012, 1), []);
  const pos = useMemo(() => {
    const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) a.set([(Math.random() * 2 - 1) * 14, (Math.random() * 2 - 1) * 8, -Math.random() * DEPTH], i * 3);
    return a;
  }, [count]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    mat.opacity = Math.min(0.85, shared.warp * 1.4);
    mesh.current.visible = mat.opacity > 0.01;
    if (!mesh.current.visible) return;
    const camZ = state.camera.position.z;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      pos[i3 + 2] += shared.speed * dt * 1.6;
      if (pos[i3 + 2] > camZ + 2) pos[i3 + 2] -= DEPTH;
      dummy.position.set(pos[i3], pos[i3 + 1], pos[i3 + 2]);
      dummy.scale.set(1, 1, 1 + shared.warp * 9);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, mat, count]} frustumCulled={false} />;
}

/* ----------------------------------------- dust ------------------------------------- */

function Dust({ count = 1400 }) {
  const ref = useRef<THREE.Points>(null!);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) a.set([(Math.random() * 2 - 1) * 22, (Math.random() * 2 - 1) * 13, 6 - Math.random() * DEPTH], i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    return g;
  }, [count]);
  const mat = useMemo(() => new THREE.PointsMaterial({ color: '#ece8df', size: 0.035, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false }), []);
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const a = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = a.array as Float32Array;
    const camZ = state.camera.position.z;
    for (let i = 2; i < arr.length; i += 3) {
      arr[i] += shared.speed * dt * 0.8;
      if (arr[i] > camZ + 3) arr[i] -= DEPTH;
      else if (arr[i] < camZ + 3 - DEPTH) arr[i] += DEPTH;
    }
    a.needsUpdate = true;
    ref.current.rotation.z += dt * 0.004;
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

/* ----------------------------------------- hero piece ------------------------------------- */

function HeroPiece() {
  const group = useRef<THREE.Group>(null!);
  const z = useRef<THREE.Mesh>(null!);
  const ring = useRef<THREE.Group>(null!);
  const ring2 = useRef<THREE.Group>(null!);
  const { size } = useThree();
  const chrome = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#f2f2f6', metalness: 0.95, roughness: 0.13, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2 }),
    []
  );
  const halo = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d4ff3a', transparent: true, opacity: 0.85 }), []);
  const chips = useMemo(() => {
    const defs = [
      ['#ff4d2d', '#ece8df', '#ece8df', '100'],
      ['#141417', '#d4ff3a', '#d4ff3a', '500'],
      ['#ece8df', '#141417', '#141417', '25'],
      ['#e6c27a', '#141417', '#141417', '1K'],
    ];
    return defs.map(([b, s, i, l]) => [
      new THREE.MeshStandardMaterial({ map: chipEdge(b, s), roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: chipFace(b, s, i, l), roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: chipFace(b, s, i, l), roughness: 0.4 }),
    ]);
  }, []);
  const gold = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ map: coinEdge('gold'), metalness: 1, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ map: coinFace('Z', 'gold'), metalness: 1, roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: coinFace('Z', 'gold'), metalness: 1, roughness: 0.25 }),
    ],
    []
  );

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    const g = group.current;
    const s = shared.heroScale;
    g.visible = s > 0.01;
    if (!g.visible) return;
    const mobile = size.width < 768;
    g.position.set(mobile ? 0 : 2.6, mobile ? 1.1 : 0.35, -3.2);
    g.scale.setScalar(s * (mobile ? 0.75 : 1.15));
    z.current.rotation.y = Math.sin(t * 0.45) * 0.55 + input.nx * 0.5;
    z.current.rotation.x = -input.ny * 0.25 + Math.sin(t * 0.3) * 0.06;
    z.current.position.y = Math.sin(t * 0.8) * 0.08;
    ring.current.rotation.z += dt * (0.25 + shared.warp * 4);
    ring2.current.rotation.z -= dt * (0.18 + shared.warp * 4);
  });

  return (
    <group ref={group}>
      <mesh ref={z} geometry={zGeometry()} material={chrome} scale={1.55} />
      <group rotation={[1.15, 0.25, 0]}>
        <group ref={ring}>
          {Array.from({ length: 9 }).map((_, i) => {
            const a = (i / 9) * Math.PI * 2;
            return (
              <mesh key={i} geometry={chipGeometry()} material={chips[i % 4]} position={[Math.cos(a) * 2.55, Math.sin(a) * 2.55, 0]} rotation={[Math.PI / 2, a * 1.7, 0]} scale={0.34} />
            );
          })}
          <mesh rotation={[0, 0, 0]}>
            <torusGeometry args={[2.55, 0.006, 6, 160]} />
            <primitive object={halo} attach="material" />
          </mesh>
        </group>
      </group>
      <group rotation={[-0.9, -0.4, 0.3]}>
        <group ref={ring2}>
          {Array.from({ length: 7 }).map((_, i) => {
            const a = (i / 7) * Math.PI * 2;
            return <mesh key={i} geometry={coinGeometry()} material={gold} position={[Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0]} rotation={[a, 0.6, a * 2]} scale={0.26} />;
          })}
        </group>
      </group>
    </group>
  );
}

/* ----------------------------------------- flash ------------------------------------- */

function FlashLight() {
  const light = useRef<THREE.PointLight>(null!);
  const last = useRef(0);
  const amt = useRef(0);
  useFrame((_, dt) => {
    const { flashAt, flashColor } = useScene.getState();
    if (flashAt !== last.current) {
      last.current = flashAt;
      amt.current = 1;
      light.current.color.set(flashColor);
    }
    amt.current = Math.max(0, amt.current - dt * 1.4);
    light.current.intensity = amt.current * 260;
  });
  return <pointLight ref={light} position={[0, 0, 4]} distance={40} decay={1.6} intensity={0} />;
}

/* ----------------------------------------- world ------------------------------------- */

export function World() {
  const env = useStudioEnv();
  const scene = useThree((s) => s.scene);
  const low = useScene((s) => s.quality === 'low');
  useEffect(() => {
    scene.environment = env;
  }, [env, scene]);

  const mats = useMemo(() => {
    const goldEdge = coinEdge('gold');
    const coin = [
      new THREE.MeshStandardMaterial({ map: goldEdge, metalness: 1, roughness: 0.32 }),
      new THREE.MeshStandardMaterial({ map: coinFace('Z', 'gold'), metalness: 1, roughness: 0.28 }),
      new THREE.MeshStandardMaterial({ map: coinFace('Z', 'gold'), metalness: 1, roughness: 0.28 }),
    ];
    const steel = [
      new THREE.MeshStandardMaterial({ map: coinEdge('steel'), metalness: 1, roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: coinFace('✦', 'steel'), metalness: 1, roughness: 0.22 }),
      new THREE.MeshStandardMaterial({ map: coinFace('✦', 'steel'), metalness: 1, roughness: 0.22 }),
    ];
    const chip = (b: string, s: string, i: string, l: string) => [
      new THREE.MeshStandardMaterial({ map: chipEdge(b, s), roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ map: chipFace(b, s, i, l), roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: chipFace(b, s, i, l), roughness: 0.45 }),
    ];
    const card = (face: THREE.Texture) => {
      const edge = new THREE.MeshStandardMaterial({ color: '#d9d4c8', roughness: 0.6 });
      return [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: face, roughness: 0.55 }), new THREE.MeshStandardMaterial({ map: cardBack(), roughness: 0.4 })];
    };
    return {
      coin,
      steel,
      chipEmber: chip('#ff4d2d', '#ece8df', '#ece8df', '100'),
      chipInk: chip('#141417', '#d4ff3a', '#d4ff3a', '500'),
      chipPaper: chip('#ece8df', '#141417', '#141417', '25'),
      diceIvory: new THREE.MeshPhysicalMaterial({ map: diceAtlas(), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2 }),
      diceInk: new THREE.MeshPhysicalMaterial({ map: diceAtlas('#16161a', '#ece8df'), roughness: 0.25, clearcoat: 1 }),
      cards: [0, 1, 2, 3].map((i) => card(cardFace(i))),
    };
  }, []);

  const q = low ? 0.45 : 1;
  const n = (x: number) => Math.max(4, Math.round(x * q));
  return (
    <>
      <fog attach="fog" args={['#08080a', 9, 50]} />
      <ambientLight intensity={0.12} />
      <directionalLight position={[4, 8, 6]} intensity={1.2} />
      <FlashLight />
      <CameraRig />
      <Swarm seed={1} count={n(110)} geometry={coinGeometry()} material={mats.coin} scale={[0.3, 0.46]} spin={1.4} />
      <Swarm seed={2} count={n(40)} geometry={coinGeometry()} material={mats.steel} scale={[0.28, 0.4]} spin={1.4} />
      <Swarm seed={3} count={n(34)} geometry={chipGeometry()} material={mats.chipEmber} scale={[0.32, 0.44]} spin={0.9} />
      <Swarm seed={4} count={n(34)} geometry={chipGeometry()} material={mats.chipInk} scale={[0.32, 0.44]} spin={0.9} />
      <Swarm seed={5} count={n(26)} geometry={chipGeometry()} material={mats.chipPaper} scale={[0.32, 0.44]} spin={0.9} />
      <Swarm seed={6} count={n(28)} geometry={diceGeometry()} material={mats.diceIvory} scale={[0.3, 0.42]} spin={1.1} />
      <Swarm seed={7} count={n(16)} geometry={diceGeometry()} material={mats.diceInk} scale={[0.3, 0.42]} spin={1.1} />
      {mats.cards.map((m, i) => (
        <Swarm key={i} seed={20 + i} count={n(9)} geometry={cardGeometry()} material={m} scale={[0.6, 0.8]} spin={0.7} />
      ))}
      <Dust count={low ? 600 : 1400} />
      <Streaks count={low ? 100 : 220} />
      <HeroPiece />
    </>
  );
}
