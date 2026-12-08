import { PerspectiveCamera, View } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { useStudioEnv } from './env';
import { modelFor, type ModelKind } from './registry';

export function ViewLights({ intensity = 1 }: { intensity?: number }) {
  const env = useStudioEnv();
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    scene.environment = env;
  }, [scene, env]);
  return (
    <>
      <ambientLight intensity={0.3 * intensity} />
      <directionalLight position={[3, 5, 4]} intensity={2.4 * intensity} />
      <directionalLight position={[-4, -1, -3]} intensity={1.4 * intensity} color="#d4ff3a" />
      <pointLight position={[4, -2, 3]} intensity={14 * intensity} color="#ff4d2d" distance={12} />
    </>
  );
}

/** A DOM-tracked 3D viewport rendered by the shared global canvas (one WebGL context for the whole site). */
export function ObjectView({
  kind, active = false, className, bg, distance = 5.6, fov = 30, y = 0,
}: {
  kind: ModelKind;
  active?: boolean;
  className?: string;
  bg?: string;
  distance?: number;
  fov?: number;
  y?: number;
}) {
  const ref = useRef(active);
  ref.current = active;
  const Model = modelFor(kind);
  return (
    <View className={className} index={2}>
      <PerspectiveCamera makeDefault position={[0, y, distance]} fov={fov} />
      {bg && <color attach="background" args={[bg]} />}
      <ViewLights />
      <Model active={ref} />
    </View>
  );
}
